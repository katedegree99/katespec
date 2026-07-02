#!/usr/bin/env node
// katespec <config.json> [--port <number>]
//   config(json: key -> schema.json) を読み、ホットリロード付き doc viewer を起動する。
//   --port 指定時はそのポートに固定（埋まっていればエラー）。未指定なら既定 5000（埋まれば自動で次へ）。
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import katespec from '../viewer/vite-plugin.mjs';

const USAGE = 'usage: katespec <config.json> [--port <number>]';

// 引数: 設定ファイル(必須) と --port <n> / --port=<n>(任意)。
const argv = process.argv.slice(2);
let configArg;
let portArg;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--port') portArg = argv[++i];
  else if (a.startsWith('--port=')) portArg = a.slice('--port='.length);
  else if (!configArg && !a.startsWith('-')) configArg = a;
  else {
    console.error(`katespec: unknown argument: ${a}\n${USAGE}`);
    process.exit(2);
  }
}

if (!configArg) {
  console.error(USAGE);
  process.exit(2);
}

let port;
if (portArg !== undefined) {
  port = Number(portArg);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(`katespec: invalid --port: ${portArg}`);
    process.exit(2);
  }
}

const configPath = resolve(process.cwd(), configArg);
if (!existsSync(configPath)) {
  console.error(`katespec: config not found: ${configPath}`);
  process.exit(1);
}

const viewerRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../viewer');

const server = await createServer({
  configFile: false,
  root: viewerRoot,
  plugins: [react(), tailwindcss(), katespec({ configPath })],
  // --port 指定時は strictPort で固定（URL を安定させる）。未指定は既定 5000（埋まれば自動で次へ）。
  server: port !== undefined ? { open: true, port, strictPort: true } : { open: true, port: 5000 },
});

await server.listen();
server.printUrls();
