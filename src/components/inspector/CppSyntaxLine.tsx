import { tokenizeCppLine, type CppToken } from '../../utils/formatters';

function tokenColor(kind: CppToken['kind']): string {
  switch (kind) {
    case 'comment':
      return 'text-slate-400 dark:text-slate-500 italic';
    case 'preprocessor':
      return 'text-fuchsia-700 dark:text-fuchsia-300';
    case 'keyword':
      return 'text-sky-700 dark:text-sky-300 font-medium';
    case 'qualifier':
      return 'text-emerald-700 dark:text-emerald-300 font-semibold';
    case 'type':
      return 'text-cyan-700 dark:text-cyan-300';
    case 'number':
      return 'text-amber-700 dark:text-amber-300';
    case 'string':
      return 'text-emerald-700 dark:text-emerald-300';
    default:
      return 'text-slate-800 dark:text-slate-200';
  }
}

export function CppSyntaxLine({ line }: { line: string }) {
  if (!line) return <span> </span>;
  const tokens = tokenizeCppLine(line);
  return (
    <>
      {tokens.map((tok, i) => (
        <span key={i} className={tokenColor(tok.kind)}>
          {tok.text}
        </span>
      ))}
    </>
  );
}
