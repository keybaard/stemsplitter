// /Users/bardkristiankylland/Documents/CODING/StemSplitter/supabase/functions/create_job/index.ts

/// <reference lib="dom" />
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Replicate from "https://esm.sh/replicate";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  // CORS preflight må være inne i Deno.serve
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // --- ENV ---
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"); // ✅ riktig navn
    const REPLICATE_API_TOKEN = Deno.env.get("REPLICATE_API_TOKEN");

    console.log("ENV CHECK", {
      hasUrl: !!SUPABASE_URL,
      hasRole: !!SERVICE_ROLE,
      hasReplicateToken: !!REPLICATE_API_TOKEN,
      path: new URL(req.url).pathname,
      method: req.method,
    });

    if (!SUPABASE_URL || !SERVICE_ROLE || !REPLICATE_API_TOKEN) {
      return new Response(
        JSON.stringify({
          error: "Server config error",
          hasUrl: !!SUPABASE_URL,
          hasRole: !!SERVICE_ROLE,
          hasReplicateToken: !!REPLICATE_API_TOKEN,
        }),
        { status: 500, headers: corsHeaders }
      );
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });

    // --- AUTH ---
    const authHeader = req.headers.get("Authorization");
    const jwt = authHeader?.replace("Bearer ", "");
    if (!jwt) {
      return new Response(JSON.stringify({ error: "Missing auth token" }), { status: 401, headers: corsHeaders });
    }
    const { data: userData, error: userErr } = await supabase.auth.getUser(jwt);
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: corsHeaders });
    }
    const userId = userData.user.id;

    // --- INPUT ---
    const body = await req.json().catch(() => ({}));
    const {
      filename,
      mimeType,
      model = "uvr-mdx",
      stems = ["vocals", "drums", "bass", "other"],
    } = body ?? {};
    if (!filename || !mimeType) {
      return new Response(JSON.stringify({ error: "filename and mimeType are required" }), { status: 400, headers: corsHeaders });
    }

    // --- KEYS/DB ---
    const jobId = crypto.randomUUID();
    const objectKey = `${userId}/raw/${jobId}/${filename}`; // ingen leading slash

    const { data: jobRow, error: insertErr } = await supabase
      .from("jobs")
      .insert({
        id: jobId,
        user_id: userId,
        object_key: objectKey,
        model,
        stems,
        status: "queued",
        progress: 0,
      })
      .select("id")
      .single();
    if (insertErr) {
      console.error("DB insert error:", insertErr);
      return new Response(JSON.stringify({ error: insertErr.message }), { status: 500, headers: corsHeaders });
    }

    // --- SIGNED UPLOAD URL ---
    const { data: signed, error: signErr } = await supabase
      .storage
      .from("stems")
      .createSignedUploadUrl(objectKey); // må være *upload*
    if (signErr || !signed) {
      console.error("createSignedUploadUrl error:", signErr);
      return new Response(JSON.stringify({ error: signErr?.message ?? "Failed to create signed upload URL" }), { status: 500, headers: corsHeaders });
    }

    // --- OK ---
    return new Response(
      JSON.stringify({
        jobId: jobRow!.id,
        bucket: "stems",
        objectKey,
        signedUrlPath: signed.path,
        uploadToken: signed.token,
        expectedContentType: mimeType,
      }),
      { headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (e) {
    console.error("create_job error:", e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: corsHeaders });
  }
});