/**
 * A mistake in code constants share (§5.1), in a workspace kept open: the constants reaching it run
 * nothing and it is said where it is, as a check from nothing says it, however the edits came to it.
 * Whether a function's code holds is an entry of its own, so it must be judged again when the
 * function, or only a declaration it reads, changes.
 */

import { describe, expect, it } from 'vitest';
import type { SideProgramRunner } from '../../../../../definition/run/side-programs.ts';
import { testSideRunner } from '../../../../../runtime/host/side-program.test-kit.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { checkerOf, diagnose } from '../../../../compile.ts';
import type { Program } from '../../../../program/program.ts';

const main = "from '/pkg/lib' import through\nconst a = through(1)\nconst b = through(2)\n";
const lib = (body: string) =>
  `from '/pkg/shapes' import Shape, Tag\nfn helper(n: Int) -> Int: ${body}\nfn through(n: Int) -> Int: helper(n) * 2\n`;
const shapes = (field: string, tag = '"shape"') =>
  `struct Tag:\n  name: String\n\n@Tag{name: ${tag}}\nstruct Shape:\n  side: Int\n  ${field}\n`;

const read = 'Shape{side: n}.side + annotations<Tag, Shape>().length()';
const sound = { lib: lib(read), shapes: shapes('extra: Int = 0') };
/** Each way the code the constants share comes to hold a mistake. */
const broken = {
  'its own body': { ...sound, lib: lib('Shape{side: n}.side + "a"') },
  'a default of a struct it reads, in another module': {
    ...sound,
    shapes: shapes('extra: Int = "a"'),
  },
  'a default naming nothing, of a struct it reads': {
    ...sound,
    shapes: shapes('extra: Int = nope'),
  },
  'a field type of a struct it reads, in another module': {
    ...sound,
    shapes: shapes('extra: Nope? = none'),
  },
  'an annotation it reads by trait, in another module': {
    ...sound,
    shapes: shapes('extra: Int = 0', '1'),
  },
};

/**
 * Checks each of `edits` in turn, each over the one before; what each found and what the
 * constants' runs gave: an Int each, where `@Tag`'s value, a run of its own, gives a struct.
 */
function session(edits: readonly (typeof sound)[]) {
  const gave: unknown[] = [];
  const runner: SideProgramRunner = {
    run: (program) => {
      const ends = testSideRunner.run(program);
      const given = ends.map(({ end }) => (end.kind === 'finished' ? end.value : end.kind));
      gave.push(...given.filter((value) => typeof value !== 'object'));
      return ends;
    },
  };
  let previous: Program | undefined;
  return edits.map((files) => {
    gave.length = 0;
    const program = stdProgramOf({ main, ...files }, previous, ['main'], runner);
    checkerOf(program, { previous });
    previous = program;
    const found = [...diagnose(program)].flatMap(([module, { diagnostics }]) =>
      diagnostics.map(({ code, span }) => `${module}:${span.start} ${code}`),
    );
    return { found, gave: [...gave] };
  });
}

describe('code constants share that comes to hold a mistake', () => {
  it.each(Object.entries(broken))('by %s runs nothing until mended', (_, files) => {
    const [first, edited, mended] = session([sound, files, sound]);
    const [fresh] = session([files]);
    expect(first).toEqual({ found: [], gave: [4n, 6n] });
    expect(fresh?.found).toHaveLength(1);
    expect(edited).toEqual(fresh);
    expect(edited?.gave).toEqual([]);
    expect(mended).toEqual(first);
  });
});
