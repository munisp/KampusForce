import { and, asc, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { commissionRules } from "@db/schema";
import { getDb } from "../queries/connection";

/**
 * Join condition for "the product's rule" in lists: ordinary products have one active rule; milestone products have one
 * per step, and step 1 stands for the product (its steps are attached separately with activeMilestones).
 */
export const primaryRuleOnly = sql`coalesce(${commissionRules.milestoneStep}, 1) = 1`;

export type Milestone = {
  ruleId: number;
  step: number;
  name: string;
  proofHint: string | null;
  triggerEvent: string;
  flatAmountKobo: number;
};

/** The active steps of milestone products, in order, by product id. Products without steps are absent. */
export async function activeMilestones(productIds: number[]): Promise<Map<number, Milestone[]>> {
  const ids = [...new Set(productIds)];
  const result = new Map<number, Milestone[]>();
  if (!ids.length) return result;
  const rows = await getDb().select().from(commissionRules)
    .where(and(inArray(commissionRules.productId, ids), isNull(commissionRules.supersededAt), isNotNull(commissionRules.milestoneStep)))
    .orderBy(asc(commissionRules.productId), asc(commissionRules.milestoneStep));
  for (const rule of rows) {
    const list = result.get(rule.productId) || [];
    list.push({ ruleId: rule.id, step: rule.milestoneStep!, name: rule.milestoneName || `Step ${rule.milestoneStep}`, proofHint: rule.milestoneProofHint, triggerEvent: rule.triggerEvent, flatAmountKobo: rule.flatAmountKobo || 0 });
    result.set(rule.productId, list);
  }
  return result;
}

export async function milestonesFor(productId: number) {
  return (await activeMilestones([productId])).get(productId) || [];
}
