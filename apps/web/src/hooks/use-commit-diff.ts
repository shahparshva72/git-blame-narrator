import { useQuery } from "@tanstack/react-query"
import { getCommitDiff } from "@/lib/narrative"

export function commitDiffQueryKey(narrativeId: string, commitHash: string) {
  return ["narrative", narrativeId, "diff", commitHash] as const
}

export function useCommitDiff(narrativeId: string, commitHash: string, enabled: boolean) {
  return useQuery({
    queryKey: commitDiffQueryKey(narrativeId, commitHash),
    queryFn: () => getCommitDiff(narrativeId, commitHash),
    enabled,
    staleTime: 5 * 60_000,
  })
}
