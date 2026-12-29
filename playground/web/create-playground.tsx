/**
 * `createPlayground`: a playground in a page (docs/work/playground/design.md §3), for the site's
 * own page and anyone's. A page gives its examples, its two workers' modules and a frame; it
 * gets the editor, the session and the examples wired, and lets go of all of it with `dispose`.
 *
 *     createPlayground(place, {
 *       examples,
 *       frame: Frame,
 *       panels: { 'host:/mail-panel.tsx': () => import('./mail-panel.tsx') },
 *       session: () => new Worker(new URL('./session.worker.ts', import.meta.url), { type: 'module' }),
 *     });
 *
 * - **Workers are the page's modules** (session/session-host.ts, runner-host.ts): a bundler
 *   finds a worker by the address its own module names, and the runner's holds the page's host
 *   modules.
 * - **The frame is given,** the page's own (`Frame`, ../frame/frame.tsx) or a test's stub: the
 *   shell is tested beside the frame and not through it.
 */

import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { EditedSource, FrameProps } from '../frame/frame.tsx';
import { EditorPlace } from './editor/editor-place.tsx';
import { ExamplePicker } from './examples/example-picker.tsx';
import { type WebShellOptions, webShell } from './web-shell.ts';

/** What a frame is rendered with in a page: the frame's own, its source the page's editor. */
export type WebFrameProps = FrameProps & { readonly source: EditedSource };

/** What a page gives `createPlayground`. */
export interface PlaygroundOptions extends WebShellOptions {
  readonly frame: (props: WebFrameProps) => ReactNode;
}

/** A playground rendered in `place`; `dispose` takes it away, its workers ended. */
export function createPlayground(
  place: Element,
  { frame: Frame, ...options }: PlaygroundOptions,
): { readonly dispose: () => void } {
  const shell = webShell(options);
  const root = createRoot(place);
  root.render(
    <Frame
      view={shell.view}
      loadPanel={shell.loadPanel}
      source={{
        editor: <EditorPlace editor={shell.editor} />,
        examples: <ExamplePicker shell={shell} />,
      }}
    />,
  );
  return {
    dispose: () => {
      root.unmount();
      shell.dispose();
    },
  };
}
