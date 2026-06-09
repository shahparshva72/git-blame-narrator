export type AuthUser = {
  id: string
  username: string | null
  displayName: string
  email: string
  avatarUrl: string | null
}

export type MeAuthenticated = {
  authenticated: true
  user: AuthUser
  scopes: string[]
}

export type MeUnauthenticated = {
  authenticated: false
}

export type MeResponse = MeAuthenticated | MeUnauthenticated

export type DisconnectResponse = {
  message: string
}

export type LogoutResponse = {
  message: string
}

export const isAuthenticated = (me: MeResponse | undefined): me is MeAuthenticated =>
  me?.authenticated === true

export const githubSignInUrl = (redirectTo: string) => {
  const params = new URLSearchParams({ redirect_to: redirectTo })
  return `/auth/github?${params.toString()}`
}
