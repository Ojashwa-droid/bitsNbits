# bitsNbits visual redesign

bitsNbits turns a GATE CSE student's own notes into MCQ and MSQ practice. The initial audience is the owner and a few invited friends using phones and laptops.

## Scope

Change layout, spacing, typography, color usage, component styling and small animations. Preserve features, framework, data, API files, scoring, routing and storage. The frontend is intended for Vercel, with a Spring Boot API later at `/api`.

The requested target stack is React 19, strict TypeScript, Vite, React Router 7, Tailwind, shadcn/ui, TanStack Query for server data, Zustand for UI and quiz state, React Hook Form with Zod, and Motion. No Next.js or Redux. The current package manifest includes React, React Router and Vite. Any migration or added dependency requires separate approval during this UI-only pass.

## Visual direction

- Calm, flat and editorial. Use small recall squares as a progress motif.
- Keep violet `#6B4EF6`, ink `#0F0D17`, paper `#E7E5EE` and red `#DC4126`. Dark tokens include `#14121C`, `#ECEAF4`, `#9B85FF` and `#FF7A61`.
- Use JetBrains Mono for body text, headings, code, buttons, navigation, labels and numbers. Keep the logo and square corners for content surfaces; use the shared rounded button style for actions. The theme switch may be a pill.
- Use a short theme cross-fade with an instant reduced-motion fallback. Keep keyboard controls, visible focus and WCAG AA contrast. Never rely on color alone.
- Give each screen one focal point and primary action. Improve type scale and spacing. Group with space and hairlines. Avoid gradients, glass effects, heavy shadows, nested cards and emoji icons.
- Home introduces the study journey and links to public sample practice. Personal activity and analytics belong on Dashboard.
- Quiz screens should have large readable options and a Submit action within thumb reach on phones. Empty states should explain the next action.

## Screens and behavior to preserve

- `/login` — invite-only Google account selection when configured, with a development-only mock login. Production does not create a session.
- `/` — signed-in home. Signed-out visitors are redirected to `/login` with replace navigation.
- `/home` — public landing page with the study journey, practice context and sample demo entry.
- `/demo` — public, in-memory practice with bundled sample questions; no sign-in or saved progress required.
- `/upload` — file, subject, note type, staged progress, added and dropped counts, daily page limit.
- `/quiz`, `/quiz/session`, `/quiz/results` — setup, session, results, exact-match MSQ scoring, no negative marking, shuffled options graded by original index, keys 1–4 and Enter, exit dialog, save and resume, report question.
- `/progress` — recall map, topic accuracy and current mistakes.
- Preserve subscripts, scrollable code, loading, empty and error states. Keep typed API mocks and SVG charts.

## Review checkpoints

1. Audit every screen and feature. Capture screenshots and list visual weaknesses.
2. Propose tokens, components and Home and Quiz wireframes. Stop for approval before implementation.
3. After approval, work on a new Git branch where available. Start with the shell and theme, then show Home and Quiz. Stop for approval before applying the style elsewhere.
4. After approval, apply the style to Progress, Upload and login. Commit each approved stage where Git is available.
5. Check 360px and 1366px in both themes after each screen. Verify keyboard use, focus, reduced motion and responsive layout.
6. Finish with build, type check and tests for scoring, shuffling, resume and route protection. Report missing or failing checks.

## Allowed skills

`frontend-design`, `anti-ui-slop`, `shadcn-ui`, `radix-ui`, `motion-animations`, `react-router-v7`, `tanstack-query`, `zustand-state`, `react-hook-form-zod`, `react-testing-library`, `web-design-guidelines`. Ask before using any other skill.

Additional user-approved skills are `design-taste-frontend`, `hallmark`, `impeccable` and `clone-website`. Use reference recreation only when explicitly requested and authorized. The current brief and its approval checkpoints govern all design work.
