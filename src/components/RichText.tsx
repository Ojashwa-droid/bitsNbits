import { Fragment, type ReactNode } from 'react';

/**
 * Safely tokenizes relational algebra subscripts (`_{...}` and `_x`) into <sub> elements
 * without touching SQL identifiers or snake_case names. Never uses dangerouslySetInnerHTML.
 */
function renderSubscripts(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex = /_\{([^}\r\n]+)\}|([A-Za-z0-9\u0370-\u03FF\u2200-\u22FF\u27C0-\u27EF\u2900-\u2BFF]+)_([A-Za-z0-9])(?![A-Za-z0-9_])/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    const start = match.index;
    if (start > lastIndex) {
      nodes.push(<Fragment key={`${keyPrefix}-t-${idx++}`}>{text.slice(lastIndex, start)}</Fragment>);
    }

    if (match[1] !== undefined) {
      nodes.push(<sub key={`${keyPrefix}-sb-${idx++}`}>{match[1]}</sub>);
    } else {
      const prefix = match[2];
      const sub = match[3];
      const lastChar = prefix.charAt(prefix.length - 1);
      const isNonAscii = /[^\x00-\x7F]/.test(lastChar);
      const isLog = prefix === 'log';
      const prevChar = start > 0 ? text.charAt(start - 1) : '';
      const isSingleVar = /^[A-Za-z]$/.test(prefix) && prevChar !== '_' && !/[A-Za-z0-9]/.test(prevChar);

      if (isNonAscii || isLog || isSingleVar) {
        nodes.push(
          <Fragment key={`${keyPrefix}-v-${idx++}`}>
            {prefix}
            <sub>{sub}</sub>
          </Fragment>,
        );
      } else {
        nodes.push(<Fragment key={`${keyPrefix}-raw-${idx++}`}>{match[0]}</Fragment>);
      }
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={`${keyPrefix}-end`}>{text.slice(lastIndex)}</Fragment>);
  }

  return nodes;
}

export function RichText({ text }: { text: string }) {
  const src = String(text || '');
  const fenceParts = src.split(/(```[\s\S]*?```)/g);

  return (
    <>
      {fenceParts.map((chunk, i) => {
        if (chunk.startsWith('```') && chunk.endsWith('```') && chunk.length >= 6) {
          const inner = chunk.slice(3, -3).replace(/^\w*\r?\n/, '').replace(/\r?\n$/, '');
          return (
            <pre className="code-block" key={`fence-${i}`}>
              <code>{inner}</code>
            </pre>
          );
        }
        const inlineParts = chunk.split(/(`[^`]+`)/g);
        return (
          <Fragment key={`chunk-${i}`}>
            {inlineParts.map((part, j) => {
              if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
                return <code key={`code-${i}-${j}`}>{part.slice(1, -1)}</code>;
              }
              if (!part) return null;
              return (
                <Fragment key={`txt-${i}-${j}`}>
                  {part.split(/\r?\n/).map((line, lineIndex) => (
                    <Fragment key={lineIndex}>
                      {lineIndex > 0 && <br />}
                      {line.split(/(<u>[^<>]+<\/u>|<bar>[^<>]+<\/bar>)/g).map((part, partIndex) =>
                        part.startsWith('<u>') && part.endsWith('</u>')
                          ? <u key={partIndex}>{part.slice(3, -4)}</u>
                          : part.startsWith('<bar>') && part.endsWith('</bar>')
                            ? <span key={partIndex} style={{ textDecoration: 'overline' }}>{part.slice(5, -6)}</span>
                          : <Fragment key={partIndex}>{renderSubscripts(part, `${i}-${j}-${lineIndex}-${partIndex}`)}</Fragment>,
                      )}
                    </Fragment>
                  ))}
                </Fragment>
              );
            })}
          </Fragment>
        );
      })}
    </>
  );
}
