/// <reference types="vite/client" />

// bin/katespec.mjs が立てる Vite プラグイン(viewer/vite-plugin.mjs)が注入する仮想モジュール。
// top-level import を持たせると .d.ts がモジュール化して ambient 宣言が効かないため、inline import 型で参照する。
declare module 'virtual:katespec-schemas' {
  export const schemas: Record<string, import('./types').Schema | null>;
  // 検証エラーは要約(summary)と全詳細(all)の両方を持つ。
  export const errors: Record<string, { summary: string[]; all: string[] } | undefined>;
}
