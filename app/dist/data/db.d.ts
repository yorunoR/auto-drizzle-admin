type BuilderFn = (...args: any[]) => any;
/** リポジトリが使う最小限のビルダー面。 */
export type QueryDb = {
    select: BuilderFn;
    insert: BuilderFn;
    update: BuilderFn;
    delete: BuilderFn;
};
export declare function asQueryDb(db: unknown): QueryDb;
export {};
//# sourceMappingURL=db.d.ts.map