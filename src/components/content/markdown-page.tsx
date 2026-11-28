import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import { AlertTriangle } from "lucide-react";
import { defaultLocale } from "@/i18n/config";

const CONTENT_DIR = path.join(process.cwd(), "src", "content");
const SAFE_NAME = /^[a-z0-9-]+$/;

/** Loads a Markdown document from src/content/<locale>/<name>.md (fixed names only). */
export async function loadContent(name: string, locale: string = defaultLocale): Promise<string> {
  "use cache";
  cacheLife("max"); // Content changes only with a deployment.
  if (!SAFE_NAME.test(name) || !SAFE_NAME.test(locale)) throw new Error("Invalid content name");
  return readFile(path.join(CONTENT_DIR, locale, `${name}.md`), "utf8");
}

/**
 * Renders trusted, repository-managed Markdown. Sanitised anyway (defence in
 * depth; SECURITY.md §3.3). Admin-managed legal versions arrive in Phase 6.
 */
export async function MarkdownPage({
  name,
  title,
  draftNotice = false,
}: {
  name: string;
  title: string;
  draftNotice?: boolean;
}) {
  const source = await loadContent(name);
  return (
    <article className="container-page max-w-3xl py-10 sm:py-16">
      <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1>
      {draftNotice && (
        <p className="mt-6 flex gap-2 rounded-lg bg-warning-subtle p-3 text-sm text-warning-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Draft for the pilot. This document is pending review by a qualified Nepali lawyer and may
          change before public launch.
        </p>
      )}
      <div className="prose mt-8 max-w-none prose-neutral prose-headings:font-semibold prose-headings:tracking-tight prose-a:text-primary prose-li:my-1">
        <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{source}</ReactMarkdown>
      </div>
    </article>
  );
}
