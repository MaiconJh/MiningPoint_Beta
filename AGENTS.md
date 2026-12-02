# AGENTS.md

MiningPoint — operational rules for AI coding agents. `PROJECT_STANDARDS.md` owns
the domain layer (Firestore schema, colour tokens, routes, chip rules). This file
owns process. If they disagree, `PROJECT_STANDARDS.md` wins; explicit chat
instructions win over both.

Only this file, at the repository root, is the operational manual. A file named
`AGENTS.md.txt` or a copy outside the root is not authoritative.

## Before you edit

1. Read `PROJECT_STANDARDS.md` in full, from disk, not from memory.
2. Read the current content of every file you will touch, the spec that governs
   the change, and—when operating in a SPEC phase—the active skill in
   `.agents/skills/` plus its contracts in `.agents/skills/_shared/`.
3. Open your reply with one line:
   `Pre-flight: standards lido; spec SPEC-NNNN; escopo: <arquivos>.`
   If you cannot read the standards or locate the spec, stop and report it.

## Non-negotiable

- **Real data only.** Read and write through `src/lib/` and `src/hooks/`. When a
  collection is empty, render a Portuguese empty state. Application code and UI
  carry no hardcoded record arrays, no seed objects, and none of: `mock`, `fake`,
  `dummy`, `sample`, `placeholder`, `TODO`, `lorem`, "em breve", "demonstração",
  "prévia".
- **Portuguese interface, English code.** Every rendered string, `aria-label`,
  `alt` and `title` is Portuguese. Identifiers, files, comments and types are
  English.
- **Theme tokens only.** Use `var(--token)` or Tailwind layout utilities. The two
  `design-tokens/*` ESLint rules fail the build; do not bypass them.
- **Auth is Google-only.** Do not add email/password, magic link or anonymous
  providers.
- **Platform files stay untouched:** `vite.config.ts` (including `DISABLE_HMR`),
  `eslint.config.js`, `package.json`, `metadata.json`, Firebase rules, and the
  colour tokens in the global stylesheet.
- **Secrets stay server-side.** No key in `VITE_*`, `import.meta.env`, `src/`, or
  a key-entry UI.

## Commands

- `npm run check` — lint + typecheck; must pass.
- `npm test` — Vitest; must pass.
- `npm run dev` — Vite on port 3000, host 0.0.0.0.

## Scope

Change only the files named in the request or in the spec's `files:` frontmatter.
If the work needs more than five files, list them and wait for approval. Reuse an
existing component, hook or helper before creating one. Never recreate a file the
request did not name.

## Specs

Material behaviour changes need a spec in `docs/specs/entries/`. The states,
template, frontmatter and `R-xx` conventions live in `docs/specs/_meta/README.md`
— read it; do not reconstruct the flow from this file. A spec from `aprovado`
onward has a frozen body; its test report is append-only.

## Skills

The repository's SPEC-driven workflow is organized in `.agents/skills/` (full
map in `.agents/skills/README.md`). It is **tool-agnostic** and structured in
three layers with strict separation of duties:

- **Layer A — Governance (not skills):** `PROJECT_STANDARDS.md`, `AGENTS.md`,
  `docs/specs/_meta/README.md`, and the mandatory human gate **SPEC Approval**.
  No skill may transition a spec to `aprovado` or `negado`.
- **Layer B — 5 independent skills (exclusive lifecycle triggers):**
  - `spec-definition` *(01 · Definition)* — clarifies intent, confirms scope,
    and writes the initial `SPEC-NNNN` in `rascunho`. Never reviews or approves
    its own spec and never edits application code.
  - `spec-reviewer` *(01 · Definition)* — audits a spec before execution and
    writes findings to `docs/specs/reviews/SPEC-NNNN-review.md`. Never edits the
    spec or approves it.
  - `spec-fixer` *(01 · Definition)* — applies review findings to the spec (max
    2 review–fix passes) without expanding scope or setting `aprovado`.
  - `spec-implementation` *(02 · Execution)* — hard-gated on `status: aprovado`;
    plans execution, edits only `files:`, runs checks/tests, and appends the
    `T-NN` report (`RELATADO`) to `## Testes`. Never self-certifies `PASSOU`.
  - `spec-verifier` *(03 · Verification)* — independent post-execution audit;
    writes the compliance report to `docs/specs/audits/SPEC-NNNN-YYYY-MM-DD.md`
    and updates `last_audit`. Never modifies code or `## Testes`.
- **Layer C — 3 shared capabilities (`.agents/skills/_shared/`):**
  - `project-intelligence.md` — source-of-truth precedence and factual codebase
    investigation protocol.
  - `evidence-contract.md` — `T-NN` schema, controlled vocabulary, and
    `RELATADO` vs `PASSOU` separation.
  - `spec-lifecycle-rules.md` — state machine, immutability, write-permission
    matrix per skill, and post-audit return paths.

Non-author principle: the author of a spec never formally reviews it, and the
implementer of code never certifies it as `PASSOU`. Consume `_shared/` directly
instead of duplicating contracts across skills.

## Done means

- [ ] `npm run check` passes
- [ ] `npm test` passes
- [ ] the diff contains no mock, placeholder or hardcoded record array
- [ ] only in-scope files changed
- [ ] the reply ends with the four sections below

## Response

End every reply that changes or attempts to change code with these four sections,
in this order:

- `### Spec solicitada` — one short paragraph, in Portuguese.
- `### Arquivos alterados` — one bullet per file: path, what changed, why. Or
  "nenhum".
- `### Testes usados para validação` — command, pass/fail, coverage. Or which
  command was skipped and why.
- `### Sugestões` — only if useful; otherwise "nenhuma".

## When in doubt

Stop and ask. A wrong assumption costs more than a question. If the request
conflicts with `PROJECT_STANDARDS.md`, say so before writing code.
