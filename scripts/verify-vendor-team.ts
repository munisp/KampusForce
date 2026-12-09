import "dotenv/config";
import assert from "node:assert/strict";
import { and, eq, isNotNull } from "drizzle-orm";
import { auditLogs, notifications, users, vendorMembers, vendors } from "../db/schema";
import { getDb } from "../api/queries/connection";
import { appRouter } from "../api/router";
import { issueToken } from "../api/services/auth";
import { vendorAccess, vendorTeamUserIds } from "../api/services/vendorTeam";

// Vendor teams end to end against a real database: the owner adds an existing vendor login as an admin, the admin
// works in the same business but can't move money or change the team, and removing them shuts the workspace.
const db = getDb();
const caller = () => appRouter.createCaller({ req: new Request("http://localhost/api/trpc"), resHeaders: new Headers() });
const rejectsWith = async (promise: Promise<unknown>, code: string) => assert.rejects(promise, (error: { code?: string }) => error.code === code);

async function main() {
  delete process.env.KF_KEYCLOAK_ADMIN_CLIENT_SECRET;
  const [vendor] = await db.select().from(vendors).where(isNotNull(vendors.userId)).orderBy(vendors.id).limit(1);
  assert.ok(vendor?.userId, "A seeded vendor with an owner is required");
  const [owner] = await db.select().from(users).where(eq(users.id, vendor.userId!)).limit(1);
  assert.equal((await vendorAccess(owner.id))?.role, "owner");

  const suffix = Date.now().toString(36);
  const email = `vendor-admin-${suffix}@example.test`;
  const [admin] = await db.insert(users).values({ email, name: "Team Admin", role: "vendor" }).returning();
  const [rep] = await db.insert(users).values({ email: `rep-${suffix}@example.test`, name: "Not A Vendor", role: "rep" }).returning();
  assert.equal(await vendorAccess(admin.id), null);

  const ownerToken = (await issueToken(owner.id)).token;
  const adminToken = (await issueToken(admin.id)).token;

  // Before being added, the admin's login opens no business.
  await rejectsWith(caller().vendor.overview({ token: adminToken }), "NOT_FOUND");

  // A rep login can't be added; an unknown email needs the sign-in service, which isn't configured here.
  await rejectsWith(caller().vendor.inviteAdmin({ token: ownerToken, email: rep.email!, firstName: "Not", lastName: "Vendor" }), "CONFLICT");
  await rejectsWith(caller().vendor.inviteAdmin({ token: ownerToken, email: `nobody-${suffix}@example.test`, firstName: "No", lastName: "Body" }), "PRECONDITION_FAILED");

  const invited = await caller().vendor.inviteAdmin({ token: ownerToken, email, firstName: "Team", lastName: "Admin" });
  assert.equal(invited.userId, admin.id);
  assert.equal(invited.emailSent, false);
  await rejectsWith(caller().vendor.inviteAdmin({ token: ownerToken, email, firstName: "Team", lastName: "Admin" }), "CONFLICT");

  // The admin now sees the same business and its team, as an admin.
  const adminView = await caller().vendor.overview({ token: adminToken });
  assert.equal(adminView.vendor.id, vendor.id);
  assert.equal(adminView.myRole, "admin");
  const team = await caller().vendor.team({ token: adminToken });
  assert.ok(team.members.some((m) => m.userId === owner.id && m.role === "owner"));
  assert.ok(team.members.some((m) => m.userId === admin.id && m.role === "admin"));
  assert.ok((await vendorTeamUserIds(vendor.id)).includes(admin.id), "Admins get the vendor's notifications");
  const [welcome] = await db.select().from(notifications).where(and(eq(notifications.userId, admin.id), eq(notifications.type, "vendor_team_added"))).limit(1);
  assert.ok(welcome);

  // Money and team changes stay with the owner.
  await rejectsWith(caller().vendor.startEscrowFunding({ token: adminToken, amountKobo: 100_000 }), "FORBIDDEN");
  await rejectsWith(caller().vendor.rotateWebhookCredential({ token: adminToken }), "FORBIDDEN");
  await rejectsWith(caller().vendor.inviteAdmin({ token: adminToken, email: `x-${suffix}@example.test`, firstName: "X", lastName: "Y" }), "FORBIDDEN");
  await rejectsWith(caller().vendor.removeAdmin({ token: adminToken, userId: owner.id }), "FORBIDDEN");
  await rejectsWith(caller().vendor.removeAdmin({ token: ownerToken, userId: owner.id }), "BAD_REQUEST");

  // Removing the admin closes the workspace to them; the audit log records both changes.
  assert.deepEqual(await caller().vendor.removeAdmin({ token: ownerToken, userId: admin.id }), { removed: true });
  await rejectsWith(caller().vendor.overview({ token: adminToken }), "NOT_FOUND");
  const audit = await db.select().from(auditLogs).where(and(eq(auditLogs.entityType, "vendor"), eq(auditLogs.entityId, String(vendor.id))));
  assert.ok(audit.some((row) => row.action === "vendor_team.admin_added"));
  assert.ok(audit.some((row) => row.action === "vendor_team.admin_removed"));
  assert.equal((await db.select().from(vendorMembers).where(eq(vendorMembers.userId, admin.id))).length, 0);

  console.log("Vendor team journey verified: add, shared workspace, owner-only money/team actions, removal, audit.");
}

main().then(() => process.exit(0)).catch((error) => { console.error(error); process.exit(1); });
