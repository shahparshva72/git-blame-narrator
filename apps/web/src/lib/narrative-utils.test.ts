import { describe, expect, it } from "vitest"
import { buildAuthorActivityChart } from "@/lib/narrative-utils"
import type { FileNarrative } from "@/lib/narrative"

const sampleNarrative: FileNarrative = {
  id: "1",
  repo: "octocat/Hello-World",
  filePath: "README",
  isPrivate: false,
  generatedAt: "2026-06-11T00:00:00.000Z",
  totalCommits: 2,
  totalAuthors: 2,
  fullStory: "",
  turningPoints: [],
  keyShapers: [],
  phases: [
    {
      id: "p1",
      title: "Phase",
      summary: "",
      startDate: "2011-01-26T00:00:00.000Z",
      endDate: "2011-09-14T00:00:00.000Z",
      turningPoint: false,
      keyChanges: [],
      commits: [
        {
          hash: "a",
          shortHash: "aaaaaaa",
          author: { name: "Alice", email: "alice@example.com" },
          date: "2011-01-26T00:00:00.000Z",
          message: "init",
        },
        {
          hash: "b",
          shortHash: "bbbbbbb",
          author: { name: "Bob", email: "bob@example.com" },
          date: "2011-09-14T00:00:00.000Z",
          message: "update",
        },
      ],
    },
  ],
}

describe("buildAuthorActivityChart", () => {
  it("builds stacked author series by month", () => {
    const { chartData, authorKeys, chartConfig } = buildAuthorActivityChart(sampleNarrative)

    expect(chartData.length).toBeGreaterThan(0)
    expect(authorKeys).toHaveLength(2)
    expect(chartConfig.author_0?.label).toBe("Alice")
    expect(chartConfig.author_1?.label).toBe("Bob")
  })
})
