import { IDE } from "core";
import { walkDirAsync } from "core/indexing/walkDir";
import { deduplicateArray, splitCamelCaseAndNonAlphaNumeric } from "core/util";
// @ts-ignore
import MiniSearch from "minisearch";
import * as vscode from "vscode";

type FileMiniSearchResult = { relativePath: string; id: string };

// Large Remote-SSH workspaces have a million files or more. Indexing them
// all in one synchronous call blocked the extension host for 20+ seconds,
// which dropped the SSH connection and crashed the window.
export const MAX_INDEXED_FILES = 100_000;
const INDEX_BATCH_SIZE = 500;

/*
  id = file URI
*/
export class FileSearch {
  constructor(private readonly ide: IDE) {
    this.initializeFileSearchState().catch((e) =>
      console.error("File search initialization failed", e),
    );
  }

  private miniSearch = new MiniSearch<FileMiniSearchResult>({
    fields: ["relativePath", "id"],
    storeFields: ["relativePath", "id"],
    tokenize: (text) =>
      deduplicateArray(
        MiniSearch.getDefault("tokenize")(text).concat(
          splitCamelCaseAndNonAlphaNumeric(text),
        ),
        (a, b) => a === b,
      ),
    searchOptions: {
      prefix: true,
      fuzzy: 2,
      fields: ["relativePath"],
    },
  });
  private async initializeFileSearchState() {
    const workspaceDirs = await this.ide.getWorkspaceDirs();
    let batch: FileMiniSearchResult[] = [];
    let indexed = 0;

    walk: for (const dir of workspaceDirs) {
      for await (const uri of walkDirAsync(dir, this.ide, {
        source: "file search initialization",
      })) {
        batch.push({
          id: uri,
          relativePath: vscode.workspace.asRelativePath(uri),
        });
        indexed++;
        if (batch.length >= INDEX_BATCH_SIZE) {
          this.miniSearch.addAll(batch);
          batch = [];
          // Let other extensions (and the Remote-SSH tunnel) run
          await new Promise((resolve) => setImmediate(resolve));
        }
        if (indexed >= MAX_INDEXED_FILES) {
          console.warn(
            `File search indexed the first ${MAX_INDEXED_FILES} files only`,
          );
          break walk;
        }
      }
    }
    this.miniSearch.addAll(batch);
  }

  public search(query: string): FileMiniSearchResult[] {
    return this.miniSearch.search(query) as unknown as FileMiniSearchResult[];
  }
}
