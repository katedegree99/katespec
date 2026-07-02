import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Schema, Application, Service, RequestService, Shape, Bodies } from './types';
import { ShapeView } from './ShapeView';
import { appId, handlerDomId } from './ids';

// handler カードの薄い地色（driveType ごとに見分けやすく）。
const DRIVE_BG: Record<string, string> = {
  request: 'bg-sky-50 dark:bg-sky-950/30',
  message: 'bg-pink-50 dark:bg-pink-950/30',
  cron: 'bg-amber-50 dark:bg-amber-950/30',
  interval: 'bg-emerald-50 dark:bg-emerald-950/30',
};

// driveType セグメントの色（連結ラベルの主役）。
const DRIVE_SEG: Record<string, string> = {
  request: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  message: 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
  cron: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  interval: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
};

// サブラベルは各トークン（REST/GRAPHQL/GRPC・GET/POST…・QUERY/MUTATION…）ごとに色を変える。
// read 系=emerald / write 系=amber / 破壊=red などで意味を揃える。
const SUBLABEL_TEXT: Record<string, string> = {
  // apiStyle
  rest: 'text-orange-600 dark:text-orange-400', // オレンジ
  graphql: 'text-fuchsia-600 dark:text-fuchsia-400', // GraphQL ブランドのマゼンタ/ピンク
  grpc: 'text-cyan-600 dark:text-cyan-400', // 水色（隣接サブトークン無し）
  // HTTP method（Postman 準拠）
  get: 'text-green-600 dark:text-green-400', // 緑
  post: 'text-amber-600 dark:text-amber-400', // 橙黄
  put: 'text-blue-600 dark:text-blue-400', // 青
  patch: 'text-violet-600 dark:text-violet-400', // 紫
  delete: 'text-red-600 dark:text-red-400', // 赤
  head: 'text-zinc-500 dark:text-zinc-400',
  options: 'text-zinc-500 dark:text-zinc-400',
  // GraphQL operation（query=GET / mutation=POST に色を合わせる）
  query: 'text-green-600 dark:text-green-400', // GET と同じ緑
  mutation: 'text-amber-600 dark:text-amber-400', // POST と同じ橙黄
  subscription: 'text-violet-600 dark:text-violet-400', // ストリーム = 紫
};
const subColor = (s: string) =>
  SUBLABEL_TEXT[s.toLowerCase()] ?? 'text-zinc-400 dark:text-zinc-500';

// driveType（色つき・主役）と apiStyle/method/operation（サブラベル）を
// 区切り線でつないだ 1 つの連結ラベル。
function HandlerTag({ svc }: { svc: Service }) {
  const drive = DRIVE_SEG[svc.driveType] ?? 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300';
  const meta =
    svc.driveType === 'request'
      ? [
          svc.apiStyle,
          ...(svc.apiStyle === 'rest'
            ? [svc.method]
            : svc.apiStyle === 'graphql'
              ? [svc.operation]
              : []),
        ]
      : [];
  return (
    <span className="inline-flex shrink-0 items-center overflow-hidden rounded-br-lg border-r border-b border-zinc-200 text-[11px] leading-none tracking-wide uppercase dark:border-zinc-800">
      <span className={`px-3 py-1.5 font-semibold ${drive}`}>{svc.driveType}</span>
      {meta.map((s, i) => (
        <span
          key={i}
          className={`border-l border-zinc-300 bg-zinc-100 px-3 py-1.5 font-medium dark:border-zinc-700 dark:bg-zinc-900 ${subColor(s)}`}
        >
          {s}
        </span>
      ))}
    </span>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded bg-zinc-100 dark:bg-zinc-900 px-1.5 py-0.5 font-mono text-[0.85em] text-zinc-700 dark:text-zinc-300 ring-1 ring-zinc-200 dark:ring-zinc-800">
      {children}
    </code>
  );
}

function BodyLabel({ children }: { children: ReactNode }) {
  return (
    <div className="mb-1 text-xs font-medium tracking-wider text-zinc-500 uppercase">{children}</div>
  );
}

// fenced code block (```) 風の暗いパネル。request / response / message の中身を囲う。
function CodeBlock({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`overflow-x-auto rounded-lg bg-zinc-100 dark:bg-zinc-950 p-3 font-mono text-sm ring-1 ring-zinc-200 dark:ring-zinc-800 ${className}`}
    >
      {children}
    </div>
  );
}

// ステータスコードを番号クラスで色分けする。
// 2xx 成功 / 3xx リダイレクト / 4xx クライアントエラー / 5xx サーバエラー。
// gRPC の "0"(OK) は成功扱い。判定できないものは中立色。
function codeColor(code: string): string {
  if (code === '0') return 'text-emerald-600 dark:text-emerald-400';
  switch (code[0]) {
    case '2':
      return 'text-emerald-600 dark:text-emerald-400';
    case '3':
      return 'text-sky-600 dark:text-sky-400';
    case '4':
      return 'text-amber-600 dark:text-amber-400';
    case '5':
      return 'text-red-600 dark:text-red-400';
    default:
      return 'text-zinc-700 dark:text-zinc-300';
  }
}

// ステータスコード 1 件分のコードブロック。collapsible のとき番号見出しで開閉できる。
function StatusBlock({
  code,
  shape,
  collapsible,
}: {
  code: string;
  shape: Shape;
  collapsible?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const codeCls = `font-mono text-sm font-semibold ${codeColor(code)}`;

  if (!collapsible) {
    return (
      <CodeBlock>
        <div className={`-mx-3 mb-3 border-b border-zinc-200 dark:border-zinc-800 px-3 pb-2 ${codeCls}`}>{code}</div>
        <ShapeView shape={shape} />
      </CodeBlock>
    );
  }

  return (
    <CodeBlock className="transition-colors has-[button:hover]:bg-zinc-200 dark:has-[button:hover]:bg-zinc-900">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`-mx-3 flex w-full items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 px-3 pt-1 pb-2 text-left ${codeCls} ${open ? 'mb-3' : ''}`}
      >
        <svg
          viewBox="0 0 16 16"
          className={`h-3 w-3 shrink-0 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M6 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {code}
      </button>
      {open && <ShapeView shape={shape} />}
    </CodeBlock>
  );
}

function StatusBodies({
  label,
  map,
  collapsible,
}: {
  label: string;
  map: Bodies;
  collapsible?: boolean;
}) {
  return (
    <div className="mt-3">
      <BodyLabel>{label}</BodyLabel>
      <div className="space-y-2">
        {Object.entries(map).map(([code, shape]) => (
          <StatusBlock key={code} code={code} shape={shape} collapsible={collapsible} />
        ))}
      </div>
    </div>
  );
}

function Body({ label, shape }: { label: string; shape: Shape }) {
  return (
    <div className="mt-3">
      <BodyLabel>{label}</BodyLabel>
      <CodeBlock>
        <ShapeView shape={shape} />
      </CodeBlock>
    </div>
  );
}

function RequestBody({ svc }: { svc: RequestService }) {
  return (
    <>
      {svc.apiStyle === 'rest' && (
        <div className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          path: <Code>{svc.path}</Code>
        </div>
      )}
      {svc.apiStyle === 'graphql' && (
        <div className="mt-3">
          <BodyLabel>document</BodyLabel>
          <pre className="overflow-x-auto rounded-lg bg-zinc-100 dark:bg-zinc-950 p-3 text-xs text-zinc-700 dark:text-zinc-300 ring-1 ring-zinc-200 dark:ring-zinc-800">
            {Array.isArray(svc.document) ? svc.document.join('\n') : svc.document}
          </pre>
        </div>
      )}
      {svc.apiStyle === 'grpc' && (
        <div className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          <Code>
            {svc.service}/{svc.rpc}
          </Code>
          <span className="ml-2">({svc.streaming || 'unary'})</span>
        </div>
      )}
      {(svc.apiStyle === 'rest' || svc.apiStyle === 'grpc') && svc.request && (
        <Body label="request" shape={svc.request} />
      )}
      {(svc.apiStyle === 'rest' || svc.apiStyle === 'grpc') && svc.response && (
        <StatusBodies label="response" map={svc.response} collapsible />
      )}
    </>
  );
}

function ServiceBody({ svc }: { svc: Service }) {
  return (
    <div className="px-4 pb-4">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{svc.summary}</p>
      {svc.driveType === 'request' && <RequestBody svc={svc} />}
      {svc.driveType === 'message' && (
        <>
          <div className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            transport: <Code>{svc.transport}</Code>
          </div>
          <Body label="message" shape={svc.message} />
        </>
      )}
      {svc.driveType === 'cron' && (
        <div className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          cron: <Code>{svc.cron}</Code>
        </div>
      )}
      {svc.driveType === 'interval' && (
        <div className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          intervalMs: <Code>{svc.intervalMs}</Code>
        </div>
      )}
    </div>
  );
}

function ServiceCard({
  id,
  svc,
  appName,
  schemaKey,
}: {
  id: string;
  svc: Service;
  appName: string;
  schemaKey: string;
}) {
  const [copied, setCopied] = useState(false);
  const domId = handlerDomId(appName, id);
  const driveBg = DRIVE_BG[svc.driveType] ?? 'bg-white dark:bg-zinc-900/40';

  // このハンドラへのディープリンク(完全URL)をコピーする。スクロールはしない。
  // パス: #/<schemaKey>/<appName>/<handlerId> （id はアプリ内一意なので app でスコープ）
  const copyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#/${encodeURIComponent(schemaKey)}/${encodeURIComponent(appName)}/${id}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      id={domId}
      className={`relative scroll-mt-6 overflow-hidden rounded-xl border border-zinc-200 shadow-sm transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700 ${driveBg}`}
    >
      {/* 左上角に密着する連結ラベル。カードの overflow-hidden で角がクリップされ枠と繋がる */}
      <div className="absolute top-0 left-0 flex">
        <HandlerTag svc={svc} />
      </div>
      {/* このハンドラへのリンクをコピー (lucide: link)。右上 */}
      <button
        type="button"
        onClick={copyLink}
        title={copied ? 'Copied' : `Copy link (${id})`}
        aria-label="Copy link"
        className="absolute top-2.5 right-2.5 text-zinc-500 transition-colors hover:text-zinc-800 dark:hover:text-zinc-200"
      >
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
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      </button>
      {/* title はラベル高さ分の余白を空けて下に */}
      <div className="px-4 pt-11 pb-2">
        <strong className="block font-medium text-zinc-900 dark:text-zinc-100">{svc.title}</strong>
      </div>
      <ServiceBody svc={svc} />
    </div>
  );
}

function AppSection({ app, schemaKey }: { app: Application; schemaKey: string }) {
  return (
    <section id={appId(app.name)} className="mt-8 scroll-mt-6">
      <div className="mb-3 border-b border-zinc-200 dark:border-zinc-800 pb-2">
        <div className="flex w-full items-center gap-2">
          <span className="text-xl font-semibold tracking-wider text-zinc-700 dark:text-zinc-300 uppercase">
            {app.name}
          </span>
        </div>
        {app.summary && <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">{app.summary}</p>}
      </div>
      <div className="space-y-3">
        {Object.entries(app.handlers).map(([id, svc]) => (
          <ServiceCard key={id} id={id} svc={svc} appName={app.name} schemaKey={schemaKey} />
        ))}
      </div>
    </section>
  );
}

export function SchemaView({ schema, schemaKey }: { schema: Schema | null; schemaKey: string }) {
  if (!schema) return <p className="text-zinc-600 dark:text-zinc-400">(no data)</p>;
  return (
    <div>
      <h1 className="text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">{schema.title}</h1>
      <p className="mt-1 text-zinc-600 dark:text-zinc-400">{schema.summary}</p>
      {schema.applications.map((app) => (
        <AppSection key={app.name} app={app} schemaKey={schemaKey} />
      ))}
    </div>
  );
}
