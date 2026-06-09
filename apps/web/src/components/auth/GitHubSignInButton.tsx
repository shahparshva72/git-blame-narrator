import { Github } from "lucide-react"
import { useLocation } from "react-router"
import { Button } from "@/components/ui/button"
import { githubSignInUrl } from "@/lib/auth"
import { cn } from "@/lib/utils"

type GitHubSignInButtonProps = {
  redirectTo?: string
  className?: string
  size?: "default" | "sm" | "lg"
  variant?: "default" | "outline" | "secondary"
}

export function GitHubSignInButton({
  redirectTo,
  className,
  size = "default",
  variant = "default",
}: GitHubSignInButtonProps) {
  const location = useLocation()
  const destination = redirectTo ?? `${location.pathname}${location.search}`

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={cn(className)}
      onClick={() => {
        window.location.assign(githubSignInUrl(destination))
      }}
    >
      <Github />
      Sign in with GitHub
    </Button>
  )
}
