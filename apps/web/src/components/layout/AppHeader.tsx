import { GitBranch } from "lucide-react"
import { Link } from "react-router"
import { AuthControls } from "@/components/auth/AuthControls"
import { ThemeToggle } from "@/components/layout/ThemeToggle"

export function AppHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/90 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link to="/" className="group flex items-center gap-2.5">
          <div className="rounded-lg bg-primary/10 p-2 text-primary transition-colors group-hover:bg-primary/15">
            <GitBranch className="size-4" />
          </div>
          <div className="flex flex-col">
            <span className="font-serif text-base font-semibold tracking-tight">Git Blame Narrator</span>
            <span className="hidden text-[10px] font-medium tracking-[0.15em] text-muted-foreground uppercase sm:block">
              Code history stories
            </span>
          </div>
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <AuthControls />
        </div>
      </div>
    </header>
  )
}
