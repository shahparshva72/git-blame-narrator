import type { ReactNode } from "react"
import { AuthErrorHandler } from "@/components/auth/AuthErrorHandler"
import { AppHeader } from "@/components/layout/AppHeader"

type AppLayoutProps = {
  children: ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="min-h-screen">
      <AuthErrorHandler />
      <AppHeader />
      <main>{children}</main>
    </div>
  )
}
