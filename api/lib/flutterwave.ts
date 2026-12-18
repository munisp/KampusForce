import { TRPCError } from "@trpc/server";

// Flutterwave is KampusForce's payment provider: vendor escrow checkout, rep bank checks and payouts.
// A live key (FLWSECK-…, no "_TEST") only works once the live cutover is authorised, so a dev box
// never moves real money by accident.
export const FLUTTERWAVE = "https://api.flutterwave.com/v3";

/** API base: the real Flutterwave by default; dev points FLUTTERWAVE_BASE_URL at the NewWave Integration Hub simulation. */
export function flutterwaveBaseUrl(env: NodeJS.ProcessEnv = process.env) {
  return (env.FLUTTERWAVE_BASE_URL || FLUTTERWAVE).trim().replace(/\/+$/, "");
}

export function flutterwaveConfigured(env: NodeJS.ProcessEnv = process.env) {
  return Boolean((env.FLUTTERWAVE_SECRET_KEY || "").trim());
}

export function flutterwaveTestMode(env: NodeJS.ProcessEnv = process.env) {
  return (env.FLUTTERWAVE_SECRET_KEY || "").includes("_TEST");
}

export function flutterwaveSecretKey(env: NodeJS.ProcessEnv = process.env, notConfigured = "Payments aren't set up yet. Ask Operations.") {
  const key = (env.FLUTTERWAVE_SECRET_KEY || "").trim();
  if (!key) throw new TRPCError({ code: "PRECONDITION_FAILED", message: notConfigured });
  if (!flutterwaveTestMode(env) && env.KF_LIVE_CUTOVER_AUTHORIZED !== "true") {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "A live Flutterwave key needs an authorised cutover." });
  }
  return key;
}

export type FlutterwaveResult = { ok: boolean; status: number; message: string; data: Record<string, unknown> | unknown[] | undefined };

/** One Flutterwave call. Body `status` is "success" on success; HTTP errors and timeouts come back as ok=false. */
export async function flutterwave(path: string, init: RequestInit = {}, request: typeof fetch = fetch, timeoutMs = 20_000): Promise<FlutterwaveResult> {
  let res: Response;
  try {
    res = await request(`${flutterwaveBaseUrl()}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${flutterwaveSecretKey()}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof TRPCError) throw error;
    return { ok: false, status: 0, message: "unreachable", data: undefined };
  }
  const body = (await res.json().catch(() => ({}))) as { status?: string; message?: string; data?: Record<string, unknown> | unknown[] };
  return { ok: res.ok && body.status === "success", status: res.status, message: body.message || "", data: body.data };
}
