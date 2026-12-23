/**
 * Zero-dependency scoped module-registry classic IIFE bundler for NOONMARK.
 * Inlines Vanilla CSS (src/styles/tokens.css + src/styles/main.css) and all
 * statically imported ESM modules starting from src/main.js into a single,
 * offline, file://-compatible index.html.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

function normalizeId(filePath, rootDir) {
  return path.relative(rootDir, filePath).split(path.sep).join('/');
}

const REGEX_PREFIX_KEYWORDS = new Set([
  'return', 'typeof', 'void', 'delete', 'in', 'instanceof', 'new',
  'case', 'throw', 'yield', 'await', 'of', 'else', 'do', 'export', 'default',
]);

const CONTROL_PAREN_KEYWORDS = new Set(['if', 'while', 'for', 'with']);

/**
 * Masks comments, string literals, template literals (including nested ${...}),
 * and regex literals with spaces while preserving newlines and exact character
 * indices, so import/export parsing never matches inside non-code text.
 */
function maskNonCode(source) {
  const len = source.length;
  const out = new Array(len);
  let i = 0;

  // Stack of open brace depths for active template literal `${...}` expressions
  const templateBraceStack = [];
  // Stack indicating whether each open `(` belongs to a control keyword (if/while/for/with)
  const parenControlStack = [];

  let canStartRegex = true;
  let lastWord = '';
  let prevNonWsChar = '';

  function scanTemplateText() {
    while (i < len) {
      const tc = source[i];
      if (tc === '\\' && i + 1 < len) {
        out[i] = ' ';
        out[i + 1] = source[i + 1] === '\n' ? '\n' : ' ';
        i += 2;
      } else if (tc === '$' && source[i + 1] === '{') {
        out[i++] = ' ';
        out[i++] = ' ';
        templateBraceStack.push(1);
        canStartRegex = true;
        lastWord = '';
        prevNonWsChar = '{';
        return; // resume code scanning inside ${...}
      } else if (tc === '`') {
        out[i++] = ' ';
        canStartRegex = false;
        lastWord = '';
        prevNonWsChar = '`';
        return; // template literal closed
      } else {
        out[i] = tc === '\n' ? '\n' : ' ';
        i++;
      }
    }
  }

  while (i < len) {
    const ch = source[i];
    const next = source[i + 1];

    // Single-line comment (does not alter canStartRegex / lastWord)
    if (ch === '/' && next === '/') {
      while (i < len && source[i] !== '\n') {
        out[i++] = ' ';
      }
      continue;
    }

    // Multi-line comment (does not alter canStartRegex / lastWord)
    if (ch === '/' && next === '*') {
      out[i++] = ' ';
      out[i++] = ' ';
      while (i < len && !(source[i] === '*' && source[i + 1] === '/')) {
        out[i] = source[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < len) { out[i++] = ' '; out[i++] = ' '; }
      continue;
    }

    // Single or double quoted string
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      out[i++] = ' ';
      while (i < len && source[i] !== quote) {
        if (source[i] === '\\' && i + 1 < len) {
          out[i] = ' ';
          out[i + 1] = source[i + 1] === '\n' ? '\n' : ' ';
          i += 2;
        } else {
          out[i] = source[i] === '\n' ? '\n' : ' ';
          i++;
        }
      }
      if (i < len) out[i++] = ' ';
      canStartRegex = false;
      lastWord = '';
      prevNonWsChar = quote;
      continue;
    }

    // Template literal
    if (ch === '`') {
      out[i++] = ' ';
      scanTemplateText();
      continue;
    }

    // Regex literal (when `/` cannot be division)
    if (ch === '/' && canStartRegex) {
      out[i++] = ' ';
      let inCharClass = false;
      while (i < len) {
        const rc = source[i];
        if (rc === '\\' && i + 1 < len) {
          out[i] = ' ';
          out[i + 1] = source[i + 1] === '\n' ? '\n' : ' ';
          i += 2;
          continue;
        }
        if (rc === '[') {
          inCharClass = true;
          out[i++] = ' ';
          continue;
        }
        if (rc === ']') {
          inCharClass = false;
          out[i++] = ' ';
          continue;
        }
        if (rc === '/' && !inCharClass) {
          out[i++] = ' ';
          break;
        }
        if (rc === '\n') {
          // Unterminated regex literal cannot span raw newline in JS
          out[i++] = '\n';
          break;
        }
        out[i++] = ' ';
      }
      canStartRegex = false;
      lastWord = '';
      prevNonWsChar = '/';
      continue;
    }

    // Whitespace preserves regex/division context
    if (/\s/.test(ch)) {
      out[i++] = ch;
      continue;
    }

    // Identifier / keyword
    if (/[A-Za-z_$]/.test(ch)) {
      const afterDot = prevNonWsChar === '.';
      let start = i;
      out[i++] = ch;
      while (i < len && /[\w$]/.test(source[i])) {
        out[i] = source[i];
        i++;
      }
      const word = source.slice(start, i);
      lastWord = word;
      canStartRegex = !afterDot && REGEX_PREFIX_KEYWORDS.has(word);
      prevNonWsChar = word[word.length - 1];
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch)) {
      out[i++] = ch;
      while (i < len && /[\w.]/.test(source[i])) {
        out[i] = source[i];
        i++;
      }
      lastWord = '';
      canStartRegex = false;
      prevNonWsChar = source[i - 1];
      continue;
    }

    // Braces (also track active template `${...}` depth)
    if (ch === '{') {
      if (templateBraceStack.length > 0) {
        templateBraceStack[templateBraceStack.length - 1] += 1;
      }
      out[i++] = '{';
      canStartRegex = true;
      lastWord = '';
      prevNonWsChar = '{';
      continue;
    }
    if (ch === '}') {
      if (templateBraceStack.length > 0) {
        templateBraceStack[templateBraceStack.length - 1] -= 1;
        if (templateBraceStack[templateBraceStack.length - 1] === 0) {
          templateBraceStack.pop();
          out[i++] = ' ';
          scanTemplateText();
          continue;
        }
      }
      out[i++] = '}';
      canStartRegex = true;
      lastWord = '';
      prevNonWsChar = '}';
      continue;
    }

    // Parentheses (distinguish `if (x) /re/` from `(a + b) / c`)
    if (ch === '(') {
      parenControlStack.push(CONTROL_PAREN_KEYWORDS.has(lastWord));
      out[i++] = '(';
      canStartRegex = true;
      lastWord = '';
      prevNonWsChar = '(';
      continue;
    }
    if (ch === ')') {
      const isControl = parenControlStack.length > 0 ? parenControlStack.pop() : false;
      out[i++] = ')';
      canStartRegex = isControl;
      lastWord = '';
      prevNonWsChar = ')';
      continue;
    }

    if (ch === ']') {
      out[i++] = ']';
      canStartRegex = false;
      lastWord = '';
      prevNonWsChar = ']';
      continue;
    }

    // Increment / decrement operators leave regex disallowed (`x++ / 2`)
    if ((ch === '+' && next === '+') || (ch === '-' && next === '-')) {
      out[i++] = ch;
      out[i++] = next;
      canStartRegex = false;
      lastWord = '';
      prevNonWsChar = next;
      continue;
    }

    // All other punctuation/operators (`=`, `,`, `;`, `:`, `?`, `!`, `[`, `.`, ops, etc.)
    out[i++] = ch;
    canStartRegex = ch !== '.';
    lastWord = '';
    prevNonWsChar = ch;
  }

  return out.join('');
}

function unquote(literal) {
  return literal.trim().slice(1, -1);
}

function resolveImportPath(fromFile, specifier) {
  if (!specifier.startsWith('.')) {
    throw new Error(`Unsupported non-relative import "${specifier}" in ${fromFile}`);
  }
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [base, `${base}.js`, `${base}.mjs`, path.join(base, 'index.js')];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  throw new Error(`Cannot resolve import "${specifier}" from ${fromFile}`);
}

function parseNamedSpecifiers(listStr) {
  return listStr
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const m = entry.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/);
      if (!m) throw new Error(`Unsupported import/export specifier: "${entry}"`);
      return { orig: m[1], local: m[2] || m[1] };
    });
}

function extractDeclaredNames(declList) {
  const names = [];
  let depthParen = 0;
  let depthBracket = 0;
  let depthBrace = 0;
  let current = '';
  for (let i = 0; i < declList.length; i++) {
    const ch = declList[i];
    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen--;
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket--;
    else if (ch === '{') depthBrace++;
    else if (ch === '}') depthBrace--;
    if (ch === ',' && depthParen === 0 && depthBracket === 0 && depthBrace === 0) {
      names.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) names.push(current);

  const out = [];
  for (const item of names) {
    const trimmed = item.trim();
    const idMatch = trimmed.match(/^([A-Za-z_$][\w$]*)/);
    if (idMatch) out.push(idMatch[1]);
  }
  return out;
}

const CONTINUATION_PREV_CHARS = new Set([
  ',', '=', '+', '-', '*', '/', '%', '&', '|', '^', '!', '~', '?', ':', '<', '>', '.',
]);
const CONTINUATION_NEXT_CHARS = new Set([
  ',', '.', '?', ':', '*', '/', '%', '&', '|', '^', '<', '>', '=',
]);

function hasMaskedLiteralBetween(source, fromIdx, toIdx) {
  let j = fromIdx;
  while (j < toIdx) {
    const c = source[j];
    if (c === ' ' || c === '\t' || c === '\r' || c === '\n') {
      j++;
      continue;
    }
    if (c === '/' && source[j + 1] === '/') {
      while (j < toIdx && source[j] !== '\n') j++;
      continue;
    }
    if (c === '/' && source[j + 1] === '*') {
      j += 2;
      while (j < toIdx && !(source[j] === '*' && source[j + 1] === '/')) j++;
      j += 2;
      continue;
    }
    return true;
  }
  return false;
}

function isAsiBoundaryAtNewline(masked, source, nlIdx) {
  // Find previous non-whitespace character in masked code
  let p = nlIdx - 1;
  while (p >= 0 && /\s/.test(masked[p])) p--;
  if (p < 0) return false;
  const prevCh = masked[p];

  // If a string/template/regex literal sat between prevCh and newline, prev token was a value
  const hadLiteral = hasMaskedLiteralBetween(source, p + 1, nlIdx);
  if (!hadLiteral && CONTINUATION_PREV_CHARS.has(prevCh)) {
    return false;
  }

  // Find next non-whitespace character after newline in masked code
  let n = nlIdx + 1;
  while (n < masked.length && /\s/.test(masked[n])) n++;
  if (n >= masked.length) return true;
  const nextCh = masked[n];
  if (CONTINUATION_NEXT_CHARS.has(nextCh)) {
    return false;
  }
  return true;
}

/**
 * Finds the end of a JS declaration list (`const a = 1, b = 2;`) starting at
 * `startIdx`, returning the index of the terminating semicolon or ASI newline.
 */
function findStatementEnd(masked, source, startIdx) {
  let depthP = 0;
  let depthB = 0;
  let depthC = 0;
  for (let i = startIdx; i < masked.length; i++) {
    const ch = masked[i];
    if (ch === '(') depthP++;
    else if (ch === ')') depthP--;
    else if (ch === '[') depthB++;
    else if (ch === ']') depthB--;
    else if (ch === '{') depthC++;
    else if (ch === '}') depthC--;
    else if (ch === ';' && depthP === 0 && depthB === 0 && depthC === 0) {
      return i;
    } else if (ch === '\n' && depthP === 0 && depthB === 0 && depthC === 0) {
      if (isAsiBoundaryAtNewline(masked, source, i)) {
        return i;
      }
    }
  }
  return masked.length;
}

function transformModule(source, filePath, rootDir) {
  const masked = maskNonCode(source);
  const deps = [];
  const edits = [];
  const liveExports = []; // { extName, localExpr }
  let modCounter = 0;

  const addDep = (specifier) => {
    const resolved = resolveImportPath(filePath, specifier);
    const id = normalizeId(resolved, rootDir);
    deps.push({ resolved, id });
    return id;
  };

  // Scan top-level lines (brace depth 0) for import/export statements
  let i = 0;
  let braceDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  let atStatementStart = true;

  while (i < masked.length) {
    const ch = masked[i];
    if (braceDepth === 0 && parenDepth === 0 && bracketDepth === 0 && atStatementStart) {
      // Skip whitespace
      while (i < masked.length && /\s/.test(masked[i])) i++;
      if (i >= masked.length) break;

      const slice = source.slice(i);
      const maskedSlice = masked.slice(i);

      // Static import statements
      if (maskedSlice.startsWith('import') && /[\s{*'"]/.test(maskedSlice[6] || '')) {
        const importRe = /^import\s+(?:([A-Za-z_$][\w$]*)\s*,\s*)?(?:\*\s+as\s+([A-Za-z_$][\w$]*)|\{([\s\S]*?)\}|([A-Za-z_$][\w$]*))?\s*(?:from\s+)?(['"][^'"]+['"])\s*;?/;
        const match = slice.match(importRe);
        if (match) {
          const [full, defaultWithOther, nsName, namedStr, defaultOnly, rawSpec] = match;
          const depId = addDep(unquote(rawSpec));
          const varName = `__m${modCounter++}`;
          const lines = [];
          const hasBindings = Boolean(defaultWithOther || nsName || namedStr || defaultOnly);
          if (!hasBindings) {
            lines.push(`__req(${JSON.stringify(depId)});`);
          } else {
            lines.push(`const ${varName} = __req(${JSON.stringify(depId)});`);
            const defName = defaultWithOther || defaultOnly;
            if (defName) {
              lines.push(`const ${defName} = Object.prototype.hasOwnProperty.call(${varName}, 'default') ? ${varName}.default : ${varName};`);
            }
            if (nsName) {
              lines.push(`const ${nsName} = ${varName};`);
            }
            if (namedStr) {
              for (const spec of parseNamedSpecifiers(namedStr)) {
                lines.push(`const ${spec.local} = ${varName}.${spec.orig};`);
              }
            }
          }
          edits.push({ start: i, end: i + full.length, replacement: lines.join(' ') });
          i += full.length;
          atStatementStart = true;
          continue;
        }
      }

      // Export statements
      if (maskedSlice.startsWith('export') && /[\s{*]/.test(maskedSlice[6] || '')) {
        // export * from './x.js';
        let m = slice.match(/^export\s+\*\s+from\s+(['"][^'"]+['"])\s*;?/);
        if (m) {
          const depId = addDep(unquote(m[1]));
          const varName = `__m${modCounter++}`;
          const rep = `const ${varName} = __req(${JSON.stringify(depId)}); Object.keys(${varName}).forEach((__k) => { if (__k !== 'default') Object.defineProperty(exports, __k, { enumerable: true, get: () => ${varName}[__k] }); });`;
          edits.push({ start: i, end: i + m[0].length, replacement: rep });
          i += m[0].length;
          atStatementStart = true;
          continue;
        }

        // export { a, b as c } from './x.js';
        m = slice.match(/^export\s+\{([\s\S]*?)\}\s+from\s+(['"][^'"]+['"])\s*;?/);
        if (m) {
          const depId = addDep(unquote(m[2]));
          const varName = `__m${modCounter++}`;
          const parts = [`const ${varName} = __req(${JSON.stringify(depId)});`];
          for (const spec of parseNamedSpecifiers(m[1])) {
            parts.push(`Object.defineProperty(exports, ${JSON.stringify(spec.local)}, { enumerable: true, get: () => ${varName}.${spec.orig} });`);
          }
          edits.push({ start: i, end: i + m[0].length, replacement: parts.join(' ') });
          i += m[0].length;
          atStatementStart = true;
          continue;
        }

        // export { a, b as c };
        m = slice.match(/^export\s+\{([\s\S]*?)\}\s*;?/);
        if (m) {
          for (const spec of parseNamedSpecifiers(m[1])) {
            liveExports.push({ extName: spec.local, localExpr: spec.orig });
          }
          edits.push({ start: i, end: i + m[0].length, replacement: '' });
          i += m[0].length;
          atStatementStart = true;
          continue;
        }

        // export default (async )?function NAME
        m = slice.match(/^export\s+default\s+((?:async\s+)?function\s+([A-Za-z_$][\w$]*))/);
        if (m) {
          liveExports.push({ extName: 'default', localExpr: m[2] });
          edits.push({ start: i, end: i + m[0].length, replacement: m[1] });
          i += m[0].length;
          atStatementStart = false;
          continue;
        }

        // export default class NAME
        m = slice.match(/^export\s+default\s+(class\s+([A-Za-z_$][\w$]*))/);
        if (m) {
          liveExports.push({ extName: 'default', localExpr: m[2] });
          edits.push({ start: i, end: i + m[0].length, replacement: m[1] });
          i += m[0].length;
          atStatementStart = false;
          continue;
        }

        // export default <expression>
        m = slice.match(/^export\s+default\s+/);
        if (m) {
          liveExports.push({ extName: 'default', localExpr: '__default_export__' });
          edits.push({ start: i, end: i + m[0].length, replacement: 'const __default_export__ = ' });
          i += m[0].length;
          atStatementStart = false;
          continue;
        }

        // export (async )?function NAME
        m = slice.match(/^export\s+((?:async\s+)?function\s+([A-Za-z_$][\w$]*))/);
        if (m) {
          liveExports.push({ extName: m[2], localExpr: m[2] });
          edits.push({ start: i, end: i + m[0].length, replacement: m[1] });
          i += m[0].length;
          atStatementStart = false;
          continue;
        }

        // export class NAME
        m = slice.match(/^export\s+(class\s+([A-Za-z_$][\w$]*))/);
        if (m) {
          liveExports.push({ extName: m[2], localExpr: m[2] });
          edits.push({ start: i, end: i + m[0].length, replacement: m[1] });
          i += m[0].length;
          atStatementStart = false;
          continue;
        }

        // export const|let|var ...
        m = slice.match(/^export\s+((?:const|let|var)\s+)/);
        if (m) {
          const declStart = i + m[0].length;
          const declEnd = findStatementEnd(masked, source, declStart);
          const names = extractDeclaredNames(masked.slice(declStart, declEnd));
          for (const name of names) {
            liveExports.push({ extName: name, localExpr: name });
          }
          edits.push({ start: i, end: declStart, replacement: m[1] });
          i = declStart;
          atStatementStart = false;
          continue;
        }
      }
    }

    const cur = masked[i];
    if (cur === '{') braceDepth++;
    else if (cur === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      if (braceDepth === 0 && parenDepth === 0 && bracketDepth === 0) {
        atStatementStart = true;
        i++;
        continue;
      }
    } else if (cur === '(') parenDepth++;
    else if (cur === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (cur === '[') bracketDepth++;
    else if (cur === ']') bracketDepth = Math.max(0, bracketDepth - 1);

    if (cur === ';') {
      if (braceDepth === 0 && parenDepth === 0 && bracketDepth === 0) {
        atStatementStart = true;
      }
    } else if (cur === '\n') {
      if (
        braceDepth === 0 &&
        parenDepth === 0 &&
        bracketDepth === 0 &&
        isAsiBoundaryAtNewline(masked, source, i)
      ) {
        atStatementStart = true;
      }
    } else if (!/\s/.test(cur)) {
      atStatementStart = false;
    }

    i++;
  }

  // Apply edits from end to start so indices stay valid
  let code = source;
  for (let k = edits.length - 1; k >= 0; k--) {
    const e = edits[k];
    code = code.slice(0, e.start) + e.replacement + code.slice(e.end);
  }

  const exportHeader = liveExports
    .map(
      ({ extName, localExpr }) =>
        `Object.defineProperty(exports, ${JSON.stringify(extName)}, { enumerable: true, get: () => ${localExpr} });`
    )
    .join('\n');

  const wrapped = exportHeader ? `${exportHeader}\n${code}` : code;
  return { deps, code: wrapped };
}

function extractCssSnippets(html) {
  const snippets = [];
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    snippets.push(m[1]);
  }
  for (const m of html.matchAll(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)) {
    snippets.push(m[1] ?? m[2] ?? m[3] ?? '');
  }
  return snippets;
}

function validateOutputHtml(html) {
  const issues = [];
  if (/<script[^>]*\btype\s*=\s*["']?module["']?/i.test(html)) {
    issues.push('Forbidden <script type="module"> found in bundled HTML.');
  }
  if (/<link\b[^>]*\bhref\s*=\s*["']?\s*(?:https?:)?\/\//i.test(html)) {
    issues.push('Forbidden external http(s) <link> found in bundled HTML.');
  }
  if (/<script\b[^>]*\bsrc\s*=\s*["']?\s*(?:https?:)?\/\//i.test(html)) {
    issues.push('Forbidden external http(s) <script src> found in bundled HTML.');
  }
  if (/<img\b[^>]*\bsrc\s*=\s*["']?\s*(?:https?:)?\/\//i.test(html)) {
    issues.push('Forbidden external http(s) <img> found in bundled HTML.');
  }
  if (/<source\b[^>]*\bsrc\s*=\s*["']?\s*(?:https?:)?\/\//i.test(html)) {
    issues.push('Forbidden external http(s) <source> found in bundled HTML.');
  }
  if (/<iframe\b[^>]*\bsrc\s*=\s*["']?\s*(?:https?:)?\/\//i.test(html)) {
    issues.push('Forbidden external http(s) <iframe> found in bundled HTML.');
  }
  for (const m of html.matchAll(/<(?:img|source)\b[^>]*\bsrcset\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    const val = (m[1] ?? m[2] ?? m[3] ?? '').trim();
    const candidates = val.split(',');
    for (const cand of candidates) {
      const url = (cand.trim().split(/\s+/)[0] || '');
      if (/^(?:https?:)?\/\//i.test(url)) {
        issues.push('Forbidden external http(s) srcset found in bundled HTML.');
        break;
      }
    }
  }
  const cssSnippets = extractCssSnippets(html);
  for (const snippet of cssSnippets) {
    if (/@import\s+(?:url\(\s*)?["']?\s*(?:https?:)?\/\//i.test(snippet)) {
      issues.push('Forbidden external http(s) CSS @import found in bundled HTML.');
      break;
    }
  }
  for (const snippet of cssSnippets) {
    if (/url\(\s*["']?\s*(?:https?:)?\/\//i.test(snippet)) {
      issues.push('Forbidden external http(s) CSS url() found in bundled HTML.');
      break;
    }
  }
  return issues;
}

export function buildBundle({
  rootDir = DEFAULT_ROOT,
  outFile = path.join(rootDir, 'index.html'),
  allowMissing = false,
} = {}) {
  const templatePath = path.join(rootDir, 'src', 'template.html');
  const entryPath = path.join(rootDir, 'src', 'main.js');
  const stylePaths = [
    path.join(rootDir, 'src', 'styles', 'tokens.css'),
    path.join(rootDir, 'src', 'styles', 'main.css'),
  ];

  if (!fs.existsSync(templatePath) || !fs.existsSync(entryPath)) {
    if (allowMissing) {
      return { skipped: true, reason: 'src/template.html or src/main.js not yet created.' };
    }
    throw new Error(`Missing required build entry files (${templatePath}, ${entryPath}).`);
  }

  const template = fs.readFileSync(templatePath, 'utf8');
  const css = stylePaths
    .filter((p) => fs.existsSync(p))
    .map((p) => `/* ${normalizeId(p, rootDir)} */\n${fs.readFileSync(p, 'utf8')}`)
    .join('\n\n');

  // Collect static dependency graph starting from entry
  const modules = new Map(); // id -> code
  const visited = new Set();
  const order = [];

  function visit(filePath) {
    const id = normalizeId(filePath, rootDir);
    if (visited.has(id)) return;
    visited.add(id);
    const source = fs.readFileSync(filePath, 'utf8');
    const { deps, code } = transformModule(source, filePath, rootDir);
    for (const dep of deps) {
      visit(dep.resolved);
    }
    modules.set(id, code);
    order.push(id);
  }

  visit(entryPath);
  const entryId = normalizeId(entryPath, rootDir);

  const registryEntries = order
    .map((id) => `  ${JSON.stringify(id)}: (exports, __req) => {\n${modules.get(id)}\n  }`)
    .join(',\n');

  const bundleJs = `(() => {
  'use strict';
  const __modules = {
${registryEntries}
  };
  const __cache = Object.create(null);
  function __req(id) {
    if (Object.prototype.hasOwnProperty.call(__cache, id)) {
      return __cache[id].exports;
    }
    const factory = __modules[id];
    if (!factory) {
      throw new Error('Unknown bundled module: ' + id);
    }
    const mod = { exports: {} };
    __cache[id] = mod;
    factory(mod.exports, __req);
    return mod.exports;
  }
  __req(${JSON.stringify(entryId)});
})();`;

  // Fail loudly on any syntax error in generated JS
  try {
    // eslint-disable-next-line no-new-func
    new Function(bundleJs);
  } catch (err) {
    throw new Error(`Bundled JS syntax validation failed: ${err.message}`);
  }

  const safeJs = bundleJs.replace(/<\/script/gi, (m) => `<\\/${m.slice(2)}`);
  const safeCss = css.replace(/<\/style/gi, (m) => `<\\/${m.slice(2)}`);

  let html = template;
  if (html.includes('<!-- INLINE_CSS -->')) {
    html = html.replace('<!-- INLINE_CSS -->', () => `<style>\n${safeCss}\n</style>`);
  } else if (html.includes('/* __INLINE_CSS__ */')) {
    html = html.replace('/* __INLINE_CSS__ */', () => `\n${safeCss}\n`);
  } else {
    throw new Error('Template missing CSS inline marker (<!-- INLINE_CSS --> or /* __INLINE_CSS__ */).');
  }

  if (html.includes('<!-- INLINE_ENGINE_JS -->')) {
    const enginePath = path.join(rootDir, 'node_modules', 'phaser', 'dist', 'phaser.min.js');
    if (!fs.existsSync(enginePath)) {
      throw new Error(`Engine bundle missing: ${enginePath}. Run npm install.`);
    }
    const engineJs = fs.readFileSync(enginePath, 'utf8');
    const safeEngineJs = engineJs.replace(/<\/script/gi, (m) => `<\\/${m.slice(2)}`);
    html = html.replace('<!-- INLINE_ENGINE_JS -->', () => `<script>\n${safeEngineJs}\n</script>`);
  }

  if (html.includes('<!-- INLINE_JS -->')) {
    html = html.replace('<!-- INLINE_JS -->', () => `<script>\n${safeJs}\n</script>`);
  } else if (html.includes('/* __INLINE_JS__ */')) {
    html = html.replace('/* __INLINE_JS__ */', () => `\n${safeJs}\n`);
  } else {
    throw new Error('Template missing JS inline marker (<!-- INLINE_JS --> or /* __INLINE_JS__ */).');
  }

  const externalIssues = validateOutputHtml(html);
  if (externalIssues.length > 0) {
    throw new Error(`Offline bundle check failed:\n- ${externalIssues.join('\n- ')}`);
  }

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html, 'utf8');
  return { skipped: false, outFile, moduleCount: order.length, bytes: Buffer.byteLength(html, 'utf8') };
}

// Run as CLI when executed directly
if (path.resolve(process.argv[1] || '') === __filename) {
  const allowMissing = process.argv.includes('--allow-missing');
  const result = buildBundle({ allowMissing });
  if (result.skipped) {
    console.log(`[build] Skipped: ${result.reason}`);
  } else {
    console.log(`[build] Wrote ${result.outFile} (${result.moduleCount} modules, ${result.bytes} bytes)`);
  }
}
