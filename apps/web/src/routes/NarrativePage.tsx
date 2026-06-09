import { useParams } from "react-router"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function NarrativePage() {
  const { id } = useParams()

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-3xl flex-col justify-center px-6 py-16">
      <Card>
        <CardHeader>
          <CardTitle>Narrative</CardTitle>
          <CardDescription>Placeholder for narrative view.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            Narrative ID: <span className="font-mono text-foreground">{id ?? "unknown"}</span>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
