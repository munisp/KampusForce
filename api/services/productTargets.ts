import { sql } from "drizzle-orm";
import { getDb } from "../queries/connection";

type Db = Pick<ReturnType<typeof getDb>, "execute">;

// A customer counts toward a product's target once their first step is recorded (waiting or verified) or
// the vendor reports it (a deal that wasn't voided or clawed back). Later steps don't count again.
const EARNED = sql`('pending','confirmed','payable','paid','disputed')`;

/** Distinct customers started per product. */
export async function customersStarted(productIds: number[], db: Db = getDb()): Promise<Map<number, number>> {
  const ids = [...new Set(productIds)].filter((id) => Number.isInteger(id) && id > 0);
  if (!ids.length) return new Map();
  const list = sql.join(ids.map((id) => sql`${id}`), sql`, `);
  const result = await db.execute(sql`
    select product_id, count(distinct customer_phone_hash)::int as started from (
      select rs.product_id, rs.customer_phone_hash from recorded_sales rs
        left join commission_rules cr on cr.id = rs.commission_rule_id
        where rs.product_id in (${list}) and rs.state in ('waiting', 'verified') and coalesce(cr.milestone_step, 1) = 1
      union
      select d.product_id, d.customer_phone_hash from deals d
        left join commission_rules cr on cr.id = d.commission_rule_id
        where d.product_id in (${list}) and d.state in ${EARNED} and coalesce(cr.milestone_step, 1) = 1
    ) started group by product_id`);
  const rows = (Array.isArray(result) ? result : (result as { rows?: unknown[] }).rows || []) as Array<{ product_id: number; started: number }>;
  return new Map(rows.map((row) => [Number(row.product_id), Number(row.started)]));
}

export type StepProgress = { step: number; waiting: number; verified: number; rejected: number };

/** For the vendor's product page: per step, how many records are waiting, verified and rejected, and what was paid. */
export async function productProgress(productId: number, db: Db = getDb()) {
  const result = await db.execute(sql`
    select coalesce(cr.milestone_step, 1) as step, rs.state, count(*)::int as n from recorded_sales rs
      left join commission_rules cr on cr.id = rs.commission_rule_id
      where rs.product_id = ${productId} group by 1, 2`);
  const rows = (Array.isArray(result) ? result : (result as { rows?: unknown[] }).rows || []) as Array<{ step: number; state: string; n: number }>;
  const steps = new Map<number, StepProgress>();
  for (const row of rows) {
    const step = Number(row.step);
    const entry = steps.get(step) || { step, waiting: 0, verified: 0, rejected: 0 };
    if (row.state === "waiting" || row.state === "verified" || row.state === "rejected") entry[row.state] += Number(row.n);
    steps.set(step, entry);
  }
  const paid = await db.execute(sql`
    select count(*)::int as deals, coalesce(sum(vendor_commission_kobo), 0)::bigint as kobo from deals
      where product_id = ${productId} and state in ${EARNED}`);
  const [money] = (Array.isArray(paid) ? paid : (paid as { rows?: unknown[] }).rows || []) as Array<{ deals: number; kobo: string | number }>;
  return {
    steps: [...steps.values()].sort((a, b) => a.step - b.step),
    commissionDeals: Number(money?.deals || 0),
    commissionKobo: Number(money?.kobo || 0),
    started: (await customersStarted([productId], db)).get(productId) || 0,
  };
}

/** The message a rep sees when the target is reached, or null while there's room. */
export function targetProblem(productName: string, target: number | null, started: number): string | null {
  if (target === null || target === undefined) return null;
  return started >= target ? `${productName} has reached its target of ${target} customers, so new customers can't be recorded. Customers you've already started can still finish their steps.` : null;
}
