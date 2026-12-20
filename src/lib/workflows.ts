import type { Field } from "./service-contract";

/**
 * Workflows: one everyday task done across several providers. Each step is an
 * action of a registered service; its inputs come from what the person typed
 * for the workflow ({{wf.x}}) or from an earlier step's result ({{step1.reference}}).
 */

export type WorkflowStep = {
  title: string;
  why: string;
  provider: string;
  service: string;
  action: string;
  inputs: Record<string, string>;
};

export type Workflow = {
  key: string;
  title: string;
  summary: string;
  fields: Field[];
  steps: WorkflowStep[];
};

export const WORKFLOWS: Workflow[] = [
  {
    key: "rent-a-room",
    title: "Rent a room",
    summary: "Sign the lease, lock the security deposit in escrow, and pay the first month, without juggling three apps.",
    fields: [
      { key: "place", label: "Place", type: "text", required: true, placeholder: "Room 4B, Sampaloc" },
      { key: "landlord", label: "Landlord’s Stellar address", type: "address", required: true, placeholder: "G…" },
      { key: "deposit", label: "Security deposit (USDC)", type: "number", required: true, placeholder: "50" },
      { key: "rent", label: "First month’s rent (XLM)", type: "number", required: true, placeholder: "100" },
    ],
    steps: [
      {
        title: "Sign the lease",
        why: "Both of you sign the same file, and the signatures are recorded on Stellar.",
        provider: "signcerely",
        service: "sign-documents",
        action: "send_for_signing",
        inputs: {},
      },
      {
        title: "Create the deposit escrow",
        why: "The deposit sits in an escrow contract instead of a personal account.",
        provider: "trustless-work",
        service: "escrow",
        action: "create_escrow",
        inputs: { title: "Security deposit: {{wf.place}}", receiver: "{{wf.landlord}}", amount: "{{wf.deposit}}" },
      },
      {
        title: "Fund the deposit",
        why: "Moves the deposit into the escrow you just created.",
        provider: "trustless-work",
        service: "escrow",
        action: "fund_escrow",
        inputs: { escrowId: "{{step2.reference}}", amount: "{{wf.deposit}}" },
      },
      {
        title: "Pay the first month",
        why: "A direct payment to the landlord, with a receipt on Stellar.",
        provider: "findigo",
        service: "payments",
        action: "send",
        inputs: { to: "{{wf.landlord}}", amount: "{{wf.rent}}", memo: "Rent {{wf.place}}" },
      },
    ],
  },
  {
    key: "book-an-event",
    title: "Book an event venue",
    summary: "Sign the venue agreement, hold the down payment in escrow until the event, and pay the reservation fee.",
    fields: [
      { key: "venue", label: "Venue and date", type: "text", required: true, placeholder: "Function hall, Jan 24" },
      { key: "host", label: "Venue’s Stellar address", type: "address", required: true, placeholder: "G…" },
      { key: "downpayment", label: "Down payment (USDC)", type: "number", required: true, placeholder: "30" },
      { key: "fee", label: "Reservation fee (XLM)", type: "number", required: true, placeholder: "20" },
    ],
    steps: [
      {
        title: "Sign the venue agreement",
        why: "Both sides sign the same terms, recorded on Stellar.",
        provider: "signcerely",
        service: "sign-documents",
        action: "send_for_signing",
        inputs: {},
      },
      {
        title: "Create the down payment escrow",
        why: "The down payment is held until the event happens.",
        provider: "trustless-work",
        service: "escrow",
        action: "create_escrow",
        inputs: { title: "Down payment: {{wf.venue}}", receiver: "{{wf.host}}", amount: "{{wf.downpayment}}" },
      },
      {
        title: "Fund the down payment",
        why: "Moves the down payment into the escrow.",
        provider: "trustless-work",
        service: "escrow",
        action: "fund_escrow",
        inputs: { escrowId: "{{step2.reference}}", amount: "{{wf.downpayment}}" },
      },
      {
        title: "Pay the reservation fee",
        why: "A direct payment that confirms the booking.",
        provider: "findigo",
        service: "payments",
        action: "send",
        inputs: { to: "{{wf.host}}", amount: "{{wf.fee}}", memo: "Booking {{wf.venue}}" },
      },
    ],
  },
];

export function getWorkflow(key: string): Workflow | undefined {
  return WORKFLOWS.find((w) => w.key === key);
}

/** Fill a step's inputs from the workflow's answers and earlier steps' references. */
export function stepInputs(
  step: WorkflowStep,
  wf: Record<string, unknown>,
  references: Record<number, string | null | undefined>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, tpl] of Object.entries(step.inputs)) {
    const whole = tpl.match(/^\{\{\s*(wf|step(\d+))\.([a-zA-Z0-9_]+)\s*\}\}$/);
    if (whole) {
      out[k] = whole[1] === "wf" ? wf[whole[3]] : whole[3] === "reference" ? references[Number(whole[2])] ?? "" : "";
      continue;
    }
    out[k] = tpl.replace(/\{\{\s*(wf|step(\d+))\.([a-zA-Z0-9_]+)\s*\}\}/g, (_m, root: string, n: string | undefined, key: string) => {
      const v = root === "wf" ? wf[key] : key === "reference" ? references[Number(n)] : "";
      return v === undefined || v === null ? "" : String(v);
    });
  }
  return out;
}
