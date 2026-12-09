import { trpc } from "@/providers/trpc";
import { useWorkspace } from "@/providers/workspace";

/** How many new reps are waiting on staff: enrolment proofs to check and reps ready to activate. */
export function useNewRepCounts() {
  const { token, user } = useWorkspace();
  const staff = ["ops", "admin", "finance"].includes(user.role);
  const assurance = trpc.assurance.overview.useQuery({ token }, { enabled: staff });
  const reps = trpc.ops.repsToActivate.useQuery({ token }, { enabled: staff });
  const enrolments = assurance.data?.scope === "operations" ? assurance.data.enrollments.filter((row) => row.attestation.state === "submitted").length : 0;
  return { enrolments, toActivate: reps.data?.filter((r) => r.ready).length ?? 0 };
}
