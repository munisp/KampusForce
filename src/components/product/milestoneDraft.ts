import type { MilestoneTrigger } from "@contracts/milestones";

export type MilestoneDraft = { name: string; trigger: MilestoneTrigger; amount: string; proofHint: string };

export const DEFAULT_MILESTONES: MilestoneDraft[] = [
  { name: "Customer signs up", trigger: "signup", amount: "", proofHint: "Screenshot of their new account" },
  { name: "Customer's first transactions", trigger: "first_transaction", amount: "", proofHint: "Screenshot of their completed transactions" },
];
