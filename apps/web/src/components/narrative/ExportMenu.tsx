import { Copy, Download } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { downloadNarrativeMarkdown, fetchNarrativeMarkdown } from "@/lib/narrative"

type ExportMenuProps = {
  narrativeId: string
  filePath: string
}

export function ExportMenu({ narrativeId, filePath }: ExportMenuProps) {
  const [busy, setBusy] = useState(false)

  const runExport = async (action: "download" | "copy") => {
    setBusy(true)
    try {
      if (action === "download") {
        await downloadNarrativeMarkdown(narrativeId, filePath)
        toast.success("Markdown downloaded.")
        return
      }

      const markdown = await fetchNarrativeMarkdown(narrativeId)
      await navigator.clipboard.writeText(markdown)
      toast.success("Markdown copied to clipboard.")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button disabled={busy} size="sm" variant="outline">
          <Download className="size-4" />
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => void runExport("download")}>
          <Download className="size-4" />
          Download .md
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void runExport("copy")}>
          <Copy className="size-4" />
          Copy markdown
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
