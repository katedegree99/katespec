// スキーマ検証の共有コア。schema.schema.json による検証と、その結果を
// 「要約(summary) + 全詳細(all)」で返す整形、config キーの検証を提供する。
// CLI(bin/validate.mjs) と viewer(viewer/vite-plugin.mjs) の双方から使う。
//
// 方針: 情報は減らさない。all には ajv の全 anyOf エラーをそのまま残す。
// その上で summary に「driveType で型を絞った真因」だけを抽出して先頭に置く。
import Ajv from 'ajv';

// driveType → 対応する定義名。これで anyOf のノイズを除いた型特定の検証ができる。
const DRIVE_DEF = {
  request: 'RequestService',
  message: 'MessageService',
  cron: 'CronService',
  interval: 'IntervalService',
};

const fmt = (e) => `${e.instancePath || '/'} ${e.message}`;

// 識別子(handler id / スキーマキー)の許容文字。先頭は英字/アンダーバー、以降は英数字/アンダーバー。
export const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

// config のスキーマキー(= URL/左ナビのキー)を検証する。
// charset 違反と、大小無視の重複(完全重複は JSON parse で潰れるため case 違いのみ)を見る。
// 返り値: { [key]: string[] }（エラーのあるキーだけ）。
export function validateConfigKeys(keys) {
  const result = {};
  const firstSeen = new Map(); // 小文字化したキー → 元のキー
  for (const k of keys) {
    const errs = [];
    if (!KEY_PATTERN.test(k)) {
      errs.push(
        `config key "${k}" must match ${KEY_PATTERN.source} (letters / digits / underscore, not starting with a digit)`,
      );
    }
    const lk = k.toLowerCase();
    if (firstSeen.has(lk)) {
      errs.push(`config key "${k}" duplicates "${firstSeen.get(lk)}" (case-insensitive)`);
    } else {
      firstSeen.set(lk, k);
    }
    if (errs.length) result[k] = errs;
  }
  return result;
}

export function makeAnalyzer(schemaDef) {
  const ajv = new Ajv({ allErrors: true, strict: false });
  const full = ajv.compile(schemaDef);

  // driveType ごとの単型バリデータ（anyOf を経由しない）。
  const perType = {};
  for (const [drive, def] of Object.entries(DRIVE_DEF)) {
    perType[drive] = ajv.compile({
      $ref: `#/definitions/${def}`,
      definitions: schemaDef.definitions,
    });
  }

  // data を検証し、valid なら null、invalid なら { summary, all } を返す。
  return function analyze(data) {
    const ok = full(data);
    const schemaErrors = ok ? [] : full.errors;
    // handler id の重複は JSON Schema では表現できないため custom チェック（アプリ内で一意）。
    const dupErrors = findDuplicateIds(data);
    if (ok && dupErrors.length === 0) return null;
    const all = [...schemaErrors.map(fmt), ...dupErrors];
    const summary = [...buildSummary(data, schemaErrors, perType), ...dupErrors];
    return { summary, all };
  };
}

// handler id(= handlers のキー)の大文字小文字違いの衝突を検出する。
// 完全一致のキー重複は JSON parse 時に潰れて表現できないため、ここでは
// 大小無視で衝突するキー(例: getUser と getuser)のみを検出する。範囲: アプリ内。
function findDuplicateIds(data) {
  const errors = [];
  const apps = data && typeof data === 'object' ? data.applications : null;
  if (!Array.isArray(apps)) return errors;
  apps.forEach((appObj, ai) => {
    const handlers = appObj && typeof appObj === 'object' ? appObj.handlers : null;
    const name = appObj && typeof appObj === 'object' ? appObj.name : undefined;
    if (!handlers || typeof handlers !== 'object' || Array.isArray(handlers)) return;
    const firstSeen = new Map(); // 小文字化したキー → 元のキー
    for (const id of Object.keys(handlers)) {
      const key = id.toLowerCase();
      if (firstSeen.has(key)) {
        errors.push(
          `/applications/${ai}/handlers/${id} duplicate id "${id}" in app "${name}" (case-insensitive; conflicts with "${firstSeen.get(key)}")`,
        );
      } else {
        firstSeen.set(key, id);
      }
    }
  });
  return errors;
}

function buildSummary(data, fullErrors, perType) {
  const summary = [];

  // ルート直下のエラー(title/summary/applications 不足など)はそのまま要約に。
  for (const e of fullErrors) {
    if (e.instancePath === '') summary.push(fmt(e));
  }

  // アプリ直下のエラー(name/summary 欠落・空、handlers 欠落など)も要約に。handler 配下は除く。
  for (const e of fullErrors) {
    if (/^\/applications\/\d+(\/(name|summary))?$/.test(e.instancePath)) {
      summary.push(fmt(e));
    }
  }

  const apps = data && typeof data === 'object' ? data.applications : null;
  if (Array.isArray(apps)) {
    apps.forEach((appObj, ai) => {
      const handlers = appObj && typeof appObj === 'object' ? appObj.handlers : null;
      const name = appObj && typeof appObj === 'object' ? appObj.name : undefined;
      if (!handlers || typeof handlers !== 'object' || Array.isArray(handlers)) return;
      for (const [id, svc] of Object.entries(handlers)) {
        const drive = svc && typeof svc === 'object' ? svc.driveType : undefined;
        const base = `/applications/${ai}/handlers/${id}`;
        const validate = drive && perType[drive];
        if (!validate) {
          // driveType 自体が不正/未指定なら、それが真因。
          summary.push(`${base}/driveType unknown or missing driveType: ${JSON.stringify(drive)}`);
          continue;
        }
        if (!validate(svc)) {
          for (const e of validate.errors) {
            summary.push(`${base}${e.instancePath} (${drive} @ ${name}) ${e.message}`);
          }
        }
      }
    });
  }

  if (summary.length === 0)
    summary.push('(no type-specific errors to summarize; see all details below)');
  return summary;
}
