import { GitBranch } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function LandingPage() {
  const [repoUrl, setRepoUrl] = useState("");
  const [filePath, setFilePath] = useState("");

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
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
            Enter a public GitHub repository URL and file path to explore its history.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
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
                onChange={(event) => setRepoUrl(event.target.value)}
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
            <Button type="submit" size="lg" className="w-full">
              Generate narrative
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
