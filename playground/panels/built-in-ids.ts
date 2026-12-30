/**
 * The ids of the panels the frame brings itself, which one of them opens another by: no stand-in
 * can take one, since a plug-in's panel is keyed under its stand-in (`<standIn>/<panel>`).
 */

export const builtInIds = {
  start: 'start',
  debugger: 'debugger',
  logs: 'logs',
  calls: 'calls',
  answer: 'answer',
  clock: 'clock',
  source: 'source',
} as const;

export type BuiltInId = keyof typeof builtInIds;
