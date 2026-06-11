import { useQuery } from "@tanstack/react-query"
import { ApiError } from "@/lib/api"
import { listNarratives } from "@/lib/narrative"

export const narrativesQueryKey = ["narratives", "mine"] as const

export function useMyNarratives(enabled = true) {
  return useQuery({
    queryKey: narrativesQueryKey,
    queryFn: listNarratives,
    enabled,
    staleTime: 30_000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 401) {
        return false
      }
      return failureCount < 2
    },
  })
}

