import { ExternalLink, Sparkles } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { MarkdownContent } from "@/components/narrative/MarkdownContent"
import type { NarrativePhase } from "@/lib/narrative"
import { githubCommitUrl } from "@/lib/narrative-utils"

type PhaseCardProps = {
  phase: NarrativePhase
  repo: string
  formattedStart: string
  formattedEnd: string
}

export function PhaseCard({ phase, repo, formattedStart, formattedEnd }: PhaseCardProps) {
  return (
    <article className="rounded-xl border bg-card/50 p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold tracking-tight">{phase.title}</h3>
            {phase.turningPoint ? (
              <Badge className="gap-1" variant="default">
                <Sparkles className="size-3" />
                Turning point
              </Badge>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            {formattedStart} – {formattedEnd} · {phase.commits.length} commits
          </p>
        </div>
      </div>

      <MarkdownContent className="prose-sm mb-4" content={phase.summary} />

      {phase.keyChanges.length > 0 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          {phase.keyChanges.map((change) => (
            <Badge key={change} variant="secondary">
              {change}
            </Badge>
          ))}
        </div>
      ) : null}

      {phase.commits.length > 0 ? (
        <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Commits in this phase
          </p>
          <ul className="space-y-2">
            {phase.commits.slice(0, 6).map((commit) => (
              <li key={commit.hash} className="flex items-start gap-2 text-sm">
                <a
                  className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-primary hover:underline"
                  href={githubCommitUrl(repo, commit.hash)}
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  {commit.shortHash}
                  <ExternalLink className="size-3" />
                </a>
                <span className="min-w-0 text-foreground/90">
                  <span className="font-medium">{commit.author.name}</span>
                  <span className="text-muted-foreground"> · </span>
                  {commit.message}
                </span>
              </li>
            ))}
          </ul>
          {phase.commits.length > 6 ? (
            <p className="text-xs text-muted-foreground">
              +{phase.commits.length - 6} more commits in this phase
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
