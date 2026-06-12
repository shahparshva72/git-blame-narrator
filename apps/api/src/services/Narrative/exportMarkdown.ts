import type { FileNarrative } from "./narrativeTypes";

const githubCommitUrl = (repo: string, hash: string) =>
  `https://github.com/${repo}/commit/${hash}`;

const githubFileUrl = (repo: string, filePath: string) =>
  `https://github.com/${repo}/blob/HEAD/${filePath}`;

const formatDate = (value: Date) =>
  value.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

export const exportNarrativeMarkdown = (narrative: FileNarrative): string => {
  const lines: string[] = [
    `# ${narrative.filePath}`,
    "",
    `> Repository: [${narrative.repo}](${githubFileUrl(narrative.repo, narrative.filePath)})`,
    `> Generated: ${formatDate(narrative.generatedAt)}`,
    `> Commits: ${narrative.totalCommits} · Authors: ${narrative.totalAuthors}`,
    "",
    "## Full story",
    "",
    narrative.fullStory,
    "",
    "## Phases",
    "",
  ];

  for (const phase of narrative.phases) {
    lines.push(
      `### ${phase.title}`,
      "",
      `_${formatDate(phase.startDate)} – ${formatDate(phase.endDate)}_`,
      "",
      phase.summary,
      "",
    );

    if (phase.commits.length > 0) {
      lines.push("**Commits:**", "");
      for (const commit of phase.commits.slice(0, 20)) {
        lines.push(
          `- [${commit.shortHash}](${githubCommitUrl(narrative.repo, commit.hash)}) ${commit.message} — ${commit.author.name}`,
        );
      }
      if (phase.commits.length > 20) {
        lines.push(`- _…and ${phase.commits.length - 20} more commits_`);
      }
      lines.push("");
    }
  }

  if (narrative.keyShapers.length > 0) {
    lines.push("## Key shapers", "");
    for (const shaper of narrative.keyShapers.slice(0, 10)) {
      lines.push(
        `- **${shaper.author.name}** — ${shaper.commits} commits, impact score ${shaper.impactScore}`,
      );
      if (shaper.keyContributions.length > 0) {
        lines.push(`  - ${shaper.keyContributions.join("; ")}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n");
};
