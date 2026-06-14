import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  GitCommitHorizontal,
  Loader2,
  Sparkles,
  Users,
} from "lucide-react"
import { Link, useParams } from "react-router"
import { AuthorActivityChart } from "@/components/narrative/AuthorActivityChart"
import { AuthorInfluenceCard } from "@/components/narrative/AuthorInfluenceCard"
import { MarkdownContent } from "@/components/narrative/MarkdownContent"
import { NarrativeStats } from "@/components/narrative/NarrativeStats"
import { ExportMenu } from "@/components/narrative/ExportMenu"
import { ShareButton } from "@/components/narrative/ShareButton"
import { Timeline } from "@/components/narrative/Timeline"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getNarrative } from "@/lib/narrative"
import { formatNarrativeDate, githubFileUrl } from "@/lib/narrative-utils"

export function NarrativePage() {
  const { id } = useParams()
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["narrative", id],
    queryFn: () => getNarrative(id!),
    enabled: Boolean(id),
  })

  if (!id) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-muted-foreground">Missing narrative id.</p>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl items-center justify-center px-6 py-16">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
          <span>Loading narrative…</span>
        </div>
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <Card>
          <CardHeader>
            <CardTitle>Unable to load narrative</CardTitle>
            <CardDescription>
              {error instanceof Error ? error.message : "Something went wrong."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link className="text-sm text-primary underline-offset-4 hover:underline" to="/">
              Back to home
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  const maxImpactScore = data.keyShapers[0]?.impactScore ?? 0

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 lg:py-12">
      <div className="mb-8 space-y-5 animate-fade-in-up">
        <Button asChild className="-ml-2 w-fit" size="sm" variant="ghost">
          <Link to="/">
            <ArrowLeft className="size-4" />
            Back
          </Link>
        </Button>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">{data.repo}</Badge>
            {data.isPrivate ? <Badge variant="outline">Private</Badge> : null}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-mono text-3xl font-bold tracking-tight text-foreground lg:text-4xl">
                {data.filePath}
              </h1>
              <p className="mt-2 text-muted-foreground">
                A generated biography of this file&apos;s git history.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ExportMenu filePath={data.filePath} narrativeId={data.id} />
              <ShareButton isPrivate={data.isPrivate} />
              <Button asChild className="shrink-0" size="sm" variant="outline">
                <a href={githubFileUrl(data.repo, data.filePath)} rel="noreferrer noopener" target="_blank">
                  View on GitHub
                  <ExternalLink className="size-4" />
                </a>
              </Button>
            </div>
          </div>

          <NarrativeStats formattedDate={formatNarrativeDate(data.generatedAt)} narrative={data} />
        </div>
      </div>

      <Tabs className="gap-6" defaultValue="story">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="story">
            <BookOpen className="size-4" />
            Story
          </TabsTrigger>
          <TabsTrigger value="timeline">
            <GitCommitHorizontal className="size-4" />
            Timeline
          </TabsTrigger>
          <TabsTrigger value="authors">
            <Users className="size-4" />
            Authors
          </TabsTrigger>
        </TabsList>

        <TabsContent value="story" className="space-y-6">
          <Card className="overflow-hidden border-primary/15">
            <CardHeader className="border-b border-border/60 bg-muted/30">
              <CardTitle className="flex items-center gap-2 font-serif text-lg">
                <BookOpen className="size-5 text-primary" />
                Full story
              </CardTitle>
              <CardDescription>The synthesized narrative from commit history.</CardDescription>
            </CardHeader>
            <CardContent className="max-w-prose pt-6">
              <MarkdownContent content={data.fullStory} />
            </CardContent>
          </Card>

          {data.turningPoints.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-serif text-lg">
                  <Sparkles className="size-5 text-primary" />
                  Turning points
                </CardTitle>
                <CardDescription>
                  Inflection moments that changed the file&apos;s direction.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                {data.turningPoints.map((phase) => (
                  <div
                    key={phase.id}
                    className="rounded-xl border border-primary/15 bg-muted/30 p-4 transition-colors hover:border-primary/30"
                  >
                    <h3 className="mb-1 font-serif font-semibold">{phase.title}</h3>
                    <p className="mb-2 text-xs text-muted-foreground">
                      {formatNarrativeDate(phase.startDate)} – {formatNarrativeDate(phase.endDate)}
                    </p>
                    <MarkdownContent className="prose-sm line-clamp-6" content={phase.summary} />
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="timeline">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-serif text-lg">
                <GitCommitHorizontal className="size-5 text-primary" />
                Interactive timeline
              </CardTitle>
              <CardDescription>
                Expand each phase to read the summary and browse underlying commits.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Timeline narrativeId={data.id} phases={data.phases} repo={data.repo} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="authors" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-serif text-lg">
                <Users className="size-5 text-primary" />
                Activity over time
              </CardTitle>
              <CardDescription>Commits per author across the file&apos;s history.</CardDescription>
            </CardHeader>
            <CardContent>
              <AuthorActivityChart narrative={data} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-serif">Key shapers</CardTitle>
              <CardDescription>Contributors ranked by overall impact on this file.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              {data.keyShapers.slice(0, 6).map((shaper) => (
                <AuthorInfluenceCard key={shaper.author.email} maxImpactScore={maxImpactScore} shaper={shaper} />
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
