import { GitBranch } from "lucide-react"
import { Link } from "react-router"
import { AuthControls } from "@/components/auth/AuthControls"
import { ThemeToggle } from "@/components/layout/ThemeToggle"

export function AppHeader() {
  return (
    <header className="border-b bg-card/80 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <div className="rounded-md bg-primary/10 p-1.5 text-primary">
            <GitBranch className="size-4" />
          </div>
          <span>Git Blame Narrator</span>
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <AuthControls />
        </div>
      </div>
    </header>
  )
}
