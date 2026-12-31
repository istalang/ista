/**
 * The marks a file bears beside its name, on its tab and on its row of the files' tree, each one
 * shape and colour no other is taken for:
 *
 * - **Unsaved,** edited and not written: the filled dot, as VS Code marks it.
 * - **Changed since the last build:** a ring in the build badge's own colour while it is behind
 *   the code (../top-bar/build-badge.ts, `held`), since that is what it says of one file.
 */

import type { ReactNode } from 'react';

const UNSAVED = 'Unsaved';
const CHANGED = 'Changed since the last build';

export function UnsavedDot({ className = '' }: { readonly className?: string }): ReactNode {
  return (
    <span
      className={`size-2 flex-none rounded-full bg-ink ${className}`}
      data-mark="unsaved"
      role="img"
      title={UNSAVED}
    />
  );
}

export function ChangedMark({ className = '' }: { readonly className?: string }): ReactNode {
  return (
    <span
      className={`box-border inline-block size-2 flex-none rounded-full border-[1.5px] border-amber align-middle ${className}`}
      data-mark="changed"
      role="img"
      title={CHANGED}
    />
  );
}
