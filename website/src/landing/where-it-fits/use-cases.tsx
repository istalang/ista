/** The use cases, one shown at a time: its words, its program and its run. */

import { useState } from 'preact/hooks';
import { CodeLines } from '../code/code-lines.tsx';
import type { Lines } from '../code/lines.ts';
import { Lanes } from '../lanes/lanes.tsx';
import type { UseCase } from './cases.ts';

/** A use case with its program read: the lines, and the index of the marked one. */
export interface ShownCase extends Omit<UseCase, 'program'> {
  readonly lines: Lines;
  readonly marked: number | undefined;
}

export function UseCases({ cases }: { readonly cases: readonly [ShownCase, ...ShownCase[]] }) {
  const [chosen, setChosen] = useState(0);
  const { title, text, replaces, lines, marked, run, end } = cases[chosen] ?? cases[0];
  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields. */}
      <div class="case-choice" role="group" aria-label="Examples">
        {cases.map(({ name }, index) => (
          <button
            key={name}
            type="button"
            aria-pressed={index === chosen}
            onClick={() => setChosen(index)}
          >
            {name}
          </button>
        ))}
      </div>
      <div class="use-case">
        <div class="use-case-words">
          <h3>{title}</h3>
          <p>{text}</p>
          <p class="replaced">
            You no longer need
            <br />
            {replaces.map((part) => (
              <s key={part}>{part}</s>
            ))}
          </p>
        </div>
        <div class="panel">
          <CodeLines lines={lines} marked={marked} />
        </div>
        <div class="panel use-case-run">
          <Lanes run={run} />
          <p class="use-case-end">{end}</p>
        </div>
      </div>
    </>
  );
}
