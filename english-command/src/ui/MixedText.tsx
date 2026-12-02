import { Fragment } from 'react';

// A run of English: starts with a Latin letter, may contain spaces, digits and light punctuation,
// and ends on a letter, digit or closing punctuation.
const LATIN_RUN = /[A-Za-z][A-Za-z0-9'’,.!?/→\-\s()_]*[A-Za-z0-9'’!?._]|[A-Za-z]/g;

/** Hebrew text with embedded English: each English run is isolated so it never breaks the RTL flow. */
export function MixedText({ text }: { text: React.ReactNode }) {
  if (typeof text !== 'string') return <Fragment>{text}</Fragment>;
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(LATIN_RUN)) {
    const i = m.index ?? 0;
    if (i > last) parts.push(text.slice(last, i));
    parts.push(
      <bdi key={i} dir="ltr" lang="en">
        {m[0]}
      </bdi>,
    );
    last = i + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <Fragment>{parts}</Fragment>;
}
