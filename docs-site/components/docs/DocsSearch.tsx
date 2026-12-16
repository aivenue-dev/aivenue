"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { create, load, search, type AnyOrama } from "@orama/orama";
import { withBasePath } from "@/lib/basePath";

interface SearchResult {
  title: string;
  path: string;
  content: string;
  section: string;
}

import { translate, type Locale } from "@/lib/i18n";

export function DocsSearch({
  resolve,
  locale,
}: {
  resolve: (path: string) => string;
  locale: Locale;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [allDocs, setAllDocs] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const dbRef = useRef<AnyOrama | null>(null);
  const router = useRouter();

  // Cmd+K keyboard shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open || dbRef.current) return;
    setLoading(true);
    const language = { en: "english", fr: "french", es: "spanish" } as const;
    fetch(
      withBasePath(
        locale === "en" ? "/search-index.json" : `/search-index-${locale}.json`,
      ),
    )
      .then((res) => res.json())
      .then((data) => {
        const db = create({
          language: language[locale],
          schema: {
            title: "string" as const,
            path: "string" as const,
            content: "string" as const,
            section: "string" as const,
          },
        });
        load(db, data);
        dbRef.current = db;
        // Get all docs for showing when query is empty
        const allResult = search(db, { term: "", limit: 100 });
        const toResults = (r: typeof allResult) =>
          (r as Awaited<typeof allResult>).hits.map(
            (hit: { document: unknown }) => hit.document as SearchResult,
          );
        setAllDocs(toResults(allResult));
      })
      .catch(() => setAllDocs([]))
      .finally(() => setLoading(false));
  }, [locale, open]);

  // Search when query changes
  useEffect(() => {
    if (!dbRef.current || !query.trim()) {
      setResults([]);
      return;
    }
    const res = search(dbRef.current, {
      term: query,
      limit: 10,
      tolerance: 1,
      boost: { title: 3, section: 1.5 },
    }) as Awaited<ReturnType<typeof search>>;
    setResults(
      res.hits.map(
        (hit: { document: unknown }) => hit.document as SearchResult,
      ),
    );
  }, [query]);

  const displayResults = query.trim() ? results : allDocs;

  function handleSelect(path: string) {
    setOpen(false);
    setQuery("");
    router.push(resolve(`/docs/${path}`));
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="aiv-chip flex h-9 w-full max-w-md items-center gap-2 rounded-xl px-3 text-[13px] text-black/45 transition-shadow hover:shadow-[inset_0_0_0_1px_#a90e38,0_2px_0_rgb(41_21_30/0.2)] dark:text-white/45 dark:hover:shadow-[inset_0_0_0_1px_#ff536f,0_2px_0_#0b0509]"
      >
        <Search className="h-4 w-4 flex-shrink-0" />
        <span className="flex-1 text-left">
          {translate(locale, "Search...")}
        </span>
        <kbd className="hidden h-5 items-center gap-0.5 rounded border border-black/10 bg-black/[0.03] px-1.5 font-mono text-[10px] text-black/40 sm:inline-flex dark:border-white/10 dark:bg-white/[0.06] dark:text-white/40">
          <span className="text-xs">&#8984;</span>K
        </kbd>
      </button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        dialogClassName="top-[15%] translate-y-0 data-[state=closed]:slide-out-to-top-[10%] data-[state=open]:slide-in-from-top-[10%]"
      >
        <CommandInput
          placeholder={translate(locale, "Search documentation...")}
          value={query}
          onValueChange={setQuery}
        />
        <CommandList className="max-h-[400px]">
          {loading ? (
            <div className="text-muted-foreground py-6 text-center text-sm">
              {translate(locale, "Loading search index...")}
            </div>
          ) : (
            <>
              <CommandEmpty>
                {translate(locale, "No results found.")}
              </CommandEmpty>
              {displayResults.length > 0 && (
                <CommandGroup
                  heading={translate(
                    locale,
                    query.trim() ? "Results" : "All pages",
                  )}
                >
                  {displayResults.map((result) => (
                    <CommandItem
                      key={result.path}
                      value={result.path}
                      onSelect={() => handleSelect(result.path)}
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium">{result.title}</span>
                        <span className="text-muted-foreground line-clamp-1 text-xs">
                          {result.content.slice(0, 120)}
                        </span>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
