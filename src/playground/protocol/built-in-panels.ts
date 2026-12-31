/**
 * The ids of the panels a page brings itself, by which a key, a button or another panel opens one
 * (`session.open`). The package's, though the panels are the page's: a host module's export is
 * read here (runner/stand-ins/stand-in.ts), and a plug-in's panel may not take one of them, or a
 * bare id would name two panels (page/panels/panel-named.ts).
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

/** Whether `id` is one of the page's own panels'. */
export const isPagePanelId = (id: string): boolean =>
  Object.hasOwn(builtInIds, id) || Object.hasOwn(framePanelIds, id);
