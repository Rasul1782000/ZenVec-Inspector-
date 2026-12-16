import type { SimdClass } from '../types/telemetry';

export function formatLatency(ns: number | undefined): {
  value: string;
  unit: string;
} {
  if (ns === undefined || !Number.isFinite(ns) || ns <= 0) {
    return { value: '—', unit: 'ns' };
  }
  if (ns >= 10000) {
    return { value: (ns / 1000).toFixed(2), unit: 'µs' };
  }
  return { value: ns.toFixed(0), unit: 'ns' };
}

export function getSimdPresentation(simdClass: SimdClass): {
  rowClass: string;
  tag: string;
  tagClass: string;
} {
  switch (simdClass) {
    case 'zmm':
      return {
        rowClass: 'bg-cyan-500/[0.06] dark:bg-cyan-500/[0.08]',
        tag: '512b zmm',
        tagClass: 'text-cyan-700 dark:text-cyan-300',
      };
    case 'ymm':
      return {
        rowClass: 'bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]',
        tag: '256b ymm',
        tagClass: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'xmm_vec':
      return {
        rowClass: 'bg-sky-500/[0.05]',
        tag: '128b xmm',
        tagClass: 'text-sky-700 dark:text-sky-400',
      };
    case 'xmm_scalar':
      return {
        rowClass: 'bg-amber-500/[0.07] dark:bg-amber-500/[0.09]',
        tag: 'scalar xmm',
        tagClass: 'text-amber-700 dark:text-amber-400',
      };
    case 'gather':
      return {
        rowClass: 'bg-rose-500/[0.08]',
        tag: 'gather',
        tagClass: 'text-rose-700 dark:text-rose-400',
      };
    default:
      return {
        rowClass: '',
        tag: '',
        tagClass: 'text-slate-400 dark:text-slate-600',
      };
  }
}

export interface CppToken {
  text: string;
  kind:
    | 'comment'
    | 'preprocessor'
    | 'keyword'
    | 'qualifier'
    | 'type'
    | 'number'
    | 'string'
    | 'plain';
}

const KEYWORDS = new Set([
  'for',
  'if',
  'else',
  'return',
  'namespace',
  'struct',
  'constexpr',
  'const',
  'void',
  'using',
]);

const QUALIFIERS = new Set(['__restrict__', '__attribute__', 'noinline']);

const TYPES = new Set(['float', 'double', 'int', 'size_t', 'std', 'ParticleAoS']);

export function tokenizeCppLine(line: string): CppToken[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#')) {
    return [{ text: line, kind: 'preprocessor' }];
  }

  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens: CppToken[] = [];
  const regex = /("(?:[^"\\]|\\.)*"|\b\d+(?:\.\d+)?f?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|[^A-Za-z0-9_"]+)/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(codePart)) !== null) {
    const text = match[0];
    if (text.startsWith('"')) {
      tokens.push({ text, kind: 'string' });
    } else if (/^\d/.test(text)) {
      tokens.push({ text, kind: 'number' });
    } else if (QUALIFIERS.has(text)) {
      tokens.push({ text, kind: 'qualifier' });
    } else if (KEYWORDS.has(text)) {
      tokens.push({ text, kind: 'keyword' });
    } else if (TYPES.has(text)) {
      tokens.push({ text, kind: 'type' });
    } else {
      tokens.push({ text, kind: 'plain' });
    }
  }

  if (commentPart) {
    tokens.push({ text: commentPart, kind: 'comment' });
  }
  return tokens;
}
