// Public values only (the anon key is safe in the browser; RLS protects data).
// NEVER put your Groq API key here. It lives in a Supabase secret (see README).
window.FINORA_CONFIG = {
  SUPABASE_URL: "",       // e.g. https://abcd1234.supabase.co
  SUPABASE_ANON_KEY: "",  // Project Settings > API > anon public key
  API_URL: ""             // optional: your Express backend (e.g. http://localhost:3000). Empty = use the Supabase Edge Function
};
