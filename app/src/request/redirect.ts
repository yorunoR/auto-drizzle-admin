const PLACEHOLDER_ORIGIN = "http://x.invalid";

function hasControlChar(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * ログイン後の戻り先の許可リスト。
 * `prefix` 配下の単一スラッシュのパスだけを通し、それ以外はダッシュボードへ倒す。
 * ブラウザはタブ・LF・CR を落とし、`\` を `/` として扱うので、正規化せず拒否する。
 */
export function safeNext(next: string | undefined | null, prefix: string): string {
  const fallback = `${prefix}/`;
  if (!next?.startsWith("/") || next[1] === "/") return fallback;
  if (hasControlChar(next) || /[\s\\]/.test(next)) return fallback;

  let url: URL;
  try {
    url = new URL(next, PLACEHOLDER_ORIGIN);
  } catch {
    return fallback;
  }
  // origin が変わっていたら別サイト。prefix の外も拒否。
  if (url.origin !== PLACEHOLDER_ORIGIN || !url.pathname.startsWith(`${prefix}/`)) {
    return fallback;
  }
  if (url.pathname.includes("//")) return fallback;

  let decoded: string;
  try {
    decoded = decodeURIComponent(url.pathname);
  } catch {
    return fallback;
  }
  // デコード後に .. が現れると prefix の外へ出られるので拒否する。
  if (hasControlChar(decoded) || decoded.includes("\\")) return fallback;
  if (decoded.split("/").some((segment) => segment === "." || segment === "..")) return fallback;

  return url.pathname + url.search;
}

export function loginRedirectUrl(prefix: string, currentPathAndQuery: string): string {
  return `${prefix}/login/?next=${encodeURIComponent(currentPathAndQuery)}`;
}

export function externalLoginUrl(loginUrl: string, currentPathAndQuery: string): string {
  const separator = loginUrl.includes("?") ? "&" : "?";
  return `${loginUrl}${separator}next=${encodeURIComponent(currentPathAndQuery)}`;
}
