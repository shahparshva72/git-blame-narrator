import { ChevronDown, ExternalLink, Loader2 } from "lucide-react"
import { useState } from "react"
import { CommitDiffView } from "@/components/narrative/CommitDiffView"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { useCommitDiff } from "@/hooks/use-commit-diff"
import { githubCommitUrl } from "@/lib/narrative-utils"
import type { NarrativeCommit } from "@/lib/narrative"
import { cn } from "@/lib/utils"

type CommitListProps = {
  commits: NarrativeCommit[]
  repo: string
  narrativeId: string
  limit?: number
}

type CommitRowProps = {
  commit: NarrativeCommit
  repo: string
  narrativeId: string
}

function CommitRow({ commit, repo, narrativeId }: CommitRowProps) {
  const [open, setOpen] = useState(false)
  const { data, isLoading, isError, error } = useCommitDiff(narrativeId, commit.hash, open)

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <li className="overflow-hidden rounded-md border bg-background/60">
        <div className="flex items-start gap-3 p-3">
          <a
            className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-primary hover:underline"
            href={githubCommitUrl(repo, commit.hash)}
            rel="noreferrer noopener"
            target="_blank"
          >
            {commit.shortHash}
            <ExternalLink className="size-3" />
          </a>
          <CollapsibleTrigger className="flex min-w-0 flex-1 items-start gap-3 text-left text-sm transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="font-medium text-foreground">{commit.message}</p>
              <p className="text-xs text-muted-foreground">
                {commit.author.name} · {new Date(commit.date).toLocaleString()}
              </p>
            </div>
            <ChevronDown
              className={cn(
                "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform",
                open && "rotate-180",
              )}
            />
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent className="border-t bg-muted/10 px-3 py-3">
          {isLoading ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Loading diff…
            </div>
          ) : isError ? (
            <p className="py-4 text-sm text-destructive">
              {error instanceof Error ? error.message : "Failed to load diff."}
            </p>
          ) : (
            <CommitDiffView diff={data?.diff ?? ""} filePath={data?.filePath} />
          )}
        </CollapsibleContent>
      </li>
    </Collapsible>
  )
}

export function CommitList({ commits, repo, narrativeId, limit }: CommitListProps) {
  const visible = limit ? commits.slice(0, limit) : commits
  const hiddenCount = limit ? Math.max(commits.length - limit, 0) : 0

  if (commits.length === 0) {
    return <p className="text-sm text-muted-foreground">No commits in this period.</p>
  }

  return (
    <ul className="space-y-2">
      {visible.map((commit) => (
        <CommitRow key={commit.hash} commit={commit} narrativeId={narrativeId} repo={repo} />
      ))}
      {hiddenCount > 0 ? (
        <li className="text-xs text-muted-foreground">+{hiddenCount} more commits</li>
      ) : null}
    </ul>
  )
}
