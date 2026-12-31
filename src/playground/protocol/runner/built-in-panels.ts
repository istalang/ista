/**
 * The ids of the panels a page brings itself, by which a key, a button or another panel opens one
 * (`session.open`). The package's, though the panels are the page's: a host module's export is
 * read here, and a plug-in's panel may not take one of them (runner/stand-ins/panel-problem.ts),
 * or a bare id would name two panels (page/panels/panel-named.ts).
 */

/** The panels the frame draws itself: they need what only it holds, the open files and the code looked at. */
export const framePanelIds = { files: 'files', timeline: 'timeline' } as const;

/** The panels written as a plug-in's are, over the whole view. */
export const builtInIds = {
  start: 'start',
  debugger: 'debugger',
  logs: 'logs',
  calls: 'calls',
  answer: 'answer',
  clock: 'clock',
} as const;

export type BuiltInId = keyof typeof builtInIds;
