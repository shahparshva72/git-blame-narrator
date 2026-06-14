import { FileText, GitCommitHorizontal, Loader2, Lock, Users } from "lucide-react"
import { Link } from "react-router"
import { GitHubSignInButton } from "@/components/auth/GitHubSignInButton"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useMyNarratives } from "@/hooks/use-narratives"
import { formatRelativeTime } from "@/lib/narrative-utils"

type NarrativeHistoryPanelProps = {
  signedIn: boolean
}

export function NarrativeHistoryPanel({ signedIn }: NarrativeHistoryPanelProps) {
  const { data: narratives, isLoading, isError } = useMyNarratives(signedIn)

  if (!signedIn) {
    return (
      <Card className="lg:sticky lg:top-24">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-serif text-lg">
            <FileText className="size-5 text-primary" />
            Recent stories
          </CardTitle>
          <CardDescription>Sign in to revisit stories you have generated.</CardDescription>
        </CardHeader>
        <CardContent>
          <GitHubSignInButton className="w-full" variant="outline" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="lg:sticky lg:top-24">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-serif text-lg">
          <FileText className="size-5 text-primary" />
          Recent stories
        </CardTitle>
        <CardDescription>
          {narratives?.length
            ? `${narratives.length} saved ${narratives.length === 1 ? "story" : "stories"}`
            : "Generated stories appear here for quick access."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading your narratives…
          </div>
        ) : isError ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Could not load your narratives. Try refreshing the page.
          </p>
        ) : narratives && narratives.length > 0 ? (
          <ul className="max-h-[min(70vh,32rem)] space-y-2 overflow-y-auto pr-1">
            {narratives.map((item) => (
              <li key={item.id}>
                <Link
                  to={`/narrative/${item.id}`}
                  className="group block rounded-xl border bg-card p-3 transition-colors hover:border-primary/30 hover:bg-muted/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-sm font-medium group-hover:text-primary">
                        {item.filePath}
                      </p>
                      <p className="truncate font-serif text-xs text-muted-foreground">{item.repo}</p>
                    </div>
                    {item.isPrivate ? (
                      <Badge variant="outline" className="shrink-0 gap-1 text-[10px]">
                        <Lock className="size-3" />
                        Private
                      </Badge>
                    ) : null}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <GitCommitHorizontal className="size-3" />
                      {item.totalCommits} commits
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3" />
                      {item.totalAuthors} authors
                    </span>
                    <span>{formatRelativeTime(item.generatedAt)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border border-dashed border-border/80 bg-muted/30 px-4 py-10 text-center">
            <FileText className="mx-auto mb-3 size-8 text-muted-foreground/60" />
            <p className="text-sm font-medium">No narratives yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Generate your first story using the form.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
