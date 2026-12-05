import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization") || "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: auth } } },
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...cors, "Content-Type": "application/json" } });

    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    const role = String((profile as any)?.role || "");
    if (!["super_admin", "content_editor"].includes(role)) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...cors, "Content-Type": "application/json" } });
    }

    const body = await req.json().catch(() => ({}));
    const text = String(body?.text || "").slice(0, 60000);
    const title = String(body?.title || "Imported Course").slice(0, 140);
    const tradition = String(body?.tradition || "Comparative Interfaith Ethics").slice(0, 120);
    const credentialType = String(body?.credentialType || "certificate").slice(0, 40);

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI structuring not configured; use deterministic fallback." }), { status: 501, headers: { ...cors, "Content-Type": "application/json" } });
    }

    // Server-side only AI call (key never sent to client). If provider fails, client falls back deterministically.
    const prompt = `Return ONLY JSON. Create a respectful non-confessional interfaith course draft (not a formal accredited university degree). Tradition: ${tradition}. Credential track: ${credentialType}. Title: ${title}. Source text:\n${text}\nJSON shape: {"title":string,"description":string,"outcomes":string[],"modules":[{"title":string,"lessons":[{"title":string,"paragraphs":string[],"takeaways":string[]}]}]}`;
    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, responseMimeType: "application/json" } }),
    });
    if (!resp.ok) return new Response(JSON.stringify({ error: "AI provider unavailable" }), { status: 502, headers: { ...cors, "Content-Type": "application/json" } });
    const json = await resp.json();
    const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = JSON.parse(raw);
    return new Response(JSON.stringify(parsed), { status: 200, headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as any)?.message || e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
