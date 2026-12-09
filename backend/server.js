// Finora backend: static frontend + authenticated, rate-limited streaming AI proxy.
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { PORT = 3000, SUPABASE_URL, SUPABASE_ANON_KEY, GROQ_API_KEY, ALLOWED_ORIGINS = "*" } = process.env;
const MODEL = "openai/gpt-oss-120b";
const MAX_MESSAGES = 14, MAX_CHARS = 12000;
const here = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(here, "../frontend");

const supa = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } }) : null;
const origins = ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);

const app = express();
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false })); // frontend loads CDN scripts
app.use(cors({ origin: origins.includes("*") ? true : origins, allowedHeaders: ["authorization", "content-type", "apikey"] }));
app.use(express.json({ limit: "64kb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true, auth: !!supa, ai: !!GROQ_API_KEY }));

// Verify the caller's Supabase access token.
async function requireUser(req, res, next) {
  if (!supa) return res.status(503).json({ error: "Auth is not configured on the server" });
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Sign in required" });
  const { data, error } = await supa.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: "Invalid or expired session" });
  req.user = data.user;
  next();
}

const aiLimiter = rateLimit({
  windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  message: { error: "Too many AI requests. Try again in a minute." },
});

app.post("/api/ai", requireUser, aiLimiter, async (req, res) => {
  if (!GROQ_API_KEY) return res.status(503).json({ error: "AI is not configured on the server" });
  const { messages } = req.body || {};
  if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: "messages[] required" });
  const clean = messages.slice(-MAX_MESSAGES)
    .filter((m) => m && ["system", "user", "assistant"].includes(m.role) && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
  if (!clean.length) return res.status(400).json({ error: "No valid messages" });

  const ctrl = new AbortController();
  res.on("close", () => ctrl.abort());
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", signal: ctrl.signal,
      headers: { Authorization: `Bearer ${GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, messages: clean, stream: true, temperature: 0.4, max_completion_tokens: 1200, reasoning_effort: "low" }),
    });
    if (!r.ok || !r.body) return res.status(502).json({ error: "AI provider error", status: r.status });
    res.status(200).set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    for await (const chunk of r.body) res.write(chunk);
    res.end();
  } catch (e) {
    if (e.name === "AbortError") return;
    if (!res.headersSent) res.status(502).json({ error: "AI request failed" }); else res.end();
  }
});

// Serve config.js from environment variables so no code edits are needed (public values only).
app.get("/config.js", (req, res) => {
  res.type("application/javascript").set("Cache-Control", "no-store")
    .send(`window.FINORA_CONFIG=${JSON.stringify({ SUPABASE_URL: SUPABASE_URL || "", SUPABASE_ANON_KEY: SUPABASE_ANON_KEY || "", API_URL: `${req.protocol}://${req.get("host")}` })};`);
});

app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));
app.use(express.static(frontendDir));
app.use((err, _req, res, _next) => { console.error(err); res.status(err.status || 500).json({ error: "Server error" }); });

app.listen(PORT, () => console.log(`Finora running on http://localhost:${PORT}  (auth: ${!!supa}, ai: ${!!GROQ_API_KEY})`));
