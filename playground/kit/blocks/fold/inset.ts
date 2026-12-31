/**
 * Where a section's body begins (fold.tsx): under its head's title, past the head's padding, its
 * mark and the gap after it. The one home of those numbers, for a body of rows and one of
 * anything else.
 */

/** The sides of a body that is no list of rows. */
export const INSET = 'pr-3.5 pl-[26px]';

/** The rows of a list set in the same: each row's own sides give way to these. */
export const INSET_ROWS = '[&>li]:pr-3.5 [&>li]:pl-[26px]';
