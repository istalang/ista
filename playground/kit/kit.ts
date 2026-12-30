/**
 * `@istalang/ista/playground/kit`: what a plug-in's panel is built from
 * (docs/work/playground/design.md §4.2), and what a shell binds a session to React with. The
 * frame's own panels are built from the same, so a plug-in's reads as one of them.
 *
 * A panel shares this module with the page, as it shares React: never bundled into it
 * (docs/work/playground/contracts.md §6). It names units of several modules, so it is the
 * entry's one barrel (biome.jsonc), and nothing inside the workspace imports through it.
 */

export {
  Badge,
  type BadgeTone,
  Glyph,
  type GlyphState,
  Pill,
  type PillTone,
  Tick,
} from './blocks/badge.tsx';
export { Button, type ButtonTone, LinkButton } from './blocks/button.tsx';
export { Labelled, TextInput } from './blocks/field.tsx';
export { Fold } from './blocks/fold.tsx';
export {
  Actions,
  Blocks,
  Card,
  Empty,
  ErrorBox,
  Heading,
  Panel,
  PanelHead,
  Text,
} from './blocks/layout.tsx';
export { Elsewhere, type Linked, RanLink, SiteLink } from './blocks/links.tsx';
export { type Column, Item, List, Table } from './blocks/list.tsx';
export { Row, type RowTone } from './blocks/row.tsx';
export { type Choice, Segmented } from './blocks/segmented.tsx';
export {
  type Draft,
  draftOf,
  emptyDraft,
  type Filled,
  filled,
  type Problems,
} from './form/draft.ts';
export { Form, type FormField } from './form/form.tsx';
export { ValueFields } from './form/value-fields.tsx';
export { usePageState } from './page-state.ts';
export type { LoadPanel, PanelModule } from './panel.ts';
export { typeWords } from './schema/type-words.ts';
export { type Scope, scoped, scopeOf } from './session/scope.ts';
export { useAsked } from './session/use-asked.ts';
export { usePlayground } from './session/use-playground.ts';
export { type LineMark, SourceView } from './source/source-view.tsx';
export { functionName } from './words/function-name.ts';
export { ranWords } from './words/names.ts';
export { clockTime, dayAndTime, span } from './words/times.ts';
export { decoded, written, writtenValue } from './words/values.ts';
