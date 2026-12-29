/**
 * What the web shell gives a frame (docs/work/playground/contracts.md §6), stated here until the
 * frame's own types are beside it (`playground/frame/`): the view, how a panel's module is
 * loaded, and the editor's element as the source.
 */

import type { View } from '@istalang/ista/playground';
import type { ReactElement, ReactNode } from 'react';

/**
 * Loads the module of the panel `key`, a stand-in's panel as `panelKey` names it and a `panel`
 * event does (docs/work/playground/contracts.md §6). `attempt` asks for it again, which a bundle
 * has no way to do, so a page gives the module it holds.
 */
export type LoadPanel = (key: string, attempt: number) => Promise<unknown>;

/** What a frame is rendered with, in the web. */
export interface WebFrameProps {
  readonly view: View;
  readonly loadPanel: LoadPanel;
  /** The code's editor, and the examples to choose among, each where the frame puts it. */
  readonly source: { readonly editor: ReactNode; readonly examples?: ReactNode };
}

/** A frame, as the web shell renders one. */
export type WebFrame = (props: WebFrameProps) => ReactElement;
