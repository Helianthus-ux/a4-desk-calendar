#!/usr/bin/env node
/**
 * 构建脚本：把 src/ 下的模块化源文件组装成单文件 dist/index.html
 * 纯 Node 内置模块，无需任何第三方依赖。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

const read = (name) => fs.readFileSync(path.join(SRC, name), 'utf8');

const head     = read('head.html');
const lunar    = read('lunar.js');
const styles   = read('styles.css');
const body     = read('body.html');
const app      = read('app.js');
const tail     = read('tail.html');

// head.html 形如：[1-9 行 head 开头] + [<style id="pgStyle">...</head>]
// 在 pgStyle 之前插入字体之外的内联脚本与样式，保持原文件结构。
const marker = '<style id="pgStyle">';
const idx = head.indexOf(marker);
if (idx < 0) throw new Error('head.html 缺少 pgStyle 标记，无法组装');
const headTop = head.slice(0, idx);
const headBottom = head.slice(idx);

const html =
  headTop +
  '<script>\n' + lunar + '\n</script>\n' +
  '<style>\n' + styles + '\n</style>\n' +
  headBottom +
  '<body>\n' + body +
  '<script>\n' + app + '\n</script>\n' +
  tail;

// 完整性校验：关键片段必须都在
const checks = [
  ['农历库', 'Solar.fromYmd'],
  ['应用状态', 'const DEFAULTS'],
  ['9 款皮肤', "v:'classic'"],
  ['打印导出', 'printAll'],
  ['月份构建', 'function buildMonth'],
];
for (const [label, needle] of checks) {
  if (!html.includes(needle)) throw new Error(`校验失败：产物缺少「${label}」(${needle})`);
}

if (!fs.existsSync(DIST)) fs.mkdirSync(DIST, { recursive: true });
const out = path.join(DIST, 'index.html');
fs.writeFileSync(out, html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`✓ 构建完成：dist/index.html (${kb} KB)`);
console.log(`  校验通过：${checks.map(c => c[0]).join(' / ')}`);
