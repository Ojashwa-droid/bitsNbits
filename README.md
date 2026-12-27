# bitsNbits

React + TypeScript + Vite SPA for GATE CSE recall practice.

## Routes

- `/login` — Mock Google sign-in with invite-only note and not-invited state
- `/` — Home dashboard (`Today x / 20`, 20 filling squares, streak, compact activity grid, 30-day accuracy chart, per-subject accuracy bars, weakest three topics)
- `/upload` — Notes upload and background ingestion demo
- `/quiz` — Quiz setup and unfinished quiz resume banner
- `/quiz/session` — Active quiz session (shuffled options graded by original index, keyboard controls, exit dialog, report question)
- `/quiz/results` — Quiz results, outcome grid, retry wrong answers, review filter
- `/progress` — Topics (weakest first), Mistakes (`Drill these`), and Recall map tabs

## Vercel deployment & `/api` rewrite

Vercel rejects comments or custom keys inside `vercel.json`, so `vercel.json` contains only the SPA fallback rewrite. When connecting a real backend, place your `/api/:path*` rewrite **before** the catch-all SPA rule in `vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://your-backend.example.com/api/:path*"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

## Replacing mock data

All data access and persistence live in `src/api/`. Swap the function bodies inside `src/api/auth.ts` and `src/api/index.ts` with `fetch('/api/...')` calls returning the same TypeScript shapes from `src/types/index.ts`. Components never read or write `localStorage` for app data.
