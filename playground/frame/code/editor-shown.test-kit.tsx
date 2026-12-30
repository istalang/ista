/** A plain field in the place of a page's editor, saying which file it shows. */

import { useSyncExternalStore } from 'react';
import type { OpenFiles } from './open-files.ts';

export function EditorShown({ open }: { readonly open: OpenFiles }) {
  const { shown } = useSyncExternalStore(open.subscribe, open.get);
  return <textarea aria-label="Editor" data-file={shown} />;
}
