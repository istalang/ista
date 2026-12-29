/**
 * An example of a page's playground (docs/work/playground/design.md §3): a program's text, what
 * introduces it, and the host modules it runs with, so choosing another changes the panels too.
 */

/** A program a page offers. */
export interface Example {
  readonly id: string;
  readonly title: string;
  /** What the page says of it, beside its code. */
  readonly introduction: string;
  /** The program's text, its `main.ista`. */
  readonly text: string;
  /**
   * Its host modules, each by the address the page's bundle holds it at: the runner's worker loads
   * the module (runner-host.ts), and a panel's page is resolved against it, the address the
   * page's own table of panels holds it at.
   */
  readonly hosts: readonly string[];
}
