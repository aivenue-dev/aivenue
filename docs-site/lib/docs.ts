import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { type NavItem, type NavTab } from "@/config/docsNav";

import { type Locale } from "./i18n";

const DOCS_DIR = process.env.DOCS_DIR || path.resolve(process.cwd(), "../docs");

export function getDocsDir() {
  return DOCS_DIR;
}

export function loadDocsNav(): NavTab[] {
  const docsJsonPath = path.join(DOCS_DIR, "docs.json");
  if (!fs.existsSync(docsJsonPath)) {
    console.warn(`docs.json not found at ${docsJsonPath}, using empty nav`);
    return [];
  }

  const raw = JSON.parse(fs.readFileSync(docsJsonPath, "utf8"));
  return raw.navigation?.tabs ?? [];
}

export const docsNav: NavTab[] = loadDocsNav();

function loadDocsRedirects(): Map<string, string> {
  const docsJsonPath = path.join(DOCS_DIR, "docs.json");
  if (!fs.existsSync(docsJsonPath)) return new Map();

  const raw = JSON.parse(fs.readFileSync(docsJsonPath, "utf8"));
  const redirects = new Map<string, string>();
  for (const entry of raw.redirects ?? []) {
    const source = (entry.source as string).replace(/^\//, "");
    redirects.set(source, entry.destination as string);
  }
  return redirects;
}

export const docsRedirects: Map<string, string> = loadDocsRedirects();

// Whitelist of allowed external redirect domains for security
const ALLOWED_REDIRECT_DOMAINS = [
  "aivenue.dev",
  "docs.aivenue.dev",
  "www.aivenue.dev",
  "changelog.aivenue.dev",
];

export function resolveDocsRedirect(slug: string[]): string | null {
  const key = slug.join("/");
  const dest = docsRedirects.get(key);
  if (!dest) return null;

  // Handle external URLs
  if (dest.startsWith("https://") || dest.startsWith("http://")) {
    try {
      const url = new URL(dest);
      // Only allow redirects to whitelisted domains
      if (!ALLOWED_REDIRECT_DOMAINS.includes(url.hostname)) {
        console.warn(`Blocked redirect to untrusted domain: ${url.hostname}`);
        return null;
      }
      return dest;
    } catch {
      console.warn(`Invalid redirect URL: ${dest}`);
      return null;
    }
  }

  // Internal redirects - ensure they start with /
  return dest.startsWith("/") ? dest : `/${dest}`;
}

export interface DocFile {
  frontmatter: Record<string, any>;
  content: string;
  slug: string[];
  language: Locale;
}

export async function loadMdxFile(
  slug: string[],
  locale: Locale = "en",
): Promise<DocFile | null> {
  if (
    slug.some((part) => part === "." || part === ".." || /[/\\]/.test(part))
  ) {
    return null;
  }

  const file = findMdxFile(slug, locale);
  return file ? readDocFile(file.path, slug, file.language) : null;
}

function findMdxFile(slug: string[], locale: Locale) {
  const sources =
    locale === "en" ? (["en"] as const) : ([locale, "en"] as const);
  for (const language of sources) {
    const directory =
      language === "en"
        ? DOCS_DIR
        : path.join(DOCS_DIR, "translations", language);
    const base = path.join(directory, ...slug);
    for (const candidate of [base + ".mdx", path.join(base, "index.mdx")]) {
      if (fs.existsSync(candidate)) return { path: candidate, language };
    }
  }
  return null;
}

export async function loadRawMdxFile(
  slug: string[],
): Promise<{ raw: string; fileName: string } | null> {
  const slugPath = slug.join("/");
  const filePath = path.join(DOCS_DIR, slugPath + ".mdx");

  // Prevent path traversal — ensure the resolved path stays inside DOCS_DIR.
  const docsDirNormalized = DOCS_DIR.endsWith(path.sep)
    ? DOCS_DIR
    : DOCS_DIR + path.sep;
  const isWithinDocsDir = (p: string) => p.startsWith(docsDirNormalized);

  if (isWithinDocsDir(filePath) && fs.existsSync(filePath)) {
    return {
      raw: fs.readFileSync(filePath, "utf8"),
      fileName: slug[slug.length - 1] + ".md",
    };
  }

  const indexPath = path.join(DOCS_DIR, slugPath, "index.mdx");
  if (isWithinDocsDir(indexPath) && fs.existsSync(indexPath)) {
    return {
      raw: fs.readFileSync(indexPath, "utf8"),
      fileName: slug[slug.length - 1] + ".md",
    };
  }

  return null;
}

function readDocFile(
  filePath: string,
  slug: string[],
  language: Locale,
): DocFile {
  const raw = fs.readFileSync(filePath, "utf8");
  const { data: frontmatter, content } = matter(raw);

  const processed = preprocessMdx(content, slug);

  return { frontmatter, content: processed, slug, language };
}

/**
 * Preprocess MDX content:
 * 1. Find MDX snippet imports (import X from '/snippets/foo.mdx')
 * 2. Inline the snippet content in place of <X /> usage
 * 3. Strip JSX component imports (handled via components map)
 */
function preprocessMdx(content: string, slug: string[]): string {
  // Collect MDX snippet imports: import Name from '/snippets/file.mdx'
  const mdxImportRegex =
    /^import\s+(\w+)\s+from\s+['"]\/snippets\/([^'"]+\.mdx)['"];?\s*$/gm;
  const snippets = new Map<string, string>();
  let match;

  while ((match = mdxImportRegex.exec(content)) !== null) {
    const componentName = match[1]!;
    const snippetFile = match[2]!;
    const snippetPath = path.join(DOCS_DIR, "snippets", snippetFile);

    if (fs.existsSync(snippetPath)) {
      const snippetRaw = fs.readFileSync(snippetPath, "utf8");
      const { content: snippetContent } = matter(snippetRaw);
      snippets.set(componentName, snippetContent.trim());
    }
  }

  let result = content;

  // Replace <SnippetName /> with inlined content
  for (const [name, body] of Array.from(snippets.entries())) {
    const selfClosing = new RegExp(`<${name}\\s*/>`, "g");
    const withChildren = new RegExp(`<${name}\\s*>[\\s\\S]*?</${name}>`, "g");
    result = result.replace(selfClosing, body);
    result = result.replace(withChildren, body);
  }

  // Strip all remaining import statements (JSX snippets handled via components map)
  result = result.replace(/^import\s+.*from\s+['"].*['"];?\s*$/gm, "");

  // Convert :::warning / :::info / :::tip admonitions to JSX components
  result = result.replace(
    /^:::(warning|info|tip|note|danger)\s*\n([\s\S]*?)^:::\s*$/gm,
    (_match, type: string, body: string) => {
      const tag = type.charAt(0).toUpperCase() + type.slice(1);
      return `<${tag}>${body.trim()}</${tag}>`;
    },
  );

  // Ensure --- horizontal rules have blank lines before them
  // (prevents Setext h2 interpretation when preceded by text)
  // Only apply outside of fenced code blocks.
  result = result.replace(
    /(```[\s\S]*?```)|([^\n])\n---\n/g,
    (match, codeBlock, prev) => {
      if (codeBlock) return codeBlock; // leave code blocks untouched
      return `${prev}\n\n---\n`;
    },
  );

  // Rewrite image paths: /images/... → /images/docs/...
  result = result.replace(/src=["']\/images\//g, 'src="/images/docs/');

  // Rewrite markdown image paths: ![alt](/images/...) → ![alt](/images/docs/...)
  result = result.replace(/\]\(\/images\//g, "](/images/docs/");

  // Rewrite relative image paths: ![alt](../images/...) → ![alt](/images/docs/...)
  // Resolve relative to the current file's directory
  const fileDir = slug.slice(0, -1).join("/");
  result = result.replace(
    /\]\((\.\.?\/[^)]*\.(png|jpg|jpeg|gif|svg|webp))\)/gi,
    (_match, relPath: string) => {
      const resolved = path.posix.normalize(
        fileDir ? `${fileDir}/${relPath}` : relPath,
      );
      return `](/images/docs/${resolved})`;
    },
  );

  return result;
}

export interface Heading {
  level: number;
  text: string;
  id: string;
}

export function getAllDocSlugs(): string[] {
  const slugs: string[] = [];
  function walk(items: NavItem[]) {
    for (const item of items) {
      if (typeof item === "string") slugs.push(item);
      else if (item.pages) walk(item.pages);
    }
  }
  for (const tab of docsNav) {
    for (const group of tab.groups) {
      walk(group.pages);
    }
  }
  return Array.from(new Set(slugs));
}

/**
 * Build a map of slug → display title by reading frontmatter from all docs.
 * Prefers sidebarTitle over title, falls back to slug-derived name.
 */
const titleMaps = new Map<Locale, Record<string, string>>();

export function getAllDocTitles(locale: Locale = "en"): Record<string, string> {
  const existing = titleMaps.get(locale);
  if (existing) return existing;

  const titles: Record<string, string> = {};
  for (const slug of getAllDocSlugs()) {
    const file = findMdxFile(slug.split("/"), locale);
    if (!file) continue;
    const { data } = matter(fs.readFileSync(file.path, "utf8"));
    const title = data.sidebarTitle || data.title;
    if (title) titles[slug] = title;
  }

  titleMaps.set(locale, titles);
  return titles;
}

/** The locales that have their own file for a page (English always does). */
export function getDocLocales(slug: string[]): Locale[] {
  return (["en", "fr", "es"] as const).filter(
    (locale) => findMdxFile(slug, locale)?.language === locale,
  );
}
