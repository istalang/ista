/**
 * The breakpoints of a page's project (docs/arch/playground.md, Breakpoints), read off its session
 * with the texts their lines are of, for the margin that draws them (breakpoints-in-editor.ts)
 * and for the page to keep.
 *
 * - **Read together** (`reads`): a session's lines are of the text of the build in use, each file's own,
 *   and one read without the other, after a build, would be the lines of one text over another.
 * - **Kept by the lines of the files as they stand,** which is the text kept with them.
 * - **Before the session holds them, those the page was left with stand:** a session just begun says
 *   it has none, which is not that there are none. They are given to it first (`restored`), and
 *   nothing is read of it until it answered: a file renamed or deleted meanwhile takes its own
 *   from those left, not from a view that has none yet.
 * - **A file's go with it:** renamed, it is another module to a build, so they are set again on its
 *   lines as they stand; deleted, it has none.
 */

import {
  type Commands,
  isUnderPath,
  linesMoved,
  moduleIdOf,
  packageRoot,
  type View,
  type Viewed,
  withoutSourceExtension,
} from '@istalang/ista/playground';
import { isAtOrIn, movedPath } from '../../frame/code/project-files.ts';
import { latestAsked } from '../../kit/session/latest-asked.ts';
import type { ProjectDocuments, ProjectHeld } from '../project-documents.ts';
import { builtText } from './margin-dots.ts';

/**
 * The module the project's file at `path` is, as a build names it, whether one has it yet or not;
 * none for a file that is no module's, which has no line to stop at. A loader's own reading of a
 * file (the toolchain's `file-loader.ts`), by the same two units.
 */
export const projectModule = (path: string): string | undefined =>
  moduleIdOf(`${packageRoot}/${withoutSourceExtension(path)}`);

/** `files` of the project that are modules, each by its module. */
const byModule = (files: readonly string[]): Map<string, string> =>
  new Map(
    files.flatMap((file) => {
      const module = projectModule(file);
      return module === undefined ? [] : [[module, file] as const];
    }),
  );

type Breakpoints = Viewed['breakpoints'];

/** The breakpoints, as a session is given them: a project's file's by the lines of its text kept. */
export type BreakpointsKept = Required<Omit<Commands['breakpoints']['command'], 'texts'>>;

/** A project as a page was left with it before a reload: its files, and where its runs stopped. */
export interface LeftCode extends ProjectHeld {
  readonly breakpoints?: BreakpointsKept;
}

/** The breakpoints as they were read, each file's by the lines of the built text beside them. */
interface Read {
  readonly breakpoints: Breakpoints;
  /** The text of each module in the build in use; none where no build has it. */
  readonly built: ReadonlyMap<string, string>;
}

/** Those of `modules` that the build `view`'s session uses has, each with its text. */
export async function builtTexts(
  view: View,
  modules: ReadonlySet<string>,
): Promise<ReadonlyMap<string, string>> {
  const texts = await Promise.all(
    [...modules].map(async (module) => {
      const text = await builtText(view.send, module);
      return text === undefined ? [] : ([[module, text]] as const);
    }),
  );
  return new Map(texts.flat());
}

/** The texts of `project`'s files that `at` names lines of, by module. */
const textsOf = (
  at: Breakpoints['at'] | BreakpointsKept['at'],
  files: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> => {
  const named = new Set(at.map(({ module }) => module));
  return Object.fromEntries(
    [...byModule(Object.keys(files))]
      .filter(([module]) => named.has(module))
      .map(([module, file]) => [module, files[file] ?? '']),
  );
};

/** The breakpoints a page was left with, as they are read before its session holds them. */
function leftRead(left: LeftCode | undefined): Read {
  const { at, on } = left?.breakpoints ?? { at: [], on: true };
  return {
    breakpoints: { at: at.map((each) => ({ ...each, stands: true })), on },
    built: new Map(Object.entries(textsOf(at, left?.files ?? {}))),
  };
}

/** Gives `view`'s session what the page was left with, of the texts it was left with; once it holds them. */
async function restoredIn(view: View, left: LeftCode | undefined): Promise<void> {
  if (left?.breakpoints !== undefined) {
    const { breakpoints, files } = left;
    await view.send({ kind: 'breakpoints', ...breakpoints, texts: textsOf(breakpoints.at, files) });
  }
}

/** What `view`'s session holds, read again as often as `reads` is called; `isRead` once it is. */
function reading(
  view: View,
  left: LeftCode | undefined,
  { shown, isRead }: { readonly shown: () => string | undefined; readonly isRead: () => void },
) {
  const begun = latestAsked();
  let last = leftRead(left);
  let isHeld = false;
  const restored = restoredIn(view, left).then(() => {
    isHeld = true;
  });
  return {
    read: () => last,
    /** Those that stand now: the session's once it holds them, until then those the page was left with. */
    held: (): Breakpoints => (isHeld ? view.get().breakpoints : last.breakpoints),
    /** `at` are set, of `texts`: they stand so until the session, asked after it was given the others, says. */
    sets: (at: Breakpoints['at'], texts: Readonly<Record<string, string>>) => {
      if (!isHeld) {
        const built = new Map([...last.built, ...Object.entries(texts)]);
        last = { breakpoints: { ...last.breakpoints, at }, built };
      }
    },
    reads: async () => {
      const isLatest = begun();
      await restored;
      const its = shown();
      const modules = view.get().breakpoints.at.map(({ module }) => module);
      const built = await builtTexts(
        view,
        new Set(its === undefined ? modules : [its, ...modules]),
      );
      if (isLatest()) {
        last = { breakpoints: view.get().breakpoints, built };
        isRead();
      }
    },
  };
}

/** Each breakpoint read, by the lines of its file as it stands; a file that is no more has none. */
function kept(
  { breakpoints: { at, on }, built }: Read,
  project: ProjectDocuments,
): BreakpointsKept {
  const files = byModule(project.get().files);
  const lineNow = new Map<string, (line: number) => number>();
  for (const [module, file] of files) {
    const text = project.documentOf(file)?.getValue() ?? '';
    if (at.some((each) => each.module === module)) {
      lineNow.set(module, linesMoved(built.get(module) ?? text, text));
    }
  }
  return {
    at: at
      .filter(({ module }) => files.has(module) || !isUnderPath(module, packageRoot))
      .map(({ module, line, on: isOn }) => ({
        module,
        line: lineNow.get(module)?.(line) ?? line,
        on: isOn,
      })),
    on,
  };
}

/** The breakpoints of `project`, its session `view`'s; `isRead` is told once they are read again. */
export function projectBreakpoints(
  view: View,
  project: ProjectDocuments,
  {
    left,
    ...seams
  }: {
    /** The project as it was left before a reload; none where it opens anew. */
    readonly left: LeftCode | undefined;
    readonly shown: () => string | undefined;
    readonly isRead: () => void;
  },
) {
  const { read, reads, held, sets } = reading(view, left, seams);
  /** The files at `path`, and beneath it where a folder is, by the module each is. */
  const at = (path: string) => byModule(project.get().files.filter((file) => isAtOrIn(file, path)));
  /** Sets, in place of those of `files`, those `instead`, whose lines are of `texts`. */
  const replaced = (
    files: ReadonlyMap<string, string>,
    instead: BreakpointsKept['at'] = [],
    texts: Readonly<Record<string, string>> = {},
  ) => {
    const { at: before, on } = held();
    if (before.some(({ module }) => files.has(module))) {
      const others = before.filter(({ module }) => !files.has(module));
      sets([...others, ...instead.map((each) => ({ ...each, stands: true }))], texts);
      view.send({
        kind: 'breakpoints',
        at: [...others, ...instead].map(({ module, line, on: isOn }) => ({
          module,
          line,
          on: isOn,
        })),
        on,
        texts,
      });
    }
  };
  return {
    read,
    reads,
    /** The breakpoints for a page to keep, each file's by the lines of its text as it stands. */
    kept: () => kept(read(), project),
    /** The files at `from` are about to lie at `to`: their breakpoints are set again there. */
    renamed: (from: string, to: string) => {
      const files = at(from);
      // One renamed to what is no module's file takes none along.
      const moduleThen = (file: string) => projectModule(movedPath(file, from, to));
      const instead = kept(read(), project).at.flatMap((each) => {
        const file = files.get(each.module);
        const module = file === undefined ? undefined : moduleThen(file);
        return module === undefined ? [] : [{ ...each, module }];
      });
      const texts = [...files.values()].flatMap((file) => {
        const module = moduleThen(file);
        return module === undefined
          ? []
          : [[module, project.documentOf(file)?.getValue() ?? ''] as const];
      });
      replaced(files, instead, Object.fromEntries(texts));
    },
    /** The files at `path` are about to be no more, and their breakpoints with them. */
    removed: (path: string) => replaced(at(path)),
  };
}
