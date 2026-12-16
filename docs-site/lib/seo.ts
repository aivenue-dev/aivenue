import type { DocFile } from "./docs";
import { docsHref, type Locale } from "./i18n";

export const SITE_URL = "https://docs.aivenue.dev";
export const SITE_NAME = "Aivenue Docs";
export const SITE_DESCRIPTION =
  "Documentation for Aivenue, the open-source AI code assistant for VS Code, JetBrains and the terminal.";
export const OG_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "Aivenue Docs",
};

export const ogLocales: Record<Locale, string> = {
  en: "en_US",
  fr: "fr_FR",
  es: "es_ES",
};

export function absoluteUrl(locale: Locale, slug: string): string {
  return SITE_URL + docsHref(locale, slug);
}

/** hreflang links for a page: one per locale that has its own file, plus x-default. */
export function languageAlternates(slug: string, locales: Locale[]) {
  return {
    ...Object.fromEntries(locales.map((l) => [l, absoluteUrl(l, slug)])),
    "x-default": absoluteUrl("en", slug),
  };
}

/** The first paragraph of prose, as plain text, for pages with no description. */
export function describeDoc(doc: DocFile): string {
  const fromFrontmatter = doc.frontmatter.description;
  if (typeof fromFrontmatter === "string" && fromFrontmatter.trim()) {
    return clip(plainText(fromFrontmatter));
  }

  const body = doc.content.replace(/```[\s\S]*?```/g, "");
  for (const block of body.split(/\n\s*\n/)) {
    const text = plainText(block);
    const start = block.trim();
    if (
      /^[\p{L}\p{N}*_`["(]/u.test(start) &&
      !/^(import|export)\s/.test(start) &&
      text.length > 40
    ) {
      return clip(text);
    }
  }
  return SITE_DESCRIPTION;
}

function plainText(markdown: string): string {
  return markdown
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]/g, "")
    .replace(/^\s*[-+]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function clip(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.]$/, "") + "…";
}
