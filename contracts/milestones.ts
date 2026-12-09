/**
 * Milestone products pay a rep in steps for the same customer, e.g. for a shop platform:
 *   1. "Shop signs up"          ₦1,000  (trigger: signup)
 *   2. "Shop's first 2 orders"  ₦2,000  (trigger: first_transaction)
 * Each step is its own commission rule with its own trigger, so the sale process pays each step once per customer.
 * A rep records each step with its own proof, in order: step 2 only after step 1 is verified for that customer.
 * Shared by the API (validation) and the web app (forms, labels).
 */

/** Triggers a step can use: one-off events in a customer's life. Product sales and renewals repeat, so they can't. */
export const MILESTONE_TRIGGERS = ["signup", "kyc_complete", "funded", "first_transaction"] as const;
export type MilestoneTrigger = (typeof MILESTONE_TRIGGERS)[number];

export const MIN_MILESTONES = 2;
export const MAX_MILESTONES = 4;

/** What each trigger means, in plain words, for the vendor's form. */
export const MILESTONE_TRIGGER_LABEL: Record<MilestoneTrigger, string> = {
  signup: "The customer signs up",
  kyc_complete: "The customer verifies their identity",
  funded: "The customer adds money",
  first_transaction: "The customer starts using it (transactions)",
};

export type MilestoneInput = { name: string; triggerEvent: string; flatAmountKobo: number; proofHint?: string };

/** Problems with a vendor's steps, or [] when they're fine. */
export function milestoneProblems(steps: MilestoneInput[]): string[] {
  const problems: string[] = [];
  if (steps.length < MIN_MILESTONES || steps.length > MAX_MILESTONES) problems.push(`Add ${MIN_MILESTONES} to ${MAX_MILESTONES} steps.`);
  const seen = new Set<string>();
  steps.forEach((step, index) => {
    const n = index + 1;
    if (step.name.trim().length < 3) problems.push(`Give step ${n} a name (at least 3 letters).`);
    if (!(MILESTONE_TRIGGERS as readonly string[]).includes(step.triggerEvent)) problems.push(`Choose when step ${n} is earned.`);
    else if (seen.has(step.triggerEvent)) problems.push(`Steps ${[...seen].indexOf(step.triggerEvent) + 1} and ${n} are earned at the same moment. Each step needs a different moment.`);
    seen.add(step.triggerEvent);
    if (!Number.isInteger(step.flatAmountKobo) || step.flatAmountKobo < 100) problems.push(`Set step ${n}'s commission (at least ₦1).`);
  });
  return problems;
}

export type MilestoneStepState = { step: number; state: "waiting" | "verified" | "rejected" | null };

/**
 * Why a rep can't record `step` for a customer yet, or null when they can. `history` is this customer's records on
 * this product (any rep): the latest state per step.
 */
export function milestoneRecordProblem(step: number, totalSteps: number, history: MilestoneStepState[]): string | null {
  if (!Number.isInteger(step) || step < 1 || step > totalSteps) return "Choose which step you're recording.";
  const stateOf = (n: number) => history.find((row) => row.step === n)?.state ?? null;
  const own = stateOf(step);
  if (own === "waiting") return `Step ${step} for this customer is already waiting for verification.`;
  if (own === "verified") return `Step ${step} for this customer is already verified.`;
  if (step > 1 && stateOf(step - 1) !== "verified") return `Step ${step - 1} for this customer needs to be verified first.`;
  return null;
}

/** "Step 2 of 2: Shop's first 2 orders" */
export function milestoneLabel(step: number | null | undefined, totalSteps: number | null | undefined, name: string | null | undefined): string {
  if (!step) return "";
  return `Step ${step}${totalSteps ? ` of ${totalSteps}` : ""}${name ? `: ${name}` : ""}`;
}
