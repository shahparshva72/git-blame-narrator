import { describe, expect, it } from "vitest";
import type { FileCommit } from "../Git/gitTypes";
import { chunkCommits } from "./ChunkerService";

const makeCommit = (overrides: Partial<FileCommit> & Pick<FileCommit, "hash" | "date" | "subject">): FileCommit => ({
  shortHash: overrides.hash.slice(0, 7),
  authorName: "Ada Lovelace",
  authorEmail: "ada@example.com",
  body: "",
  insertions: 10,
  deletions: 2,
  filesChanged: 1,
  ...overrides,
});

describe("chunkCommits", () => {
  it("groups commits into at least one phase", () => {
    const commits = [
      makeCommit({ hash: "a", date: new Date("2024-01-01"), subject: "init" }),
      makeCommit({ hash: "b", date: new Date("2024-01-02"), subject: "tweak" }),
    ];

    const phases = chunkCommits(commits);
    expect(phases.length).toBeGreaterThan(0);
    expect(phases[0]?.commits.length).toBe(2);
  });

  it("starts a new phase after a long time gap", () => {
    const commits = [
      makeCommit({ hash: "a", date: new Date("2024-01-01"), subject: "init" }),
      makeCommit({ hash: "b", date: new Date("2024-06-01"), subject: "later" }),
    ];

    const phases = chunkCommits(commits);
    expect(phases).toHaveLength(2);
  });
});
