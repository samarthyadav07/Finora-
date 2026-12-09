# Deploy in 4 steps (no code changes needed)
1. Supabase: create project -> SQL Editor -> paste & run `supabase/migrations/001_init.sql`.
   Authentication -> Providers -> Email ON (turn "Confirm email" OFF for quick testing).
2. GitHub: create empty repo, upload everything in this folder (or `git init && git add . && git commit && git push`).
3. Render: New -> Web Service -> pick the repo (it reads `render.yaml`). Set 3 environment variables:
   SUPABASE_URL, SUPABASE_ANON_KEY (Supabase -> Project Settings -> API), GROQ_API_KEY (console.groq.com).
4. After deploy, copy your Render URL into Supabase -> Authentication -> URL Configuration -> Site URL.
Open the Render URL. Done. The AI key never goes in the frontend.
