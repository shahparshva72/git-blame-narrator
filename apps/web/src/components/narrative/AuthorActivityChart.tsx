import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { buildAuthorActivityChart } from "@/lib/narrative-utils"
import type { FileNarrative } from "@/lib/narrative"

type AuthorActivityChartProps = {
  narrative: FileNarrative
}

export function AuthorActivityChart({ narrative }: AuthorActivityChartProps) {
  const { chartData, chartConfig, authorKeys } = buildAuthorActivityChart(narrative)

  if (chartData.length === 0) {
    return <p className="text-sm text-muted-foreground">Not enough commit data for a chart.</p>
  }

  return (
    <ChartContainer className="aspect-[16/9] min-h-[280px] w-full" config={chartConfig}>
      <BarChart accessibilityLayer data={chartData}>
        <CartesianGrid vertical={false} />
        <XAxis axisLine={false} dataKey="period" tickLine={false} tickMargin={8} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={32} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        {authorKeys.map((key) => (
          <Bar key={key} dataKey={key} fill={`var(--color-${key})`} radius={[2, 2, 0, 0]} stackId="commits" />
        ))}
      </BarChart>
    </ChartContainer>
  )
}
