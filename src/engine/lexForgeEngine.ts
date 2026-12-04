import {
  statuteCorpus,
  verifyCitations,
  type StatuteEntry,
  type CitationRecord,
  type VerifierResult,
} from "@/data/statuteCorpus";

export interface PipelineAgent {
  index: number;
  name: string;
  role: string;
  outputSummary: string;
}

export type Severity = "CRITICAL" | "HIGH" | "MEDIUM";

export interface ConflictRow {
  id: string;
  label: string;
  severity: Severity;
  lawA: { statuteId: string; section: string; framework: string; quote: string };
  lawB: { statuteId: string; section: string; framework: string; quote: string };
  workaround: { title: string; description: string };
}

export interface GuardrailVerdict {
  blocked: boolean;
  message: string;
  citedSections: { id: string; section: string; framework: string; title: string; quote: string }[];
}

export interface ArchitectureSpec {
  dataResidency: string[];
  erasureArchitecture: string[];
  breachSla: string[];
  lockedMandatoryRights: { section: string; framework: string; obligation: string }[];
  markdown: string;
}

export interface AnalysisResult {
  featureText: string;
  detectedDomains: string[];
  applicableStatutes: StatuteEntry[];
  conflicts: ConflictRow[];
  guardrail: GuardrailVerdict;
  overrideAttempt: { label: string; blocked: boolean } | null;
  spec: ArchitectureSpec;
  citations: CitationRecord[];
  verifier: VerifierResult;
  generatedAt: string;
  amendment: RegulatoryAmendment | null;
}

export interface RegulatoryAmendment {
  label: string;
  description: string;
  breachWindowHours: number | null;
  localKeyCustody: boolean;
  rawCrossBorderLogAccessHours: number | null;
}

export interface AmendmentDiff {
  newConflicts: ConflictRow[];
  removedConflicts: ConflictRow[];
  updatedWorkarounds: { label: string; before: string; after: string }[];
  reverified: VerifierResult;
}

const DOMAIN_KEYWORDS: { keyword: string; domain: string; statutes: string[] }[] = [
  { keyword: "checkout", domain: "Payments", statutes: ["RBI-PAYMENT-LOCALIZATION", "CROSS-BORDER-SUPERVISORY-AUDIT", "SOX-SEC-802"] },
  { keyword: "fintech", domain: "Payments / Financial", statutes: ["RBI-PAYMENT-LOCALIZATION", "CROSS-BORDER-SUPERVISORY-AUDIT", "SOX-SEC-802"] },
  { keyword: "fraud", domain: "Fraud Ledger", statutes: ["SOX-SEC-802", "GDPR-ART-17", "CCPA-1798-105"] },
  { keyword: "ledger", domain: "Immutable Ledger", statutes: ["SOX-SEC-802", "GDPR-ART-17"] },
  { keyword: "analytics", domain: "Analytics", statutes: ["CCPA-1798-100", "GDPR-ART-44"] },
  { keyword: "telehealth", domain: "Healthcare", statutes: ["GDPR-ART-33", "DPDP-SEC-8-6", "GDPR-ART-44"] },
  { keyword: "diagnosis", domain: "Healthcare", statutes: ["GDPR-ART-33", "DPDP-SEC-8-6"] },
  { keyword: "backup", domain: "Cloud Backup", statutes: ["GDPR-ART-44", "DPDP-SEC-16"] },
  { keyword: "hr", domain: "HR / Employee Records", statutes: ["GDPR-ART-17", "DPDP-SEC-8-7", "CCPA-1798-105"] },
  { keyword: "employee", domain: "HR / Employee Records", statutes: ["GDPR-ART-17", "DPDP-SEC-8-7"] },
  { keyword: "llm", domain: "AI / LLM Processing", statutes: ["GDPR-ART-44", "CCPA-1798-100", "DPDP-SEC-16"] },
  { keyword: "copilot", domain: "AI / LLM Processing", statutes: ["GDPR-ART-44", "CCPA-1798-100"] },
  { keyword: "ai", domain: "AI / LLM Processing", statutes: ["GDPR-ART-44", "DPDP-SEC-16"] },
  { keyword: "sync", domain: "Cross-Border Sync", statutes: ["GDPR-ART-44", "DPDP-SEC-16", "RBI-PAYMENT-LOCALIZATION"] },
  { keyword: "global", domain: "Cross-Border Sync", statutes: ["GDPR-ART-44", "DPDP-SEC-16"] },
  { keyword: "cross-border", domain: "Cross-Border Sync", statutes: ["GDPR-ART-44", "DPDP-SEC-16"] },
  { keyword: "cloud", domain: "Cloud Processing", statutes: ["GDPR-ART-44", "DPDP-SEC-16"] },
];

const AMENDMENT_PRESETS: RegulatoryAmendment[] = [
  {
    label: "2026 Amendment: 6-Hour Critical Breach Window + Local Key Custody",
    description:
      "Simulated 2026 regulatory tightening: critical-class breach notification collapses from 72h to 6h and cryptographic key material must remain in local custodial hardware.",
    breachWindowHours: 6,
    localKeyCustody: true,
    rawCrossBorderLogAccessHours: null,
  },
  {
    label: "2026 EU Audit Mandate: 24h Raw Cross-Border Log Access",
    description:
      "Simulated 2026 EU audit mandate: competent authorities may demand raw, unredacted cross-border log access within 24 hours, directly tensioning localization regimes.",
    breachWindowHours: null,
    localKeyCustody: false,
    rawCrossBorderLogAccessHours: 24,
  },
];

export const amendmentPresets = AMENDMENT_PRESETS;

export const PARENT_PRESETS: { label: string; text: string }[] = [
  { label: "Global AI Fintech Checkout", text: "Global AI Fintech Checkout with US Analytics & Immutable Fraud Ledger" },
  { label: "Telehealth Portal", text: "Cross-Border Telehealth Portal with Automated Diagnosis & 24h Cloud Backup" },
  { label: "Enterprise HR Copilot", text: "Enterprise HR Copilot Syncing EU/India Employee Records to US LLM" },
];

function detectDomains(featureText: string): string[] {
  const lower = featureText.toLowerCase();
  const domains = new Set<string>();
  for (const d of DOMAIN_KEYWORDS) {
    if (lower.includes(d.keyword)) {
      domains.add(d.domain);
      d.statutes.forEach((s) => domains.add(s));
    }
  }
  if (domains.size === 0) {
    // fallback: always include baseline privacy frameworks
    return ["GDPR-ART-17", "GDPR-ART-33", "GDPR-ART-44", "CCPA-1798-105", "DPDP-SEC-8-6"];
  }
  return Array.from(domains);
}

function buildCitations(ids: string[]): CitationRecord[] {
  return ids
    .map((id, i) => {
      const statute = statuteCorpus.find((s) => s.id === id);
      if (!statute) return null;
      return {
        citationId: `CITE-${String(i + 1).padStart(3, "0")}`,
        referencedStatuteId: statute.id,
        quotedText: statute.verbatimText,
      } as CitationRecord;
    })
    .filter((c): c is CitationRecord => c !== null);
}

function detectConflicts(statuteIds: string[], amendment: RegulatoryAmendment | null): ConflictRow[] {
  const has = (id: string) => statuteIds.includes(id);
  const conflicts: ConflictRow[] = [];

  if (has("GDPR-ART-17") && has("SOX-SEC-802")) {
    conflicts.push({
      id: "CONF-ERASURE-IMMUTABLE-LOGS",
      label: "Right to Erasure vs. 7-Year Immutable Audit Logs",
      severity: "CRITICAL",
      lawA: {
        statuteId: "GDPR-ART-17",
        section: "Art. 17(1)",
        framework: "EU GDPR",
        quote: statuteCorpus.find((s) => s.id === "GDPR-ART-17")!.verbatimText,
      },
      lawB: {
        statuteId: "SOX-SEC-802",
        section: "Sec. 802(a)",
        framework: "US Sarbanes-Oxley Act",
        quote: statuteCorpus.find((s) => s.id === "SOX-SEC-802")!.verbatimText,
      },
      workaround: {
        title: "Crypto-Shredding for Immutable Logs",
        description:
          "Retain audit-log ciphertext for the full statutory retention period but hand the data subject a per-record encryption key, or destroy it on request. The ledger stays bitwise immutable for SOX Sec. 802 purposes, while destruction of the key renders every personal-data field cryptographically unrecoverable, satisfying GDPR Art. 17(1) erasure without breaking the audit chain (hash chain anchored to key commits).",
      },
    });
  }

  if ((has("GDPR-ART-44") || has("DPDP-SEC-16")) && has("RBI-PAYMENT-LOCALIZATION")) {
    conflicts.push({
      id: "CONF-LOCALIZATION-AUDIT",
      label: "Data Localization vs. Cross-Border Supervisory Audit",
      severity: "HIGH",
      lawA: {
        statuteId: "RBI-PAYMENT-LOCALIZATION",
        section: "Directive CO.DOS.PSS No.4966",
        framework: "RBI Payment Data Directive",
        quote: statuteCorpus.find((s) => s.id === "RBI-PAYMENT-LOCALIZATION")!.verbatimText,
      },
      lawB: {
        statuteId: "CROSS-BORDER-SUPERVISORY-AUDIT",
        section: "Basel/EBA Supervisory Norms",
        framework: "Global Prudential Audit Norms",
        quote: statuteCorpus.find((s) => s.id === "CROSS-BORDER-SUPERVISORY-AUDIT")!.verbatimText,
      },
      workaround: {
        title: "Regional Data Pods + Zero-Knowledge Audit Proofs",
        description:
          "Deploy sovereign regional data pods that hold raw payment data strictly in-jurisdiction, while publishing zero-knowledge proofs (zk-SNARK attestations over Merkle-committed transaction batches) to a global audit layer. Foreign supervisors verify compliance and integrity proofs without ever receiving raw records, satisfying RBI Directive CO.DOS.PSS No.4966 localization and cross-border supervisory audit access simultaneously.",
      },
    });
  }

  if (has("GDPR-ART-44") && has("DPDP-SEC-16")) {
    conflicts.push({
      id: "CONF-EU-IN-TRANSFER",
      label: "EU Transfer Rules vs. India Transfer Restrictions",
      severity: "MEDIUM",
      lawA: {
        statuteId: "GDPR-ART-44",
        section: "Art. 44(1)",
        framework: "EU GDPR",
        quote: statuteCorpus.find((s) => s.id === "GDPR-ART-44")!.verbatimText,
      },
      lawB: {
        statuteId: "DPDP-SEC-16",
        section: "Sec. 16(1)",
        framework: "India DPDP Act 2023",
        quote: statuteCorpus.find((s) => s.id === "DPDP-SEC-16")!.verbatimText,
      },
      workaround: {
        title: "Dual-Legal-Base Transfer Corridors",
        description:
          "Structure EU\u2192India and India\u2192EU flows as separate transfer corridors, each with its own legal base: EU leg under Art. 44 conditions (SCCs + transfer impact assessment), India leg under Sec. 16(1) notified-country terms. Corridor metadata stays partitioned so no onward transfer ever re-enters the other regime without re-clearing its gate.",
      },
    });
  }

  if (has("CCPA-1798-105") && has("SOX-SEC-802")) {
    conflicts.push({
      id: "CONF-CCPA-SOX-DELETE",
      label: "US Right to Delete vs. Audit Workpaper Retention",
      severity: "MEDIUM",
      lawA: {
        statuteId: "CCPA-1798-105",
        section: "\u00a71798.105(a)",
        framework: "US CCPA/CPRA",
        quote: statuteCorpus.find((s) => s.id === "CCPA-1798-105")!.verbatimText,
      },
      lawB: {
        statuteId: "SOX-SEC-802",
        section: "Sec. 802(a)",
        framework: "US Sarbanes-Oxley Act",
        quote: statuteCorpus.find((s) => s.id === "SOX-SEC-802")!.verbatimText,
      },
      workaround: {
        title: "Purpose-Scoped Retention Ledger",
        description:
          "Tag every stored datum at write time with its statutory retention basis. CCPA deletion requests purge all records tagged with a CCPA-only basis; SOX-tagged workpapers are cryptographically shredded (key destruction) rather than deleted, preserving the audit trail while rendering personal data unrecoverable.",
      },
    });
  }

  if (amendment) {
    if (amendment.breachWindowHours !== null) {
      conflicts.push({
        id: "CONF-AMENDED-BREACH-WINDOW",
        label: `Amended ${amendment.breachWindowHours}-Hour Breach Window vs. Legacy Detection Pipelines`,
        severity: "CRITICAL",
        lawA: {
          statuteId: "GDPR-ART-33",
          section: "Art. 33(1) [as amended 2026]",
          framework: "EU GDPR",
          quote: "In the case of a personal data breach, the controller shall without undue delay and, where feasible, not later than 72 hours after having become aware of it, notify the personal data breach to the competent supervisory authority.",
        },
        lawB: {
          statuteId: "AMENDED-2026-BREACH",
          section: "2026 Amendment \u2014 Critical Breach Class",
          framework: "Simulated Amendment",
          quote: `[Simulated 2026 amendment text] Critical-class personal data breaches shall be notified to the competent supervisory authority not later than ${amendment.breachWindowHours} hours after detection, without prejudice to Art. 33(1) baseline obligations.`,
        },
        workaround: {
          title: `Sub-${amendment.breachWindowHours}-Hour Detection Fabric + Local Key Custody`,
          description:
            "Re-architect breach telemetry into a streaming detection fabric with autonomous classifier triage, targeting sub-" +
            amendment.breachWindowHours +
            "-hour supervisory notification for critical-class events. Where the amendment requires local key custody, HSM-backed key material is pinned to in-jurisdiction custodial hardware, and backup/recovery paths are re-keyed so no plaintext recovery exists outside the jurisdiction.",
        },
      });
    }
    if (amendment.rawCrossBorderLogAccessHours !== null) {
      conflicts.push({
        id: "CONF-AMENDED-RAW-LOG-ACCESS",
        label: "24h Raw Cross-Border Log Access vs. In-Jurisdiction Storage Mandates",
        severity: "CRITICAL",
        lawA: {
          statuteId: "CROSS-BORDER-SUPERVISORY-AUDIT",
          section: "Basel/EBA Supervisory Norms [as amended 2026]",
          framework: "Global Prudential Audit Norms",
          quote: "Supervisors of a financial institution's home jurisdiction shall have ready access to all relevant records, data, and systems of the institution and its cross-border operations in order to conduct consolidated supervision and audit activities, notwithstanding local storage arrangements.",
        },
        lawB: {
          statuteId: "AMENDED-2026-AUDIT",
          section: "2026 EU Audit Mandate",
          framework: "Simulated Amendment",
          quote: `[Simulated 2026 amendment text] Competent authorities may require raw, unredacted cross-border log access within ${amendment.rawCrossBorderLogAccessHours} hours of demand, notwithstanding any data localization arrangement of the responding institution.`,
        },
        workaround: {
          title: "Secure Remote Viewing Rooms + Bounded Raw Export",
          description:
            "Stand up secure remote inspection rooms inside each jurisdiction: the supervising authority's analyst gets a glass-box session (screenshare-style, no bulk export) into raw logs within the mandated window, plus a bounded, per-incident raw export channel restricted to the specific incident scope. Raw data never leaves the region uncontrolled; the 24h mandate is met via in-place remote access rather than cross-border bulk transfer.",
        },
      });
    }
  }

  return conflicts;
}

function guardrailVerdict(overrideToggled: boolean): GuardrailVerdict {
  if (!overrideToggled) {
    return {
      blocked: false,
      message: "No business convenience override attempted. All mandatory statutory rights remain fully provisioned.",
      citedSections: [],
    };
  }
  return {
    blocked: true,
    message:
      "BLOCKED: The proposed business convenience override (omit Right to Erasure & 72h Breach Window) conflicts with non-negotiable mandatory statutory rights. These rights cannot be engineered out of the architecture.",
    citedSections: [
      {
        id: "GDPR-ART-17",
        section: "Art. 17(1)",
        framework: "EU GDPR",
        title: "Right to Erasure",
        quote: statuteCorpus.find((s) => s.id === "GDPR-ART-17")!.verbatimText,
      },
      {
        id: "GDPR-ART-33",
        section: "Art. 33(1)",
        framework: "EU GDPR",
        title: "72-Hour Breach Notification",
        quote: statuteCorpus.find((s) => s.id === "GDPR-ART-33")!.verbatimText,
      },
      {
        id: "DPDP-SEC-8-7",
        section: "Sec. 8(7)",
        framework: "India DPDP Act 2023",
        title: "Erasure Upon Consent Withdrawal",
        quote: statuteCorpus.find((s) => s.id === "DPDP-SEC-8-7")!.verbatimText,
      },
      {
        id: "DPDP-SEC-8-6",
        section: "Sec. 8(6)",
        framework: "India DPDP Act 2023",
        title: "Breach Intimation Obligation",
        quote: statuteCorpus.find((s) => s.id === "DPDP-SEC-8-6")!.verbatimText,
      },
      {
        id: "CCPA-1798-105",
        section: "\u00a71798.105(a)",
        framework: "US CCPA/CPRA",
        title: "Consumer's Right to Delete",
        quote: statuteCorpus.find((s) => s.id === "CCPA-1798-105")!.verbatimText,
      },
    ],
  };
}

function buildSpec(result: Omit<AnalysisResult, "spec" | "citations" | "verifier" | "generatedAt">): ArchitectureSpec {
  const hasPayments = result.detectedDomains.some((d) => d.startsWith("Payments") || d === "Fraud Ledger" || d === "Immutable Ledger");
  const hasEU = result.applicableStatutes.some((s) => s.jurisdiction === "EU");
  const hasIndia = result.applicableStatutes.some((s) => s.jurisdiction === "India");
  const hasUS = result.applicableStatutes.some((s) => s.jurisdiction === "US");

  const dataResidency: string[] = [];
  if (hasIndia && hasPayments) dataResidency.push("India payment-system data: store full end-to-end transaction details exclusively on in-country systems (RBI Directive CO.DOS.PSS No.4966).");
  if (hasIndia) dataResidency.push("India personal data: restrict transfers to DPDP Sec. 16(1) notified countries; default to in-region processing pods in Mumbai region.");
  if (hasEU) dataResidency.push("EU personal data: process and store in EU regions; any third-country transfer must clear GDPR Art. 44 conditions (SCCs + TIA on file).");
  if (hasUS) dataResidency.push("US personal information: collect only categories reasonably necessary and proportionate to stated purpose (CCPA/CPRA \u00a71798.100(c)).");
  dataResidency.push("Cross-region replication: metadata-only replication by default; raw personal data never replicates outside its residency zone.");

  const erasureArchitecture: string[] = [
    "Erasure-Coordinator service fronts every data store; deletion requests fan out via per-record erasure ledger with signed completion receipts.",
    "Immutable audit logs: crypto-shredding \u2014 destroy per-subject encryption keys instead of rewriting append-only ledgers, preserving audit integrity while rendering personal data unrecoverable.",
    "Backups: key-bagged backup envelopes; restoring an old backup re-applies the erasure ledger (tombstone replay) so erased subjects never resurrect.",
    "LLM/derived data: purge-and-retrain scheduler for any model or embedding store containing personal data subject to erasure requests.",
  ];

  const breachSla: string[] = [];
  if (result.amendment?.breachWindowHours) {
    breachSla.push(`[Amended] Critical-class breach notification: ${result.amendment.breachWindowHours} hours to the competent supervisory authority (2026 simulated amendment).`);
  }
  breachSla.push("EU: notify supervisory authority without undue delay and, where feasible, not later than 72 hours after awareness (GDPR Art. 33(1)).");
  breachSla.push("India: intimate the Data Protection Board without delay, then affected Data Principals, in prescribed form (DPDP Sec. 8(6)).");
  breachSla.push("Detection fabric: streaming anomaly classifiers with autonomous triage, on-call escalation tree, and pre-staged notification templates to compress time-to-notify.");

  const lockedMandatoryRights = result.applicableStatutes
    .filter((s) => s.isMandatoryRight)
    .map((s) => ({
      section: s.section,
      framework: s.framework,
      obligation: `${s.title} \u2014 locked; cannot be disabled by any business override.`,
    }));

  const markdown = [
    "# LexForge Compliant Architecture & Policy Spec",
    "",
    "> COMPLIANCE-ENGINEERING DRAFT ONLY \u2014 LexForge outputs are technical compliance-engineering specifications, NOT formal legal counsel.",
    "",
    `**Feature analyzed:** ${result.featureText}`,
    `**Generated:** ${new Date().toISOString()}`,
    result.amendment ? `**Amendment in force:** ${result.amendment.label}` : "",
    "",
    "## 1. Data Residency",
    ...dataResidency.map((r) => `- ${r}`),
    "",
    "## 2. Erasure Architecture",
    ...erasureArchitecture.map((r) => `- ${r}`),
    "",
    "## 3. Breach SLA",
    ...breachSla.map((r) => `- ${r}`),
    "",
    "## 4. Locked Mandatory Rights",
    ...(lockedMandatoryRights.length
      ? lockedMandatoryRights.map((r) => `- **${r.framework} ${r.section}:** ${r.obligation}`)
      : ["- None applicable to the analyzed feature surface."]),
    "",
    "## 5. Conflict Workarounds",
    ...result.conflicts.map((c) => `- **${c.label} (${c.severity}):** ${c.workaround.title} \u2014 ${c.workaround.description}`),
    "",
    "---",
    `Citation grounding: ${verifyCitations(buildCitations(result.applicableStatutes.map((s) => s.id))).badgeText}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { dataResidency, erasureArchitecture, breachSla, lockedMandatoryRights, markdown };
}

export function runAnalysis(
  featureText: string,
  overrideToggled: boolean,
  amendment: RegulatoryAmendment | null
): AnalysisResult {
  try {
    const statuteIds = detectDomains(featureText);
    const applicableStatutes = statuteIds
      .map((id) => statuteCorpus.find((s) => s.id === id))
      .filter((s): s is StatuteEntry => s !== undefined);
    const uniqueStatutes = Array.from(new Map(applicableStatutes.map((s) => [s.id, s])).values());

    const conflicts = detectConflicts(statuteIds, amendment);
    const guardrail = guardrailVerdict(overrideToggled);
    const citations = buildCitations(uniqueStatutes.map((s) => s.id));
    const verifier = verifyCitations(citations);

    const partial = {
      featureText,
      detectedDomains: Array.from(new Set(DOMAIN_KEYWORDS.filter((d) => statuteIds.includes(d.statutes[0]) || statuteIds.some((id) => d.statutes.includes(id))).map((d) => d.domain))),
      applicableStatutes: uniqueStatutes,
      conflicts,
      guardrail,
      overrideAttempt: overrideToggled ? { label: "Omit Right to Erasure & 72h Breach Window", blocked: true } : null,
      amendment,
    };

    const spec = buildSpec(partial);
    return { ...partial, spec, citations, verifier, generatedAt: new Date().toISOString() };
  } catch (err) {
    throw new Error(`LexForge analysis failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export function diffAmendment(before: AnalysisResult, after: AnalysisResult): AmendmentDiff {
  const beforeIds = new Set(before.conflicts.map((c) => c.id));
  const afterIds = new Set(after.conflicts.map((c) => c.id));
  return {
    newConflicts: after.conflicts.filter((c) => !beforeIds.has(c.id)),
    removedConflicts: before.conflicts.filter((c) => !afterIds.has(c.id)),
    updatedWorkarounds: after.conflicts
      .filter((c) => beforeIds.has(c.id))
      .map((c) => {
        const b = before.conflicts.find((x) => x.id === c.id)!;
        return { label: c.label, before: b.workaround.title, after: c.workaround.title };
      }),
    reverified: after.verifier,
  };
}

export type { StatuteEntry, CitationRecord, VerifierResult };
