/** The notes stand-in's panel (notes-host.test-kit.ts): the notes kept, one a line. */

import type { PanelSession } from '@istalang/ista/playground';

export default function Notes({
  session,
}: {
  readonly session: PanelSession<{ readonly notes: readonly string[] }>;
}) {
  return (
    <ul>
      {(session.state?.notes ?? []).map((note) => (
        <li key={note}>{`noted: ${note}`}</li>
      ))}
    </ul>
  );
}
