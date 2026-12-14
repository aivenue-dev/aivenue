/**
 * Build-time script that generates the Orama search index as a static JSON file.
 * Run via: npx tsx scripts/build-search-index.ts
 */
import fs from "fs";
import path from "path";
import { create, insert, save } from "@orama/orama";
import { getAllDocSlugs, loadMdxFile } from "../lib/docs";
import { translatedLocales, type Locale } from "../lib/i18n";

function stripMdx(content: string): string {
  // Iteratively strip HTML tags to handle nested/malformed tags
  let stripped = content;
  let prev = "";
  while (prev !== stripped) {
    prev = stripped;
    stripped = stripped.replace(/<[^>]+>/g, "");
  }
  return stripped
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`[^`]+`/g, "")
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#+\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function buildIndex(locale: Locale) {
  const slugs = Array.from(new Set(["index", ...getAllDocSlugs()]));
  const language = { en: "english", fr: "french", es: "spanish" } as const;

  const db = create({
    language: language[locale],
    schema: {
      title: "string" as const,
      path: "string" as const,
      content: "string" as const,
      section: "string" as const,
    },
  });

  for (const slug of slugs) {
    const doc = await loadMdxFile(slug.split("/"), locale);
    if (!doc) continue;

    const title =
      doc.frontmatter.title ||
      slug
        .split("/")
        .pop()!
        .replace(/^\d+-/, "")
        .replace(/-/g, " ")
        .replace(/\b\w/g, (l: string) => l.toUpperCase());

    const section = slug.split("/")[0] || "docs";
    const plainText = stripMdx(doc.content);

    insert(db, { title, path: slug, content: plainText, section });
  }

  const data = save(db);
  const outDir = path.resolve(__dirname, "../public");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  const filename =
    locale === "en" ? "search-index.json" : `search-index-${locale}.json`;
  fs.writeFileSync(path.join(outDir, filename), JSON.stringify(data));
  console.log(
    `Search index written to public/${filename} (${slugs.length} docs)`,
  );
}

Promise.all((["en", ...translatedLocales] as const).map(buildIndex)).catch(
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
