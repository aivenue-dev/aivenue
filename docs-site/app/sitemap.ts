import type { MetadataRoute } from "next";
import { getAllDocSlugs, getDocLocales } from "@/lib/docs";
import { absoluteUrl, languageAlternates } from "@/lib/seo";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["index", ...getAllDocSlugs().filter((s) => s !== "index")].flatMap(
    (slug) => {
      const locales = getDocLocales(slug.split("/"));
      const languages = languageAlternates(slug, locales);
      return locales.map((locale) => ({
        url: absoluteUrl(locale, slug),
        changeFrequency: "weekly" as const,
        priority: slug === "index" ? 1 : 0.7,
        alternates: { languages },
      }));
    },
  );
}
