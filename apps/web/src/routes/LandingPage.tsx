import { GitBranch, Lock } from "lucide-react"
import { useState } from "react"
import { GitHubSignInButton } from "@/components/auth/GitHubSignInButton"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useMe } from "@/hooks/use-auth"
import { isAuthenticated } from "@/lib/auth"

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
  const { data: me } = useMe()
  const signedIn = isAuthenticated(me)

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-3xl flex-col justify-center px-6 py-16">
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

      <Card>
        <CardHeader>
          <CardTitle>Generate a narrative</CardTitle>
          <CardDescription>
            Enter a GitHub repository URL and file path to explore its history. Private repos require
            GitHub sign-in.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!signedIn && isLikelyPrivateRepoUrl(repoUrl)) {
                setShowPrivatePrompt(true)
                return
              }
              setShowPrivatePrompt(false)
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
                onChange={(event) => setFilePath(event.target.value)}
              />
            </div>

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

            <Button type="submit" size="lg" className="w-full">
              Generate narrative
            </Button>
          </form>

          {!signedIn ? (
            <div className="mt-6 flex items-center justify-center border-t pt-6">
              <GitHubSignInButton variant="outline" />
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
