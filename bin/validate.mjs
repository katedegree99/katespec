// schema.schema.json に対してスキーマ JSON を検証する。
// 使い方: node bin/validate.mjs <instance.json>
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeAnalyzer } from '../lib/validation.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const instanceArg = process.argv[2];
if (!instanceArg) {
  console.error('usage: node bin/validate.mjs <instance.json>');
  process.exit(2);
}

const schema = JSON.parse(await readFile(resolve(root, 'schema.schema.json'), 'utf8'));
const instancePath = resolve(process.cwd(), instanceArg);
const data = JSON.parse(await readFile(instancePath, 'utf8'));

const analyze = makeAnalyzer(schema);
const result = analyze(data);

if (!result) {
  console.log(`valid: ${instanceArg}`);
} else {
  console.error(`invalid: ${instanceArg}`);
  // 先に要約（driveType で型を絞った真因）。
  console.error('\nsummary:');
  for (const line of result.summary) console.error(`  ${line}`);
  // 次に全詳細（anyOf 全分岐を省略せず残す）。
  console.error('\ndetails (all):');
  for (const line of result.all) console.error(`  ${line}`);
  process.exit(1);
}
