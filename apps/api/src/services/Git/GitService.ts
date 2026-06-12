import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NodeServices } from "@effect/platform-node";
import { Context, Effect, Layer } from "effect";
import { ChildProcess } from "effect/unstable/process";
import { ChildProcessSpawner } from "effect/unstable/process/ChildProcessSpawner";
import { FileNotFoundError, GitCloneError, GitParseError } from "./gitErrors";
import { parseGitLogOutput } from "./parseGitLog";
import { normalizeRepoFilePath, parseRepoUrl, withAccessToken } from "./parseRepoUrl";
import type { CloneOptions, FileCommit, ParsedRepo } from "./gitTypes";

const DEFAULT_DEPTH = 500;
const COMMIT_FORMAT = `@@@%n%H%x1f%h%x1f%an%x1f%ae%x1f%aI%x1f%s%x1f%b`;

const runGit = (repoPath: string, args: string[]) =>
  Effect.gen(function* () {
    const spawner = yield* ChildProcessSpawner;
    return yield* spawner.string(ChildProcess.make("git", ["-C", repoPath, ...args]), {
      includeStderr: true,
    });
  });

export class GitService extends Context.Service<GitService>()("GitService", {
  make: Effect.gen(function* () {
    const spawner = yield* ChildProcessSpawner;

    const cloneRepo = (repo: ParsedRepo, options?: CloneOptions) =>
      Effect.acquireRelease(
        Effect.tryPromise({
          try: () => mkdtemp(join(tmpdir(), "gbn-clone-")),
          catch: (cause) =>
            new GitCloneError({
              repo: repo.slug,
              message: cause instanceof Error ? cause.message : "Failed to create temp directory",
            }),
        }),
        (dir) => Effect.tryPromise(() => rm(dir, { recursive: true, force: true })).pipe(Effect.orDie),
      ).pipe(
        Effect.flatMap((dir) =>
          Effect.gen(function* () {
            const cloneUrl =
              options?.accessToken !== undefined
                ? withAccessToken(repo.cloneUrl, options.accessToken)
                : repo.cloneUrl;

            const args = [
              "clone",
              "--depth",
              String(options?.depth ?? DEFAULT_DEPTH),
              "--single-branch",
              cloneUrl,
              dir,
            ];

            const exitCode = yield* spawner.exitCode(ChildProcess.make("git", args));
            if (Number(exitCode) !== 0) {
              return yield* Effect.fail(
                new GitCloneError({
                  repo: repo.slug,
                  message: "git clone failed — check the repository URL and access permissions",
                }),
              );
            }

            return dir;
          }),
        ),
      );

    const fileExists = (repoPath: string, filePath: string) =>
      spawner
        .exitCode(
          ChildProcess.make("git", [
            "-C",
            repoPath,
            "cat-file",
            "-e",
            `HEAD:${normalizeRepoFilePath(filePath)}`,
          ]),
        )
        .pipe(Effect.map((code) => Number(code) === 0));

    const countFileCommits = (repoPath: string, filePath: string) =>
      Effect.gen(function* () {
        const normalizedPath = normalizeRepoFilePath(filePath);
        const exists = yield* fileExists(repoPath, normalizedPath);
        if (!exists) {
          return yield* Effect.fail(
            new FileNotFoundError({
              repo: repoPath,
              filePath: normalizedPath,
            }),
          );
        }

        const output = yield* runGit(repoPath, [
          "rev-list",
          "--count",
          "HEAD",
          "--",
          normalizedPath,
        ]).pipe(
          Effect.mapError(
            (error) =>
              new GitParseError({
                message: error.message ?? "Failed to count commits",
              }),
          ),
        );

        const count = Number.parseInt(output.trim(), 10);
        return Number.isFinite(count) ? count : 0;
      });

    const getFileHistory = (repoPath: string, filePath: string) =>
      Effect.gen(function* () {
        const normalizedPath = normalizeRepoFilePath(filePath);
        const exists = yield* fileExists(repoPath, normalizedPath);
        if (!exists) {
          return yield* Effect.fail(
            new FileNotFoundError({
              repo: repoPath,
              filePath: normalizedPath,
            }),
          );
        }

        const output = yield* runGit(repoPath, [
          "log",
          "--follow",
          `--pretty=format:${COMMIT_FORMAT}`,
          "--numstat",
          "--",
          normalizedPath,
        ]).pipe(
          Effect.mapError(
            (error) =>
              new GitParseError({
                message: error.message ?? "Failed to read git log",
              }),
          ),
        );

        const commits = parseGitLogOutput(output);
        if (commits.length === 0) {
          return yield* Effect.fail(
            new FileNotFoundError({
              repo: repoPath,
              filePath: normalizedPath,
            }),
          );
        }

        return commits;
      });

    const getCommitFileDiff = (repoPath: string, commitHash: string, filePath: string) =>
      Effect.gen(function* () {
        const normalizedPath = normalizeRepoFilePath(filePath);
        const output = yield* runGit(repoPath, [
          "show",
          commitHash,
          "--format=",
          "-U3",
          "--",
          normalizedPath,
        ]).pipe(
          Effect.mapError(
            (error) =>
              new GitParseError({
                message: error.message ?? "Failed to read commit diff",
              }),
          ),
        );

        return output.trimEnd();
      });

    return {
      parseRepoUrl,
      cloneRepo,
      countFileCommits,
      getFileHistory,
      getCommitFileDiff,
    };
  }),
}) {}

export const GitLive = Layer.effect(GitService, GitService.make).pipe(
  Layer.provide(NodeServices.layer),
);

export type { FileCommit, ParsedRepo, CloneOptions };
