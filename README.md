# Northwestern Publication Planner

A web-based guided decision tool that walks a Northwestern researcher through
choosing a journal, checking funder public-access compliance, and
understanding/covering publication costs — then produces a saveable,
printable **Publication Planning Summary**.

The tool is a fully client-side branching wizard: one question per screen,
no login, no server, and no personally identifying information collected.
Answers live only in the browser (`sessionStorage`) for the duration of the
session.

**Important:** the planner never recommends a specific journal and never
issues a compliance or legal ruling. All outputs are advisory ("appears to",
"may satisfy") and route users to authoritative resources and to
Northwestern Libraries.

## Running it

It's a static site — any web server works (a server is required because the
app fetches `config/config.json`):

```bash
python3 -m http.server 8000
# then open http://localhost:8000/
```

Or deploy the repository as-is to GitHub Pages, Netlify, or any static host.

## How it works

| Piece | File | Role |
| --- | --- | --- |
| Shell + design system | `index.html`, `css/styles.css` | Fluent-style single-focus screens, Northwestern Purple accent, print stylesheet |
| Content + rules | `config/config.json` | Every prompt, option, resource link, hint, and the compliance/cost rule tables |
| Config validation | `js/validate.js` | Malformed config fails loudly at load, not mid-flow |
| Session state | `js/state.js` | In-memory session mirrored to `sessionStorage` |
| Flow router | `js/flow.js` | Config-driven step routing, deep-link guard, progress estimate |
| Rules engine | `js/engine.js` | Declarative condition matching for Modules E (compliance) and F3 (costs) |
| Summary | `js/summary.js` | Builds the summary (only sections with data) + plain-text export |
| Renderer | `js/render.js`, `js/app.js` | DOM rendering, a11y (focus management, live announcements), hash routing |

### The flow

Three entry points from the start screen:

1. **Choose a journal** → discovery resources (A) → journal policy review (D)
   → optional compliance (C→E) and/or cost (F) add-ons → summary (G)
2. **Funder public-access compliance** → funding (C) → policy review (D) →
   compliance pathway (E) → summary (G)
3. **Publication costs** → policy review (D) → NU agreement + costs (F) →
   summary (G)

## Maintaining content (library staff)

All user-visible wording, options, resource links, "where to find this"
hints, and the rule tables live in `config/config.json` — no code changes
needed. After editing, reload the app: if the config is malformed the app
shows a loud error screen listing exactly what's wrong.

- **Strings and labels:** `strings` (chrome/UI), `labels` (enum value →
  human wording used in the summary).
- **Steps:** `steps.<id>` — prompts, helper text, hints, options. Option
  `set` values flip routing flags; `next` controls transitions.
- **Rules:** `rules.compliance` and `rules.cost` — each rule is a condition
  over the session plus output keys; output wording lives in `outputs`.
  Lower `priority` displays first.
- **Links:** several Northwestern URLs are placeholders pointing at
  library.northwestern.edu — replace them with the exact pages the library
  prefers (Publishing Agreement lookup, Ask a Librarian, research guides).

The rule tables shipped here are a starting scaffold; the library's
scholarly-communications team owns the authoritative mapping.

## Development

Logic modules are unit-tested with Node's built-in test runner:

```bash
node --test tests/
```

No dependencies, no build step. Analytics are intentionally omitted in v1
(privacy default).
