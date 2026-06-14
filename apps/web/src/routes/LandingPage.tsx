import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Loader2, Lock } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { GitHubSignInButton } from "@/components/auth/GitHubSignInButton"
import { NarrativeHistoryPanel } from "@/components/narrative/NarrativeHistoryPanel"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { useMe } from "@/hooks/use-auth"
import { narrativesQueryKey } from "@/hooks/use-narratives"
import { isAuthenticated } from "@/lib/auth"
import {
  createNarrative,
  jobStatusLabel,
  NarrativeApiError,
  pollJobUntilComplete,
} from "@/lib/narrative"

function isLikelyPrivateRepoUrl(url: string) {
  const trimmed = url.trim()
  if (!trimmed) {
    return false
  }

  try {
    const parsed = new URL(trimmed)
    const segments = parsed.pathname.split("/").filter(Boolean)
    return parsed.hostname === "github.com" && segments.length >= 2
  } catch {
    return false
  }
}

export function LandingPage() {
  const [repoUrl, setRepoUrl] = useState("")
  const [filePath, setFilePath] = useState("")
  const [showPrivatePrompt, setShowPrivatePrompt] = useState(false)
  const [loadingLabel, setLoadingLabel] = useState("Starting…")
  const [loadingProgress, setLoadingProgress] = useState(10)
  const { data: me } = useMe()
  const signedIn = isAuthenticated(me)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const generateMutation = useMutation({
    mutationFn: async (input: { repoUrl: string; filePath: string }) => {
      const result = await createNarrative(input)
      if (!result.async) {
        return result.narrative.id
      }

      return pollJobUntilComplete(result.jobId, (job) => {
        setLoadingLabel(jobStatusLabel(job.status))
        if (job.totalPhases > 0) {
          setLoadingProgress(Math.min(95, 20 + (job.completedPhases / job.totalPhases) * 75))
        }
      })
    },
    onSuccess: (narrativeId) => {
      if (signedIn) {
        void queryClient.invalidateQueries({ queryKey: narrativesQueryKey })
      }
      navigate(`/narrative/${narrativeId}`)
    },
    onError: (error) => {
      if (error instanceof NarrativeApiError && error.action === "github_auth_required") {
        setShowPrivatePrompt(true)
        toast.error("Sign in with GitHub to access this private repository.")
        return
      }

      toast.error(error instanceof Error ? error.message : "Failed to generate narrative.")
    },
  })

  const isGenerating = generateMutation.isPending

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 lg:py-20">
      <div className="mb-12 max-w-2xl animate-fade-in-up">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-foreground lg:text-5xl">
          Every file has a story.
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground animate-fade-in-up animate-delay-100">
          Turn git blame into a readable biography of how a file evolved.
        </p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
        <Card className="animate-fade-in-up animate-delay-200">
          <CardHeader>
            <CardTitle>Generate a narrative</CardTitle>
            <CardDescription>
              Enter a GitHub repository URL and file path to explore its history. Private repos
              require GitHub sign-in.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault()
                if (!repoUrl.trim() || !filePath.trim()) {
                  toast.error("Enter both a repository URL and file path.")
                  return
                }

                if (!signedIn && isLikelyPrivateRepoUrl(repoUrl)) {
                  setShowPrivatePrompt(true)
                  return
                }

                setShowPrivatePrompt(false)
                setLoadingLabel("Starting…")
                setLoadingProgress(10)

                generateMutation.mutate({
                  repoUrl: repoUrl.trim(),
                  filePath: filePath.trim(),
                })
              }}
            >
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="repo-url">
                  Repository URL
                </label>
                <Input
                  id="repo-url"
                  placeholder="https://github.com/owner/repo"
                  value={repoUrl}
                  disabled={isGenerating}
                  onChange={(event) => {
                    setRepoUrl(event.target.value)
                    setShowPrivatePrompt(false)
                  }}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="file-path">
                  File path
                </label>
                <Input
                  id="file-path"
                  placeholder="src/App.tsx"
                  className="font-mono"
                  value={filePath}
                  disabled={isGenerating}
                  onChange={(event) => setFilePath(event.target.value)}
                />
              </div>

              {isGenerating ? (
                <div className="space-y-3 rounded-xl border bg-muted/50 p-4">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    {loadingLabel}
                  </div>
                  <Progress value={loadingProgress} />
                  <p className="text-xs text-muted-foreground">
                    Large repositories can take up to a minute while we clone history and synthesize
                    the story. Previously generated narratives load instantly.
                  </p>
                </div>
              ) : null}

              {showPrivatePrompt && !signedIn ? (
                <Card className="border-dashed border-accent/40 bg-accent/5">
                  <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-accent/15 p-2 text-accent">
                        <Lock className="size-4" />
                      </div>
                      <div>
                        <p className="font-medium">Private repository access required</p>
                        <p className="text-sm text-muted-foreground">
                          Sign in with GitHub to analyze private repositories.
                        </p>
                      </div>
                    </div>
                    <GitHubSignInButton className="shrink-0" />
                  </CardContent>
                </Card>
              ) : null}

              <Button type="submit" size="lg" className="w-full" disabled={isGenerating}>
                {isGenerating ? "Generating…" : "Generate narrative"}
              </Button>
            </form>

            {!signedIn ? (
              <div className="mt-6 flex items-center justify-center border-t border-border/60 pt-6">
                <GitHubSignInButton variant="outline" />
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="animate-fade-in-up animate-delay-300">
          <NarrativeHistoryPanel signedIn={signedIn} />
        </div>
      </div>
    </div>
  )
}
