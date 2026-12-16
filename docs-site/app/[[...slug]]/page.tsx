import { compileMDX } from "next-mdx-remote/rsc";
import NotFoundPage from "@/app/components/NotFoundPage";
import { ClientRedirect } from "@/app/components/ClientRedirect";
import { Metadata } from "next/types";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypePrismPlus from "rehype-prism-plus";
import {
  loadMdxFile,
  type Heading,
  getAllDocTitles,
  getAllDocSlugs,
  getDocLocales,
  docsNav,
  resolveDocsRedirect,
  docsRedirects,
} from "@/lib/docs";
import { getPageNavigation, type NavGroup } from "@/config/docsNav";
import { mdxComponents } from "@/components/docs/mdx";
import { DocsShell } from "@/components/docs/DocsShell";
import { PageNav } from "@/components/docs/PageNav";
import { CopyPageButton } from "@/components/docs/CopyPageButton";
import {
  docsHref,
  docsRoute,
  resolveLocalizedHref,
  translatedLocales,
  translate,
  type Locale,
} from "@/lib/i18n";
import {
  SITE_NAME,
  OG_IMAGE,
  absoluteUrl,
  describeDoc,
  languageAlternates,
  ogLocales,
} from "@/lib/seo";
import { Card } from "@/components/docs/mdx/CardGroup";
import { MdxLink } from "@/components/docs/mdx/MdxLink";
import "../docs.css";

interface HeadingNode {
  type: string;
  tagName?: string;
  properties?: { id?: unknown };
  value?: string;
  children?: HeadingNode[];
}

function headingText(node: HeadingNode): string {
  return node.type === "text"
    ? (node.value ?? "")
    : (node.children ?? []).map(headingText).join("");
}

function collectHeadings(node: HeadingNode, headings: Heading[]) {
  const match = node.tagName?.match(/^h([2-4])$/);
  const id = node.properties?.id;
  if (match && typeof id === "string") {
    headings.push({ level: Number(match[1]), text: headingText(node), id });
  }

  for (const child of node.children ?? []) {
    collectHeadings(child, headings);
  }
}

interface Props {
  params: Promise<{ slug?: string[] }>;
}

export async function generateStaticParams() {
  const docSlugs = getAllDocSlugs();
  const params: { slug: string[] }[] = [];

  // Root page (index)
  params.push({ slug: [] });

  // All doc pages from navigation
  for (const slug of docSlugs) {
    params.push({ slug: slug.split("/") });
  }

  // All redirect source pages
  for (const source of Array.from(docsRedirects.keys())) {
    params.push({ slug: source.split("/") });
  }

  const localized = translatedLocales.flatMap((locale) =>
    params
      .filter(({ slug }) => slug.join("/") !== "index")
      .map(({ slug }) => ({
        slug: [locale, ...slug],
      })),
  );
  return [...params, ...localized];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { locale, path } = docsRoute(slug);

  const redirectTo = resolveDocsRedirect(path);
  if (redirectTo) {
    return { robots: { index: false, follow: true } };
  }

  const doc = await loadMdxFile(path, locale);
  if (!doc) return { robots: { index: false, follow: true } };

  const pageSlug = path.join("/");
  const title = doc.frontmatter.title
    ? `${doc.frontmatter.title} | ${SITE_NAME}`
    : SITE_NAME;
  const description = describeDoc(doc);
  // A translated route that falls back to English points search engines at
  // the English page, so the two never compete as duplicates.
  const url = absoluteUrl(doc.language, pageSlug);

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: url,
      languages: languageAlternates(pageSlug, getDocLocales(path)),
    },
    openGraph: {
      type: "article",
      url,
      siteName: SITE_NAME,
      title,
      description,
      locale: ogLocales[doc.language],
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

function structuredData(
  locale: Locale,
  pageSlug: string,
  title: string,
  description: string,
) {
  const url = absoluteUrl(locale, pageSlug);
  const home = absoluteUrl(locale, "index");
  if (pageSlug === "index") {
    return {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: home,
      inLanguage: locale,
      description,
      publisher: {
        "@type": "Organization",
        name: "Aivenue",
        url: "https://aivenue.dev",
      },
    };
  }
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: title,
        description,
        url,
        inLanguage: locale,
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: home },
        publisher: {
          "@type": "Organization",
          name: "Aivenue",
          url: "https://aivenue.dev",
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE_NAME, item: home },
          { "@type": "ListItem", position: 2, name: title, item: url },
        ],
      },
    ],
  };
}

export default async function DocsPage({ params }: Props) {
  const { slug } = await params;
  const { locale, path: slugPath } = docsRoute(slug);

  // Check redirect first
  const redirectTo = resolveDocsRedirect(slugPath);
  if (redirectTo) {
    const target = redirectTo.startsWith("http")
      ? redirectTo
      : resolveLocalizedHref(`/docs${redirectTo}`, locale);
    return <ClientRedirect to={target} />;
  }

  const doc = await loadMdxFile(slugPath, locale);
  if (!doc) {
    return <NotFoundPage />;
  }

  const headings: Heading[] = [];
  const titleMap = getAllDocTitles(locale);

  const { content } = await compileMDX({
    source: doc.content,
    options: {
      mdxOptions: {
        remarkPlugins: [remarkGfm],
        rehypePlugins: [
          rehypeSlug,
          () => (tree: HeadingNode) => {
            collectHeadings(tree, headings);
          },
          [
            rehypeAutolinkHeadings,
            {
              behavior: "wrap",
              properties: { className: ["heading-anchor"] },
            },
          ],
          [rehypePrismPlus, { ignoreMissing: true }],
        ],
      },
    },
    components: {
      ...mdxComponents,
      Card: (props: React.ComponentProps<typeof Card>) => (
        <Card {...props} locale={locale} />
      ),
      a: (props) => <MdxLink {...props} locale={locale} />,
    },
  });

  const currentSlug = slugPath.join("/");
  const { prev, next } = getPageNavigation(docsNav, currentSlug, titleMap);
  const localizeGroup = (group: NavGroup): NavGroup => ({
    ...group,
    group: translate(locale, group.group),
    pages: group.pages.map((item) =>
      typeof item === "string" ? item : localizeGroup(item),
    ),
  });

  return (
    <DocsShell
      currentSlug={currentSlug}
      locale={locale}
      headings={headings}
      titleMap={titleMap}
      docsNav={docsNav.map((tab) => ({
        ...tab,
        groups: tab.groups.map(localizeGroup),
      }))}
    >
      {doc.language !== locale && (
        <p className="mb-4 text-sm">
          <a href={docsHref("en", currentSlug)}>
            {translate(locale, "This page is available in English.")}
          </a>
        </p>
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            structuredData(
              doc.language,
              currentSlug,
              doc.frontmatter.title || SITE_NAME,
              describeDoc(doc),
            ),
          ).replace(/</g, "\\u003c"),
        }}
      />
      <article lang={doc.language}>
        {doc.frontmatter.title && (
          <div className="mb-2 flex items-start justify-between gap-4">
            <h1 className="text-3xl font-light tracking-tight text-black/90 dark:text-white/90">
              {doc.frontmatter.title}
            </h1>
            <CopyPageButton locale={locale} />
          </div>
        )}
        {doc.frontmatter.description && (
          <p className="mb-8 text-lg text-black/50 dark:text-white/50">
            {doc.frontmatter.description.replace(/\*\*/g, "")}
          </p>
        )}
        <div className="docs-content max-w-3xl">{content}</div>
      </article>
      <div className="max-w-3xl">
        <PageNav prev={prev} next={next} locale={locale} />
      </div>
    </DocsShell>
  );
}
