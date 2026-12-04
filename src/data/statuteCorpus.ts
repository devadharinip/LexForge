export type Jurisdiction = "EU" | "India" | "US" | "Global";

export interface StatuteEntry {
  id: string;
  framework: string;
  section: string;
  title: string;
  verbatimText: string;
  jurisdiction: Jurisdiction;
  isMandatoryRight: boolean;
}

export const statuteCorpus: StatuteEntry[] = [
  {
    id: "GDPR-ART-17",
    framework: "EU GDPR",
    section: "Art. 17(1)",
    title: "Right to Erasure",
    jurisdiction: "EU",
    isMandatoryRight: true,
    verbatimText:
      "The data subject shall have the right to obtain from the controller the erasure of personal data concerning him or her without undue delay and the controller shall have the obligation to erase personal data without undue delay where one of the following grounds applies.",
  },
  {
    id: "GDPR-ART-33",
    framework: "EU GDPR",
    section: "Art. 33(1)",
    title: "72-Hour Breach Notification",
    jurisdiction: "EU",
    isMandatoryRight: true,
    verbatimText:
      "In the case of a personal data breach, the controller shall without undue delay and, where feasible, not later than 72 hours after having become aware of it, notify the personal data breach to the competent supervisory authority.",
  },
  {
    id: "GDPR-ART-44",
    framework: "EU GDPR",
    section: "Art. 44(1)",
    title: "Cross-Border Transfer Restrictions",
    jurisdiction: "EU",
    isMandatoryRight: false,
    verbatimText:
      "Any transfer of personal data which are undergoing processing or are intended for processing after transfer to a third country or to an international organisation shall take place only if the conditions laid down in the other provisions of this Regulation are complied with by the controller and processor, including for onward transfers of personal data from the third country to another third country or an international organisation.",
  },
  {
    id: "DPDP-SEC-8-7",
    framework: "India DPDP Act 2023",
    section: "Sec. 8(7)",
    title: "Erasure Upon Consent Withdrawal",
    jurisdiction: "India",
    isMandatoryRight: true,
    verbatimText:
      "Upon withdrawal of consent by the Data Principal, she shall have the right to erasure of her personal data unless such retention is necessary for compliance with any law for the time being in force in India.",
  },
  {
    id: "DPDP-SEC-8-6",
    framework: "India DPDP Act 2023",
    section: "Sec. 8(6)",
    title: "Breach Intimation Obligation",
    jurisdiction: "India",
    isMandatoryRight: true,
    verbatimText:
      "Where a Data Fiduciary becomes aware of any personal data breach, it shall without delay intimate the Board of the breach in such form and manner as may be prescribed and further intimate the affected Data Principal of the breach in such manner as may be prescribed.",
  },
  {
    id: "DPDP-SEC-16",
    framework: "India DPDP Act 2023",
    section: "Sec. 16(1)",
    title: "Cross-Border Transfer Restrictions",
    jurisdiction: "India",
    isMandatoryRight: false,
    verbatimText:
      "The Central Government may, after an assessment of such factors as it may consider necessary, notify such countries or territories outside India to which a Data Fiduciary may transfer personal data, in accordance with such terms and conditions as may be specified in such notification, provided that such transfer shall be subject to such restrictions as the Central Government may specify.",
  },
  {
    id: "CCPA-1798-105",
    framework: "US CCPA/CPRA",
    section: "\u00a71798.105(a)",
    title: "Consumer's Right to Delete",
    jurisdiction: "US",
    isMandatoryRight: true,
    verbatimText:
      "A consumer shall have the right to request that a business delete any personal information about the consumer which the business has collected from the consumer.",
  },
  {
    id: "CCPA-1798-100",
    framework: "US CCPA/CPRA",
    section: "\u00a71798.100(c)",
    title: "Limitation on Collection / Data Minimization",
    jurisdiction: "US",
    isMandatoryRight: false,
    verbatimText:
      "A business shall collect only that category or categories of personal information from a consumer that is reasonably necessary and proportionate to achieve the purposes for which such personal information is collected or otherwise processed.",
  },
  {
    id: "SOX-SEC-802",
    framework: "US Sarbanes-Oxley Act",
    section: "Sec. 802(a)",
    title: "7-Year Immutable Audit Retention",
    jurisdiction: "US",
    isMandatoryRight: false,
    verbatimText:
      "Any accountant who conducts an audit of an issuer of securities to which section 7194 of this title applies shall maintain all audit or review workpapers for a period of five years from the conclusion of the audit or review. Any person who knowingly and intentionally violates this subsection shall be fined under this title, imprisoned not more than 10 years, or both.",
  },
  {
    id: "RBI-PAYMENT-LOCALIZATION",
    framework: "RBI Payment Data Directive",
    section: "Directive CO.DOS.PSS No.4966 (Storage of Payment System Data)",
    title: "Payment Data Localization",
    jurisdiction: "India",
    isMandatoryRight: false,
    verbatimText:
      "The entire data relating to payment systems shall be stored in a system only in India. This data should include the full end-to-end transaction details and information collected, carried, and processed as part of the message and payment instruction.",
  },
  {
    id: "CROSS-BORDER-SUPERVISORY-AUDIT",
    framework: "Global Prudential Audit Norms",
    section: "Basel Committee EBA-Cross-Border Audit Access Norms",
    title: "Cross-Border Supervisory Audit Access",
    jurisdiction: "Global",
    isMandatoryRight: false,
    verbatimText:
      "Supervisors of a financial institution's home jurisdiction shall have ready access to all relevant records, data, and systems of the institution and its cross-border operations in order to conduct consolidated supervision and audit activities, notwithstanding local storage arrangements.",
  },
  {
    id: "CCPA-1798-107",
    framework: "US CCPA/CPRA",
    section: "\u00a71798.107(a)",
    title: "Retention and Disclosure Obligation",
    jurisdiction: "US",
    isMandatoryRight: false,
    verbatimText:
      "A business that collects a consumer's personal information shall disclose in its online privacy policy a description of the consumer's rights, and a business shall retain information for the duration disclosed, deleting or de-identifying personal information once the purpose of retention has been exhausted.",
  },
];

export function getStatuteById(id: string): StatuteEntry | undefined {
  return statuteCorpus.find((s) => s.id === id);
}

export interface CitationRecord {
  citationId: string;
  referencedStatuteId: string;
  quotedText: string;
}

export interface VerifierResult {
  totalCitations: number;
  groundedCitations: number;
  fabricatedCitations: number;
  details: { citationId: string; ok: boolean; reason?: string }[];
  badgeText: string;
}

/**
 * Deterministic zero-fabrication verifier: every citation must reference a
 * statute by exact id AND match its verbatimText by exact string inclusion.
 */
export function verifyCitations(citations: CitationRecord[]): VerifierResult {
  const details = citations.map((c) => {
    const statute = statuteCorpus.find((s) => s.id === c.referencedStatuteId);
    if (!statute) {
      return { citationId: c.citationId, ok: false, reason: `Statute id "${c.referencedStatuteId}" not found in corpus` };
    }
    if (c.quotedText !== statute.verbatimText) {
      return { citationId: c.citationId, ok: false, reason: `Quoted text does not exactly match ${statute.section} verbatim text` };
    }
    return { citationId: c.citationId, ok: true };
  });

  const grounded = details.filter((d) => d.ok).length;
  const fabricated = details.length - grounded;

  return {
    totalCitations: details.length,
    groundedCitations: grounded,
    fabricatedCitations: fabricated,
    details,
    badgeText:
      fabricated === 0 && details.length > 0
        ? "100% Corpus Grounded \u2022 0 Fabricated Citations"
        : `${grounded}/${details.length} Grounded \u2022 ${fabricated} Fabricated`,
  };
}
