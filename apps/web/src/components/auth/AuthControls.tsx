import { GitHubSignInButton } from "@/components/auth/GitHubSignInButton"
import { UserMenu } from "@/components/auth/UserMenu"
import { Skeleton } from "@/components/ui/skeleton"
import { useMe } from "@/hooks/use-auth"
import { isAuthenticated } from "@/lib/auth"

export function AuthControls() {
  const { data, isLoading } = useMe()

  if (isLoading) {
    return <Skeleton className="h-8 w-28 rounded-md" />
  }

  if (isAuthenticated(data)) {
    return <UserMenu user={data.user} />
  }

  return <GitHubSignInButton size="sm" variant="outline" />
}
