import { describe, expect, it } from "vitest";
import { parseGitLogOutput } from "./parseGitLog";

describe("parseGitLogOutput", () => {
  it("parses commit metadata and numstat lines", () => {
    const output = `@@@abc123def4567890abcdef1234567890abcdef12\x1fabc1234\x1fJane Doe\x1fjane@example.com\x1f2024-05-01T12:00:00Z\x1fAdd parser\x1f
5\t2\tsrc/parser.ts

@@@fedcba0987654321fedcba0987654321fedcba09\x1ffedcba0\x1fJohn Smith\x1fjohn@example.com\x1f2024-05-10T12:00:00Z\x1fFix edge case\x1f
1\t1\tsrc/parser.ts
`;

    const commits = parseGitLogOutput(output);
    expect(commits).toHaveLength(2);
    expect(commits[0]).toMatchObject({
      hash: "abc123def4567890abcdef1234567890abcdef12",
      shortHash: "abc1234",
      authorName: "Jane Doe",
      subject: "Add parser",
      insertions: 5,
      deletions: 2,
      filesChanged: 1,
    });
  });
});
