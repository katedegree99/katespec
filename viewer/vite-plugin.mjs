// katespec の Vite プラグイン。
//  - config(json: key -> schema.json) を読み、各 schema を schema.schema.json で検証する
//  - virtual:katespec-schemas で { schemas, errors } を viewer に渡す
//  - config と各 schema.json を watch し、変更時にデータを無効化してフルリロード(HMR)する
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeAnalyzer, validateConfigKeys } from '../lib/validation.mjs';

const VIRTUAL_ID = 'virtual:katespec-schemas';
const RESOLVED_ID = '\0' + VIRTUAL_ID;
const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export default function katespec({ configPath }) {
  const configDir = dirname(configPath);
  const schemaDef = JSON.parse(readFileSync(resolve(pkgRoot, 'schema.schema.json'), 'utf8'));
  const analyze = makeAnalyzer(schemaDef);

  function readConfig() {
    return JSON.parse(readFileSync(configPath, 'utf8'));
  }

  function schemaPaths() {
    return Object.values(readConfig()).map((rel) => resolve(configDir, rel));
  }

  function loadAll() {
    const cfg = readConfig();
    const schemas = {};
    const errors = {};
    // スキーマキー(= URL/左ナビのキー)自体の検証。
    const keyErrors = validateConfigKeys(Object.keys(cfg));
    for (const [key, rel] of Object.entries(cfg)) {
      const p = resolve(configDir, rel);
      try {
        const data = JSON.parse(readFileSync(p, 'utf8'));
        const result = analyze(data);
        if (result) errors[key] = result;
        schemas[key] = data;
      } catch (e) {
        // JSON 構文エラーは要約・詳細とも同じメッセージ。
        const msg = String(e?.message ?? e);
        errors[key] = { summary: [msg], all: [msg] };
        schemas[key] = null;
      }
      // キー自体のエラーは先頭に併合（情報は減らさず追加）。
      if (keyErrors[key]) {
        const ke = keyErrors[key];
        const prev = errors[key] ?? { summary: [], all: [] };
        errors[key] = { summary: [...ke, ...prev.summary], all: [...ke, ...prev.all] };
      }
    }
    return { schemas, errors };
  }

  return {
    name: 'katespec',
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },
    load(id) {
      if (id !== RESOLVED_ID) return;
      const { schemas, errors } = loadAll();
      return (
        `export const schemas = ${JSON.stringify(schemas)};\n` +
        `export const errors = ${JSON.stringify(errors)};\n`
      );
    },
    configureServer(server) {
      const watched = new Set([configPath, ...schemaPaths()].map((p) => resolve(p)));
      for (const p of watched) server.watcher.add(p);
      const onChange = (file) => {
        if (!watched.has(resolve(file))) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('change', onChange);
      server.watcher.on('add', onChange);
    },
  };
}
