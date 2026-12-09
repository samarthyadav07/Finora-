# FINORA — OWN YOUR MONEY.
Personal finance app for students: dashboard, Smart Add (typed or spoken), budgets, savings goals, forecast, reports and an AI coach.

```
finora/
├─ frontend/            Static website (no build step)
│  ├─ index.html        The whole app
│  ├─ config.js         Supabase URL + anon key (public values only)
│  └─ assets/           Logo, favicon, splash video
├─ backend/
│  ├─ server.js, package.json   Express server: static frontend + authenticated AI proxy
│  └─ finora-ai/        Supabase Edge Function: streams AI replies, keeps the Groq key on the server
└─ supabase/
   └─ migrations/       Database schema (tables use integer paise, row-level security on)
```

## 1. Run the frontend locally
```
cd frontend
python3 -m http.server 8080
```
Open http://localhost:8080. Without Supabase it works offline and stores data in the browser.

## 2. Set up the database (Supabase)
1. Create a Supabase project.
2. SQL Editor: run `supabase/migrations/001_init.sql`.
3. Authentication > Providers: enable Email.
4. Project Settings > API: copy the Project URL and the anon public key into `frontend/config.js`.
5. Open the app and click the profile icon to sign up or sign in. Data then syncs to your tables.

## 2b. Run the backend server (optional, alternative to the Edge Function)
```
cd backend
npm install
cp .env.example .env      # fill in SUPABASE_URL, SUPABASE_ANON_KEY, GROQ_API_KEY
npm start                 # http://localhost:3000 serves the frontend and POST /api/ai
```
Set `API_URL` in `frontend/config.js` to the server's address if the frontend is hosted elsewhere.
The server verifies the Supabase login token, rate-limits (20 requests/min/user) and streams Groq replies.

## 3. Turn on Finora AI via Supabase Edge Function (optional)
The Groq key stays on the server. Never put it in `index.html` or `config.js`.
```
supabase login
supabase link --project-ref <your-ref>
mkdir -p supabase/functions && cp -r backend/finora-ai supabase/functions/
supabase secrets set GROQ_API_KEY=<your key>   # SUPABASE_URL and SUPABASE_ANON_KEY are provided automatically
supabase functions deploy finora-ai
```
Signed-in users then chat with openai/gpt-oss-120b. Without it the chat uses rule-based answers.

## 4. Deploy the frontend
Upload the `frontend` folder to any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages).
Voice input needs HTTPS and a browser with speech recognition (Chrome, Edge or Safari).

## Features
- Dark theme (black, gold, emerald) by default, light theme available
- Voice input in Smart Add and Finora AI
- Alert when 80% of the monthly budget is spent before the 15th, with where the money went
- Rest-of-month planner for students on the Budgets page
- Savings goals reject past target dates
