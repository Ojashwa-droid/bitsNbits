# bitsNbits frontend

Read `DESIGN_BRIEF.md` before redesign work. This is a UI-only redesign of the existing React application. Stop at the approval checkpoints in the brief.

## Project skills

The shared Codex and Antigravity skills are in `.agents/skills/`. Use only the skills requested in the brief.

- Design — `frontend-design`, `anti-ui-slop`
- Components — `shadcn-ui`, `radix-ui`
- Motion — `motion-animations`
- Routing and data — `react-router-v7`, `tanstack-query`, `zustand-state`, `react-hook-form-zod`
- Quality — `react-testing-library`, `web-design-guidelines`
- Additional design options — `design-taste-frontend`, `hallmark`, `impeccable`
- Dashboard design — `dashboard-design` for question-first analytics, KPI hierarchy, filters, data states and responsive dashboard density
- Reference recreation — `clone-website`

Use the additional design skills when relevant to the requested direction. The brief's palette, typography, scope and approval checkpoints take precedence. Use `clone-website` only for an explicitly requested reference the user owns or has permission to recreate. Do not clone a site as part of the current redesign by default.

The Zustand skill is named `zustand-state` locally. Skill availability does not authorize adding libraries or migrating state. Use the existing implementation and ask before introducing dependencies.

## Boundaries

- Preserve routing, data, API files, scoring, storage and behavior. Never call an AI API from the frontend.
- Keep React, TypeScript and Vite. The requested target stack is recorded in the brief. Several packages are absent from the current project, so do not introduce them during the UI-only pass without approval.
- Keep the existing theme reveal, keyboard behavior and accessibility features.
- Start with the audit and design proposal. Wait for approval before implementation. Show Home and Quiz for review before applying the style to other screens.
- Verify builds and report failures honestly. Work on a new branch and commit each approved stage when a Git repository is available.
