import { Fragment, type ReactNode } from 'react';

// The only formatting a lesson step may carry (schema v3): `code` and **bold**. Parsed into React
// elements, never into HTML, so a deck's text stays text.
export function Rich({ text }: { text: string }): ReactNode {
  const out: ReactNode[] = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(m[1] !== undefined ? <code key={m.index}>{m[1]}</code> : <b key={m.index}>{m[2]}</b>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

// Paragraphs split on line breaks, each with its formatting.
export function RichParas({ text }: { text: string }) {
  return (
    <>
      {text
        .split('\n')
        .filter((p) => p.trim())
        .map((p, i) => (
          <Fragment key={i}>
            <p>
              <Rich text={p} />
            </p>
          </Fragment>
        ))}
    </>
  );
}
