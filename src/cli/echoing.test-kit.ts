/**
 * A program whose starts echo what they read, with its interface, for tests holding what is said
 * of a boundary type (a schema, a form's reading of one) to the codecs themselves: what a start
 * gives back is what its decoder read, written by its encoder.
 */

import { stdProgramOf } from '../compiler/binder/bind.test-kit.ts';
import { compileProgram } from '../compiler/compile.ts';
import { idOf } from '../compiler/program/program.test-kit.ts';
import type { ProgramInterface } from '../definition/formats/interface.ts';
import { keyedTablesOf } from '../definition/run/program-identity.ts';
import { programInterface } from '../playground/build/program-interface.ts';
import { realTime } from '../runtime/clock.ts';
import { testSideRunner } from '../runtime/host/side-program.test-kit.ts';
import { startLive } from '../runtime/program.ts';
import { Refusal } from '../runtime/refusal.ts';
import { compiledInProcess } from '../runtime/run/compiled/in-process.ts';
import { stdNatives } from '../stdlib/natives.ts';

/** The interface of the program `main`, built for every function named `echo…`, and a way to start one. */
export function echoing(main: string): {
  readonly written: ProgramInterface;
  readonly echo: (key: string, value: unknown) => Promise<unknown>;
} {
  const program = stdProgramOf({ main });
  const names = [...main.matchAll(/^fn (?<name>echo\w+)/gmu)].map(
    ({ groups }) => groups?.name ?? '',
  );
  const compilation = compileProgram(program, idOf('main'), {
    starts: names,
    describe: { constants: { named: [], everyPublic: false } },
  });
  if (compilation.kind !== 'compiled' || compilation.described === undefined) {
    throw new Error(`main doesn't compile: ${compilation.kind}`);
  }
  const outcome = programInterface(compilation.described, testSideRunner);
  if (outcome.kind !== 'written') {
    throw new Error(JSON.stringify(outcome.problems));
  }
  const { definition } = compilation;
  const keyed = keyedTablesOf({ definition });
  const code = compiledInProcess(definition);
  // What the decoder refuses, such as a `Duration`'s text that isn't one, gives nothing.
  const echo = async (key: string, value: unknown) => {
    const started = startLive(
      keyed,
      { natives: stdNatives, clock: realTime, seed: new Uint8Array(32) },
      { function: key, arguments: [value] },
      { code },
    );
    const { end } = await started.catch((error: unknown) => {
      if (error instanceof Refusal) {
        return { end: undefined };
      }
      throw error;
    });
    const text = end?.kind === 'finished' ? end.encoded?.text : undefined;
    return text === undefined ? undefined : (JSON.parse(text) as unknown);
  };
  return { written: outcome.value, echo };
}
