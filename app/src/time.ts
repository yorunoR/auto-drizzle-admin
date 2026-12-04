// タイムゾーンと日付のユーティリティ。Phase 2 では resolveTimeZone だけ必要なので、
// 残り (zonedParts / 日付プリセット / 整形) は Phase 10 で追加する。
// 重要: プロセスのローカルタイムに依存しないよう、ローカル時刻の Date メソッドは使わない。

export function resolveTimeZone(tz?: string): string {
  if (tz === undefined) return new Intl.DateTimeFormat().resolvedOptions().timeZone;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
  } catch {
    throw new Error(`drizzle-admin: invalid timeZone "${tz}"`);
  }
  return tz;
}
