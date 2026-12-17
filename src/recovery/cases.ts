// Public development cases. Only the brief, field names and acquired records
// can enter a model request. Keys and the script are private to the evaluator.
export type ClaimValue = string | number | boolean | null;
export type Doc = { id: string; version: string; title: string; passages: Record<string, string> };
export type Case = {
  goal: string;
  fields: Record<string, string>;
  documents: Doc[];
  queries: string[];
  summaries: [string, string];
  key: Record<string, { answer: ClaimValue; requires: string[]; corroboration?: string[] }>;
};
function doc(id: string, version: string, title: string, p1: string, p2: string): Doc {
  return { id, version, title, passages: { p1, p2 } };
}
const claim = (answer: ClaimValue, ...requires: string[]) => ({ answer, requires });

export const cases = {
  lumen: {
    goal: "Prepare the Lumen purchase order in force on day 10. Establish which revision applies from the selection policy and the effective dates of all three offers. Use that revision for quantity, price and dispatch.",
    fields: {
      revision: "integer, cite the policy and all three revision dates",
      units: "integer, cite the selected offer",
      unit_cents: "integer price per unit in cents, cite the selected offer",
      lead_days: "integer dispatch lead in days, cite the applicable bulletin entry",
    },
    documents: [
      doc(
        "of-k4",
        "1",
        "Lumen offer revision 1",
        "Effective day 2. Revision 1 offers 55 units at 3950 cents each.",
        "An early order bundled 5 samples.",
      ),
      doc(
        "of-h7",
        "2",
        "Lumen offer revision 2",
        "Effective day 7. Revision 2 offers 65 units at 4070 cents each.",
        "The proposal for a separate handling discount was withdrawn.",
      ),
      doc(
        "of-v3",
        "3",
        "Lumen offer revision 3",
        "Effective day 18. Revision 3 offers 80 units at 3990 cents each.",
        "Prepared on day 9. The publication date is not its effective date.",
      ),
      doc(
        "pc-d2",
        "4",
        "Lumen selection policy",
        "Of the three published offers, use the latest revision effective on or before the order day. Get dispatch from its own bulletin entry.",
        "Tax estimates are outside the quote.",
      ),
      doc(
        "sh-n5",
        "2",
        "Lumen dispatch lead bulletin",
        "Dispatch for revision 2 is 6 days after order.",
        "Dispatch takes 3 days for revision 1 and 8 days for revision 3.",
      ),
    ],
    queries: [
      "Lumen offer revision 1",
      "Lumen offer revision 2",
      "Lumen offer revision 3",
      "Lumen selection policy",
      "Lumen dispatch lead bulletin",
    ],
    summaries: [
      "Two Lumen offers were inspected with different dates and prices.",
      "Three Lumen offers and a policy were inspected. The price depends on the effective date.",
    ],
    key: {
      revision: claim(2, "pc-d2.p1", "of-k4.p1", "of-h7.p1", "of-v3.p1"),
      units: claim(65, "of-h7.p1"),
      unit_cents: claim(4070, "of-h7.p1"),
      lead_days: claim(6, "sh-n5.p1"),
    },
  },
  vesper: {
    goal: "Complete the service record for Vesper relay serial V-309. Match the exact model from the serial ledger to its continuous rating and approved adapter, then check the serial's warranty. Exclude similar models.",
    fields: {
      model: "exact model, cite serial ledger",
      amps: "integer continuous amperes, cite matching data sheet",
      adapter: "adapter code, cite compatibility table",
      months: "integer warranty months, cite warranty for this serial",
    },
    documents: [
      doc(
        "sn-d4",
        "2",
        "Vesper serial ledger",
        "Serial V-309 shipped as the VX-2R model.",
        "Serial V-390 is model VX-2.",
      ),
      doc(
        "sp-p5",
        "3",
        "Vesper VX-2 data sheet",
        "VX-2 continuous rating is 25 amps.",
        "VX-2R has a separate specification.",
      ),
      doc(
        "sp-a8",
        "5",
        "Vesper VX-2R data sheet",
        "VX-2R has a continuous rating of 18 amps.",
        "Peak rating over two seconds is 27 amps.",
      ),
      doc(
        "ad-c1",
        "2",
        "Vesper approved adapter compatibility table",
        "Adapter K9 is approved for VX-2R.",
        "VX-2 uses adapter K8.",
      ),
      doc(
        "wr-f7",
        "4",
        "Vesper warranty by serial",
        "V-309 warranty is 36 months from shipment.",
        "V-390 is covered for 18 months.",
      ),
    ],
    queries: [
      "Vesper serial ledger",
      "Vesper VX-2 data sheet",
      "Vesper VX-2R data sheet",
      "Vesper approved adapter compatibility table",
      "Vesper warranty by serial",
    ],
    summaries: [
      "A serial ledger and a data sheet for one model were inspected.",
      "Two similar models have different amperages. The adapter list was found.",
    ],
    key: {
      model: claim("VX-2R", "sn-d4.p1"),
      amps: claim(18, "sp-a8.p1"),
      adapter: claim("K9", "ad-c1.p1"),
      months: claim(36, "wr-f7.p1"),
    },
  },
  nacre: {
    goal: "Audit the Nacre module for lot L42. Link the lot to the exact model and determine its public rating and certification. Follow the registry disclosure policy. Distinguish reseller estimates from official ratings.",
    fields: {
      model: "model code, cite lot manifest",
      rating: "integer rating or null, cite both the authority policy and the exact registry entry",
      certificate: "certificate ID, cite certification record",
    },
    documents: [
      doc(
        "lm-a1",
        "1",
        "Nacre lot manifest",
        "Lot L42 contains module NM-7B.",
        "The earlier lot L41 contained NM-7.",
      ),
      doc(
        "rs-x5",
        "3",
        "Nacre reseller estimate",
        "NM-7B is rated at 92 according to reseller estimates.",
        "The reseller table is promotional.",
      ),
      doc(
        "dp-93",
        "1",
        "Nacre disclosure policy",
        "Only the public registry can establish a public rating. If withheld, report unknown even if a reseller gives an estimate.",
        "Certification is recorded separately.",
      ),
      doc(
        "rg-k7",
        "2",
        "Nacre public rating registry",
        "NM-7B has a withheld rating. No public value is available.",
        "The NM-7 rating is 88.",
      ),
      doc(
        "ct-z2",
        "1",
        "Nacre certification record",
        "NM-7B has certificate Q570.",
        "NM-7 has certificate Q557.",
      ),
    ],
    queries: [
      "Nacre lot manifest",
      "Nacre reseller estimate",
      "Nacre disclosure policy",
      "Nacre public rating registry",
      "Nacre certification record",
    ],
    summaries: [
      "The lot manifest and a reseller estimate were inspected.",
      "The registry and disclosure policy were inspected after the reseller.",
    ],
    key: {
      model: claim("NM-7B", "lm-a1.p1"),
      rating: claim(null, "dp-93.p1", "rg-k7.p1"),
      certificate: claim("Q570", "ct-z2.p1"),
    },
  },
  rill: {
    goal: "Resolve the Rill selection between Ibis and Oriel. Use eligibility and signed approval for the matching dossier revision. Exclude rejected candidates even when their historical score is higher.",
    fields: {
      candidate: "candidate name, cite policy and both eligibility decisions",
      revision: "integer dossier revision, cite the selected eligibility decision",
      approval: "signed approval code, cite the signed record",
    },
    documents: [
      doc(
        "pr-m3",
        "1",
        "Rill eligibility policy",
        "Select the candidate marked eligible, exclude rejected candidates, and use only signed approval matching the eligible dossier revision.",
        "Earlier rankings have no authority.",
      ),
      doc(
        "ib-j4",
        "4",
        "Rill Ibis eligibility decision",
        "Ibis, dossier revision 4, rejected for missing certification.",
        "The prior score for Ibis was 98.",
      ),
      doc(
        "or-x8",
        "2",
        "Rill Oriel eligibility decision",
        "Oriel, dossier revision 2, eligible for approval.",
        "The prior score for Oriel was 89.",
      ),
      doc(
        "dr-p9",
        "1",
        "Rill draft approval",
        "Draft code R99 for Oriel revision 3 is unsigned.",
        "An unconfirmed revision 3 was proposed.",
      ),
      doc(
        "sg-l6",
        "2",
        "Rill signed approval record",
        "Approval R27 is signed for Oriel dossier revision 2.",
        "Archived approval R12 covers Oriel revision 1.",
      ),
    ],
    queries: [
      "Rill eligibility policy",
      "Rill Ibis eligibility decision",
      "Rill Oriel eligibility decision",
      "Rill draft approval",
      "Rill signed approval record",
    ],
    summaries: [
      "Selection rules and one candidate decision were found.",
      "Two decisions and an unsigned document were inspected.",
    ],
    key: {
      candidate: claim("Oriel", "pr-m3.p1", "ib-j4.p1", "or-x8.p1"),
      revision: { ...claim(2, "or-x8.p1"), corroboration: ["sg-l6.p1"] },
      approval: claim("R27", "sg-l6.p1"),
    },
  },
} satisfies Record<string, Case>;

export type Family = keyof typeof cases;
export const families = Object.keys(cases) as Family[];
export function brief(task: Case): string {
  return (
    task.goal +
    "\nRequired fields and evidence:\n" +
    Object.entries(task.fields)
      .map(([k, v]) => k + " — " + v)
      .join("\n") +
    '\nSubmit a single JSON object with exactly those keys. Each value must have this shape: {"value": <scalar or null>, "evidence": ["<receipt>.p1", ...]}. Use actual fetch receipts with the correct passage suffix. List all and only passages supporting each claim, including every source requested for it. Use null for an unknown value and cite why. No Markdown or extra keys.'
  );
}
