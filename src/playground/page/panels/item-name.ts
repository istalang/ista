/**
 * An item a panel is opened at, as a text: what tells one tab of a main panel from another, and
 * so the one rule of whether two items are the same, for the frame's tabs and for a panel asking
 * which of its items is in front (panel-session.ts). An item is any JSON a panel gives.
 */

/** `item` as a text; empty with none. */
export const itemName = (item: unknown): string => (item === undefined ? '' : JSON.stringify(item));
