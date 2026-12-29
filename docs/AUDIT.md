# bitsNbits Website Audit

**Scope:** Existing React application; no application code was changed.
**Evidence labels:** “Browser + code” means the behavior was observed in the browser and corroborated in source. “Code only” means it was identified by source review or static analysis, not reproduced in the browser.

## Executive summary

The app builds successfully and the main routes render, but there are material mismatches between the product description and the current prototype. Most importantly, `/` is an onboarding/marketing page rather than the dashboard described in the README and design brief; the dashboard and Progress screen can show contradictory study history; and upload is a simulated workflow rather than note ingestion. The most useful next step is to settle the intended product behavior, then fix the history inconsistency and align the route and page copy with that behavior.

The visual audit covered login, Home, Dashboard, Upload, Quiz setup, Quiz session, Progress, and the empty Quiz results state. Desktop and mobile layouts were sampled in both themes. Hallmark reported **53 FAIL, 258 REFLEX, and 25 WARN/Finish findings (336 total)**. These are static rule matches, not 336 confirmed user-facing defects; the count and likely false positives are summarized below.

## 1. Real bugs

### RB-1 — Dashboard and Progress disagree about study history

- **Severity:** High (P1)
- **File/line:** [DashboardPage.tsx:59](../src/pages/DashboardPage.tsx#L59), [api/index.ts:262](../src/api/index.ts#L262), [api/index.ts:1270](../src/api/index.ts#L1270), [ProgressPage.tsx:38](../src/pages/ProgressPage.tsx#L38)
- **What a user notices:** Dashboard shows no history and zero mistakes, while Progress shows 71% accuracy (120 of 168 graded) and two mistakes.
- **Evidence:** **Browser + code.** The screens were inspected with the seeded data. Dashboard calls `getPersonalAttempts`, which excludes sample attempts; Progress reads attempts without that exclusion.
- **Suggested fix:** Use the same explicitly chosen dataset on both screens. If seeded attempts are demo-only, label them as sample data and exclude them consistently; if they are intended to demonstrate the product, include them consistently. Add a focused test that compares the history source used by both pages.

### RB-2 — `Layout` ignores its `footerLinks` prop

- **Severity:** Medium (P2)
- **File/line:** [Layout.tsx:12](../src/components/Layout.tsx#L12), [Layout.tsx:67](../src/components/Layout.tsx#L67)
- **What a user notices:** Pages that pass different footer navigation lists still render the same hard-coded set of links.
- **Evidence:** **Code only.** `Layout` accepts `footerLinks`, but its footer renders a fixed list. The browser showed the shared footer; route-specific link behavior was not separately exercised.
- **Suggested fix:** Render the supplied links, or remove the prop and standardize the footer intentionally. Add a component test verifying the chosen contract.

## 2. Claims that do not match what the app does

### CM-1 — The documented dashboard route and the actual `/` page differ

- **Severity:** High (P1)
- **File/line:** [README.md:8](../README.md#L8), [DESIGN_BRIEF.md:14](../DESIGN_BRIEF.md#L14), [App.tsx:17](../src/App.tsx#L17), [App.tsx:25](../src/App.tsx#L25), [HomePage.tsx:58](../src/pages/HomePage.tsx#L58)
- **What a user notices:** Visiting `/` lands on onboarding/marketing content, while the data dashboard is at `/dashboard`.
- **Evidence:** **Browser + code.** Both routes were inspected; route declarations confirm the distinction.
- **Suggested fix:** Decide which page owns `/`. Then align the route, navigation, README, and design brief. If the marketing page is intentional, document it as Home and keep Dashboard clearly linked.

### CM-2 — Upload does not ingest notes or create study material

- **Severity:** High (P1)
- **File/line:** [UploadPage.tsx:229](../src/pages/UploadPage.tsx#L229), [UploadPage.tsx:404](../src/pages/UploadPage.tsx#L404), [UploadPage.tsx:435](../src/pages/UploadPage.tsx#L435)
- **What a user notices:** The upload screen presents an upload action, but the file content is not read and the later processing stages are simulated.
- **Evidence:** **Browser + code.** The screen was inspected; its secondary disclosure says content is not read and processing is simulated. Source confirms the file is not sent through an ingestion pipeline.
- **Suggested fix:** Until ingestion exists, make the demo/simulation status prominent before the primary action and avoid implying that notes or quizzes will be generated from the file. If real ingestion is intended, define the supported formats, processing behavior, privacy notice, and failure states before implementing it.

### CM-3 — Home promises do not match Quiz setup

- **Severity:** Medium (P2)
- **File/line:** [HomePage.tsx:183](../src/pages/HomePage.tsx#L183), [HomePage.tsx:290](../src/pages/HomePage.tsx#L290), [QuizSetupPage.tsx:165](../src/pages/QuizSetupPage.tsx#L165)
- **What a user notices:** Home promotes a 20-question sprint and mentions Physics, while Quiz setup offers at most 12 questions and the inspected setup showed DBMS.
- **Evidence:** **Browser + code.** Home and Quiz setup were inspected; source confirms the advertised count and the configured maximum.
- **Suggested fix:** Either make those capabilities available in setup or change the Home copy to describe the actual choices and subjects.

### CM-4 — Upload’s current constraints are narrower than a general upload flow suggests

- **Severity:** Medium (P2)
- **File/line:** [UploadPage.tsx:25](../src/pages/UploadPage.tsx#L25), [UploadPage.tsx:229](../src/pages/UploadPage.tsx#L229)
- **What a user notices:** The upload flow fixes the note type to `lecture` and caps file size at 20 MB; there is no daily page-limit control.
- **Evidence:** **Code only.** The implementation was inspected; page-limit policy and alternate note types are not exposed by this flow.
- **Suggested fix:** Decide the supported note types and any page quota. Expose those constraints before file selection, or remove claims implying options or limits that do not exist.

## 3. UX and accessibility

### UX-1 — Upload’s primary action is far down the mobile page

- **Severity:** Medium (P2)
- **File/line:** [UploadPage.tsx:404](../src/pages/UploadPage.tsx#L404)
- **What a user notices:** On a 360px-wide viewport, users must scroll through a long upload page before reaching its main action.
- **Evidence:** **Browser + code.** The mobile Upload screen was inspected; its primary action sits below several explanatory and setup sections.
- **Suggested fix:** Shorten the pre-action content or make the upload flow progressive. Keep important limitations visible before upload, but move secondary explanation below the action.

### UX-2 — The quiz timer reaches zero without visibly enforcing a timeout

- **Severity:** Medium (P2; behavior needs a product decision)
- **File/line:** [QuizSessionPage.tsx:142](../src/pages/QuizSessionPage.tsx#L142), [QuizSessionPage.tsx:243](../src/pages/QuizSessionPage.tsx#L243), [QuizSessionPage.tsx:497](../src/pages/QuizSessionPage.tsx#L497)
- **What a user notices:** Source indicates that the timer can stop at zero while the submit path remains available; this may make the countdown feel non-binding.
- **Evidence:** **Code only.** The timeout boundary was not waited out in the browser.
- **Suggested fix:** Decide whether time is advisory or enforced. If enforced, submit/lock the attempt at zero and communicate the outcome accessibly; if advisory, label it as such.

### UX-3 — Progress subject selection is not represented in the URL

- **Severity:** Low (P3)
- **File/line:** [ProgressPage.tsx:38](../src/pages/ProgressPage.tsx#L38), [ProgressPage.tsx:81](../src/pages/ProgressPage.tsx#L81), [ProgressPage.tsx:99](../src/pages/ProgressPage.tsx#L99)
- **What a user notices:** A selected subject filter is lost on refresh and cannot be shared or bookmarked.
- **Evidence:** **Code only.** The filter is local component state.
- **Suggested fix:** If preserving or sharing the selection matters, encode it as a query parameter and restore it from the URL.

### UX-4 — Chart information needs a non-visual equivalent

- **Severity:** Medium (P2)
- **File/line:** [ProgressPage.tsx:280](../src/pages/ProgressPage.tsx#L280)
- **What a user notices:** People using assistive technology may not get the same trend information conveyed by the visual chart.
- **Evidence:** **Code only.** The chart markup was reviewed; a screen-reader pass was not performed.
- **Suggested fix:** Give the chart an informative accessible name and provide an equivalent text summary or data table. Verify the labels and reading order with a screen reader.

### UX-5 — Empty results state leaves a large unused lower-page area

- **Severity:** Low (P3)
- **File/line:** [QuizResultsPage.tsx:303](../src/pages/QuizResultsPage.tsx#L303), [StateViews.tsx:46](../src/components/StateViews.tsx#L46)
- **What a user notices:** The empty state and footer occupy only a small portion of the screen, leaving a large dark area that can make the page feel unfinished.
- **Evidence:** **Browser + code.** The empty results state was rendered and inspected; the empty state uses the shared state-view component.
- **Suggested fix:** Give the empty state a deliberate page-height composition, clearer next action, and appropriately positioned footer rather than stretching the existing empty panel without a content reason.

### UX-6 — Some mutation failures have no clear recovery message

- **Severity:** Medium (P2)
- **File/line:** [ProgressPage.tsx:81](../src/pages/ProgressPage.tsx#L81), [QuizSessionPage.tsx:301](../src/pages/QuizSessionPage.tsx#L301)
- **What a user notices:** If a reset or report/save action fails, the user may get no visible explanation or retry path.
- **Evidence:** **Code only.** Failure paths were source-reviewed; a live backend failure was not available to reproduce.
- **Suggested fix:** Surface an inline, accessible error with a retry or recovery action. Do not silently leave the user uncertain whether the mutation succeeded.

## 4. Design-rule findings

### DR-1 — Design tokens and spacing are not consistently applied

- **Severity:** Medium (Hallmark Floor)
- **File/line:** [app.css:10](../src/styles/app.css#L10), [app.css:755](../src/styles/app.css#L755), [buttons.css:8](../src/styles/buttons.css#L8), [app.css:309](../src/styles/app.css#L309)
- **What a user notices:** Some colors and spacing values can drift from the shared system, making surfaces and components feel less consistent.
- **Evidence:** **Code only.** Hallmark found 16 rule-48 literal color/font matches and extensive rule-24 spacing matches. Its grouped output reports rule 24a x12 plus 319 additional spacing matches, and rule 24b x256.
- **Suggested fix:** Prioritize literals that represent recurring UI colors or spacing and route them through existing tokens. Review repeated spacing patterns in context; do not mechanically replace every optical or component-specific offset.

### DR-2 — Width and motion declarations trigger floor checks

- **Severity:** Low to Medium (Hallmark Floor)
- **File/line:** [app.css:663](../src/styles/app.css#L663), [app.css:7185](../src/styles/app.css#L7185)
- **What a user notices:** `100vw` can cause edge overflow in some scrollbar/layout combinations; animating width can make a control move or resize rather than respond subtly.
- **Evidence:** **Code only for the rule matches; Browser for tested overflow.** Hallmark reported rule 34 x2 and rule 10a x1. Seven routes were measured at 360px with no horizontal overflow; the particular animated control was not manually exercised.
- **Suggested fix:** Prefer the existing centered container or `width: 100%` instead of `100vw`; use an opacity/transform transition instead of width animation where suitable.

### DR-3 — Labels and metadata use Hallmark-disallowed conventions

- **Severity:** Low (Hallmark Floor)
- **File/line:** [app.css:388](../src/styles/app.css#L388), [StateViews.tsx:46](../src/components/StateViews.tsx#L46), [StateViews.tsx:90](../src/components/StateViews.tsx#L90), [QuizResultsPage.tsx:303](../src/pages/QuizResultsPage.tsx#L303), [QuizSessionPage.tsx:628](../src/pages/QuizSessionPage.tsx#L628)
- **What a user notices:** Small tracked uppercase labels, dot-joined metadata, or compact punctuation can make the interface feel more template-like and can reduce readability.
- **Evidence:** **Code only.** Hallmark reported rule 54 x9, 67 x4, 63 x4, and 19 x1.
- **Suggested fix:** Use sentence-case, untracked labels where they improve hierarchy; separate metadata with spacing or clear labels. Preserve meaningful keyboard notation unless it is genuinely unclear.

### DR-4 — Light surface, corner radius, and surface heuristics diverge from the brief

- **Severity:** Medium (design brief conflict)
- **File/line:** [DESIGN_BRIEF.md:14](../DESIGN_BRIEF.md#L14), [DESIGN_BRIEF.md:18](../DESIGN_BRIEF.md#L18), [app.css:10](../src/styles/app.css#L10), [buttons.css:4](../src/styles/buttons.css#L4), [buttons.css:22](../src/styles/buttons.css#L22)
- **What a user notices:** The light background is white rather than the brief’s paper `#E7E5EE`, and buttons use pill-like corners despite the brief’s square-corner preference (except the theme switch).
- **Evidence:** **Browser + code.** The browser inspection sampled both themes; the token and button styles were checked against the brief.
- **Suggested fix:** Align the light background token with the approved paper color and square the buttons/other controls, keeping the theme switch as the documented exception. Confirm the result in both themes.

### DR-5 — Hallmark warning/finish checks require selective review, not blanket fixes

- **Severity:** Informational (WARN/Finish; not all are defects)
- **File/line:** [HomePage.tsx:183](../src/pages/HomePage.tsx#L183), [HomePage.tsx:290](../src/pages/HomePage.tsx#L290), [LoginPage.tsx:146](../src/pages/LoginPage.tsx#L146), [app.css:1930](../src/styles/app.css#L1930)
- **What a user notices:** Depending on the match, users might see a one-sided accent stripe, long login copy, a wide text measure, or a pill-shaped control.
- **Evidence:** **Code only for the static matches;** browser observation is noted in the false-positive discussion below.
- **Suggested fix:** Review the actual element and design brief for each warning. Do not change a control or content solely to silence a heuristic.

## Hallmark counts by rule

The static run reported **53 FAIL, 258 REFLEX, and 25 WARN/Finish findings: 336 total**. These numbers represent rule matches from the static audit, not confirmed defects or 336 distinct UI elements.

| Category | Rule counts | Interpretation |
|---|---|---|
| FAIL | 10a x1; 19 x1; 24a x12 (+319 additional spacing matches); 34 x2; 48 x16; 54 x9; 62 x4; 63 x4; 67 x4 | Motion/width, spacing, literal tokens, labels, hidden/inactive states, and metadata conventions. Rule 24a’s extra matches are especially noisy and should be prioritized by repeated patterns and visual impact. |
| REFLEX | 7b x2; 24b x256 | Foreground/surface color interpretation and spacing scale. These need contextual review; they are not automatically user-visible failures. |
| WARN / Finish | 3 x1; 25 x1; 41 x13; 49 x1; F1 x2; F6 x1; F7 x5; F24 x1 | One-sided accent, text measure, inherited contrast, long clickable label, quote/numeral heuristics, radius, and border/shadow treatment. |

### Likely false positives and brief conflicts

- **Likely false positives:** Rule 7b appears to treat white button text as a surface color; it is a foreground token. Rule 62 flags intentionally inactive/hidden theme-switch icons. Rule 41 may flag surfaces whose text color is inherited; browser text appeared legible, but contrast ratios were not measured. F1 appears to match straight quotes in code/JSX attributes rather than user-facing prose.
- **Static risk, not reproduced:** Rule 34 flags `100vw`, but no horizontal overflow was observed on the seven routes checked at 360px. It remains safer to avoid viewport-width sizing where the container already provides the needed width.
- **Broad spacing counts:** Rule 24a/24b report hundreds of spacing matches. Some are likely legitimate optical or component-specific offsets. Review shared patterns rather than treating every match as a separate defect.
- **Actual brief conflict:** Pill-shaped buttons conflict with the brief’s square-corner preference; the theme switch is the stated exception. The light theme’s white background also differs from the brief’s `#E7E5EE` paper surface.
- **Hallmark preference, not necessarily a product defect:** Its bans on eyebrow labels, tracked uppercase, and some compact metadata are stricter than the project brief. Keep labels only where they aid orientation, and treat any retained style as a conscious exception rather than changing the interface just to satisfy a heuristic.
- **Meaningful notation:** The rule-19 match is an en dash in a keyboard range. The notation is understandable; reword it only if the product copy standard requires it.
- **Other WARN/Finish matches:** The grouped warning counts include rule 3 x1, rule 25 x1, rule 49 x1, F6 x1, F7 x5, and F24 x1. The F7 pill-radius finding is relevant where it concerns ordinary buttons; other flagged radii may be intentional. The remaining warnings need element-level review before any change.

## Recommended order

1. **Set product truth:** Decide whether `/` is Home or Dashboard; whether Upload is explicitly a demo or is expected to ingest files; and what the supported quiz subjects/counts, note types, and page limits are.
2. **Resolve data consistency:** Decide the sample-attempt policy, then make Dashboard and Progress use the same policy and add a focused regression test.
3. **Fix the route/copy contract and shared shell:** Align documentation and navigation with the chosen route; make `Layout` honor its `footerLinks` prop or remove that prop.
4. **Clarify quiz and failure behavior:** Decide timer semantics; provide visible error/retry feedback for mutations and uploads; ensure chart information is accessible without sight.
5. **Apply the design brief:** Align the light surface and corner radii; clean up token and spacing violations selectively. Then review Home and Quiz before extending approved changes to the remaining screens.

## Decisions needed before implementation

1. Should `/` remain the onboarding/marketing Home, or should it open the data Dashboard as the README/design brief currently imply?
2. Is Upload a demonstrative prototype, or should it process real notes? If it is real, which file types, note types, and daily page limit should the UI promise?
3. Should sample attempts appear in user-facing progress, be hidden consistently, or be visibly labeled as demo data?
4. Is the quiz timer advisory, or should reaching zero lock/submit the attempt?
5. Should the Hallmark direction be applied strictly to small labels and metadata, or should useful existing label styles be retained as documented exceptions? The brief’s square buttons and paper-colored light surface are clearer and can be aligned directly.

## What could not be tested

- Hallmark’s automated render tier could not run because `puppeteer-core` was unavailable. The static audit ran; the manual browser inspection is not a substitute for that render tier.
- The completed Quiz results state, the not-invited login state, and several loading/error variants were reviewed only in source or not visually exercised. The empty Quiz results state was rendered.
- No real backend, OAuth provider, file parsing, or live upload processing was available. Upload failure behavior and backend-driven limits could not be validated.
- The quiz timer was not observed through zero. Keyboard shortcuts, screen-reader output, focus order, and reduced-motion behavior were not comprehensively tested with assistive technology or automated checks.
- Contrast ratios were not programmatically measured. Mobile overflow was checked at 360px on the routes listed in the audit summary, not across every viewport and state.
- `npm run build` passed before this documentation-only change. The repository has no automated test script defined in [package.json](../package.json). No app code was changed.
