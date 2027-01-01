/**
 * A source file asked of a shell: the page's
 * command, with the build whose reading is meant, which the session says.
 *
 * A line travels with the text it is of: an error's, a run's and the file's shown are of one
 * build, by how the texts stand (session/builds.ts).
 */

import type { Commands } from '../protocol/page-commands.ts';

export type SourceAsked = Commands['source']['command'] & {
  /** The build in use, or the last attempt, whatever came of it. */
  readonly of: 'inUse' | 'attempt';
};
