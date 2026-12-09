import { and, asc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { auditLogs, users, vendorMembers, vendors, type User } from "@db/schema";
import { getDb } from "../queries/connection";
import { createSignInAccount, keycloakAdminConfigured, sendAccountEmail } from "./keycloakAdmin";
import { notifyUser } from "./notifications";

export type VendorRole = "owner" | "admin";
export type Vendor = typeof vendors.$inferSelect;
type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export const MAX_VENDOR_MEMBERS = 20;

/**
 * The vendor this login works for, and as what. A member row decides it; a vendor whose registered login has no
 * member row yet (registered before teams, or created by a script) still treats that login as its owner.
 */
export async function vendorAccess(userId: number, db: Db | Tx = getDb()): Promise<{ vendor: Vendor; role: VendorRole } | null> {
  const [member] = await db.select({ vendor: vendors, role: vendorMembers.role }).from(vendorMembers)
    .innerJoin(vendors, eq(vendors.id, vendorMembers.vendorId)).where(eq(vendorMembers.userId, userId)).limit(1);
  if (member) return member;
  const [owned] = await db.select().from(vendors).where(eq(vendors.userId, userId)).limit(1);
  return owned ? { vendor: owned, role: "owner" } : null;
}

export async function vendorIdForUser(userId: number, db: Db | Tx = getDb()) {
  return (await vendorAccess(userId, db))?.vendor.id ?? null;
}

/** The vendor for a signed-in vendor login; with `owner`, only its owner may act. */
export async function requireVendor(user: Pick<User, "id" | "role">, options: { owner?: boolean } = {}) {
  if (user.role !== "vendor") throw new TRPCError({ code: "FORBIDDEN", message: "Only vendor accounts can do this." });
  const access = await vendorAccess(user.id);
  if (!access) throw new TRPCError({ code: "NOT_FOUND", message: "Vendor profile not found" });
  if (options.owner && access.role !== "owner") throw new TRPCError({ code: "FORBIDDEN", message: "Only the account owner can do this. Ask them to do it for you." });
  return access;
}

/** Everyone to tell about something that happened to this vendor. */
export async function vendorTeamUserIds(vendorId: number) {
  const db = getDb();
  const rows = await db.select({ userId: vendorMembers.userId }).from(vendorMembers).where(eq(vendorMembers.vendorId, vendorId));
  const [vendor] = await db.select({ userId: vendors.userId }).from(vendors).where(eq(vendors.id, vendorId)).limit(1);
  return [...new Set([...(vendor?.userId ? [vendor.userId] : []), ...rows.map((row) => row.userId)])];
}

export async function notifyVendorTeam(vendorId: number, input: Omit<Parameters<typeof notifyUser>[0], "userId">) {
  const ids = await vendorTeamUserIds(vendorId);
  await Promise.all(ids.map((userId) => notifyUser({ ...input, userId })));
  return ids.length;
}

export async function listVendorTeam(vendor: Vendor) {
  const rows = await getDb().select({ userId: users.id, name: users.name, email: users.email, role: vendorMembers.role, addedAt: vendorMembers.createdAt })
    .from(vendorMembers).innerJoin(users, eq(users.id, vendorMembers.userId)).where(eq(vendorMembers.vendorId, vendor.id)).orderBy(asc(vendorMembers.createdAt));
  if (vendor.userId && !rows.some((row) => row.userId === vendor.userId)) {
    const [owner] = await getDb().select({ userId: users.id, name: users.name, email: users.email }).from(users).where(eq(users.id, vendor.userId)).limit(1);
    if (owner) rows.unshift({ ...owner, role: "owner", addedAt: vendor.createdAt });
  }
  return rows;
}

const normalEmail = (email: string) => email.trim().toLowerCase();

/**
 * The owner adds an admin by email. A new email gets a sign-in account and an email to set a password; an existing
 * vendor login that belongs to no business is linked. Any other existing account is refused: a rep or staff login
 * can't also work for a vendor.
 */
export async function inviteVendorAdmin(input: { actor: User; vendor: Vendor; email: string; firstName: string; lastName: string }) {
  const email = normalEmail(input.email);
  const db = getDb();
  const [known] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (known) {
    if (known.role !== "vendor") throw new TRPCError({ code: "CONFLICT", message: "That email already has a different kind of KampusForce account, so it can't be added. Use another email." });
    const existing = await vendorAccess(known.id);
    if (existing) throw new TRPCError({ code: "CONFLICT", message: existing.vendor.id === input.vendor.id ? "That person is already on your team." : "That email already works for another business, so it can't be added." });
  }
  const team = await listVendorTeam(input.vendor);
  if (team.length >= MAX_VENDOR_MEMBERS) throw new TRPCError({ code: "BAD_REQUEST", message: `A team can have up to ${MAX_VENDOR_MEMBERS} people. Remove someone first.` });

  const returnTo = `${(process.env.KF_APP_URL || "").replace(/\/$/, "")}/vendor`;
  let accountId: string | null = null;
  if (!known) {
    if (!keycloakAdminConfigured()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Adding people isn't switched on yet. Ask KampusForce support." });
    accountId = await createSignInAccount({ email, firstName: input.firstName, lastName: input.lastName, role: "vendor", returnTo });
    if (!accountId) throw new TRPCError({ code: "CONFLICT", message: "That email already has a sign-in account. Ask KampusForce support to add them." });
  }
  const member = await db.transaction(async (tx) => {
    const user = known ?? (await tx.insert(users).values({ email, name: `${input.firstName} ${input.lastName}`.trim(), role: "vendor" }).returning())[0];
    const [row] = await tx.insert(vendorMembers).values({ vendorId: input.vendor.id, userId: user.id, role: "admin", invitedByUserId: input.actor.id }).returning();
    await tx.insert(auditLogs).values({ actorUserId: input.actor.id, action: "vendor_team.admin_added", entityType: "vendor", entityId: String(input.vendor.id), metadataJson: { userId: user.id, newAccount: !known } });
    return { ...row, user };
  });
  if (accountId) await sendAccountEmail(accountId, returnTo).catch(() => undefined);
  await notifyUser({ userId: member.user.id, type: "vendor_team_added", title: `You were added to ${input.vendor.companyName}`, body: "You can now manage its products, sales and support on KampusForce.", href: "/vendor" }).catch(() => undefined);
  return { userId: member.user.id, emailSent: Boolean(accountId) };
}

/** The owner removes an admin. Their login stays but no longer opens this business. */
export async function removeVendorAdmin(input: { actor: User; vendor: Vendor; userId: number }) {
  if (input.userId === input.actor.id || input.userId === input.vendor.userId) throw new TRPCError({ code: "BAD_REQUEST", message: "The owner can't be removed." });
  return getDb().transaction(async (tx) => {
    const removed = await tx.delete(vendorMembers).where(and(eq(vendorMembers.vendorId, input.vendor.id), eq(vendorMembers.userId, input.userId), eq(vendorMembers.role, "admin"))).returning();
    if (!removed.length) throw new TRPCError({ code: "NOT_FOUND", message: "That person isn't an admin on your team." });
    await tx.insert(auditLogs).values({ actorUserId: input.actor.id, action: "vendor_team.admin_removed", entityType: "vendor", entityId: String(input.vendor.id), metadataJson: { userId: input.userId } });
    return { removed: true };
  });
}
