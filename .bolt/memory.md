# Project memory

## Product intent & audience

- **LexForge** — client-side (zero backend) "Cross-Jurisdictional Regulatory Conflict Resolver": takes a product feature description, runs a simulated 5-agent pipeline, and outputs a formal conflict matrix + compliance architecture/policy spec.
- Target users: compliance engineers, privacy/legal-adjacent technical teams designing cross-jurisdictional systems (EU GDPR, India DPDP 2023, US CCPA/CPRA, SOX, RBI payment localization).
- Explicitly framed as "compliance-engineering draft," never legal counsel — persistent disclaimer is a core product requirement (top banner + embedded in every exported spec).

## Brand personality & voice

- Legal-engineering: precise, authoritative, audit-defensible tone.
- Trust signaled via verification artifacts ("100% Corpus Grounded • 0 Fabricated Citations" badge) — accuracy theater backed by real deterministic checks.
- Formal/spec-like output language (e.g., "Regional Data Pods + Zero-Knowledge Audit Proofs", "Crypto-Shredding").

## Visual design & UX direction

- Sleek dark slate/indigo theme; Lucide icons throughout (including logos).
- 4-tab layout: Analyzer & Agents, Conflict Matrix, Architecture & Policy Spec, Verbatim Corpus.
- Animated 5-step pipeline visualization on "Run Multi-Agent Analysis"; red alert styling for guardrail blocks; severity badges in conflict rows.
- Copy Markdown / Download .md buttons on the spec; Before-vs-After diff panel for amendment re-runs.
- Patterns: preset chips for inputs, prominent amber/⚡ styling for the amendment injector panel, empty/loading states everywhere, verbatim quotes shown side-by-side in conflicts.
- Responsive; no external images.

## Decisions, constraints & rationale

- 4-file structure only: `src/data/statuteCorpus.ts`, `src/engine/lexForgeEngine.ts`, `src/App.tsx`, `README.md`.
- Zero-fabrication principle: a deterministic `verifyCitations()` checks every claim/conflict against the corpus by exact `id` + `verbatimText` match; corpus holds 12 real statutes with fields `id, framework, section, title, verbatimText, jurisdiction, isMandatoryRight`.
- Statutory Rights Guardrail is non-overridable: a "Business Convenience Override" toggle is intentionally blocked with a red alert citing the non-negotiable sections (e.g., right to erasure, 72h breach window) — a deliberate product stance, not a bug.
- Amendment injection (presets + custom) re-runs the full pipeline on the active spec and diffs results.
- Global tooling constraints exist in `.bolt/prompt` (JSX/Tailwind/lucide only, `@/` alias, etc.).
- Tailwind gotcha hit once: non-standard utility classes (e.g., `h-4.5`) silently fail — stick to default scale sizes.

## Open questions & assumptions

- Amendment presets are simulated (no real regulatory feed); assumed acceptable as a demo capability.
- Conflict detection is heuristic keyword/pattern matching over feature text + corpus — accuracy beyond the seeded presets is unverified.
- Assumed corpus verbatim texts are accurate as transcribed; no external legal review performed.
- No persistence layer — analysis state is session-only; unclear if export (Download .md) is the intended durable artifact.