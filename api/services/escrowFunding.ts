import { randomBytes } from "node:crypto";
import { and, eq, gt, lte, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { auditLogs, escrowTopups, escrowWallets, vendors } from "@db/schema";
import { getDb } from "../queries/connection";

import { flutterwave, flutterwaveConfigured } from "../lib/flutterwave";

// Vendors fund commission escrow through Flutterwave checkout. A top-up is credited only after Flutterwave itself
// confirms it (GET /transactions/verify_by_reference) for the exact amount in naira. That needs no webhook, so a
// Flutterwave account shared with other applications keeps its single webhook address.
export function fundingConfigured() {
  return flutterwaveConfigured();
}

export async function startEscrowFunding(input: { vendorId: number; email: string; amountKobo: number; actorUserId: number }) {
  const reference = `KF-ESCROW-${randomBytes(12).toString("hex")}`;
  const appUrl = (process.env.KF_APP_URL || "").replace(/\/$/, "");
  await getDb().insert(escrowTopups).values({ vendorId: input.vendorId, reference, amountKobo: input.amountKobo, state: "pending" });
  const started = await flutterwave("/payments", {
    method: "POST",
    body: JSON.stringify({
      tx_ref: reference, amount: input.amountKobo / 100, currency: "NGN",
      redirect_url: `${appUrl}/vendor?funding=${reference}`,
      customer: { email: input.email },
      customizations: { title: "KampusForce", description: "Commission escrow top-up" },
      meta: { app: "kampusforce", purpose: "vendor_escrow", vendor_id: input.vendorId },
    }),
  });
  const link = (started.data as { link?: unknown } | undefined)?.link;
  if (!started.ok || typeof link !== "string") {
    await getDb().update(escrowTopups).set({ state: "failed", failureReason: `initialize ${started.status}: ${started.message}`.slice(0, 200) }).where(eq(escrowTopups.reference, reference));
    throw new TRPCError({ code: "BAD_GATEWAY", message: `We couldn't start this payment: ${started.message || "try again"}` });
  }
  await getDb().insert(auditLogs).values({ actorUserId: input.actorUserId, action: "escrow.funding_started", entityType: "escrow_wallet", entityId: String(input.vendorId), metadataJson: { reference, amountKobo: input.amountKobo } });
  return { reference, checkoutUrl: link };
}

export async function confirmEscrowFunding(reference: string, actorUserId?: number) {
  const [topup] = await getDb().select().from(escrowTopups).where(eq(escrowTopups.reference, reference)).limit(1);
  if (!topup) throw new TRPCError({ code: "NOT_FOUND", message: "Payment not found" });
  if (topup.state !== "pending") return { state: topup.state, amountKobo: topup.amountKobo, vendorId: topup.vendorId };
  const verified = await flutterwave(`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`);
  const data = (verified.data || {}) as { status?: unknown; amount?: unknown; currency?: unknown; tx_ref?: unknown };
  const status = String(data.status || "");
  if (!verified.ok || status !== "successful") {
    if (status === "failed") {
      await getDb().update(escrowTopups).set({ state: "failed", failureReason: status }).where(and(eq(escrowTopups.id, topup.id), eq(escrowTopups.state, "pending")));
      return { state: "failed", amountKobo: topup.amountKobo, vendorId: topup.vendorId };
    }
    return { state: "pending", amountKobo: topup.amountKobo, vendorId: topup.vendorId };
  }
  // Flutterwave amounts are in naira; ours are in kobo.
  if (data.tx_ref !== reference || Math.round(Number(data.amount) * 100) !== topup.amountKobo || data.currency !== "NGN") {
    await getDb().update(escrowTopups).set({ state: "failed", failureReason: "amount or currency differs from the request" }).where(and(eq(escrowTopups.id, topup.id), eq(escrowTopups.state, "pending")));
    return { state: "failed", amountKobo: topup.amountKobo, vendorId: topup.vendorId };
  }
  return getDb().transaction(async (tx) => {
    const paid = await tx.update(escrowTopups).set({ state: "paid", paidAt: new Date() }).where(and(eq(escrowTopups.id, topup.id), eq(escrowTopups.state, "pending"))).returning({ id: escrowTopups.id });
    if (!paid.length) return { state: "paid", amountKobo: topup.amountKobo, vendorId: topup.vendorId };
    const [wallet] = await tx.update(escrowWallets).set({ balanceKobo: sql`${escrowWallets.balanceKobo} + ${topup.amountKobo}`, updatedAt: new Date() }).where(eq(escrowWallets.vendorId, topup.vendorId)).returning();
    if (!wallet) throw new Error("Escrow wallet not found");
    await tx.insert(auditLogs).values({ actorUserId: actorUserId ?? null, action: "escrow.funded", entityType: "escrow_wallet", entityId: String(topup.vendorId), metadataJson: { reference, amountKobo: topup.amountKobo, balanceKobo: wallet.balanceKobo, provider: "flutterwave" } });
    return { state: "paid", amountKobo: topup.amountKobo, vendorId: topup.vendorId, balanceKobo: wallet.balanceKobo };
  });
}

// A vendor who pays and closes the tab is still credited; a day-old unpaid checkout is closed.
export async function sweepEscrowFunding() {
  const db = getDb();
  const open = await db.select({ reference: escrowTopups.reference }).from(escrowTopups)
    .where(and(eq(escrowTopups.state, "pending"), gt(escrowTopups.createdAt, new Date(Date.now() - 24 * 3_600_000)))).limit(50);
  let credited = 0;
  for (const { reference } of open) {
    if ((await confirmEscrowFunding(reference).catch(() => null))?.state === "paid") credited++;
  }
  const closed = await db.update(escrowTopups).set({ state: "failed", failureReason: "checkout not completed within a day" })
    .where(and(eq(escrowTopups.state, "pending"), lte(escrowTopups.createdAt, new Date(Date.now() - 24 * 3_600_000)))).returning({ id: escrowTopups.id });
  return { checked: open.length, credited, closed: closed.length };
}

export async function vendorFundingEmail(vendorId: number) {
  const [vendor] = await getDb().select({ email: vendors.contactEmail }).from(vendors).where(eq(vendors.id, vendorId)).limit(1);
  return vendor?.email || `vendor-${vendorId}@kampusforce.newfire.app`;
}
