/**
 * `@istalang/ista/playground/testing`: what a plug-in's own tests use, with no page and no run
 * (docs/work/playground/design.md §4.3): a `base` recording what a host half published, held and
 * asked, a `session` recording what a panel did, and fixtures of the statement record's answers.
 * It names units of several modules, so it is the
 * entry's one barrel (biome.jsonc), and nothing inside the package imports through it.
 */

export { stepsFixture, variablesFixture } from './record-fixtures.ts';
export {
  type AppAsked,
  type RecordingBase,
  type RecordingBaseOptions,
  type RecordingCall,
  recordingBase,
  recordingCall,
} from './recording-base.ts';
export {
  type PanelDid,
  type PanelReads,
  type RecordingSession,
  recordingSession,
} from './recording-session.ts';
