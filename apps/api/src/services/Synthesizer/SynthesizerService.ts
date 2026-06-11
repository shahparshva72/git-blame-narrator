import { OpenAiClient, OpenAiLanguageModel } from "@effect/ai-openai";
import { NodeHttpClient } from "@effect/platform-node";
import { Config, Context, Effect, Layer, Redacted } from "effect";
import { LanguageModel } from "effect/unstable/ai";
import type { CommitPhase } from "../Chunker/chunkTypes";
import type { FileCommit } from "../Git/gitTypes";
import { LlmSynthesisError } from "./synthesizerErrors";

export type PhaseSummary = {
  phaseId: string;
  title: string;
  summary: string;
  startDate: Date;
  endDate: Date;
  turningPoint: boolean;
  keyChanges: string[];
};

const formatCommitLines = (commits: FileCommit[]) =>
  commits
    .map(
      (commit) =>
        `- ${commit.date.toISOString().slice(0, 10)} ${commit.shortHash} ${commit.authorName}: ${commit.subject} (+${commit.insertions}/-${commit.deletions})`,
    )
    .join("\n");

const phaseSummaryPrompt = (filePath: string, phase: CommitPhase) => `You are a technical historian analyzing the evolution of a source code file.

File: ${filePath}
Phase: ${phase.title} (${phase.startDate.toISOString().slice(0, 10)} to ${phase.endDate.toISOString().slice(0, 10)})
Commits: ${phase.commits.length}

Commits in this phase:
${formatCommitLines(phase.commits)}

Write a 2-3 paragraph summary of what happened in this phase. Focus on what changed, why it likely changed, and notable patterns. Stay factual and grounded in the commit data.`;

const narrativePrompt = (input: {
  repo: string;
  filePath: string;
  totalCommits: number;
  totalAuthors: number;
  phaseSummaries: PhaseSummary[];
}) => `You are writing a biography of a source code file based on its git history.

File: ${input.filePath}
Repository: ${input.repo}
Total Commits: ${input.totalCommits}
Total Authors: ${input.totalAuthors}

Phase Summaries:
${input.phaseSummaries
  .map(
    (phase) =>
      `## ${phase.title} (${phase.startDate.toISOString().slice(0, 10)} – ${phase.endDate.toISOString().slice(0, 10)})\n${phase.summary}`,
  )
  .join("\n\n")}

Write a cohesive markdown narrative (500-800 words) that tells the story of this file:
1. How it began
2. Major phases of evolution
3. Key turning points
4. Who shaped it most
5. Where it stands today

Use an engaging but factual tone. Include specific dates and author names where relevant.`;

const OpenAiLayer = OpenAiClient.layerConfig({
  apiKey: Config.redacted("OPENAI_API_KEY"),
}).pipe(Layer.provide(NodeHttpClient.layerFetch));

const LanguageModelLayer = OpenAiLanguageModel.layer({ model: "gpt-4o-mini" }).pipe(
  Layer.provide(OpenAiLayer),
);

export class SynthesizerService extends Context.Service<SynthesizerService>()("SynthesizerService", {
  make: Effect.gen(function* () {
    const summarizePhase = (filePath: string, phase: CommitPhase) =>
      Effect.gen(function* () {
        const model = yield* LanguageModel.LanguageModel;
        const apiKey = yield* Config.redacted("OPENAI_API_KEY");
        if (!Redacted.value(apiKey)) {
          return fallbackPhaseSummary(phase);
        }

        const response = yield* model
          .generateText({
            prompt: phaseSummaryPrompt(filePath, phase),
          })
          .pipe(
            Effect.mapError(
              (error) =>
                new LlmSynthesisError({
                  phase: phase.title,
                  message: error.message ?? "Phase summarization failed",
                }),
            ),
          );

        return {
          phaseId: phase.id,
          title: phase.title,
          summary: response.text.trim(),
          startDate: phase.startDate,
          endDate: phase.endDate,
          turningPoint: phase.turningPoint,
          keyChanges: phase.keyChanges,
        } satisfies PhaseSummary;
      }).pipe(Effect.provide(LanguageModelLayer));

    const synthesizeNarrative = (input: {
      repo: string;
      filePath: string;
      totalCommits: number;
      totalAuthors: number;
      phaseSummaries: PhaseSummary[];
    }) =>
      Effect.gen(function* () {
        const apiKey = yield* Config.redacted("OPENAI_API_KEY");
        if (!Redacted.value(apiKey)) {
          return fallbackNarrative(input);
        }

        const model = yield* LanguageModel.LanguageModel;
        const response = yield* model
          .generateText({
            prompt: narrativePrompt(input),
          })
          .pipe(
            Effect.mapError(
              (error) =>
                new LlmSynthesisError({
                  message: error.message ?? "Narrative synthesis failed",
                }),
            ),
          );

        return response.text.trim();
      }).pipe(Effect.provide(LanguageModelLayer));

    return {
      summarizePhases: (filePath: string, phases: CommitPhase[]) =>
        Effect.forEach(phases, (phase) => summarizePhase(filePath, phase), {
          concurrency: 3,
        }),
      synthesizeNarrative,
    };
  }),
}) {}

const fallbackPhaseSummary = (phase: CommitPhase): PhaseSummary => ({
  phaseId: phase.id,
  title: phase.title,
  summary: `Between ${phase.startDate.toISOString().slice(0, 10)} and ${phase.endDate.toISOString().slice(0, 10)}, this file saw ${phase.commits.length} commits including "${phase.commits[0]?.subject ?? "changes"}".`,
  startDate: phase.startDate,
  endDate: phase.endDate,
  turningPoint: phase.turningPoint,
  keyChanges: phase.keyChanges,
});

const fallbackNarrative = (input: {
  repo: string;
  filePath: string;
  totalCommits: number;
  totalAuthors: number;
  phaseSummaries: PhaseSummary[];
}) => {
  const sections = input.phaseSummaries
    .map(
      (phase) =>
        `## ${phase.title}\n\n${phase.summary}\n\n**Period:** ${phase.startDate.toISOString().slice(0, 10)} – ${phase.endDate.toISOString().slice(0, 10)}`,
    )
    .join("\n\n");

  return `# The Story of ${input.filePath}

**Repository:** ${input.repo}
**Total commits:** ${input.totalCommits}
**Contributors:** ${input.totalAuthors}

${sections}`;
};

export const SynthesizerLive = Layer.effect(SynthesizerService, SynthesizerService.make);
