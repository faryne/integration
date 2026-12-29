import { registerPlugin } from "@capacitor/core";

import { migrations } from "@app/lib/library/schema.ts";

export type SqlValue = string | number | null;
export type Statement = [sql: string, ...args: SqlValue[]];

/** 執行 SQL 的一方：App 裡是原生外掛，測試時換成 Node 內建的 SQLite */
export interface SqlDriver {
  query: (options: {
    sql: string;
    args: SqlValue[];
  }) => Promise<{ rows: unknown[] }>;
  /** 全部成功才寫入 */
  batch: (options: {
    statements: { sql: string; args: SqlValue[] }[];
  }) => Promise<void>;
}

export class Database {
  private readonly driver: SqlDriver;
  private ready?: Promise<void>;

  constructor(driver: SqlDriver) {
    this.driver = driver;
  }

  async query<Row>(...[sql, ...args]: Statement) {
    await this.open();
    return (await this.driver.query({ sql, args })).rows as Row[];
  }

  async batch(statements: Statement[]) {
    await this.open();
    await this.run(statements);
  }

  /** 第一次使用時把資料表升到最新版；失敗的話下次再試 */
  private open() {
    this.ready ??= this.migrate().catch((error: unknown) => {
      this.ready = undefined;
      throw error;
    });
    return this.ready;
  }

  private async migrate() {
    const { rows } = await this.driver.query({
      sql: "PRAGMA user_version",
      args: [],
    });
    const [{ user_version: current }] = rows as { user_version: number }[];
    for (let version = current; version < migrations.length; version++) {
      await this.run([
        ...migrations[version].map((sql): Statement => [sql]),
        [`PRAGMA user_version = ${version + 1}`],
      ]);
    }
  }

  private run(statements: Statement[]) {
    return this.driver.batch({
      statements: statements.map(([sql, ...args]) => ({ sql, args })),
    });
  }
}

/** 原生外掛，見 android/app/src/main/java/tw/maid/neko/DatabasePlugin.java */
export const database = new Database(registerPlugin<SqlDriver>("Database"));
