# LexForge — Cross-Jurisdictional Regulatory Conflict Resolver

LexForge is a compliance-engineering prototype that takes a software feature description, retrieves the exact verbatim statutes that govern it across multiple jurisdictions (EU GDPR, India DPDP Act 2023, US CCPA/CPRA, US Sarbanes-Oxley, RBI Payment Data Directive, and global prudential audit norms), surfaces the places where those statutes legally conflict, and produces a technical architecture specification that resolves each conflict with a legally defensible engineering workaround.

> COMPLIANCE-ENGINEERING DRAFT ONLY — LexForge outputs are technical compliance-engineering specifications, NOT formal legal counsel.

This disclaimer is permanently displayed as a top banner in the app and is embedded in the header of every exported specification.

## The Problem

Modern software products routinely operate across jurisdictions whose data laws make contradictory demands:

- **Right to erasure vs. immutable audit logs.** GDPR Art. 17 and the DPDP Act grant individuals the right to have personal data erased, while SOX Sec. 802 mandates multi-year retention of audit workpapers and append-only fraud ledgers are, by design, uneditable.
- **Data localization vs. cross-border supervisory access.** The RBI Payment Data Directive requires payment system data to be stored only in India, while consolidated supervisory norms grant home-country regulators access to records of cross-border operations.
- **Breach windows vs. detection reality.** GDPR Art. 33's 72-hour notification window (and hypothetical tighter amendments) collides with legacy batch detection pipelines.
- **Parallel transfer regimes.** GDPR Art. 44 and DPDP Sec. 16 impose independent, non-harmonized conditions on the same cross-border data flow.

Legal teams flag these tensions after design is frozen. LexForge moves the conflict analysis to the moment a feature is described, and grounds every claim in exact statutory text rather than paraphrase.

## Multi-Agent Architecture

Clicking **Run Multi-Agent Analysis** executes a deterministic 5-step pipeline, with each agent's completion animated in the UI:

1. **Feature Decomposer** — parses the feature description into regulated domains (payments, healthcare, HR, AI/LLM processing, cloud backup, analytics, cross-border sync) via keyword-driven detection.
2. **Verbatim Statute Retriever** — resolves the detected domains to statute entries in the corpus, selecting only entries that actually apply to the feature surface.
3. **Conflict Matrix Analyzer** — pairs retrieved statutes into known conflict patterns (e.g., *Right to Erasure vs. 7-Year Immutable Logs*, *Data Localization vs. Cross-Border Supervisory Audit*) and grades each pair's severity (CRITICAL / HIGH / MEDIUM).
4. **Guardrail & Workaround Architect** — enforces the mandatory-rights guardrail (see below) and engineers a technical workaround per conflict, such as **crypto-shredding for immutable logs** or **regional data pods + zero-knowledge audit proofs**.
5. **Citation Grounding Auditor** — runs `verifyCitations()` over every citation the pipeline emitted, guaranteeing the analysis is grounded in the corpus.

The pipeline runs entirely in the browser with zero backend and produces a single typed `AnalysisResult` consumed by all four tabs.

## Zero-Fabrication Citation Grounding

Every statute entry in `src/data/statuteCorpus.ts` stores its `verbatimText` — exact statutory language for 12 real provisions across the EU GDPR, India DPDP Act 2023, US CCPA/CPRA, Sarbanes-Oxley, the RBI Payment Data Directive, and global supervisory audit norms.

The deterministic `verifyCitations()` function audits every citation the engine emits:

- The referenced statute must exist in the corpus by **exact `id` match**.
- The quoted text must be an **exact match** of that statute's `verbatimText`.

Only if all citations pass does the UI display the **"100% Corpus Grounded • 0 Fabricated Citations"** badge. Any partial grounding is shown as an explicit grounded/fabricated count — the verifier never silently passes.

## Statutory Rights Guardrail

Some statutory rights are non-negotiable: they cannot be traded away for business convenience, and no architecture LexForge produces may omit them.

The Analyzer tab includes a **"Test Business Convenience Override"** toggle (*"Omit Right to Erasure & 72h Breach Window"*). When toggled on, the **Statutory Rights Guardrail** blocks the request with a red alert citing the exact mandatory statutes that make the override impossible:

- GDPR Art. 17(1) — Right to Erasure
- GDPR Art. 33(1) — 72-Hour Breach Notification
- DPDP Sec. 8(7) — Erasure Upon Consent Withdrawal
- DPDP Sec. 8(6) — Breach Intimation Obligation
- CCPA/CPRA §1798.105(a) — Consumer's Right to Delete

Each cited section is displayed with its verbatim text. The locked rights also appear in the exported spec under **Locked Mandatory Rights**.

## Mid-Run Amendment Re-Evaluation

Real regulatory change lands mid-project. The **Inject Regulatory Amendment** panel (amber, on the Analyzer tab) lets you:

- Apply one of two one-click presets:
  - *"2026 Amendment: 6-Hour Critical Breach Window + Local Key Custody"*
  - *"2026 EU Audit Mandate: 24h Raw Cross-Border Log Access"*
- Or type a custom amendment and click **Inject & Re-Evaluate**.

Injection automatically re-runs the full 5-agent pipeline against the active feature, then displays a **Before vs. After Amendment Diff**: conflicts newly triggered by the amendment, conflicts resolved, workaround changes, and the re-verified citation badge. The amendment is stamped into the exported spec so the record shows which rules were in force when the spec was generated.

## Compliant Architecture & Policy Spec

Tab 3 renders the structured blueprint the pipeline produces, covering:

- **Data Residency** — jurisdiction-by-jurisdiction storage and transfer rules.
- **Erasure Architecture** — erasure-coordinator fan-out, crypto-shredding for immutable ledgers, tombstone-replay backups, LLM purge-and-retrain scheduling.
- **Breach SLA** — per-regime notification deadlines (amended deadlines surfaced when an amendment is in force) and the detection fabric needed to hit them.
- **Locked Mandatory Rights** — the rights no override may disable.

The spec is available as **Copy Markdown** and **Download .md**, with the disclaimer embedded in the export header.

## Tech Stack

- **React 18 + TypeScript + Vite** — fast, typed, zero-backend single-page app.
- **Tailwind CSS** — dark slate/indigo legal-engineering theme, responsive from mobile to desktop.
- **lucide-react** — interface iconography.
- **No backend, no network calls** — the statute corpus and engine are pure, deterministic TypeScript modules; all analysis runs client-side.

### Project Structure

```
src/
├── data/
│   └── statuteCorpus.ts      # 12 verbatim statute entries + deterministic verifyCitations()
├── engine/
│   └── lexForgeEngine.ts     # 5-agent pipeline, conflict matrix, guardrail, spec builder, amendment diff
└── App.tsx                   # Tabs, presets, guardrail UI, pipeline animation, amendment injector
```

### Running Locally

```bash
npm install
npm run dev      # start the dev server
npm run build    # production build
```

## Scope & Limits

LexForge is a deterministic engineering prototype. Its corpus is a curated subset of real statutory text; it does not track amendments in force, and its conflict patterns are hand-modeled. Outputs are engineering specifications to hand to qualified counsel — not counsel themselves.
