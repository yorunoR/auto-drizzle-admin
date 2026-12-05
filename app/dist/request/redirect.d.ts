/**
 * ログイン後の戻り先の許可リスト。
 * `prefix` 配下の単一スラッシュのパスだけを通し、それ以外はダッシュボードへ倒す。
 * ブラウザはタブ・LF・CR を落とし、`\` を `/` として扱うので、正規化せず拒否する。
 */
export declare function safeNext(next: string | undefined | null, prefix: string): string;
export declare function loginRedirectUrl(prefix: string, currentPathAndQuery: string): string;
export declare function externalLoginUrl(loginUrl: string, currentPathAndQuery: string): string;
//# sourceMappingURL=redirect.d.ts.map