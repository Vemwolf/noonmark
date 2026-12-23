/**
 * Build system verification suite for scripts/build.mjs (node --test).
 * Tests bundler behavior against isolated temp fixtures created in os.tmpdir()
 * and cleaned up in `finally`. Also validates root /home/antigravity/index.html
 * when it has been generated.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { buildBundle } from '../scripts/build.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function makeFixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'noonmark-build-test-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

test('bundler isolates module scopes, inlines CSS/JS, and runs as classic IIFE without collisions', () => {
  const dir = makeFixture({
    'src/template.html': `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Test Fixture</title>
  <!-- INLINE_CSS -->
</head>
<body>
  <h1 id="game-title">NOONMARK</h1>
  <div id="out"></div>
  <!-- INLINE_JS -->
</body>
</html>`,
    'src/styles/tokens.css': ':root { --ink: #2e241b; }',
    'src/styles/main.css': 'body { color: var(--ink); }',
    'src/a.js': `
const helper = () => 10;
export const SHARED = helper() + 5;
export let counter = 0;
export function inc() { counter += 1; return counter; }
export default function greet(name) { return 'hi ' + name; }
`,
    'src/b.js': `
// Identical top-level const name must NOT collide with src/a.js!
const helper = () => 100;
export const VALUE_B = helper() + 7;
export { VALUE_B as B_ALIAS };
const note = "export const FAKE = 999;";
export function getNote() { return note; }
`,
    'src/reexport.js': `export { SHARED, inc as bump } from './a.js'; export * from './b.js';`,
    'src/main.js': `
import greet, { SHARED, counter } from './a.js';
import * as aMod from './a.js';
import * as bMod from './b.js';
import { B_ALIAS, bump } from './reexport.js';

globalThis.__RESULT__ = {
  greet: greet('Inez'),
  shared: SHARED,
  b: bMod.VALUE_B,
  bAlias: B_ALIAS,
  note: bMod.getNote(),
  c1: counter,
  bumped: bump(),
  c2: aMod.counter,
  dollarSafe: '$& $1 $$',
};
`,
  });

  try {
    const outFile = path.join(dir, 'index.html');
    const res = buildBundle({ rootDir: dir, outFile });
    assert.equal(res.skipped, false);
    assert.equal(res.moduleCount, 4);

    const html = fs.readFileSync(outFile, 'utf8');
    // CSS inlined inside <style>
    assert.ok(html.includes('<style>'));
    assert.ok(html.includes('--ink: #2e241b;'));
    assert.ok(html.includes('body { color: var(--ink); }'));
    // Classic <script> IIFE, zero type="module"
    assert.ok(html.includes('<script>\n(() => {'));
    assert.equal(/type\s*=\s*["']?module/i.test(html), false);

    // Extract inline JS and execute inside fresh VM context
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch, 'Expected inline <script> block');
    const sandbox = { globalThis: {} };
    sandbox.globalThis = sandbox;
    vm.runInNewContext(scriptMatch[1], sandbox);

    assert.deepEqual(JSON.parse(JSON.stringify(sandbox.__RESULT__)), {
      greet: 'hi Inez',
      shared: 15,
      b: 107,
      bAlias: 107,
      note: 'export const FAKE = 999;',
      c1: 0,
      bumped: 1,
      c2: 1,
      dollarSafe: '$& $1 $$',
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('bundler supports alternative /* __INLINE_CSS__ */ and /* __INLINE_JS__ */ markers', () => {
  const dir = makeFixture({
    'src/template.html': `<!doctype html>
<html>
<head><style>/* __INLINE_CSS__ */</style></head>
<body><h1>Test</h1><script>/* __INLINE_JS__ */</script></body>
</html>`,
    'src/styles/tokens.css': ':root { --a: 1; }',
    'src/main.js': 'export const ok = true; globalThis.__OK__ = ok;',
  });

  try {
    const outFile = path.join(dir, 'index.html');
    buildBundle({ rootDir: dir, outFile });
    const html = fs.readFileSync(outFile, 'utf8');
    assert.ok(html.includes('--a: 1;'));
    assert.ok(html.includes('globalThis.__OK__ = ok;'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('bundler rejects external https:// URLs in HTML and CSS', () => {
  const dirHtml = makeFixture({
    'src/template.html': `<!doctype html>
<html>
<head>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">
  <!-- INLINE_CSS -->
</head>
<body><h1>X</h1><!-- INLINE_JS --></body>
</html>`,
    'src/styles/tokens.css': '',
    'src/main.js': 'const x = 1;',
  });

  const dirCss = makeFixture({
    'src/template.html': `<!doctype html>
<html><head><!-- INLINE_CSS --></head><body><h1>X</h1><!-- INLINE_JS --></body></html>`,
    'src/styles/tokens.css': '@import url("https://example.com/font.css");',
    'src/main.js': 'const x = 1;',
  });

  try {
    assert.throws(
      () => buildBundle({ rootDir: dirHtml, outFile: path.join(dirHtml, 'index.html') }),
      /external http\(s\) <link>/i
    );
    assert.throws(
      () => buildBundle({ rootDir: dirCss, outFile: path.join(dirCss, 'index.html') }),
      /external http\(s\) CSS @import/i
    );
  } finally {
    fs.rmSync(dirHtml, { recursive: true, force: true });
    fs.rmSync(dirCss, { recursive: true, force: true });
  }
});

test('bundler fails loudly on invalid JS syntax', () => {
  const dir = makeFixture({
    'src/template.html': `<!doctype html>
<html><head><!-- INLINE_CSS --></head><body><h1>X</h1><!-- INLINE_JS --></body></html>`,
    'src/styles/tokens.css': '',
    'src/main.js': 'export const broken = {;',
  });

  try {
    assert.throws(
      () => buildBundle({ rootDir: dir, outFile: path.join(dir, 'index.html') }),
      /syntax validation failed/i
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('bundler gracefully skips with allowMissing when template/main are absent', () => {
  const dir = makeFixture({});
  try {
    const res = buildBundle({ rootDir: dir, outFile: path.join(dir, 'index.html'), allowMissing: true });
    assert.equal(res.skipped, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('if root index.html exists, it is offline-safe, has single <h1> and unique IDs', () => {
  const indexPath = path.join(ROOT_DIR, 'index.html');
  if (!fs.existsSync(indexPath)) {
    return; // Generated in M4 once src/template.html and src/main.js are created
  }
  const html = fs.readFileSync(indexPath, 'utf8');
  assert.equal(/<script[^>]*type\s*=\s*["']?module/i.test(html), false);
  assert.equal(/<(?:link|script|img)\b[^>]*\b(?:href|src)\s*=\s*["']https?:\/\//i.test(html), false);
  assert.equal(/@import\s+(?:url\(\s*)?["']?https?:\/\//i.test(html), false);

  const markupOnly = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '');

  const h1Matches = markupOnly.match(/<h1\b/gi) || [];
  assert.equal(h1Matches.length, 1, 'Expected exactly one <h1> in index.html');

  const ids = new Set();
  for (const m of markupOnly.matchAll(/\bid\s*=\s*"([^"]+)"/g)) {
    assert.equal(ids.has(m[1]), false, `Duplicate DOM id="${m[1]}" in index.html`);
    ids.add(m[1]);
  }
});

test('if root index.html exists, it embeds Phaser 3.90.0 offline with zero external URLs', () => {
  const indexPath = path.join(ROOT_DIR, 'index.html');
  if (!fs.existsSync(indexPath)) {
    return;
  }
  const html = fs.readFileSync(indexPath, 'utf8');
  assert.equal(/Phaser|phaser/i.test(html), true, 'Expected embedded Phaser engine in index.html');
  assert.equal(html.includes('3.90.0'), true, 'Expected Phaser 3.90.0 version string in index.html');
  assert.equal(/<script\b[^>]*\bsrc\s*=/i.test(html), false, 'Expected zero external <script src> tags');
});

test('bundler handles regex literals with //, character classes, quotes, and division without breaking exports', () => {
  const dir = makeFixture({
    'src/template.html': `<!doctype html>
<html><head><!-- INLINE_CSS --></head><body><h1>Regex</h1><!-- INLINE_JS --></body></html>`,
    'src/styles/tokens.css': ':root { --x: 1; }',
    'src/patterns.js': `
export const URL_RE = /https?:\\/\\//;
export const CLASS_SLASH_RE = /[//]foo/;
export const QUOTE_RE = /'/g;
export const RATIO = 20 / 4 / 2;
export const TPL_RE = \`\${/['"]/g}\`;
export const AFTER_REGEX = 'ok';
export function checkIf(x) {
  if (x) /abc/.test('abc');
  return 'export const FAKE = 1;';
}
`,
    'src/main.js': `
import { URL_RE, CLASS_SLASH_RE, QUOTE_RE, RATIO, TPL_RE, AFTER_REGEX, checkIf } from './patterns.js';
globalThis.__REGEX__ = {
  urlMatch: URL_RE.test('https://example.com'),
  classMatch: CLASS_SLASH_RE.test('/foo'),
  quoteCount: "a'b'c".match(QUOTE_RE).length,
  ratio: RATIO,
  tplRe: TPL_RE,
  after: AFTER_REGEX,
  fnVal: checkIf(true),
};
`,
  });

  try {
    const outFile = path.join(dir, 'index.html');
    buildBundle({ rootDir: dir, outFile });
    const html = fs.readFileSync(outFile, 'utf8');
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch);
    const sandbox = { globalThis: {} };
    sandbox.globalThis = sandbox;
    vm.runInNewContext(scriptMatch[1], sandbox);
    assert.deepEqual(JSON.parse(JSON.stringify(sandbox.__REGEX__)), {
      urlMatch: true,
      classMatch: true,
      quoteCount: 2,
      ratio: 2.5,
      tplRe: '/[\'"]/g',
      after: 'ok',
      fnVal: 'export const FAKE = 1;',
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('bundler escapes </script and </style case-insensitively while preserving original casing', () => {
  const dir = makeFixture({
    'src/template.html': `<!doctype html>
<html><head><!-- INLINE_CSS --></head><body><h1>Escape</h1><!-- INLINE_JS --></body></html>`,
    'src/styles/tokens.css': '/* </style> </STYLE> */ body { color: #111; }',
    'src/main.js': `
const upper = '</SCRIPT>';
const lower = '</script>';
globalThis.__TAGS__ = { upper, lower };
`,
  });

  try {
    const outFile = path.join(dir, 'index.html');
    buildBundle({ rootDir: dir, outFile });
    const html = fs.readFileSync(outFile, 'utf8');
    assert.equal(html.includes('<\\/SCRIPT>'), true, 'Expected case-preserved <\\/SCRIPT> escape');
    assert.equal(html.includes('<\\/script>'), true, 'Expected case-preserved <\\/script> escape');
    assert.equal(html.includes('<\\/style>'), true, 'Expected escaped <\\/style> in CSS');
    assert.equal(html.includes('<\\/STYLE>'), true, 'Expected case-preserved <\\/STYLE> in CSS');
    // Ensure only one real closing </script> and </style> tag exist
    assert.equal((html.match(/<\/script>/gi) || []).length, 1);
    assert.equal((html.match(/<\/style>/gi) || []).length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('bundler rejects protocol-relative // URLs, <source>, <iframe>, srcset, and CSS url(//...)', () => {
  const cases = [
    {
      name: 'protocol-relative link',
      html: '<link rel="stylesheet" href="//cdn.example.com/a.css"><!-- INLINE_CSS -->',
      css: '',
      re: /external http\(s\) <link>/i,
    },
    {
      name: 'protocol-relative CSS url()',
      html: '<!-- INLINE_CSS -->',
      css: 'body { background: url(//evil.example/bg.png); }',
      re: /external http\(s\) CSS url\(\)/i,
    },
    {
      name: 'protocol-relative CSS @import',
      html: '<!-- INLINE_CSS -->',
      css: '@import "//evil.example/a.css";',
      re: /external http\(s\) CSS @import/i,
    },
    {
      name: 'external inline style url()',
      html: '<!-- INLINE_CSS --><div style="background:url(//evil.example/i.png)"></div>',
      css: '',
      re: /external http\(s\) CSS url\(\)/i,
    },
    {
      name: 'external source src',
      html: '<!-- INLINE_CSS --><audio><source src="//evil.example/a.mp3"></audio>',
      css: '',
      re: /external http\(s\) <source>/i,
    },
    {
      name: 'external iframe src',
      html: '<!-- INLINE_CSS --><iframe src="https://evil.example/f"></iframe>',
      css: '',
      re: /external http\(s\) <iframe>/i,
    },
    {
      name: 'protocol-relative srcset candidate',
      html: '<!-- INLINE_CSS --><img src="local.png" srcset="local.png 1x, //evil.example/2x.png 2x">',
      css: '',
      re: /external http\(s\) srcset/i,
    },
  ];

  for (const c of cases) {
    const dir = makeFixture({
      'src/template.html': `<!doctype html><html><head>${c.html}</head><body><h1>X</h1><!-- INLINE_JS --></body></html>`,
      'src/styles/tokens.css': c.css,
      'src/main.js': 'const ok = 1;',
    });
    try {
      assert.throws(
        () => buildBundle({ rootDir: dir, outFile: path.join(dir, 'index.html') }),
        c.re,
        `Expected rejection for ${c.name}`
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

test('bundler handles ASI on export const without leaking subsequent non-exported declarations', () => {
  const dir = makeFixture({
    'src/template.html': `<!doctype html>
<html><head><!-- INLINE_CSS --></head><body><h1>ASI</h1><!-- INLINE_JS --></body></html>`,
    'src/styles/tokens.css': '',
    'src/asi.js': `
export const a = 1
const b = 2, c = 3;
export const s = '</SCRIPT>'
const hidden = 4, alsoHidden = 5;
export const X = 10
export const Y = 20
export const check = a + b + c + hidden + alsoHidden + X + Y;
`,
    'src/main.js': `
import * as asi from './asi.js';
globalThis.__ASI__ = { keys: Object.keys(asi).sort(), check: asi.check, s: asi.s };
`,
  });

  try {
    const outFile = path.join(dir, 'index.html');
    buildBundle({ rootDir: dir, outFile });
    const html = fs.readFileSync(outFile, 'utf8');
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch);
    const sandbox = { globalThis: {} };
    sandbox.globalThis = sandbox;
    vm.runInNewContext(scriptMatch[1], sandbox);
    assert.deepEqual(JSON.parse(JSON.stringify(sandbox.__ASI__)), {
      keys: ['X', 'Y', 'a', 'check', 's'],
      check: 45,
      s: '</SCRIPT>',
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
