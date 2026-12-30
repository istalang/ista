/**
 * A named value as rows of the debugger (the canvas, DebugMain): one row cut to a line, which a
 * press opens, a struct, a variant or a list into a row per part and a long text into all of it.
 *
 * What is open is the page's, by the value's place among the variables, so a step forward keeps a
 * struct open while its fields change under the person's eyes.
 */

import type { ReactNode } from 'react';
import { Row } from '../../../kit/blocks/row.tsx';
import { usePageState } from '../../../kit/page-state.ts';
import { type Written, wordsOf } from '../../../kit/words/written.ts';

const OPEN = '▾';
const CLOSED = '▸';

/** How long a value written whole is before a press on its row is worth one. */
const rowLength = 40;

/** What an opened value's own row says where its parts follow: its name, or its brackets. */
const headOf = (written: Extract<Written, { kind: 'parts' }>): string =>
  written.name === '' ? `${written.open}…${written.close}` : written.name;

/** The places opened, and how one is opened and shut. */
function useOpened(): readonly [ReadonlySet<string>, (place: string) => void] {
  const [opened, setOpened] = usePageState<readonly string[]>('values-opened', []);
  const held = new Set(opened);
  return [
    held,
    (place) =>
      setOpened(held.has(place) ? opened.filter((each) => each !== place) : [...opened, place]),
  ];
}

function ValueRow({
  label,
  written,
  place,
  depth,
  opened,
  toggle,
}: {
  readonly label: string;
  readonly written: Written;
  /** Where the value is among those shown: what its being open is kept by. */
  readonly place: string;
  readonly depth: number;
  readonly opened: ReadonlySet<string>;
  readonly toggle: (place: string) => void;
}): ReactNode {
  const isOpen = opened.has(place);
  const words = wordsOf(written);
  if (written.kind === 'plain' || written.parts.length === 0) {
    const opens = words.length > rowLength;
    return (
      <Row
        depth={depth}
        mono={true}
        onPress={opens ? () => toggle(place) : undefined}
        title={`${label}:`}
        tone="wait"
        value={words}
        fit={opens && isOpen ? 'wholeValue' : 'cutValue'}
      />
    );
  }
  return (
    <>
      <Row
        depth={depth}
        mono={true}
        onPress={() => toggle(place)}
        title={`${isOpen ? OPEN : CLOSED} ${label}:`}
        tone="wait"
        value={isOpen ? headOf(written) : words}
      />
      {isOpen
        ? written.parts.map(({ label: part, value }, at) => {
            const name = part ?? String(at);
            return (
              <ValueRow
                depth={depth + 1}
                // biome-ignore lint/suspicious/noArrayIndexKey: a part is its place in its value.
                key={at}
                label={name}
                opened={opened}
                place={`${place}/${name}`}
                toggle={toggle}
                written={value}
              />
            );
          })
        : null}
      {isOpen && written.more ? <Row depth={depth + 1} mono={true} title="…" tone="mute" /> : null}
    </>
  );
}

/** A row per named value of `values`, each opened by a press; `under` is what they are values of. */
export function ValueRows({
  values,
  under,
}: {
  readonly values: readonly { readonly name: string; readonly written: Written }[];
  readonly under: string;
}): ReactNode {
  const [opened, toggle] = useOpened();
  return values.map(({ name, written }, at) => (
    <ValueRow
      depth={0}
      // biome-ignore lint/suspicious/noArrayIndexKey: two variables may share a name, never a place.
      key={at}
      label={name}
      opened={opened}
      place={`${under}/${at}:${name}`}
      toggle={toggle}
      written={written}
    />
  ));
}
