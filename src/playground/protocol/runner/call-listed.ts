/**
 * Where a stand-in's call is listed, read off the words it described it with (`CallWords.listed`):
 * one reading for the session, whose pacing lets what is listed nowhere pass, and for a page's
 * Calls and Logs, so the default is said once.
 */

import type { CallWords } from './runner-told.ts';

/** Where a call so worded is listed: among the calls, unless its stand-in said otherwise. */
export const listedOf = (words: CallWords | undefined): NonNullable<CallWords['listed']> =>
  words?.listed ?? 'calls';
