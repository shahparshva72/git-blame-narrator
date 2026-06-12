import { useMutation, useQueryClient } from "@tanstack/react-query"
import { GitBranch, Loader2, Lock } from "lucide-react"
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
    <div className="mx-auto max-w-6xl px-6 py-10 lg:py-16">
      <div className="mb-8 flex items-center gap-3">
        <div className="rounded-lg bg-primary/10 p-3 text-primary">
          <GitBranch className="size-6" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Git Blame Narrator</h1>
          <p className="text-muted-foreground">
            Turn git blame into a readable story of how a file evolved.
          </p>
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
        <Card>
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
                  value={filePath}
                  disabled={isGenerating}
                  onChange={(event) => setFilePath(event.target.value)}
                />
              </div>

              {isGenerating ? (
                <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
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
                <Card className="border-dashed bg-muted/30">
                  <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="rounded-md bg-primary/10 p-2 text-primary">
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
              <div className="mt-6 flex items-center justify-center border-t pt-6">
                <GitHubSignInButton variant="outline" />
              </div>
            ) : null}
          </CardContent>
        </Card>

        <NarrativeHistoryPanel signedIn={signedIn} />
      </div>
    </div>
  )
}
