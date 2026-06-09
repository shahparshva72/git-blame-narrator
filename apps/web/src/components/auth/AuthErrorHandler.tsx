import { useEffect, useRef } from "react"
import { useSearchParams } from "react-router"
import { toast } from "sonner"

export function AuthErrorHandler() {
  const [searchParams, setSearchParams] = useSearchParams()
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) {
      return
    }

    const authError = searchParams.get("auth_error")
    if (!authError) {
      return
    }

    handled.current = true
    toast.error("GitHub sign-in failed", {
      description: authError,
    })

    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete("auth_error")
    setSearchParams(nextParams, { replace: true })
  }, [searchParams, setSearchParams])

  return null
}
