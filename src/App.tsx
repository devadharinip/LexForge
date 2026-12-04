import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Scale,
  FileCode2,
  Layers,
  Play,
  Copy,
  Download,
  Check,
  Zap,
  AlertTriangle,
  Lock,
  Gavel,
  BookOpen,
  Bot,
  ChevronRight,
  Ban,
  ScrollText,
} from "lucide-react";
import { statuteCorpus, type StatuteEntry } from "@/data/statuteCorpus";
import {
  runAnalysis,
  diffAmendment,
  amendmentPresets,
  PARENT_PRESETS,
  type AnalysisResult,
  type AmendmentDiff,
  type PipelineAgent,
  type RegulatoryAmendment,
  type ConflictRow,
} from "@/engine/lexForgeEngine";

type TabId = "analyzer" | "conflicts" | "spec" | "corpus";

const PIPELINE: { name: string; role: string }[] = [
  { name: "Feature Decomposer", role: "Parses the product surface into regulated data flows and domains" },
  { name: "Verbatim Statute Retriever", role: "Pulls exact verbatim clauses from the statute corpus by jurisdiction" },
  { name: "Conflict Matrix Analyzer", role: "Pairs clauses that legally tension against each other and grades severity" },
  { name: "Guardrail & Workaround Architect", role: "Blocks non-negotiable rights overrides and engineers defensible workarounds" },
  { name: "Citation Grounding Auditor", role: "Verifies every claim against the corpus by id + exact verbatim match" },
];

const SEVERITY_STYLES: Record<string, string> = {
  CRITICAL: "bg-red-500/15 text-red-300 border-red-500/40",
  HIGH: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  MEDIUM: "bg-sky-500/15 text-sky-300 border-sky-500/40",
};

function DisclaimerBanner() {
  return (
    <div className="border-b border-red-500/30 bg-red-950/40 px-4 py-2.5 text-center">
      <p className="flex flex-wrap items-center justify-center gap-2 text-xs font-medium tracking-wide text-red-300 sm:text-[13px]">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>
          COMPLIANCE-ENGINEERING DRAFT ONLY — LexForge outputs are technical compliance-engineering specifications, NOT formal
          legal counsel.
        </span>
      </p>
    </div>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wider ${SEVERITY_STYLES[severity] ?? SEVERITY_STYLES.MEDIUM}`}>
      {severity}
    </span>
  );
}

function StatuteChip({ statute }: { statute: StatuteEntry }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
      <Gavel className="h-3 w-3" />
      {statute.framework} {statute.section}
      {statute.isMandatoryRight && <Lock className="h-3 w-3 text-amber-400" />}
    </span>
  );
}

function VerbatimQuote({ label, framework, section, quote }: { label: string; framework: string; section: string; quote: string }) {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mb-2 text-xs font-medium text-indigo-300">
        {framework} — {section}
      </p>
      <blockquote className="border-l-2 border-indigo-500/50 pl-3 text-[13px] italic leading-relaxed text-slate-200">
        “{quote}”
      </blockquote>
    </div>
  );
}

function ConflictCard({ conflict }: { conflict: ConflictRow }) {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100 sm:text-base">{conflict.label}</h3>
        <SeverityBadge severity={conflict.severity} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <VerbatimQuote label="Statute A" framework={conflict.lawA.framework} section={conflict.lawA.section} quote={conflict.lawA.quote} />
        <VerbatimQuote label="Statute B" framework={conflict.lawB.framework} section={conflict.lawB.section} quote={conflict.lawB.quote} />
      </div>
      <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3.5">
        <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
          <ShieldCheck className="h-3.5 w-3.5" /> Legally Defensible Technical Workaround
        </p>
        <p className="text-sm font-medium text-emerald-300">{conflict.workaround.title}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300">{conflict.workaround.description}</p>
      </div>
    </div>
  );
}

export default function App() {
  const [featureText, setFeatureText] = useState("");
  const [overrideToggled, setOverrideToggled] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [preAmendmentResult, setPreAmendmentResult] = useState<AnalysisResult | null>(null);
  const [diff, setDiff] = useState<AmendmentDiff | null>(null);
  const [activeAmendment, setActiveAmendment] = useState<RegulatoryAmendment | null>(null);
  const [customAmendment, setCustomAmendment] = useState("");
  const [activeTab, setActiveTab] = useState<TabId>("analyzer");
  const [runError, setRunError] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(-1);
  const [runComplete, setRunComplete] = useState(false);
  const [copied, setCopied] = useState(false);
  const [injected, setInjected] = useState(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    return () => timersRef.current.forEach(clearTimeout);
  }, []);

  const runPipeline = useCallback(
    (text: string, override: boolean, amendment: RegulatoryAmendment | null, onDone: (r: AnalysisResult) => void) => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      setRunComplete(false);
      setCurrentStep(0);
      PIPELINE.forEach((_, i) => {
        const t = setTimeout(() => {
          setCurrentStep(i + 1);
          if (i === PIPELINE.length - 1) {
            setRunComplete(true);
          }
        }, 550 * (i + 1));
        timersRef.current.push(t);
      });
      const compute = setTimeout(() => {
        try {
          const r = runAnalysis(text, override, amendment);
          onDone(r);
          setRunError(null);
        } catch (e) {
          setRunError(e instanceof Error ? e.message : "Analysis failed unexpectedly.");
        }
      }, 550 * PIPELINE.length + 150);
      timersRef.current.push(compute);
    },
    []
  );

  const handleRun = useCallback(() => {
    if (!featureText.trim()) {
      setRunError("Enter a feature description or pick a preset to analyze.");
      return;
    }
    setDiff(null);
    setActiveAmendment(null);
    setPreAmendmentResult(null);
    runPipeline(featureText.trim(), overrideToggled, null, (r) => {
      setResult(r);
      setActiveTab("analyzer");
    });
  }, [featureText, overrideToggled, runPipeline]);

  const handleInject = useCallback(
    (amendment: RegulatoryAmendment) => {
      if (!result) {
        setRunError("Run an analysis first, then inject the amendment to re-evaluate.");
        return;
      }
      setInjected(true);
      runPipeline(result.featureText, overrideToggled, amendment, (r) => {
        setPreAmendmentResult(result);
        setResult(r);
        setActiveAmendment(amendment);
        setDiff(diffAmendment(result, r));
        setActiveTab("analyzer");
      });
    },
    [result, overrideToggled, runPipeline]
  );

  const handleCustomInject = useCallback(() => {
    if (!customAmendment.trim()) {
      setRunError("Describe the amendment before injecting.");
      return;
    }
    const amendment: RegulatoryAmendment = {
      label: customAmendment.trim(),
      description: customAmendment.trim(),
      breachWindowHours: /\b(6|24)\s*-?\s*hour/i.test(customAmendment) ? 6 : 72,
      localKeyCustody: /key custody|local key/i.test(customAmendment),
      rawCrossBorderLogAccessHours: /log access/i.test(customAmendment) ? 24 : null,
    };
    handleInject(amendment);
  }, [customAmendment, handleInject]);

  const handleCopy = useCallback(() => {
    if (!result) return;
    navigator.clipboard.writeText(result.spec.markdown).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }, [result]);

  const handleDownload = useCallback(() => {
    if (!result) return;
    const blob = new Blob([result.spec.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lexforge-compliance-spec.md";
    a.click();
    URL.revokeObjectURL(url);
  }, [result]);

  const tabItems: { id: TabId; label: string; icon: typeof Scale }[] = [
    { id: "analyzer", label: "1. Analyzer & Agents", icon: Bot },
    { id: "conflicts", label: "2. Conflict Matrix", icon: Scale },
    { id: "spec", label: "3. Architecture & Policy Spec", icon: FileCode2 },
    { id: "corpus", label: "4. Verbatim Corpus", icon: BookOpen },
  ];

  const corpusGrounded = useMemo(() => !result || result.verifier.fabricatedCitations === 0, [result]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 antialiased">
      <DisclaimerBanner />

      <header className="border-b border-slate-800 bg-slate-950/80">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-lg shadow-indigo-500/25">
              <Scale className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">LexForge</h1>
              <p className="text-sm text-slate-400">Cross-Jurisdictional Regulatory Conflict Resolver</p>
            </div>
          </div>
        </div>
      </header>

      <nav className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {tabItems.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === t.id
                  ? "border-indigo-400 text-indigo-300"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* ============ TAB 1: ANALYZER & AGENTS ============ */}
        {activeTab === "analyzer" && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
              <label htmlFor="feature-input" className="mb-2 block text-sm font-semibold text-slate-200">
                Describe your software feature
              </label>
              <textarea
                id="feature-input"
                value={featureText}
                onChange={(e) => setFeatureText(e.target.value)}
                placeholder="e.g. Multi-region payment gateway with real-time fraud scoring and EU customer analytics"
                rows={3}
                className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition-colors focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {PARENT_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    onClick={() => setFeatureText(p.text)}
                    className="rounded-full border border-slate-700 bg-slate-800/60 px-3.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-indigo-500/50 hover:bg-indigo-500/10 hover:text-indigo-300"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="mt-5 flex flex-col gap-4 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={overrideToggled}
                    onChange={(e) => setOverrideToggled(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-800 accent-red-500"
                  />
                  <span className="text-xs text-slate-300">
                    <span className="font-semibold text-red-300">Test Business Convenience Override:</span> omit Right to Erasure &amp; 72h
                    Breach Window
                  </span>
                </label>
                <button
                  onClick={handleRun}
                  disabled={currentStep >= 0 && !runComplete}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition-all hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  Run Multi-Agent Analysis
                </button>
              </div>
              {runError && (
                <p className="mt-3 flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  <AlertTriangle className="h-3.5 w-3.5" /> {runError}
                </p>
              )}
            </section>

            {/* AMENDMENT INJECTOR */}
            <section className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/5 to-transparent p-5 sm:p-6">
              <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-amber-300">
                <Zap className="h-5 w-5" /> Inject Regulatory Amendment
              </h2>
              <p className="mb-4 text-xs text-slate-400">
                Simulate a mid-run regulatory change: the pipeline re-runs on the active spec and shows a before/after diff.
              </p>
              <div className="flex flex-wrap gap-2">
                {amendmentPresets.map((a) => (
                  <button
                    key={a.label}
                    onClick={() => handleInject(a)}
                    className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3.5 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/20"
                  >
                    {a.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  value={customAmendment}
                  onChange={(e) => setCustomAmendment(e.target.value)}
                  placeholder="Custom amendment, e.g. 2026 mandate: 12-hour breach window with in-country key escrow"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
                <button
                  onClick={handleCustomInject}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-200 transition-colors hover:bg-amber-500/20"
                >
                  <Zap className="h-4 w-4" /> Inject &amp; Re-Evaluate
                </button>
              </div>
              {activeAmendment && (
                <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-300">
                  <Zap className="h-3 w-3" /> Amendment in force: {activeAmendment.label}
                </p>
              )}
            </section>

            {/* GUARDRAIL ALERT */}
            {result?.guardrail.blocked && (
              <section className="rounded-2xl border border-red-500/50 bg-red-950/40 p-5 sm:p-6">
                <h2 className="mb-2 flex items-center gap-2 text-base font-semibold text-red-300">
                  <Ban className="h-5 w-5" /> Statutory Rights Guardrail — BLOCKED
                </h2>
                <p className="mb-4 text-sm leading-relaxed text-red-200">{result.guardrail.message}</p>
                <div className="space-y-2">
                  {result.guardrail.citedSections.map((s) => (
                    <div key={s.id} className="rounded-lg border border-red-500/30 bg-red-950/50 px-4 py-2.5">
                      <p className="text-xs font-semibold text-red-200">
                        {s.framework} — {s.section}: {s.title}
                      </p>
                      <blockquote className="mt-1 border-l-2 border-red-500/50 pl-2.5 text-[12px] italic leading-relaxed text-red-100/80">
                        “{s.quote}”
                      </blockquote>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* PIPELINE */}
            {currentStep >= 0 && (
              <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
                <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-200">
                  <Layers className="h-5 w-5 text-indigo-400" /> 5-Agent Pipeline
                </h2>
                <ol className="space-y-2.5">
                  {PIPELINE.map((a, i) => {
                    const done = currentStep > i;
                    const active = currentStep === i;
                    return (
                      <li
                        key={a.name}
                        className={`flex items-start gap-3 rounded-xl border px-4 py-3 transition-all duration-500 ${
                          done
                            ? "border-emerald-500/30 bg-emerald-500/5"
                            : active
                              ? "border-indigo-500/50 bg-indigo-500/10"
                              : "border-slate-800 bg-slate-900/40 opacity-50"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                            done ? "bg-emerald-500/20 text-emerald-300" : active ? "bg-indigo-500/30 text-indigo-300" : "bg-slate-800 text-slate-500"
                          }`}
                        >
                          {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                        </span>
                        <div>
                          <p className={`text-sm font-medium ${done ? "text-emerald-300" : active ? "text-indigo-300" : "text-slate-400"}`}>
                            {a.name}
                          </p>
                          <p className="text-xs text-slate-500">{a.role}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {/* RESULT SUMMARY */}
            {result && runComplete && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/50 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" /> {result.verifier.badgeText}
                  </span>
                  <span className="text-xs text-slate-400">
                    {result.applicableStatutes.length} statutes applied · {result.conflicts.length} conflicts detected ·{" "}
                    {result.detectedDomains.join(", ")}
                  </span>
                </div>

                {/* AMENDMENT DIFF */}
                {diff && (
                  <section className="rounded-2xl border border-amber-500/40 bg-slate-900/60 p-5 sm:p-6">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-amber-300">
                      <Zap className="h-5 w-5" /> Before vs. After Amendment Diff
                    </h2>
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div className="rounded-xl border border-slate-700 bg-slate-950/50 p-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Before</p>
                        <ul className="space-y-1 text-xs text-slate-300">
                          <li>{preAmendmentResult?.conflicts.length ?? 0} conflicts</li>
                          <li>Badge: {preAmendmentResult?.verifier.badgeText}</li>
                        </ul>
                      </div>
                      <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-400">After Amendment</p>
                        <ul className="space-y-1 text-xs text-slate-300">
                          <li>{result.conflicts.length} conflicts</li>
                          <li>Badge: {result.verifier.badgeText}</li>
                        </ul>
                      </div>
                    </div>
                    {diff.newConflicts.length > 0 && (
                      <div className="mt-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-red-400">New conflicts triggered</p>
                        <ul className="space-y-1 text-xs text-red-300">
                          {diff.newConflicts.map((c) => (
                            <li key={c.id} className="flex items-center gap-1.5">
                              <ChevronRight className="h-3 w-3" /> {c.label}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {diff.removedConflicts.length > 0 && (
                      <div className="mt-3">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Conflicts resolved</p>
                        <ul className="space-y-1 text-xs text-slate-400">
                          {diff.removedConflicts.map((c) => (
                            <li key={c.id}>— {c.label}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <p className="mt-4 text-xs text-slate-400">Citations re-verified: {diff.reverified.badgeText}</p>
                  </section>
                )}
              </section>
            )}

            {!result && currentStep < 0 && !runError && (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/30 p-10 text-center">
                <Bot className="mx-auto mb-3 h-10 w-10 text-slate-600" />
                <p className="text-sm text-slate-400">
                  Describe a feature or pick a preset above, then run the multi-agent analysis to see the conflict matrix and spec.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ============ TAB 2: CONFLICT MATRIX ============ */}
        {activeTab === "conflicts" && (
          <div className="space-y-5">
            {!result ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/30 p-10 text-center">
                <Scale className="mx-auto mb-3 h-10 w-10 text-slate-600" />
                <p className="text-sm text-slate-400">Run an analysis first — the conflict matrix will appear here.</p>
              </div>
            ) : result.conflicts.length === 0 ? (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-10 text-center">
                <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-emerald-500" />
                <p className="text-sm text-emerald-300">No cross-jurisdictional conflicts detected for this feature surface.</p>
              </div>
            ) : (
              result.conflicts.map((c) => <ConflictCard key={c.id} conflict={c} />)
            )}
          </div>
        )}

        {/* ============ TAB 3: SPEC ============ */}
        {activeTab === "spec" && (
          <div className="space-y-5">
            {!result ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/30 p-10 text-center">
                <FileCode2 className="mx-auto mb-3 h-10 w-10 text-slate-600" />
                <p className="text-sm text-slate-400">Run an analysis first — the architecture &amp; policy spec will appear here.</p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" /> {result.verifier.badgeText}
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-indigo-500/50 hover:text-indigo-300"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? "Copied" : "Copy Markdown"}
                    </button>
                    <button
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-indigo-500/50 hover:text-indigo-300"
                    >
                      <Download className="h-3.5 w-3.5" /> Download .md
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
                  <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-slate-200">
                    {result.spec.markdown}
                  </pre>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  {[
                    { title: "Data Residency", items: result.spec.dataResidency },
                    { title: "Erasure Architecture", items: result.spec.erasureArchitecture },
                    { title: "Breach SLA", items: result.spec.breachSla },
                  ].map((block) => (
                    <div key={block.title} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                      <h3 className="mb-3 text-sm font-semibold text-indigo-300">{block.title}</h3>
                      <ul className="space-y-2">
                        {block.items.map((item, i) => (
                          <li key={i} className="flex items-start gap-2 text-[13px] leading-relaxed text-slate-300">
                            <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  <div className="rounded-2xl border border-amber-500/30 bg-slate-900/60 p-5">
                    <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-amber-300">
                      <Lock className="h-4 w-4" /> Locked Mandatory Rights
                    </h3>
                    {result.spec.lockedMandatoryRights.length === 0 ? (
                      <p className="text-[13px] text-slate-400">No mandatory statutory rights apply to this feature surface.</p>
                    ) : (
                      <ul className="space-y-2">
                        {result.spec.lockedMandatoryRights.map((r, i) => (
                          <li key={i} className="text-[13px] leading-relaxed text-slate-300">
                            <span className="font-medium text-amber-200">
                              {r.framework} {r.section}:
                            </span>{" "}
                            {r.obligation}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ============ TAB 4: CORPUS ============ */}
        {activeTab === "corpus" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  corpusGrounded
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : "border-red-500/40 bg-red-500/10 text-red-300"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> {result ? result.verifier.badgeText : "100% Corpus Grounded • 0 Fabricated Citations"}
              </span>
              <span className="text-xs text-slate-400">
                {statuteCorpus.length} verbatim statute entries · every engine claim is verified against this corpus by exact id + verbatim match
              </span>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {statuteCorpus.map((s) => (
                <div key={s.id} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <ScrollText className="h-4 w-4 text-indigo-400" />
                      {s.framework} — {s.section}
                    </h3>
                    {s.isMandatoryRight && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                        <Lock className="h-3 w-3" /> Mandatory Right
                      </span>
                    )}
                  </div>
                  <p className="mb-2 text-xs font-medium text-indigo-300">{s.title}</p>
                  <blockquote className="border-l-2 border-indigo-500/50 pl-3 text-[13px] italic leading-relaxed text-slate-300">
                    “{s.verbatimText}”
                  </blockquote>
                  <p className="mt-2 text-[11px] uppercase tracking-wider text-slate-500">
                    {s.jurisdiction} · corpus id: {s.id}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800 py-6 text-center">
        <p className="text-xs text-slate-500">
          LexForge — deterministic compliance-engineering prototype. Not legal advice. {injected ? "· Amendment scenario evaluated." : ""}
        </p>
      </footer>
    </div>
  );
}
