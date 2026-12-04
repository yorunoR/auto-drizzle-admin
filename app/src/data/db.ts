// Drizzle との境界。AdminConfig.db は unknown で受け取り、ここだけで構造的な型にキャストする。

// biome-ignore lint/suspicious/noExplicitAny: SQLite と PG のビルダーは呼び出しの形が同じだが共通の型が公開されていないため
type BuilderFn = (...args: any[]) => any;

/** リポジトリが使う最小限のビルダー面。 */
export type QueryDb = {
  select: BuilderFn;
  insert: BuilderFn;
  update: BuilderFn;
  delete: BuilderFn;
};

export function asQueryDb(db: unknown): QueryDb {
  return db as QueryDb;
}
