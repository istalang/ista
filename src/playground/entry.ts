/**
 * `@istalang/ista/playground`: a playground's session, its runner and the page's side of both
 * (docs/arch/playground.md), for whatever shell holds them: `ista dev`, a page's
 * workers, a test. It reaches no Node built-in, so a browser bundles it. It names units of several
 * modules, so it is the entry's one barrel (biome.jsonc), and nothing inside the package imports
 * through it.
 *
 * A shell builds a workspace's program (`builtFromWorkspace`), gives it to its `Session` with
 * where the host modules are, and gives the session its runners: each a thread or a worker running
 * `runner`. A page reaches the session through a `Transport`, and reads it through `viewOf`.
 */

export { moduleIdOf } from '../compiler/program/module-ids.ts';
export {
  type FieldShape,
  itemSchema,
  type Shape,
  shapeOf,
  type Typed,
  untyped,
  variantFields,
  within,
} from '../definition/formats/schemas/interface-shape.ts';
export { functionName, modulePath } from '../definition/keys/spelled-names.ts';
export { isOfLibrary } from '../foundation/language/names/code-owner.ts';
export { packageRoot } from '../foundation/language/names/path-segments.ts';
export { withoutSourceExtension } from '../foundation/language/names/source-files.ts';
export {
  failureOf,
  isSuccess,
  type ResultValue,
  successOf,
  variantTagKey,
} from '../foundation/language/well-known/variants.ts';
export { Pending } from '../foundation/structures/collections/pending.ts';
export { thrownMessage } from '../foundation/structures/thrown.ts';
export { counted, countedInWords, things } from '../foundation/text/counted.ts';
export { isManifestModule } from '../project/package-root.ts';
export { type HostAddress, packageHost, rootHost } from '../runtime/host/boundary/host-modules.ts';
export { type ModuleImport, platformImport } from '../runtime/host/boundary/module-import.ts';
export type { Site, SiteWords } from '../runtime/observer/sites.ts';
export type { TraceLine } from '../runtime/observer/traces.ts';
export { linesMoved } from './build/lines-moved.ts';
export { ownStarts } from './build/own-starts.ts';
export {
  type BuildMade,
  type BuildToMake,
  type ProgramAsked,
  ProgramBuilds,
  type TextsRead,
  textsOfProgram,
} from './build/program-builds.ts';
export { programName } from './build/program-name.ts';
export {
  type BuildDiagnostic,
  builtFromWorkspace,
  type WorkspaceBuild,
} from './build/workspace-build.ts';
export { type Position, standingStop } from './history/looking.ts';
export { isPaused, isPlaying, type TimersPass, timersPass } from './history/pace.ts';
export { lastMomentOf, placeGoing, stoodAtEnd } from './history/places.ts';
export { isOnLinesOf } from './history/steps/spots.ts';
export {
  type Stand,
  type StatementOf,
  standStoppedOn,
  standsOf,
  statementsOf,
} from './history/steps/stands.ts';
export { siteStoodOn, standStoodOn } from './history/steps/stood-on.ts';
export { linesStoppedOn } from './history/steps/stops.ts';
export {
  type Moment,
  modulesRanIn,
  momentsOf,
  ownerOf,
  type Steps,
  type Stretch,
  stepsLeadingTo,
  stepsOwned,
  stretchesOf,
  stretchOf,
} from './history/stretches.ts';
export { onTrack } from './history/track-stretches.ts';
export { waitStoodOn } from './history/waits-stood.ts';
export { nothingProjected, type Projected, projected } from './page/held/projection.ts';
export { type RunThere, runThere, viewedThere } from './page/held/run-there.ts';
export { type TimerDue, type TimerStands, timerStands, timersOf } from './page/held/timers-due.ts';
export { type HttpSeams, httpTransport } from './page/local/http-transport.ts';
export {
  type LanguageLink,
  type LanguageLinkSeams,
  type LanguageMessage,
  languageLink,
} from './page/local/language-link.ts';
export type { StreamSeams } from './page/local/line-stream.ts';
export { localAddresses, panelKey } from './page/local/local-addresses.ts';
export {
  type PageOutputs,
  pageFiles,
  readPageOutputs,
  writtenPageOutputs,
} from './page/page-outputs.ts';
export { itemName } from './page/panels/item-name.ts';
export { panelNamed } from './page/panels/panel-named.ts';
export {
  isLive,
  type PageSession,
  type PanelReport,
  type PanelSession,
  pageSessionOf,
  panelSessionOf,
} from './page/panels/panel-session.ts';
export {
  reportOf,
  type Scope,
  type Scoped,
  type Selecting,
  scoped,
  scopeOf,
} from './page/panels/scope.ts';
export { type ResultSides, resultSidesOf } from './page/result-sides.ts';
export { sessionTransport } from './page/session-transport.ts';
export { listeners, type Store, type Stored, stored } from './page/store.ts';
export type { SessionLost, Transport } from './page/transport.ts';
export {
  type OpenedPanel,
  type SourceLine,
  type View,
  type Viewed,
  viewOf,
} from './page/view.ts';
export { protocolVersion } from './protocol/agreed.ts';
export {
  type Awaited,
  callAwaited,
  type TimerNamed,
  type TimerWaiting,
  type WaitShown,
} from './protocol/awaited.ts';
export type { BuildShown, DiskText, ProjectOnDisk, ProjectShown } from './protocol/build-shown.ts';
export type {
  Answered,
  Breakpoint,
  CommandKind,
  CommandOf,
  Commands,
  StepAsked,
  Stepped,
  StepWay,
  StretchPlaces,
} from './protocol/page-commands.ts';
export { breakpointKey, isStepForward, refusalOf, resultOf } from './protocol/page-commands.ts';
export type {
  Answerer,
  EventBody,
  EventOf,
  Hello,
  MomentWhat,
  RunEnd,
  SessionEvent,
  Standing,
} from './protocol/page-events.ts';
export {
  contextOf,
  type JobNamed,
  type RanBy,
  ranOf,
  ranOfStanding,
  sameJob,
  sameRan,
  sameTrack,
  streamOf,
  type Track,
  trackOf,
} from './protocol/ran-by.ts';
export type {
  FrameShown,
  RecordedField,
  RecordedStep,
  RecordedValue,
  StepsAnswer,
  VariablesAnswer,
} from './protocol/record/record-protocol.ts';
export { type BuiltInId, builtInIds, framePanelIds } from './protocol/runner/built-in-panels.ts';
export { listedOf } from './protocol/runner/call-listed.ts';
export type { PanelIcon, PanelPlace } from './protocol/runner/panel-place.ts';
export type { Channel, RunnerHandle } from './protocol/runner/runner-channel.ts';
export type {
  CallWords,
  Failure,
  Outcome,
  PanelListed,
  Told,
} from './protocol/runner/runner-told.ts';
export type { Ask } from './protocol/runner/runner-turns.ts';
export {
  everyPathShown,
  isFunctionShown,
  isPathShown,
  isPathsShown,
  isUnderPath,
  ownCodeShown,
  type PathsShown,
  withPath,
} from './protocol/seen/paths-shown.ts';
export {
  barePlace,
  isPlaceBefore,
  isSamePlace,
  type Place,
  placeAt,
  type Where,
} from './protocol/seen/place.ts';
export type { JsonText } from './protocol/values/json-text.ts';
export { runner } from './runner/runner.ts';
export { type RunnerPlace, runnerAt } from './runner/runner-handle.ts';
export type {
  Base,
  CallHeard,
  Hearing,
  PlaygroundPart,
} from './runner/stand-ins/stand-in.ts';
export type { Shell } from './session/commands/shell-commands.ts';
export { realTime, type Watching } from './session/runner-link.ts';
export { Session, type SessionSeams } from './session/session.ts';
