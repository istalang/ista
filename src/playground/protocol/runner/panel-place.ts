/**
 * Where a panel says it stands on a page (docs/arch/playground-plugins.md, Where a panel stands): the page has
 * places, never a list of the panels it knows, so the frame's own panels and a plug-in's are
 * declared the same way and no drawing code names one.
 *
 * - **A union by kind,** one variant per place the page has. What is not built is where it would be
 *   added: a place of a plug-in's own, a menu or a command of the bars.
 * - **An icon is a name, never a drawing:** the page keeps one look, and a plug-in's panel carries
 *   no SVG. The names are here, an unknown one refused as a host module's export is read
 *   (runner/stand-ins/panel-problem.ts); the drawings are the page's.
 * - **`under` names a side panel** as `open` names any panel (page/panels/panel-named.ts).
 */

/** The icons a side panel may stand under in the bar. */
export const panelIcons = [
  'files',
  'start',
  'debugger',
  'calls',
  'database',
  'mail',
  'list',
  'box',
] as const;

export type PanelIcon = (typeof panelIcons)[number];

export type PanelPlace =
  /** A side panel of its own, its icon in the bar after those listed before it. */
  | { readonly at: 'side'; readonly icon: PanelIcon }
  /** A section at the foot of the side panel `under` names, folded and unfolded by its title. */
  | { readonly at: 'side'; readonly under: string }
  /** A tab of the bottom panel. */
  | { readonly at: 'bottom' }
  /**
   * A tab of the main area, beside the files': listed nowhere, opened by a press somewhere. Its
   * tab carries `icon` before its title, where it names one.
   */
  | { readonly at: 'main'; readonly icon?: PanelIcon };
