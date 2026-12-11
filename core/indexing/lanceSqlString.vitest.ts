import fs from "fs";
import os from "os";
import path from "path";
import { describe, expect, it } from "vitest";

import { lanceSqlString } from "./LanceDbIndex";

describe("lanceSqlString", () => {
  it("doubles apostrophes", () => {
    expect(lanceSqlString("it's/don't.py")).toBe("'it''s/don''t.py'");
  });

  it("lets LanceDB delete and find rows whose path has an apostrophe", async () => {
    const lancedb = await import("vectordb");
    const db = await lancedb.connect(
      fs.mkdtempSync(path.join(os.tmpdir(), "lance-quote-")),
    );
    const table = await db.createTable("chunks", [
      { vector: [1, 0], path: "/w/it's/don't.py", cachekey: "k" },
      { vector: [0, 1], path: "/w/other.py", cachekey: "k" },
    ]);

    const found = await table
      .search([1, 0])
      .where(`path LIKE ${lanceSqlString("/w/it's/%")}`)
      .limit(10)
      .execute();
    expect(found.map((row: any) => row.path)).toEqual(["/w/it's/don't.py"]);

    await table.delete(
      `cachekey = ${lanceSqlString("k")} AND path = ${lanceSqlString("/w/it's/don't.py")}`,
    );
    expect(await table.countRows()).toBe(1);
  });
});
