import { useState } from 'react';
import type { Schema } from './types';
import { handlerDomId } from './ids';

// driveType を示すドット色。SchemaView のカードタグと色相を揃える。
const DRIVE_DOT: Record<string, string> = {
  request: 'bg-sky-400',
  message: 'bg-violet-400',
  cron: 'bg-amber-400',
  interval: 'bg-emerald-400',
};

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function Toc({ schema }: { schema: Schema }) {
  const apps = schema.applications;
  // 最初は全アプリ閉じた状態にする。
  const [collapsed, setCollapsed] = useState<Set<string>>(
    () => new Set(apps.map((a) => a.name)),
  );
  const [query, setQuery] = useState('');

  const toggle = (app: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(app)) next.delete(app);
      else next.add(app);
      return next;
    });

  if (apps.length === 0) return null;

  // handler の id / title で絞り込み（大小無視の部分一致）。
  const q = query.trim().toLowerCase();
  const filtered = apps
    .map((app) => ({
      app,
      items: Object.entries(app.handlers)
        .map(([id, svc]) => ({ id, svc }))
        .filter(
          ({ id, svc }) =>
            !q ||
            id.toLowerCase().includes(q) ||
            svc.title.toLowerCase().includes(q),
        ),
    }))
    .filter(({ items }) => !q || items.length > 0);

  return (
    <aside className="hidden w-72 shrink-0 lg:block">
      <div className="sticky top-0 max-h-screen overflow-y-auto py-2">
        <div className="mb-3 px-3 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
          Handlers
        </div>
        {/* 検索: handler の id / title で絞り込む */}
        <div className="mb-4 px-1">
          <div className="relative">
            {/* lucide: search */}
            <svg
              viewBox="0 0 24 24"
              className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-zinc-500"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by ID / title"
              className="w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 py-1.5 pr-2.5 pl-8 text-[13px] text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-zinc-300 dark:focus:border-zinc-600 focus:outline-none"
            />
          </div>
        </div>
        {q && filtered.length === 0 && (
          <p className="px-3 text-[13px] text-zinc-500">No matches</p>
        )}
        <nav className="space-y-6">
          {filtered.map(({ app, items }) => {
            // 検索中はマッチを見せるため常に開く。
            const open = q ? true : !collapsed.has(app.name);
            return (
              <div key={app.name}>
                {/* アプリケーション名＋サマリー: 親。名前・サマリーどこを押しても開閉する */}
                <button
                  type="button"
                  onClick={() => toggle(app.name)}
                  aria-expanded={open}
                  className="mb-1.5 flex w-full flex-col gap-0.5 rounded px-1 py-0.5 text-left transition-colors hover:bg-zinc-200/60 dark:hover:bg-zinc-800/40"
                >
                  <span className="flex w-full items-center gap-1">
                    <span className="grid h-5 w-5 shrink-0 place-items-center text-zinc-500">
                      <svg
                        viewBox="0 0 16 16"
                        className={`h-3 w-3 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M6 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-zinc-800 dark:text-zinc-200">
                      {app.name}
                    </span>
                  </span>
                  {/* アプリのサマリー: 開閉に関わらず常時表示（空なら出さない） */}
                  {app.summary && (
                    <span className="line-clamp-2 pr-1 pl-7 text-xs leading-snug text-zinc-500">
                      {app.summary}
                    </span>
                  )}
                </button>
                {/* 各ハンドラ: 子。ガイド線つきでインデントし、控えめに */}
                {open && (
                  <ul className="ml-[0.92rem] space-y-px border-l border-zinc-200 dark:border-zinc-800">
                    {items.map(({ id, svc }) => (
                      <li key={id}>
                        <a
                          href={`#${handlerDomId(app.name, id)}`}
                          title={`${id} · ${svc.driveType}`}
                          onClick={(e) => {
                            e.preventDefault();
                            scrollTo(handlerDomId(app.name, id));
                          }}
                          className="-ml-px flex items-center gap-2 border-l border-transparent py-1 pl-3 text-[13px] text-zinc-500 transition-colors hover:border-zinc-300 dark:hover:border-zinc-600 hover:text-zinc-800 dark:hover:text-zinc-200"
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${DRIVE_DOT[svc.driveType]}`}
                          />
                          <span className="truncate">{svc.title}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
