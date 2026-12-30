/**
 * The breakpoints of a page's project (docs/arch/playground.md, Breakpoints), read off its session
 * with the texts their lines are of, for the margin that draws them (breakpoints-in-editor.ts)
 * and for the page to keep.
 *
 * - **Read together** (`reads`): a session's lines are of the newest build's text, each file's own,
 *   and one read without the other, after a build, would be the lines of one text over another.
 * - **Kept by the lines of the files as they stand,** which is the text kept with them.
 * - **A file's go with it:** renamed, it is another module to a build, so they are set again on its
 *   lines as they stand; deleted, it has none.
 */

import { linesMoved, type View, type Viewed } from '@istalang/ista/playground';
import { isAtOrIn, movedPath } from '../../../frame/code/project-files.ts';
import type { KeptCode } from '../../examples/kept-code.ts';
import type { ProjectDocuments } from '../project-documents.ts';

const extension = /\.ista$/u;

/** The module the project's file at `path` is, as a build names it, whether one has it yet or not. */
export const projectModule = (path: string): string => `/pkg/${path.replace(extension, '')}`;

type Breakpoints = Viewed['breakpoints'];

/** The breakpoints as they were read, each file's by the lines of the built text beside them. */
interface Read {
  readonly breakpoints: Breakpoints;
  /** The text of each module in the newest build; none where no build has it. */
  readonly built: ReadonlyMap<string, string>;
}

/** Those of `modules` that `view`'s newest build has, each with its text. */
export async function builtTexts(
  view: View,
  modules: ReadonlySet<string>,
): Promise<ReadonlyMap<string, string>> {
  const texts = await Promise.all(
    [...modules].map(async (module) => {
      const answer = await view.send({ kind: 'built', module });
      return answer.kind === 'done' ? ([[module, answer.result.text]] as const) : [];
    }),
  );
  return new Map(texts.flat());
}

/** What `view`'s session holds, read again as often as `reads` is called; `isRead` once it is. */
function reading(view: View, shown: () => string | undefined, isRead: () => void) {
  let asks = 0;
  let last: Read = { breakpoints: view.get().breakpoints, built: new Map() };
  return {
    read: () => last,
    reads: async () => {
      asks += 1;
      const mine = asks;
      const its = shown();
      const modules = view.get().breakpoints.at.map(({ module }) => module);
      const built = await builtTexts(
        view,
        new Set(its === undefined ? modules : [its, ...modules]),
      );
      if (mine === asks) {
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
): NonNullable<KeptCode['breakpoints']> {
  const files = new Map(project.get().files.map((file) => [projectModule(file), file]));
  const lineNow = new Map<string, (line: number) => number>();
  for (const [module, file] of files) {
    const text = project.documentOf(file)?.getValue() ?? '';
    if (at.some((each) => each.module === module)) {
      lineNow.set(module, linesMoved(built.get(module) ?? text, text));
    }
  }
  return {
    at: at
      .filter(({ module }) => files.has(module) || !module.startsWith(projectModule('')))
      .map(({ module, line, on: isOn }) => ({
        module,
        line: lineNow.get(module)?.(line) ?? line,
        on: isOn,
      })),
    on,
  };
}

/** The texts of `project`'s files that `at` names lines of, by module. */
export const textsOf = (
  at: Breakpoints['at'] | NonNullable<KeptCode['breakpoints']>['at'],
  files: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> => {
  const named = new Set(at.map(({ module }) => module));
  return Object.fromEntries(
    Object.entries(files)
      .map(([file, text]) => [projectModule(file), text] as const)
      .filter(([module]) => named.has(module)),
  );
};

/** The breakpoints of `project`, its session `view`'s; `isRead` is told once they are read again. */
export function projectBreakpoints(
  view: View,
  project: ProjectDocuments,
  { shown, isRead }: { readonly shown: () => string | undefined; readonly isRead: () => void },
) {
  const { read, reads } = reading(view, shown, isRead);
  /** The files at `path`, and beneath it where a folder is, by the module each is. */
  const at = (path: string) =>
    new Map(
      project
        .get()
        .files.filter((file) => isAtOrIn(file, path))
        .map((file) => [projectModule(file), file]),
    );
  /** Sets, in place of those of `files`, those `instead`, whose lines are of `texts`. */
  const replaced = (
    files: ReadonlyMap<string, string>,
    instead: NonNullable<KeptCode['breakpoints']>['at'] = [],
    texts: Readonly<Record<string, string>> = {},
  ) => {
    const { at: held, on } = view.get().breakpoints;
    if (held.some(({ module }) => files.has(module))) {
      const others = held.filter(({ module }) => !files.has(module));
      view.send({ kind: 'breakpoints', at: [...others, ...instead], on, texts });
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
      const moduleThen = (file: string) => projectModule(movedPath(file, from, to));
      const instead = kept(read(), project).at.flatMap((each) => {
        const file = files.get(each.module);
        return file === undefined ? [] : [{ ...each, module: moduleThen(file) }];
      });
      const texts = [...files.values()].map((file) => [
        moduleThen(file),
        project.documentOf(file)?.getValue() ?? '',
      ]);
      replaced(files, instead, Object.fromEntries(texts));
    },
    /** The files at `path` are about to be no more, and their breakpoints with them. */
    removed: (path: string) => replaced(at(path)),
  };
}
