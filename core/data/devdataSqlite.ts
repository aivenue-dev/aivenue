import fs from "fs";

import { open } from "sqlite";
import sqlite3 from "sqlite3";

import { DatabaseConnection } from "../indexing/refreshIndex.js";

import { getDevDataSqlitePath } from "../util/paths.js";

/* The Dev Data SQLITE table is only used for local tokens generated */
export class DevDataSqliteDb {
  static db: DatabaseConnection | null = null;

  private static async createTables(db: DatabaseConnection) {
    await db.exec(
      `CREATE TABLE IF NOT EXISTS tokens_generated (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            model TEXT NOT NULL,
            provider TEXT NOT NULL,
            tokens_generated INTEGER NOT NULL,
            tokens_prompt INTEGER NOT NULL DEFAULT 0,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
    );

    // Columns added after the table first shipped
    const columns = (await db.all("PRAGMA table_info(tokens_generated);")).map(
      (col: any) => col.name,
    );
    if (!columns.includes("tokens_prompt")) {
      await db.exec(
        "ALTER TABLE tokens_generated ADD COLUMN tokens_prompt INTEGER NOT NULL DEFAULT 0;",
      );
    }
    // What the call cost in US dollars, when the provider or agent said
    if (!columns.includes("cost_usd")) {
      await db.exec("ALTER TABLE tokens_generated ADD COLUMN cost_usd REAL;");
    }
  }

  public static async logTokensGenerated(
    model: string,
    provider: string,
    promptTokens: number,
    generatedTokens: number,
    costUsd?: number,
  ) {
    const db = await DevDataSqliteDb.get();
    await db?.run(
      "INSERT INTO tokens_generated (model, provider, tokens_prompt, tokens_generated, cost_usd) VALUES (?, ?, ?, ?, ?)",
      [model, provider, promptTokens, generatedTokens, costUsd ?? null],
    );
  }

  /**
   * One provider's tokens and cost since local midnight. Cost sums the calls
   * that were priced, pricedCalls of the calls
   */
  public static async getSpendToday(provider: string): Promise<{
    promptTokens: number;
    generatedTokens: number;
    costUsd?: number;
    calls: number;
    pricedCalls: number;
  }> {
    const db = await DevDataSqliteDb.get();
    const row = await db?.get(
      `SELECT count(*) as calls, sum(tokens_prompt) as promptTokens,
          sum(tokens_generated) as generatedTokens, sum(cost_usd) as costUsd,
          count(cost_usd) as pricedCalls
        FROM tokens_generated
        WHERE provider = ?
          AND date(timestamp, 'localtime') = date('now', 'localtime')`,
      [provider],
    );
    const pricedCalls = row?.pricedCalls ?? 0;
    return {
      calls: row?.calls ?? 0,
      pricedCalls,
      promptTokens: row?.promptTokens ?? 0,
      generatedTokens: row?.generatedTokens ?? 0,
      costUsd: pricedCalls > 0 ? row.costUsd : undefined,
    };
  }

  public static async getTokensPerDay() {
    const db = await DevDataSqliteDb.get();
    const result = await db?.all(
      // Return a sum of tokens_generated and tokens_prompt columns aggregated by day
      `SELECT date(timestamp) as day, sum(tokens_prompt) as promptTokens, sum(tokens_generated) as generatedTokens
        FROM tokens_generated
        GROUP BY date(timestamp)`,
    );
    return result ?? [];
  }

  public static async getTokensPerModel() {
    const db = await DevDataSqliteDb.get();
    const result = await db?.all(
      // Return a sum of tokens_generated and tokens_prompt columns aggregated by model
      `SELECT model, sum(tokens_prompt) as promptTokens, sum(tokens_generated) as generatedTokens
        FROM tokens_generated
        GROUP BY model`,
    );
    return result ?? [];
  }

  static async get() {
    const devDataSqlitePath = getDevDataSqlitePath();
    if (DevDataSqliteDb.db && fs.existsSync(devDataSqlitePath)) {
      return DevDataSqliteDb.db;
    }

    DevDataSqliteDb.db = await open({
      filename: devDataSqlitePath,
      driver: sqlite3.Database,
    });

    await DevDataSqliteDb.db.exec("PRAGMA busy_timeout = 3000;");

    await DevDataSqliteDb.createTables(DevDataSqliteDb.db!);

    return DevDataSqliteDb.db;
  }
}
