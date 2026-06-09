import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ApiError, apiFetch } from "@/lib/api"
import type { DisconnectResponse, LogoutResponse, MeResponse } from "@/lib/auth"

export const authQueryKey = ["auth", "me"] as const

export function useMe() {
  return useQuery({
    queryKey: authQueryKey,
    queryFn: () => apiFetch<MeResponse>("/api/me"),
    staleTime: 60_000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 401) {
        return false
      }
      return failureCount < 2
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      apiFetch<LogoutResponse>("/auth/logout", {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.setQueryData<MeResponse>(authQueryKey, { authenticated: false })
    },
  })
}

export function useDisconnect() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      apiFetch<DisconnectResponse>("/api/me/disconnect", {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.setQueryData<MeResponse>(authQueryKey, { authenticated: false })
    },
  })
}
