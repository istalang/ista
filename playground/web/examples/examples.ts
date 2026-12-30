/**
 * An example of a page's playground (docs/work/playground/design.md §3): a program's text, what
 * introduces it, and the host modules it runs with, so choosing another changes the panels too.
 *
 * A program of one file is the common one, so its text is all an example must give. One that is a
 * package's (its manifest, its other modules, a library it links) gives those files beside it:
 * the editor still opens the one text, `main.ista`, and the build reads the rest.
 */

import { type HostAddress, rootHost } from '@istalang/ista/playground';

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
  /**
   * The other files of its project, each one's text by its path from the project's root:
   * `package.ista`, `schema.ista`, and a linked package's by the path its link names
   * (`../library/schema/table.ista`). Read by the build and the editor's server; edited by nobody.
   */
  readonly files?: Readonly<Record<string, string>>;
  /**
   * The host modules of the packages it links, by the path it mounts each at (`/lib/orm`), each
   * module by its address as `hosts` gives the program's own: a library's externs are keyed in
   * its own names, so a runner must know whose a module is.
   */
  readonly linked?: Readonly<Record<string, readonly string[]>>;
}

/** The host modules of `example` as a runner loads them: the program's own, then each linked package's. */
export function hostsOf({ hosts, linked = {} }: Example): readonly HostAddress[] {
  return [
    ...hosts.map((address) => rootHost(address, address)),
    ...Object.entries(linked).flatMap(([copy, addresses]) =>
      addresses.map((address) => ({ host: address, url: address, path: address, copy })),
    ),
  ];
}
