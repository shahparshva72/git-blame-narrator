import { Link2, Lock } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

type ShareButtonProps = {
  isPrivate: boolean
}

export function ShareButton({ isPrivate }: ShareButtonProps) {
  const copyLink = async () => {
    const url = window.location.href

    if (navigator.share) {
      try {
        await navigator.share({
          title: "Git Blame Narrator",
          url,
        })
        return
      } catch {
        // fall through to clipboard
      }
    }

    await navigator.clipboard.writeText(url)
    toast.success(
      isPrivate
        ? "Link copied. Only users with repo access can open this private narrative."
        : "Shareable link copied to clipboard.",
    )
  }

  return (
    <div className="flex items-center gap-2">
      {isPrivate ? (
        <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
          <Lock className="size-3.5" />
          Repo access required
        </span>
      ) : null}
      <Button onClick={() => void copyLink()} size="sm" variant="outline">
        <Link2 className="size-4" />
        Share
      </Button>
    </div>
  )
}
