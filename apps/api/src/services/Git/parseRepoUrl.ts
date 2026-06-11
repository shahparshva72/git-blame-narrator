import { Effect } from "effect";
import { InvalidRepoUrlError } from "./gitErrors";
import type { ParsedRepo } from "./gitTypes";

const normalizeFilePath = (filePath: string) => filePath.replace(/^\/+/, "");

export const normalizeRepoFilePath = normalizeFilePath;

export const parseRepoUrl = (repoUrl: string) =>
  Effect.try({
    try: () => {
      const trimmed = repoUrl.trim();
      const parsed = new URL(trimmed);
      const host = parsed.hostname.toLowerCase();

      if (host !== "github.com" && host !== "www.github.com") {
        throw new Error("Only github.com repositories are supported");
      }

      const segments = parsed.pathname.split("/").filter(Boolean);
      if (segments.length < 2) {
        throw new Error("Repository URL must include owner and repo name");
      }

      const owner = segments[0]!;
      const name = segments[1]!.replace(/\.git$/i, "");
      const slug = `${owner}/${name}`;

      return {
        slug,
        owner,
        name,
        cloneUrl: `https://github.com/${owner}/${name}.git`,
        host,
      } satisfies ParsedRepo;
    },
    catch: () =>
      new InvalidRepoUrlError({
        url: repoUrl,
      }),
  });

export const repoSlugToParsedRepo = (slug: string) => {
  const [owner, name] = slug.split("/");
  if (!owner || !name) {
    throw new Error(`Invalid repository slug: ${slug}`);
  }

  return {
    slug,
    owner,
    name,
    cloneUrl: `https://github.com/${slug}.git`,
    host: "github.com",
  } satisfies ParsedRepo;
};

export const withAccessToken = (cloneUrl: string, accessToken: string) => {
  const parsed = new URL(cloneUrl);
  parsed.username = "x-access-token";
  parsed.password = accessToken;
  return parsed.toString();
};
