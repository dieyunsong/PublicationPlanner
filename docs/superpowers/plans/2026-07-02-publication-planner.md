# Northwestern Publication Planning Tool — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fully client-side, config-driven branching wizard that guides Northwestern researchers from one of three publication goals to a personalized, printable Publication Planning Summary.

**Architecture:** Static site (no build step): one HTML shell, one CSS file with Fluent/Safe-Links design tokens + print stylesheet, and small ES modules (state, config validation, rules engine, flow router, renderer). All content, options, resources, and E/F3 rules live in `config/config.json`. Pure-logic modules (validate, engine, flow, summary-model) are unit-tested with `node --test`; DOM rendering is verified manually in the browser.

**Tech Stack:** Vanilla JS (ES modules), HTML, CSS. Node 20 built-in test runner for logic tests. No dependencies, no bundler.

## Global Constraints

- Client-side only; no server, no login, no PII collected; session state in memory + `sessionStorage` (clearly flagged), nothing persisted server-side (spec §2, §9).
- Never recommend a specific journal; never issue definitive compliance rulings — all rule outputs hedged ("appears to", "may satisfy", "confirm with the library") (spec §2, §7).
- One decision per screen; centered column max-width 640px; Segoe UI stack; root `font-size: 62.5%`, body `1.4rem`; prompt 24px/32px weight 600; buttons 32px min-height, border `#E1DFDD`, shadow `0 2px 4px rgba(0,0,0,.1)`, radius 2px (spec §3).
- Accent: Northwestern Purple `#4E2A84` for progress, primary CTA, selected state. Visible purple focus ring (do NOT remove outlines) (spec §3, §11).
- All user-visible strings, options, resources, hints, and rules in `config/config.json`; enum keys map to labels in config; malformed config fails loudly at load (spec §8).
- Hash routing `#/step/<id>`; Back/refresh/deep-link behave; "Start over" and "Save/Print" persistent affordances (spec §3, §9).
- WCAG 2.1 AA intent: focus management to prompt heading on step change, `aria-live="polite"` step announcements, radiogroup/group semantics, selection never signaled by color alone (spec §11).
- Responsive down to ~360px; options stack full width (spec §9).

## File Structure

```
index.html            — shell: top bar, live region, #app mount, footer
css/styles.css        — tokens, components, responsive, @media print
config/config.json    — strings, entryPoints, steps, resources, rules
js/app.js             — boot: load+validate config, restore session, hash router, wire renderer
js/state.js           — session factory, get/set by dot-path, sessionStorage persistence
js/validate.js        — config structural validation (fail loudly)
js/flow.js            — step lookup + nextStepId(session, config, stepId); progress calc
js/engine.js          — declarative rules evaluation for E and F3
js/summary.js         — builds summary view-model (sections only where data exists) + plain-text export
js/render.js          — DOM rendering of step types, options, nav, summary; a11y behavior
tests/validate.test.mjs
tests/flow.test.mjs
tests/engine.test.mjs
tests/summary.test.mjs
README.md
```

## Flow model (locks in routing decisions)

Steps are config entries: `{ id, module, type: 'single'|'multi'|'form'|'resources'|'computed'|'summary', prompt, help?, hint?, options?, field?, next }`. `next` is a step id, or `{ byValue: {value: stepId} }`, or `{ byFn: name }` for the few session-dependent branches implemented as named functions in `flow.js`.

- **Entry 1:** `start` → `A1` (discovery method → resources) → `A2` ("identified a journal?") — yes → `D1`; no → `B`. After `D6` on entry 1 (or via B quality/reputation topics): `addons` step ("Would you also like to…?" multi: check funder compliance / understand costs / neither) → splices `C1…E` and/or `F1…F3` before `G`.
- **Entry 2:** `start` → `C1` → (`C2` if funded=yes) → `D1…D6` → `E` → `G`.
- **Entry 3:** `start` → `D1…D6` → `F1` → (`F2` if included=yes) → `F3` → `G`.
- **B topics:** quality/reputation → resources then `A2`-style "identified?" → `D1`; compliance & sharing-AAM → `C1` (plan: compliance/sharing set plan flags so post-D goes to `E`); costs & NU agreements → `D1` with cost flag → `F1`.
- Session carries `plan: { compliance: bool, cost: bool }` set by entry point / B topic / addons; `flow.js` uses it after `D6` and after `E` to decide `E` / `F1` / `G`.

Back = `session.path` stack pop. Deep link to a step whose prerequisites are missing → redirect to `start`.

## Session shape (spec §6 verbatim plus routing fields)

As spec §6, plus `plan: {compliance, cost}` and `current: stepId`. `derived.complianceOutputs` / `derived.costOutputs` recomputed by `engine.js` whenever E or F3 renders — never stored stale.

---

### Task 1: Repo scaffold + design system shell

**Files:** Create `index.html`, `css/styles.css`, `.gitignore`, `README.md` (stub). `git init`, first commit.

**Interfaces produced:** CSS classes used by renderer: `.topbar`, `.progress`, `.content`, `.prompt`, `.help`, `.hint`, `.option-btn`, `.option-btn.selected`, `.option-card`, `.checkbox-card`, `.text-input`, `.nav`, `.btn-primary`, `.btn-ghost`, `.link-list`, `.summary-section`, `.sr-only`; `#app` mount; `#live` polite region; print styles hide chrome and show `.summary` only.

- [ ] Step 1: `git init`, create `.gitignore` (`node_modules/`, `.DS_Store`).
- [ ] Step 2: Write `index.html` shell (topbar with tool name + step indicator slot, `main role="main"` with `#app`, `aria-live="polite"` region, footer with Start over / Save-Print links, `<script type="module" src="js/app.js">`).
- [ ] Step 3: Write `css/styles.css` with all §3 tokens, component classes above, focus ring `outline: 2px solid #4E2A84; outline-offset: 2px`, responsive stack under 480px, `@media print` rules.
- [ ] Step 4: Open in browser to sanity-check shell renders. Commit: `feat: static shell and design system`.

### Task 2: Config + validation (TDD)

**Files:** Create `config/config.json`, `js/validate.js`, `tests/validate.test.mjs`.

**Interfaces produced:** `validateConfig(config) -> string[]` (array of error messages, empty = valid). Config top-level keys: `strings`, `entryPoints`, `steps` (object keyed by step id), `resources`, `rules: {compliance: Rule[], cost: Rule[]}`, `labels` (enum value → human label maps per field). Rule shape: `{ id, priority, when: Cond, outputs: string[] }` where `Cond = { all?: Cond[], any?: Cond[], field?, in?: string[], includesAny?: string[] }`.

- [ ] Step 1: Write failing tests: valid config → `[]`; missing `steps` → error mentions `steps`; step whose `next` references unknown id → error; option `route` to unknown step → error; rule referencing unknown output string key → error.
- [ ] Step 2: `node --test tests/validate.test.mjs` → FAIL (module missing).
- [ ] Step 3: Implement `validate.js`; author full `config.json` content: all Start/A/B/C/D1–D6/E/F1–F3/addons/G steps with prompts, helper text, "Where to find this" hints, option enums exactly per spec §5; resources (JANE, Elsevier/Springer/Wiley finders, JCR, SCImago, Think. Check. Submit., Retraction Watch, NU agreement lookup, library contact); §7 scaffold rules for compliance and cost with hedged output strings.
- [ ] Step 4: Tests pass. Commit: `feat: config schema, content, and validation`.

### Task 3: State module (TDD)

**Files:** Create `js/state.js`, `tests/state.test.mjs` (folded into flow tests where trivial).

**Interfaces produced:** `newSession() -> session` (spec §6 shape + `plan`, `current`); `setValue(session, 'policy.aamSharing', v)`; `getValue(session, path)`; `save(session)` / `load()` using `sessionStorage` key `pubplanner.session` (guarded try/catch so storage failure never blocks flow); `reset()`.

- [ ] Step 1: Failing tests for `newSession` shape, dot-path get/set, reset.
- [ ] Step 2: Verify fail → implement → pass (`node --test`).
- [ ] Step 3: Commit: `feat: session state model`.

### Task 4: Rules engine (TDD)

**Files:** Create `js/engine.js`, `tests/engine.test.mjs`.

**Interfaces produced:** `evaluate(rules, session) -> string[]` — output keys of all matching rules, deduped, ordered by ascending `priority`. Condition semantics: `field`+`in` matches scalar membership; `field`+`includesAny` matches array intersection (for D5 multi-select); `all`/`any` compose.

- [ ] Step 1: Failing tests covering: NIH + publisher-deposits-PMC → satisfies+PMC outputs; NIH + author_responsible → author-deposit+NIHMS; couldn't-determine on decisive field → contact-library output; dedupe + priority ordering; cost rules: fully covered, no-APC AAM pathway, "contact library before paying" appended when any APC.
- [ ] Step 2: Verify fail → implement (~40 lines) → pass.
- [ ] Step 3: Commit: `feat: declarative rules engine for compliance and cost`.

### Task 5: Flow router (TDD)

**Files:** Create `js/flow.js`, `tests/flow.test.mjs`.

**Interfaces produced:** `nextStepId(config, session) -> stepId` (uses `session.current` + answers + `plan` flags); `canEnter(config, session, stepId) -> bool` (prerequisite guard for deep links); `progress(config, session) -> {index, total}` (estimated remaining path length for "Step x of y"); `goBack(session) -> stepId|null`.

- [ ] Step 1: Failing tests: all three entry-point happy paths end at `G`; C1=no skips C2; F1=not-included skips F2 (still hits F3); A2=no routes to B; addons selections splice C/E and F sequences; deep-link guard rejects `E` on fresh session.
- [ ] Step 2: Verify fail → implement → pass.
- [ ] Step 3: Commit: `feat: config-driven flow router with branching`.

### Task 6: Summary view-model (TDD)

**Files:** Create `js/summary.js`, `tests/summary.test.mjs`.

**Interfaces produced:** `buildSummary(config, session) -> {sections: [{title, items:[{label?, value}]}], nextSteps: string[], resources: [{label, url}]}` — only sections with data; labels resolved via `config.labels`; `toPlainText(summaryModel) -> string` for clipboard.

- [ ] Step 1: Failing tests: entry-3 session (no funding data) omits Funder & Compliance sections; full session renders all six §5-G sections; enum values render as human labels; plain-text export contains journal title and next steps.
- [ ] Step 2: Verify fail → implement → pass.
- [ ] Step 3: Commit: `feat: summary view-model and text export`.

### Task 7: Renderer + app wiring (manual browser verification)

**Files:** Create `js/render.js`, `js/app.js`.

**Interfaces consumed:** everything above. Renders step types: single-select (radiogroup of option buttons, check icon on selected), multi (checkbox cards), form (labeled inputs for D1), resources (link list + continue), computed (runs `evaluate`, renders hedged outputs), summary (renders `buildSummary` + Print / Copy / Start over buttons). Continue disabled until valid; Enter advances; focus moves to prompt heading on step change; `#live` announces "Step x of y: <prompt>"; hash router `#/step/<id>` with `canEnter` guard; config load failure renders a loud error screen.

- [ ] Step 1: Implement `render.js` + `app.js`.
- [ ] Step 2: Serve locally (`python3 -m http.server`) and walk all three entry points end-to-end; test Back, refresh mid-flow, deep link, Start over, keyboard-only pass, 360px viewport.
- [ ] Step 3: Fix issues found; run full `node --test tests/` again. Commit: `feat: wizard renderer and app bootstrap`.

### Task 8: Docs, polish, push

**Files:** Modify `README.md` (what it is, how to run, how library staff edit `config.json`, disclaimer that outputs are advisory); final QA.

- [ ] Step 1: Write README; verify print stylesheet via browser print preview; copy-to-clipboard works.
- [ ] Step 2: `node --test tests/` all pass. Commit: `docs: README and polish`.
- [ ] Step 3: `git remote add origin https://github.com/dieyunsong/PublicationPlanner.git && git push -u origin main`.

## Self-review notes

- Spec coverage: §3 tokens (T1), §4/§5 modules+routing (T2/T5/T7), §6 state (T3), §7 engines (T4), §8 config+validation (T2), §9 architecture/hash routes/persistence (T3/T7), §10 analytics — spec marks optional; omitted in v1 (privacy default), noted in README; §11 a11y (T1/T7), §12 milestones map to tasks. CSP: add `<meta http-equiv="Content-Security-Policy">` in T1.
- Entry-1 "optional E and/or F" ambiguity resolved via explicit `addons` step (documented above).
