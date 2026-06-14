import { Github, Link2Off, LogOut, Shield } from "lucide-react"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { GitHubSignInButton } from "@/components/auth/GitHubSignInButton"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useDisconnect, useLogout, useMe } from "@/hooks/use-auth"
import { isAuthenticated } from "@/lib/auth"

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

function scopeLabel(scope: string) {
  switch (scope) {
    case "repo":
      return "Repository access"
    case "read:user":
      return "Read profile"
    case "user:email":
      return "Read email"
    default:
      return scope
  }
}

export function SettingsPage() {
  const navigate = useNavigate()
  const { data, isLoading, isError } = useMe()
  const disconnect = useDisconnect()
  const logout = useLogout()

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 px-6 py-10">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    )
  }

  if (isError || !isAuthenticated(data)) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-lg flex-col justify-center px-6 py-16">
        <Card>
          <CardHeader>
            <CardTitle className="font-serif">Profile &amp; settings</CardTitle>
            <CardDescription>
              Sign in with GitHub to connect your account and access private repositories.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GitHubSignInButton redirectTo="/settings" className="w-full" size="lg" />
          </CardContent>
        </Card>
      </div>
    )
  }

  const { user, scopes } = data

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-6 py-10 lg:py-12">
      <div className="animate-fade-in-up">
        <h1 className="font-serif text-2xl font-semibold tracking-tight">Profile &amp; settings</h1>
        <p className="text-muted-foreground">
          Manage your GitHub connection and account preferences.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-serif">
            <Github className="size-5" />
            Connected account
          </CardTitle>
          <CardDescription>Your GitHub identity linked to Git Blame Narrator.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar size="lg">
              {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt={user.displayName} /> : null}
              <AvatarFallback>{initials(user.displayName)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate font-medium">{user.displayName}</p>
              {user.username ? (
                <p className="truncate text-sm text-muted-foreground">@{user.username}</p>
              ) : null}
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Shield className="size-4 text-muted-foreground" />
              Granted permissions
            </div>
            <div className="flex flex-wrap gap-2">
              {scopes.length > 0 ? (
                scopes.map((scope) => (
                  <Badge key={scope} variant="accent">
                    {scopeLabel(scope)}
                  </Badge>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No scopes recorded.</p>
              )}
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant="destructive"
              disabled={disconnect.isPending}
              onClick={() => {
                disconnect.mutate(undefined, {
                  onSuccess: () => {
                    toast.success("GitHub account disconnected")
                    navigate("/")
                  },
                  onError: () => {
                    toast.error("Failed to disconnect GitHub account")
                  },
                })
              }}
            >
              {disconnect.isPending ? <Spinner /> : <Link2Off />}
              Disconnect GitHub
            </Button>
            <Button
              variant="outline"
              disabled={logout.isPending}
              onClick={() => {
                logout.mutate(undefined, {
                  onSuccess: () => {
                    toast.success("Signed out")
                    navigate("/")
                  },
                  onError: () => {
                    toast.error("Failed to sign out")
                  },
                })
              }}
            >
              {logout.isPending ? <Spinner /> : <LogOut />}
              Sign out
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
