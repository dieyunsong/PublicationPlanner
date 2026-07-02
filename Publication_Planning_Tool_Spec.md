# Northwestern Publication Planning Tool — Build Spec

A web-based guided decision tool that walks a researcher through choosing a journal, checking funder public-access compliance, and understanding/covering publication costs, then produces a saveable summary. Adapted from the *DecisionTree_Models_v2* workflow document. Visual and interaction language modeled on the Microsoft ATP "Safe Links" interstitial (Fluent design: Segoe UI, calm centered single-focus screens, neutral palette, subtle-shadow buttons).

---

## 1. Summary

The tool is a **client-side branching wizard**. A researcher picks one of three goals ("entry points"), answers a short series of one-question-per-screen steps, and receives a customized, printable **Publication Planning Summary**. The tool never *recommends* a specific journal and never issues a binding compliance or legal ruling — it routes users to authoritative resources and to the library, and surfaces likely pathways based on what the user reports.

**Primary users:** Northwestern researchers and faculty (and library staff assisting them).

**Core value:** Turns a scattered set of policy pages, funder rules, and cost lookups into a single guided path with a concrete, personalized next-steps summary.

---

## 2. Goals and non-goals

**Goals**
- Guide a user from a goal to a personalized summary in the fewest coherent steps.
- Present exactly one decision at a time (mirroring the reference page's single-focus screen).
- Externalize all content and routing into config so library staff can update prompts, options, resources, and rules without code changes.
- Produce a summary the user can print or save (PDF/print), with clear next steps and links.
- Be fully client-side and collect no personally identifying information by default.

**Non-goals**
- Does **not** recommend a specific journal (Module A explicitly only routes to discovery tools).
- Does **not** make a definitive/legal compliance determination — outputs are phrased as "appears to," "may satisfy," "confirm with the library."
- Does **not** store user answers on a server or require login (v1).
- Does **not** integrate live with publisher APIs, Northwestern agreement databases, or funder policy feeds in v1 (these are manual-lookup steps with links; see Open Questions for a v2 path).

---

## 3. Design and UX direction

Translate the Safe Links aesthetic into a multi-step wizard. The reference is a single calm, centered screen; the tool keeps that calm single-focus feeling on every step.

**Design tokens (extracted from the reference, adapted):**

| Token | Value | Notes |
| --- | --- | --- |
| Font stack | `"Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif` | Direct from reference |
| Base sizing | root `font-size: 62.5%` so `1rem = 10px`; body `1.4rem` (14px) | Direct from reference |
| Heading/prompt | 24px, line-height 32px, weight 600 | Reference `#atp-message` |
| Button | height 32px, border `1px solid #E1DFDD`, shadow `0 2px 4px rgba(0,0,0,.1)`, radius 2px, weight 600, padding `5px 20px 7px` | Reference `.atp-button` |
| Button focus/active | remove shadow, `outline: 0` (add a visible focus ring for a11y — see §11) | |
| Neutral palette | border `#E1DFDD`, muted text `#666`, background white | Reference |
| Primary accent | Northwestern Purple `#4E2A84` (confirm exact brand hex with NU brand team) | New — for progress, primary CTA, selected state |
| Links | no underline default; underline on hover/active/focus | Reference |
| Layout | flex column, centered vertically + horizontally, `text-align: center`, content max-width ~640px | Reference `.atp-content` |
| Motion | subtle only (the reference uses a gentle animated ellipsis); keep transitions ≤200ms | |

**Screen anatomy (every step)**
- Slim top bar: tool name left, a thin step/progress indicator (e.g., "Step 3 of 6" or a segmented bar in purple).
- Centered content column (~640px max): the single prompt (24px/600), optional one-line helper text and a "Where to find this" hint, then the answer control.
- Answer controls rendered as **large tappable option buttons** (Fluent style) for single-select; checkbox cards for multi-select; a labeled input for free text.
- Footer nav: **Back** (ghost) and **Continue** (primary purple). Continue disabled until a valid selection exists.
- Persistent, unobtrusive "Start over" and "Save/Print summary" affordances.

**Tone:** plain, reassuring, non-jargony. Match the reference's quiet confidence. No dense paragraphs mid-flow.

---

## 4. Information architecture

Seven modules (screens or short screen-groups) plus a start screen and the summary.

| Module | Role | Type |
| --- | --- | --- |
| Start | Pick one of three entry points | Router |
| A — Journal Discovery Resources | Surface external discovery tools; ask if a journal was found | Resource + branch |
| B — Journal Selection Considerations | Route to resources or modules by topic | Router |
| C — Research Funding | Capture funding status and funder | Data capture |
| D — Journal & Publisher Policy Review (D1–D6) | Capture journal/publisher policy facts | Data capture (6 sub-steps) |
| E — Compliance Pathway | Evaluate captured facts → compliance guidance | Rules engine (no input) |
| F — Publication Costs & Cost-Saving (F1–F3) | NU agreement lookup + cost guidance | Data capture + rules engine |
| G — Publication Planning Summary | Personalized, saveable summary | Output |

**Entry-point routing**

- **Entry 1 — "Choose a journal for my manuscript":**
  `A` → *Have you identified a journal?*
  - Yes → `D` → optional `E` and/or `F` → `G`
  - No / need guidance → `B` → external resources and/or `C`, `D`, `E`, `F` as appropriate → `G`
- **Entry 2 — "Can I comply with my funder's public-access policy?":**
  `C` → `D` → `E` → `G`
- **Entry 3 — "What does it cost, and how do I minimize/cover it?":**
  `D` → `F` → `G`

Because Modules B, E, and F can be reached optionally, the summary (G) always renders only the sections for which data exists.

---

## 5. Module specifications

Each spec lists: prompt, control type, options, and transition. All strings live in config (§8).

### Start
- **Prompt:** "What would you like help with today?"
- **Control:** three large single-select cards.
- **Options / route:**
  1. Choose a journal for my manuscript → `A`
  2. Can I publish in my chosen journal and still comply with my funder's public-access policy? → `C`
  3. What does it cost to publish, and are there options to minimize or cover costs? → `D`

### Module A — Journal Discovery Resources
- **Purpose:** Help users identify candidate journals via existing tools. Does not recommend journals.
- **Prompt:** "How would you like to identify potential journals?"
- **Options (single-select, each reveals a curated resource list):**
  - Find journals using my manuscript title or abstract
  - Browse journals in my subject area
  - Compare journals I'm already considering
- **Resource list (links, configurable):** JANE, Elsevier Journal Finder, Springer Journal Suggester, Wiley Journal Finder, subject-specific finders, Northwestern journal-selection guidance.
- **Transition prompt:** "Have you identified one or more journals?"
  - Yes → `D`
  - No / need more guidance → `B`
- **Captured:** none (optional analytics only).

### Module B — Journal Selection Considerations
- **Purpose:** Route by the user's concern.
- **Prompt:** "What would you like help with?"
- **Options → response/route:**
  | Selection | Action |
  | --- | --- |
  | Journal quality and impact | Links: Journal Citation Reports, SCImago Journal Rank, metrics guidance |
  | Journal reputation | Links: Think. Check. Submit., Retraction Watch, evaluation guidance |
  | Public-access compliance | Launch `C` |
  | Publication costs | Launch `D` → `F` |
  | Northwestern publishing agreements | Launch `D` → `F` |
  | Sharing accepted manuscripts | Launch `C` → `D` → `E` |
- **Captured:** optional topic selection.
- **Transition:** once a journal is identified → `D`.

### Module C — Research Funding
- **Purpose:** Determine whether a funder public-access requirement applies.
- **Q1:** "Was this work supported by research funding?" → Yes / No / Not sure
- **Q2 (if Yes):** "Who funded the work?" → NIH / NSF / Other U.S. federal agency / Foundation or charity / Industry / Multiple funders / Other / Not sure
- **Captured:** funding status, funder type/name, multiple funders flag.
- **Transition:** → `D`.

### Module D — Journal & Publisher Policy Review
Six sub-steps; each includes a "Where to find this information" hint (configurable list of section names to look for on publisher sites). Captures: journal title, optional ISSN, publisher, publishing model, and D2–D6 policy responses.

- **D1 — Basic Journal Information**
  - Inputs: Publisher name (free text); Publishing model (single-select): Subscription / Hybrid / Fully Open Access / Not sure. Journal title + optional ISSN captured here too.
- **D2 — Publication Charges** — single-select: No publication charge / APC required only for OA / APC required for publication / Publication charges vary / Couldn't determine.
- **D3 — Accepted Author Manuscript (AAM) Sharing** — single-select: Immediate sharing permitted / Immediate sharing permitted under conditions / Sharing permitted only after embargo / Sharing requires OA option or APC / Sharing not permitted / Couldn't determine.
- **D4 — Embargo** — single-select: No embargo / No embargo for federally funded research / 6-month / 12-month / 12-month for subscription articles or no APC / Varies by funding source or repository / Other (free text) / Couldn't determine.
- **D5 — Repository Permissions** — **multi-select**: Institutional repository / Subject repository / Funder-designated repository / Personal website / Other (free text) / Couldn't determine.
- **D6 — Publisher Deposit Practices** — single-select: Publisher deposits into PMC / Publisher deposits into another repository / Author responsible for deposit / Depends on funding source or publication type / Couldn't determine.
- **Transition:** compliance question → `E`; cost question → `F`; general journal-selection → `G`.

### Module E — Compliance Pathway (rules engine, no user input)
- **Inputs used:** funder policy (from C), publishing model, AAM sharing (D3), embargo (D4), repository permissions (D5), publisher deposit practices (D6).
- **Possible outputs (surface one or more, always hedged):** publisher deposit appears to satisfy the requirement; author deposit required; deposit through NIHMS; deposit in PMC; immediate AAM sharing may satisfy the requirement; additional author action required; policies may not support a straightforward pathway; contact the library to discuss options.
- **Transition:** → `G`.
- See §7 for evaluation logic.

### Module F — Publication Costs & Cost-Saving Opportunities
- **Inputs used:** journal title, publisher, publishing model, D2 charges, D3 sharing.
- **F1 — NU Agreement Lookup** — instruction + link to the Northwestern Publishing Agreement lookup; single-select: Included in a NU agreement / Not included / Couldn't determine.
- **F2 — If Included** — coverage (single-select): APC fully covered / partially covered / depends on article type / depends on corresponding-author eligibility / other conditions / couldn't determine. Corresponding-author requirement (single-select): NU corresponding author required / other eligibility listed / none mentioned / couldn't determine.
- **F3 — Publication Cost Summary** (rules engine) — outputs may include: APC applies; no APC identified; charges vary; journal appears covered by a NU agreement; corresponding-author requirements apply; APC may be fully/partially covered; no institutional cost-saving option identified; a no-APC public-access pathway may be available via AAM sharing; confirm eligibility before agreeing to charges; contact the library before paying an invoice.
- **Transition:** → `G`.

### Module G — Publication Planning Summary
- **Purpose:** Customized, saveable/printable summary. Renders only sections with data.
- **Sections:**
  - **Your Journal** — title, publisher, publishing model.
  - **Your Funder** — funding status, funder/public-access policy (if applicable).
  - **Compliance Summary** — recommended pathway, deposit responsibility, repository guidance, AAM sharing guidance, embargo concerns, actions needing confirmation.
  - **Publication Cost Summary** — charges, NU agreement status, coverage/eligibility notes, cost-saving opportunities, whether library follow-up is recommended before payment.
  - **Recommended Next Steps** — e.g., confirm current author guidelines; save a copy of the AAM; confirm PMC deposit responsibility; check NU agreement eligibility before an APC; contact the library if language is unclear.
  - **Helpful Resources** — journal homepage, publisher policy page, NU Publishing Agreement tool, funder public-access guidance, repository instructions, library contact.
- **Actions:** Print / Save as PDF (browser print stylesheet), Copy to clipboard, Start over.

---

## 6. State model

A single in-memory `session` object drives routing, the rules engines, and the summary. Nothing is persisted server-side.

```
session = {
  entryPoint: 1 | 2 | 3 | null,
  path: [moduleId, ...],            // visited, for Back
  funding: {
    supported: 'yes' | 'no' | 'not_sure' | null,
    funder: 'nih' | 'nsf' | 'other_federal' | 'foundation' |
            'industry' | 'multiple' | 'other' | 'not_sure' | null
  },
  journal: {
    title: string, issn: string|null, publisher: string,
    model: 'subscription' | 'hybrid' | 'oa' | 'not_sure' | null
  },
  policy: {
    charges: enum|null,             // D2
    aamSharing: enum|null,          // D3
    embargo: enum|null,             // D4
    embargoOther: string|null,
    repositories: enum[],           // D5 (multi)
    publisherDeposit: enum|null     // D6
  },
  agreement: {
    included: 'yes'|'no'|'unsure'|null,      // F1
    coverage: enum|null,                      // F2
    correspondingAuthor: enum|null            // F2
  },
  derived: {                        // computed by E and F3, never user-entered
    complianceOutputs: string[],
    costOutputs: string[]
  }
}
```

Enum keys map to human-readable labels in config so wording can change without touching logic.

---

## 7. Evaluation logic (Modules E and F3)

Implement as a small, declarative **rules table** in config, not hard-coded `if` branches, so the library can tune it. Each rule = a condition over `session` + an output key. All matching outputs surface (deduplicated, ordered by a priority field). Rules are advisory; every output is phrased conditionally.

**Illustrative compliance rules (E)** — final logic to be confirmed with the library:
- `funder ∈ {nih}` AND `publisherDeposit = deposits_pmc` → "Publisher deposit appears to satisfy the requirement" + "Deposit in PMC."
- `funder ∈ {nih, other_federal}` AND `publisherDeposit = author_responsible` → "Author deposit is required" + "Deposit through NIHMS / PMC."
- `aamSharing = immediate_permitted` AND funder requires public access → "Immediate sharing of the AAM may satisfy the requirement."
- `aamSharing ∈ {after_embargo, not_permitted}` AND funder requires zero-embargo → "The journal's policies may not support a straightforward compliance pathway" + "Contact the library."
- any `*couldn't determine*` on a decisive field → "Additional author action is required" + "Contact the library to discuss options."

**Illustrative cost rules (F3):**
- `agreement.included = yes` AND `coverage = fully_covered` → "APC may be fully covered" + "Confirm eligibility before agreeing to charges."
- `coverage` depends on corresponding author AND `correspondingAuthor = nu_required` → "Corresponding-author requirements apply."
- `charges ∈ {apc_required, apc_oa_only}` AND `agreement.included = no` AND `aamSharing ∈ {immediate_permitted, immediate_conditions}` → "A no-APC public-access pathway may be available through accepted-manuscript sharing."
- any APC present → always append "Contact the library before paying an invoice."

> The rule sets above are a starting scaffold drawn from the document's listed outputs; the library owns the authoritative mapping. Build the engine to be data-driven so these can be edited safely.

---

## 8. Content and configuration

All prompts, helper text, option labels, resource links, "where to find this" hints, and the E/F rule tables live in a single versioned **config file (JSON)**, loaded at runtime. This lets non-developers (library staff) maintain the tool. Structure:

```
config = {
  strings: { ... },        // every user-visible label, keyed
  entryPoints: [ ... ],
  modules: { A: {...}, B: {...}, ... },
  resources: { discovery: [...], quality: [...], reputation: [...] },
  rules: { compliance: [...], cost: [...] }
}
```

Ship a JSON schema + a lightweight validation step so a malformed config fails loudly at load rather than mid-flow.

---

## 9. Technical architecture

- **Client-only SPA.** Given the reference is a static page and v1 stores no data server-side, build as a static site: one HTML shell + CSS + a small amount of vanilla JS or a light framework (e.g., Preact/Svelte). No backend required for v1.
- **Routing:** internal step router driven by `session` + config; hash routes (`#/module/D2`) so Back/refresh behave and steps are linkable for support.
- **Persistence:** in-memory only during a session; optional "resume" via URL-encoded state or `sessionStorage` (flag it clearly, still no server). No cookies beyond what analytics requires.
- **Summary export:** print stylesheet for Print/Save-as-PDF; "Copy to clipboard" as plain text/markdown.
- **Hosting:** static hosting (matches the reference's CDN-served static model). Add a strict Content-Security-Policy like the reference (`default-src 'none'` with narrowly allowed sources).
- **Browser support:** evergreen Chrome/Edge/Firefox/Safari + mobile; responsive down to ~360px (options stack full-width).

---

## 10. Analytics (optional, privacy-preserving)

- Track only: entry point chosen, module completions, drop-off step, summary generated, resource-link clicks. No answer contents, no free-text, no PII.
- Make analytics opt-out-able and disabled if it can't load; never block the flow on it.

---

## 11. Accessibility

- Match/extend the reference's a11y intent: `role="main"`, focusable message region, semantic buttons.
- Add a **visible focus ring** (the reference removes outline on focus — do not replicate that; keep a purple focus ring meeting 3:1 contrast).
- Full keyboard operability: options reachable/selectable by keyboard; Enter advances when valid; Back is a real button.
- Each step sets focus to the prompt heading and announces step changes via an `aria-live="polite"` region.
- Option groups use proper `radiogroup`/`group` roles and labels; multi-select uses checkboxes.
- Color is never the only signal for selected/valid state (add a check icon/border).
- Target WCAG 2.1 AA; verify purple `#4E2A84` on white meets contrast for text and focus.

---

## 12. Milestones

1. **M1 — Skeleton + design system:** static shell, tokens/CSS from §3, reusable step/option/nav components, print stylesheet stub.
2. **M2 — Config-driven flow (happy paths):** Start + Modules A, C, D1–D6, G rendering from config; all three entry-point routes wired; `session` model.
3. **M3 — Rules engines:** Modules E and F (F1–F3) with the data-driven rule tables and hedged outputs; G renders derived sections.
4. **M4 — Router + Module B + branching edge cases:** optional routes, Back/refresh/deep-link, "Start over."
5. **M5 — Export, a11y, analytics, polish:** Print/PDF/Copy, WCAG AA pass, optional analytics, responsive QA, CSP.
6. **M6 — Content load + library review:** library fills real strings/links/rules in config; UAT with a few researchers; sign-off.

---

## 13. Open questions and assumptions

- **Authoritative rules:** who owns and signs off the E/F rule mappings (assumed: McCormick/NU Libraries scholarly-communications team)? The scaffolded rules in §7 are placeholders.
- **Northwestern branding:** confirm exact NU Purple hex and any required logo/wordmark, footer, and accessibility statement.
- **Live lookups (v2):** should F1 (NU agreement) or funder-policy checks ever be automated via an API/data feed rather than manual lookup? v1 assumes manual with links.
- **Save/resume:** is any persistence beyond a single session wanted? v1 assumes none (privacy default).
- **Multiple funders:** the document allows "Multiple funders" — confirm whether Module C should loop to capture each funder's policy separately, or treat as "contact the library."
- **Scope of Module A resources / Module B links:** confirm the exact tool list and any Northwestern-specific pages to link.
- **Governance:** cadence for updating config (funder policies change), and who has edit rights.

---

*Source: DecisionTree_Models_v2 workflow document. Design/UX modeled on the Microsoft ATP "Safe Links" interstitial (Fluent design language).*
