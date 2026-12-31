/** The dot of a file edited and not saved, on its tab and on its row of the files' tree. */

import type { ReactNode } from 'react';

const UNSAVED = 'Unsaved';

export function UnsavedDot({ className = '' }: { readonly className?: string }): ReactNode {
  return (
    <span
      className={`size-2 flex-none rounded-full bg-ink ${className}`}
      role="img"
      title={UNSAVED}
    />
  );
}
