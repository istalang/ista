/**
 * A declaration's name read off a text that qualifies it: a start key, an extern key, a trace and
 * the statement record spell a function whole (`/pkg/main.requestLeave(/pkg/main.Leave)`,
 * `/std/runtime.delegate<#/std/prelude.Result<#/pkg/main.Receipt<>,String>>.lambda`), a Definition
 * and an interface a type (`/pkg/main.Box<#/pkg/main.Leave<>>`), and a person reads `requestLeave`
 * and `Box`. The one reader of that spelling, so no page and no second module cuts the text again.
 *
 * - **A name is read by its structure, never cut at a dot:** type arguments hold modules' dots and
 *   parameters' brackets of their own, so they are taken off by their brackets first, which
 *   leaves one module path, at the start.
 * - **A module's path ends at the first dot after its last slash:** `/pkg/main.Leave.approve` is
 *   `Leave.approve` of `/pkg/main`, a folder's dots (`/pkg/a.b/main`) being the path's. A file
 *   named with a dot of its own would be misread, and the toolchain names none.
 * - What reads a key's type arguments too has its own reader: `key-reading.ts` the key grammar
 *   whole, to spell it anew, and lowering's `start-name-text.ts` the source a person writes.
 */

/** The module's path with the dot after it, which a name with no brackets begins with. */
const qualifier = /^#?(?<path>\/(?:.*\/)?[^/.]*)\./u;

/** The declaration's module-qualified name: `/pkg/main.Box`, what stands outside its brackets. */
export const declaredName = (key: string): string =>
  withoutBracketed(withoutBracketed(key, '<', '>'), '(', ')');

/** The declaration's own name, as its author wrote it: `Box`, a method with its type (`Leave.approve`). */
export const ownName = (key: string): string => declaredName(key).replace(qualifier, '');

/** The path of the module declaring it: `/pkg/main`. */
export const modulePath = (key: string): string =>
  qualifier.exec(declaredName(key))?.groups?.path ?? '';

/** `text` without what stands between `open` and `close`, nested ones too, at every depth. */
function withoutBracketed(text: string, open: string, close: string): string {
  let depth = 0;
  let kept = '';
  for (const character of text) {
    if (character === open) {
      depth += 1;
    } else if (character === close && depth > 0) {
      depth -= 1;
    } else if (depth === 0) {
      kept += character;
    }
  }
  return kept;
}

/** What the compiler names the code of a block or a lambda written inside a function. */
const block = /\.lambda$/u;

/** Whether `key` spells the code of a block or a lambda, which nobody calls by a name. */
export const isBlock = (key: string): boolean => block.test(ownName(key));

/**
 * The name of the function a start key, an extern key, a trace's or a record's function spells:
 * its own, and the code written inside a function, a block or a lambda, as `block in main`.
 */
export function functionName(key: string): string {
  const own = ownName(key);
  return block.test(own) ? `block in ${functionName(own.replace(block, ''))}` : own;
}
