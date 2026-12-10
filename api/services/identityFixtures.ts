import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { identityCases, users, type IdentityCase } from "@db/schema";
import { getDb } from "../queries/connection";
import {
  ensureIdentityCase,
  recordIdentityConsent,
  recordIdentityEvidence,
  reviewIdentityCase,
  routeIdentityCaseToReview,
  submitIdentityCase,
} from "./identity";
import { identityApprovalValid, requiredEvidence } from "./identityPolicy";
import { completeSyntheticEnrollment } from "./assuranceFixtures";

const providers = {
  document_ocr: "paddleocr-synthetic",
  document_structure: "docling-synthetic",
  vlm_extraction: "vlm-synthetic",
  registry_kyb: "registry-synthetic",
  bank_name_match: "bank-match-synthetic",
  capture_integrity: "capture-synthetic",
  liveness: "liveness-synthetic",
  deepfake: "deepfake-synthetic",
  face_match: "face-match-synthetic",
  reviewer_attestation: "reviewer-synthetic",
} as const;

export async function processSyntheticIdentityCase(caseId: number, actorUserId: number) {
  const [identityCase] = await getDb().select().from(identityCases).where(eq(identityCases.id, caseId)).limit(1);
  if (!identityCase) throw new TRPCError({ code: "NOT_FOUND", message: "Identity case not found" });
  if (identityCase.providerMode !== "sandbox" || identityCase.reviewMethod !== "synthetic") throw new TRPCError({ code: "FORBIDDEN", message: "Test results can't be used on a real check" });
  if (!["submitted", "processing", "needs_more_info"].includes(identityCase.state)) throw new TRPCError({ code: "CONFLICT", message: "Submit the check before running test checks" });
  for (const kind of requiredEvidence(identityCase.caseType) as (keyof typeof providers)[]) {
    await recordIdentityEvidence({
      caseId,
      actorUserId,
      kind,
      provider: providers[kind],
      state: "passed",
      score: 0.99,
      threshold: 0.9,
      inputSha256: `${String(caseId).padStart(8, "0")}${"0".repeat(56)}`.slice(0, 64),
      modelVersion: "synthetic-control-fixture-v1",
      qualityFlags: ["synthetic_only"],
      findings: { provider_outcome: "passed", template_stored: false, review_code: kind },
    });
  }
  const updated = await routeIdentityCaseToReview(caseId, actorUserId);
  return { caseRef: updated.caseRef, state: updated.state, synthetic: true, providerEvaluationImplied: false };
}

export async function completeSyntheticIdentityWorkflow(input: {
  caseType: IdentityCase["caseType"];
  subjectType: "user" | "vendor";
  subjectId: number;
  requestUserId: number;
  reviewerUserId: number;
  campusId?: number | null;
  vendorId?: number | null;
  triggerEvent?: string;
}) {
  // Opening an ID check clears "bank confirmed" (only the bank check sets it). A fixture whose bank account was
  // set up as confirmed keeps it, as it would after a real bank check following the approval.
  const [subjectUser] = input.subjectType === "user" ? await getDb().select({ bankNameMatch: users.bankNameMatch }).from(users).where(eq(users.id, input.subjectId)).limit(1) : [];
  const keepBankConfirmed = async () => {
    if (subjectUser?.bankNameMatch) await getDb().update(users).set({ bankNameMatch: true }).where(eq(users.id, input.subjectId));
  };
  const opened = await ensureIdentityCase({
    caseType: input.caseType,
    subjectType: input.subjectType,
    subjectId: input.subjectId,
    requestedByUserId: input.requestUserId,
    campusId: input.campusId,
    vendorId: input.vendorId,
    triggerEvent: input.triggerEvent || "sandbox.identity_fixture_requested",
    reviewMethod: "synthetic",
  });
  let identityCase = opened.identityCase;
  if (identityApprovalValid(identityCase)) {
    if (["representative_kyc", "campus_lead_kyc"].includes(input.caseType)) await completeSyntheticEnrollment({ userId: input.subjectId, reviewerUserId: input.reviewerUserId });
    await keepBankConfirmed();
    return { identityCase, synthetic: true, alreadyApproved: true };
  }
  for (const purpose of ["identity_verification", "biometric_liveness"] as const) {
    await recordIdentityConsent({ caseId: identityCase.id, actorUserId: input.requestUserId, purpose });
  }
  // A case the app opened earlier (e.g. on accepting an invitation) waits for manual review with uploaded documents;
  // the fixture reviews it the synthetic way instead, before it is submitted.
  if (identityCase.reviewMethod === "manual" && ["draft", "needs_more_info"].includes(identityCase.state)) {
    [identityCase] = await getDb().update(identityCases).set({ reviewMethod: "synthetic", updatedAt: new Date() }).where(eq(identityCases.id, identityCase.id)).returning();
  }
  if (["draft", "needs_more_info"].includes(identityCase.state)) identityCase = await submitIdentityCase(identityCase.id, input.requestUserId);
  if (["submitted", "processing"].includes(identityCase.state)) await processSyntheticIdentityCase(identityCase.id, input.reviewerUserId);
  const reviewed = await reviewIdentityCase({
    caseId: identityCase.id,
    actorUserId: input.reviewerUserId,
    decision: "approve",
    reason: "Test check approved. No real ID was verified.",
  });
  if (["representative_kyc", "campus_lead_kyc"].includes(input.caseType)) await completeSyntheticEnrollment({ userId: input.subjectId, reviewerUserId: input.reviewerUserId });
  await keepBankConfirmed();
  return { identityCase: reviewed.identityCase, synthetic: true, alreadyApproved: false };
}
