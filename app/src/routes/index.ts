import { Hono } from "hono";
import type { AdminState } from "../types.js";

/**
 * Phase 2 時点のプレースホルダ。
 * 参照実装ではここでミドルウェアとルートを組み立てる (Phase 5 で置き換える)。
 */
export function buildApp(_state: AdminState): Hono {
  return new Hono();
}
