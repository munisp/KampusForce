import { useQuery } from "@tanstack/react-query";

type SystemStatus = { status?: string; mode?: string; paymentsTest?: boolean; checks?: { database?: string; worker?: string } };

export function useSystemStatus() {
  const query = useQuery({
    queryKey: ["system-status"],
    queryFn: async () => (await (await fetch("/api/health/ready")).json()) as SystemStatus,
    refetchInterval: 60_000,
    retry: false,
  });
  const data = query.data;
  const unreachable = query.isError || (!query.isLoading && !data?.status);
  const headline = query.isLoading ? "Checking…" : unreachable ? "Can't check the system" : data?.status === "ready" ? "All systems working" : data?.checks?.database === "down" ? "System problem" : "Some updates are delayed";
  return { headline, healthy: data?.status === "ready", checking: query.isLoading, testMode: data?.mode === "sandbox", live: data?.mode === "live", paymentsTest: Boolean(data?.paymentsTest) };
}
