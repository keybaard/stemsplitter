// /Users/bardkristiankylland/Documents/CODING/StemSplitter/supabase/functions/get_job/index.ts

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
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });

    const url = new URL(req.url);
    const jobId = url.searchParams.get("id");

    const authHeader = req.headers.get("Authorization");
    const jwt = authHeader?.replace("Bearer ", "");
    if (!jwt) return new Response(JSON.stringify({ error: "Missing auth token" }), { status: 401, headers: corsHeaders });

    const { data: userData, error: userErr } = await supabase.auth.getUser(jwt);
    if (userErr || !userData?.user) return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: corsHeaders });

    if (!jobId) return new Response(JSON.stringify({ error: "Missing id" }), { status: 400, headers: corsHeaders });

    const { data: job, error } = await supabase
      .from("jobs")
      .select("id, user_id, status, progress, result, model, stems, object_key, created_at")
      .eq("id", jobId)
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 404, headers: corsHeaders });

    if (job.user_id !== userData.user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    // If done and result contains storage object keys, sign them to temporary URLs
    if (job.status === 'done' && job.result?.objects) {
      const signed: Record<string, string> = {};
      for (const [stemName, key] of Object.entries(job.result.objects as Record<string,string>)) {
        const { data: s } = await supabase.storage.from('stems').createSignedUrl(key, 60 * 30); // 30 min
        if (s?.signedUrl) signed[stemName] = s.signedUrl; // ← FIXED: was 'url', now 's.signedUrl'
      }
      return new Response(JSON.stringify({ ...job, signed_urls: signed }), { headers: { "Content-Type": "application/json", ...corsHeaders } });
    }

    return new Response(JSON.stringify(job), { headers: { "Content-Type": "application/json", ...corsHeaders } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: corsHeaders });
  }
});
