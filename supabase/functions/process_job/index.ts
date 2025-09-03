///Users/bardkristiankylland/Documents/CODING/StemSplitter/supabase/functions/process_job/index.ts

// Follow this setup guide to integrate the Deno language server with your editor:
// https://deno.land/manual/getting_started/setup_your_environment
// This enables autocomplete, go to definition, etc.

// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { ...corsHeaders } });
  }

  try {
    // Use the correct environment variable names
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const REPLICATE_API_TOKEN = Deno.env.get("REPLICATE_API_TOKEN")!;

    // Debug logging
    console.log("Environment check:", {
      hasUrl: !!SUPABASE_URL,
      hasServiceRole: !!SERVICE_ROLE_KEY,
      hasReplicate: !!REPLICATE_API_TOKEN
    });

    if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !REPLICATE_API_TOKEN) {
      return new Response(
        JSON.stringify({ 
          error: "Missing required environment variables",
          hasUrl: !!SUPABASE_URL,
          hasServiceRole: !!SERVICE_ROLE_KEY,
          hasReplicate: !!REPLICATE_API_TOKEN
        }),
        { status: 500, headers: corsHeaders }
      );
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const body = await req.json();
    const { jobId } = body;

    if (!jobId) {
      return new Response(
        JSON.stringify({ error: "jobId is required" }),
        { status: 400, headers: corsHeaders }
      );
    }

    // Get the job details
    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", jobId)
      .single();

    if (jobError || !job) {
      return new Response(
        JSON.stringify({ error: "Job not found" }),
        { status: 404, headers: corsHeaders }
      );
    }

    // Update status to processing
    await supabase
      .from("jobs")
      .update({ status: "processing", progress: 10 })
      .eq("id", jobId);

    // Get the audio file from storage
    const { data: audioUrl } = await supabase.storage
      .from("stems")
      .createSignedUrl(job.object_key, 3600); // 1 hour

    console.log("Storage response:", audioUrl);
    console.log("Object key:", job.object_key);

    if (!audioUrl?.signedUrl) {
      throw new Error("Failed to get audio file URL");
    }

    console.log("Audio URL for Replicate:", audioUrl.signedUrl);

    // Test if the URL is accessible
    try {
      const testResponse = await fetch(audioUrl.signedUrl, { method: 'HEAD' });
      console.log("URL accessibility test:", {
        status: testResponse.status,
        accessible: testResponse.ok,
        contentType: testResponse.headers.get('content-type')
      });
    } catch (urlError) {
      console.error("URL test failed:", urlError);
    }

    // Call Replicate Demucs API with correct model
    const replicatePayload = {
      version: "ryan5453/demucs:5a7041cc9b82e5a558fea6b3d7b12dea89625e89da33f0447bd727c2d0ab9e77",
      input: {
        audio: audioUrl.signedUrl,
        model: "mdx_extra_q", // ✅ Use valid model from the list
        stems: ["vocals", "drums", "bass", "other"],
        segment: 10,
        overlap: 0.1,
        mp3: true,
        mp3_rate: 320,
      },
    };

    console.log("Sending to Replicate:", JSON.stringify(replicatePayload, null, 2));

    const response = await fetch("https://api.replicate.com/v1/predictions", {
      method: "POST",
      headers: {
        "Authorization": `Token ${REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(replicatePayload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Replicate API error details:", {
        status: response.status,
        statusText: response.statusText,
        errorBody: errorText,
        requestPayload: replicatePayload
      });
      throw new Error(`Replicate API error: ${response.status} - ${errorText}`);
    }

    const prediction = await response.json();
    
    // Update progress
    await supabase
      .from("jobs")
      .update({ progress: 50 })
      .eq("id", jobId);

    // Poll for completion
    let completed = false;
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes max

    while (!completed && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
      
      const statusResponse = await fetch(prediction.urls.get, {
        headers: { "Authorization": `Bearer ${REPLICATE_API_TOKEN}` },
      });
      
      const status = await statusResponse.json();
      
      if (status.status === "succeeded") {
        completed = true;
        
        // Download and upload results to Supabase Storage
        const resultUrls = status.output;
        const uploadedKeys: Record<string, string> = {};
        
        for (const [stemName, url] of Object.entries(resultUrls)) {
          const audioResponse = await fetch(url as string);
          const audioBuffer = await audioResponse.arrayBuffer();
          
          const key = `${job.user_id}/results/${jobId}/${stemName}.mp3`;
          const { error: uploadError } = await supabase.storage
            .from("stems")
            .upload(key, audioBuffer, {
              contentType: "audio/mpeg",
              upsert: true,
            });
          
          if (!uploadError) {
            uploadedKeys[stemName] = key;
          }
        }
        
        // Mark job as complete
        await supabase
          .from("jobs")
          .update({
            status: "done",
            progress: 100,
            result: { objects: uploadedKeys }
          })
          .eq("id", jobId);
        
      } else if (status.status === "failed") {
        throw new Error("Replicate processing failed");
      }
      
      attempts++;
      
      // Update progress
      const progress = Math.min(50 + (attempts / maxAttempts) * 40, 90);
      await supabase
        .from("jobs")
        .update({ progress })
        .eq("id", jobId);
    }

    if (!completed) {
      throw new Error("Processing timeout");
    }

    return new Response(
      JSON.stringify({ success: true, message: "Job processed successfully" }),
      { headers: { "Content-Type": "application/json", ...corsHeaders } }
    );

  } catch (e) {
    console.error("Process job error:", e);
    
    // Update job status to error
    try {
      const body = await req.json();
      if (body.jobId) {
        const supabase = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );
        await supabase
          .from("jobs")
          .update({ status: "error", progress: 0 })
          .eq("id", body.jobId);
      }
    } catch (updateError) {
      console.error("Failed to update job status:", updateError);
    }

    return new Response(
      JSON.stringify({ error: String(e) }),
      { status: 500, headers: corsHeaders }
    );
  }
});
