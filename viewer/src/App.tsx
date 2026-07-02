import { useEffect, useRef, useState } from 'react';
import { schemas, errors } from 'virtual:katespec-schemas';
import { SchemaView } from './SchemaView';
import { Toc } from './Toc';
import { handlerDomId } from './ids';

// URL ハッシュ #/<schemaKey>/<appName>/<handlerId> を解釈する。
// handler は位置ではなく安定 id で参照する（app でスコープ）。
function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [key = '', app = '', hid = ''] = raw.split('/');
  return {
    key: key ? decodeURIComponent(key) : null,
    app: app ? decodeURIComponent(app) : null,
    hid: hid || null,
  };
}

// 検証エラーを AI に貼り付けやすいプレーンテキストに整形する。
function errorToText(key: string, err: { summary: string[]; all: string[] }) {
  return [
    `Validation error: ${key}`,
    '',
    'summary:',
    ...err.summary.map((l) => `  ${l}`),
    '',
    'details (all):',
    ...err.all.map((l) => `  ${l}`),
  ].join('\n');
}

export function App() {
  const keys = Object.keys(schemas);
  const [route, setRoute] = useState(parseHash);
  const [copied, setCopied] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const mainRef = useRef<HTMLElement>(null);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', next);
  };

  // URL の変化(クリック/直接アクセス/戻る進む)に追従する。
  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // active schema は URL のキー由来。無効/未指定なら先頭。
  const active =
    route.key && Object.prototype.hasOwnProperty.call(schemas, route.key)
      ? route.key
      : (keys[0] ?? null);
  const activeSchema = active ? schemas[active] : null;

  // handler 指定があればそこへスクロール、無ければ本文先頭へ。
  useEffect(() => {
    if (route.app && route.hid) {
      const domId = handlerDomId(route.app, route.hid);
      requestAnimationFrame(() => {
        document.getElementById(domId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } else {
      mainRef.current?.scrollTo({ top: 0 });
    }
  }, [route.app, route.hid, active]);

  const selectSchema = (k: string) => {
    window.location.hash = `#/${encodeURIComponent(k)}`;
  };

  const copyError = async (key: string, err: { summary: string[]; all: string[] }) => {
    await navigator.clipboard.writeText(errorToText(key, err));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <nav className="w-60 shrink-0 overflow-y-auto border-r border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/40 p-4 backdrop-blur">
        <div className="mb-6 flex items-center justify-between px-2">
          <span className="text-sm font-semibold tracking-widest text-zinc-600 dark:text-zinc-400 uppercase">
            katespec
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            title={dark ? 'Switch to light' : 'Switch to dark'}
            aria-label="Toggle theme"
            className="shrink-0 text-zinc-500 transition-colors hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            {dark ? (
              // lucide: sun
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2" />
                <path d="M12 20v2" />
                <path d="m4.93 4.93 1.41 1.41" />
                <path d="m17.66 17.66 1.41 1.41" />
                <path d="M2 12h2" />
                <path d="M20 12h2" />
                <path d="m6.34 17.66-1.41 1.41" />
                <path d="m19.07 4.93-1.41 1.41" />
              </svg>
            ) : (
              // lucide: moon
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3a6.364 6.364 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
          </button>
        </div>
        <div className="space-y-1">
          {keys.map((k) => {
            const isActive = k === active;
            return (
              <button
                key={k}
                onClick={() => selectSchema(k)}
                className={[
                  'flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors',
                  isActive
                    ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/60 hover:text-zinc-800 dark:hover:text-zinc-200',
                ].join(' ')}
              >
                <span className="truncate">{k}</span>
                {errors[k] && <span className="text-amber-600 dark:text-amber-400">⚠</span>}
              </button>
            );
          })}
        </div>
      </nav>

      <main ref={mainRef} className="flex-1 overflow-y-auto px-10 py-8">
        <div className="mx-auto flex max-w-5xl gap-10">
          <div className="min-w-0 flex-1">
            {active == null && <p className="text-zinc-600 dark:text-zinc-400">No schema in config.</p>}
            {active && errors[active] && (
              <div className="mb-6 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-semibold">Validation error: {active}</span>
                  <button
                    type="button"
                    onClick={() => copyError(active, errors[active]!)}
                    title={copied ? 'Copied' : 'Copy errors'}
                    aria-label="Copy errors"
                    className="shrink-0 text-red-700 dark:text-red-300 transition-colors hover:text-red-900 dark:hover:text-red-100"
                  >
                    {/* lucide: copy */}
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                    </svg>
                  </button>
                </div>
                {/* 要約: driveType で型を絞った真因 */}
                <div className="mb-1 text-xs font-medium tracking-wider text-red-600 dark:text-red-400/80 uppercase">
                  summary
                </div>
                <ul className="mb-3 list-inside list-disc space-y-0.5">
                  {errors[active]!.summary.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
                {/* 全詳細: anyOf 全分岐を省略せず残す */}
                <div className="mb-1 text-xs font-medium tracking-wider text-red-500 dark:text-red-400/60 uppercase">
                  details (all)
                </div>
                <ul className="list-inside list-disc space-y-0.5 text-red-600 dark:text-red-300/70">
                  {errors[active]!.all.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
            {/* 不正な JSON のときはエラーのみ。本文は出さない。 */}
            {/* key にスキーマ名を付け、切り替え時に内部状態(開閉など)をリセットする。 */}
            {active && !errors[active] && (
              <SchemaView key={active} schema={activeSchema} schemaKey={active} />
            )}
          </div>
          {activeSchema && active && !errors[active] && <Toc key={active} schema={activeSchema} />}
        </div>
      </main>
    </div>
  );
}
