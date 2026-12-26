/**
 * What the copy demands' tests share: the codes the rule reports, and the demands a source makes.
 */

import { reportedIn } from '../../../../foundation/diagnostics/diagnostic.test-kit.ts';
import { isError } from '../../../../foundation/diagnostics/diagnostic.ts';
import { diagnosedMain } from '../../check.test-kit.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';

export const codes = {
  extra: checkerDiagnostics.extraHolder.code,
  uncaused: checkerDiagnostics.uncausedCopy.code,
  twice: checkerDiagnostics.keptTwice.code,
  unneeded: checkerDiagnostics.unneededClone.code,
  causes: checkerDiagnostics.cloneCausesCopy.code,
  paid: checkerDiagnostics.copyCausedByClone.code,
};

const demands = new Set([codes.extra, codes.uncaused, codes.twice]);

/**
 * The demands `source` reports, by code and span text, marks and warnings left out. A source with
 * any other error is refused: a case proves what it reads as only of a program that is otherwise
 * right.
 */
export function demandsOf(source: string) {
  const { source: text, diagnostics } = diagnosedMain(source);
  const others = diagnostics.filter((each) => isError(each) && !demands.has(each.code));
  if (others.length > 0) {
    const { spanTexts } = reportedIn(text, others);
    const listed = others.map(
      ({ code, message }, index) => `${code} at ${JSON.stringify(spanTexts[index])}: ${message}`,
    );
    throw new Error(`The case reports other errors:\n${listed.join('\n')}`);
  }
  return reportedIn(
    text,
    diagnostics.filter((each) => demands.has(each.code)),
  );
}

export const none = { codes: [], spanTexts: [] };

/** Stand-ins for the std the demands are written over: orders, carts and a shared slot. */
export const orders = `
struct Line { n: Int }
struct Order { id: Int, lines: Array<Line> = [] }
shared struct Shelf { order: Order? = none }
fn put(self: Shelf, esc order: Order): self->order = order
shared struct Cart { items: Array<Line> = [] }
shared struct State { cart: Cart = new Cart{}, orders: Array<Order> = [] }
fn log(n: Int): ()
`;
