/**
 * The breakpoints a page keeps of its project (project-breakpoints.ts), over a session a test
 * answers for: those it was left with stand until the session holds them, each file's by the lines
 * of its own text as it stands.
 */

import { type Stored, stored, type View, type Viewed } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import type { FilesListed } from '../../../frame/code/project-files.ts';
import type { ProjectDocuments } from '../project-documents.ts';
import { projectBreakpoints } from './project-breakpoints.ts';

const at = (module: string, line: number) => ({ module, line, on: true });

/** The project left as `texts`, a breakpoint on the second line of each file, before its session answers. */
function left(texts: Record<string, string>) {
  const files = { ...texts };
  const breakpoints = {
    at: Object.keys(files).map((file) => at(`/pkg/${file.replace('.ista', '')}`, 2)),
    on: true,
  };
  const sent: unknown[] = [];
  const answers: (() => void)[] = [];
  const view = {
    get: () => ({ breakpoints: { at: [], on: true } }) as unknown as Viewed,
    send: (command: unknown) => {
      sent.push(command);
      return new Promise((resolve) => {
        answers.push(() => resolve({ kind: 'done', result: undefined }));
      });
    },
  } as unknown as View;
  const listed: Stored<FilesListed> = stored({ files: Object.keys(files), folders: [] });
  const project = {
    ...listed,
    documentOf: (file: string) => ({ getValue: () => files[file] ?? '' }),
  } as unknown as ProjectDocuments;
  const held = projectBreakpoints(view, project, {
    left: { example: 'a', files: { ...files }, folders: [], breakpoints },
    shown: () => undefined,
    isRead: () => undefined,
  });
  return { files, breakpoints, sent, answers, held };
}

describe('the breakpoints a page was left with', () => {
  it('are kept until its session holds them, whatever is read or typed before', async () => {
    const { files, breakpoints, held, answers } = left({
      'main.ista': 'one\ntwo\n',
      'prices.ista': 'one\ntwo\n',
    });
    const reading = held.reads();
    // A reading that waited for nothing would be over by now.
    await new Promise((resolve) => {
      setImmediate(resolve);
    });
    expect(held.kept()).toEqual(breakpoints);
    files['prices.ista'] = 'zero\none\ntwo\n';
    expect(held.kept().at).toEqual([at('/pkg/main', 2), at('/pkg/prices', 3)]);
    // It answered: from here on what it says is so, none too.
    answers[0]?.();
    await reading;
    expect(held.kept().at).toEqual([]);
  });

  it('are given to it with the texts their lines are of', () => {
    const { sent } = left({ 'main.ista': 'one\ntwo\n' });
    expect(sent).toEqual([
      {
        kind: 'breakpoints',
        at: [at('/pkg/main', 2)],
        on: true,
        texts: { '/pkg/main': 'one\ntwo\n' },
      },
    ]);
  });

  it('go with a file renamed or deleted before its session answered', () => {
    const { sent, held } = left({ 'main.ista': 'one\ntwo\n', 'prices.ista': 'one\ntwo\n' });
    held.renamed('prices.ista', 'costs.ista');
    held.removed('main.ista');
    expect(sent.slice(1)).toEqual([
      {
        kind: 'breakpoints',
        at: [at('/pkg/main', 2), at('/pkg/costs', 2)],
        on: true,
        texts: { '/pkg/costs': 'one\ntwo\n' },
      },
      { kind: 'breakpoints', at: [at('/pkg/costs', 2)], on: true, texts: {} },
    ]);
  });
});
