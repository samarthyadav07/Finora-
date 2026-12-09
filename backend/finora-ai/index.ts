// Supabase Edge Function: verifies the caller, keeps the Groq key on the server, streams gpt-oss-120b replies.
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status: number) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data, error } = await supa.auth.getUser(token);
  if (error || !data.user) return json({ error: "Sign in required" }, 401);
  let body: any; try { body = await req.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const messages = Array.isArray(body?.messages)
    ? body.messages.slice(-14).filter((m: any) => ["system", "user", "assistant"].includes(m?.role) && typeof m?.content === "string")
        .map((m: any) => ({ role: m.role, content: m.content.slice(0, 12000) }))
    : [];
  if (!messages.length) return json({ error: "messages[] required" }, 400);
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("GROQ_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "openai/gpt-oss-120b", messages, stream: true, temperature: 0.4, max_completion_tokens: 1200, reasoning_effort: "low" }),
  });
  return new Response(r.body, { status: r.status, headers: { ...cors, "Content-Type": "text/event-stream" } });
});
