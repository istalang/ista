/**
 * `@istalang/ista/playground/kit`: what a plug-in's panel is built from
 * (docs/arch/playground-plugins.md), and what a shell binds a session to React with. The
 * frame's own panels are built from the same, so a plug-in's reads as one of them.
 *
 * A panel shares this module with the page, as it shares React: never bundled into it
 * (docs/arch/playground-plugins.md). It names units of several modules, so it is the
 * entry's one barrel (biome.jsonc), and nothing inside the workspace imports through it.
 */

// What is the package's and a panel needs as a value: a host half takes it there, a panel here,
// since a panel bundled with the package's whole entry is refused (`ista dev`, panels.ts).
export {
  counted,
  functionName,
  isLive,
  isSuccess,
  type ResultValue,
  refusalOf,
  reportOf,
  resultOf,
  type Scope,
  type Scoped,
  scoped,
  scopeOf,
  things,
  thrownMessage,
  untyped,
} from '@istalang/ista/playground';
export {
  Badge,
  type BadgeTone,
  Glyph,
  type GlyphState,
  Pill,
  type PillTone,
  Tick,
} from './blocks/badge.tsx';
export { Button, type ButtonTone, LinkButton } from './blocks/buttons/button.tsx';
export { Labelled, TextInput } from './blocks/fields/field.tsx';
export { Picked } from './blocks/fields/picked.tsx';
export { Fold, Inset, Section } from './blocks/fold/fold.tsx';
export { useLedInto } from './blocks/fold/led-into.ts';
export { Icon } from './blocks/icon.tsx';
export {
  Actions,
  Aside,
  Blocks,
  Card,
  Empty,
  ErrorBox,
  Heading,
  Panel,
  PanelHead,
  Text,
} from './blocks/layout.tsx';
export { CallLink, Elsewhere, type Linked, RanLink, SiteLink } from './blocks/links.tsx';
export { CallItem } from './blocks/lists/call-item.tsx';
export { type Column, Item, List, Table } from './blocks/lists/list.tsx';
export { ScopedList } from './blocks/lists/scoped-list.tsx';
export { Row, type RowTone } from './blocks/row.tsx';
export { type Choice, Segmented } from './blocks/segmented.tsx';
export {
  type Draft,
  emptyDraft,
  type Filled,
  filled,
  type Problems,
} from './form/draft.ts';
export { Form, type FormField } from './form/form.tsx';
export { ValueFields } from './form/value-fields.tsx';
export { useChosenUntil, usePageState } from './page-state.ts';
export type { LoadPanel, PanelModule } from './panel.ts';
export { InBar } from './place/in-bar.tsx';
export { PanelIcon } from './place/panel-icon.tsx';
export { SideRow } from './place/side-row.tsx';
export { typeWords } from './schema/type-words.ts';
export { useAsked } from './session/use-asked.ts';
export { usePlayground } from './session/use-playground.ts';
export type { LineMark } from './source/line-mark.ts';
export { SourceView } from './source/source-view.tsx';
export { ranWords } from './words/names.ts';
export { clockTime, dayAndTime, span, stamp, yearOf } from './words/times.ts';
export { decoded, written, writtenValue } from './words/values.ts';
