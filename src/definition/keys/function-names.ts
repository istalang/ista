/**
 * A function as its author wrote it: a start key, an extern key, a trace and the statement record
 * spell each whole (`/pkg/main.requestLeave(/pkg/main.Leave)`,
 * `/std/runtime.delegate<#/std/prelude.Result<#/pkg/main.Receipt<>,String>>.lambda`), and a
 * person reads `requestLeave`. A type's name is no reading of this module's: the build gives it
 * as written (the record's names, the interface's shapes).
 *
 * - **A name is read by its structure, never cut at a dot:** type arguments hold modules' dots and
 *   parameters' brackets of their own, so they are taken off by their brackets first, which
 *   leaves one module path, at the start.
 * - **A module's path ends at the first dot after its last slash:** `/pkg/main.Leave.approve` is
 *   `Leave.approve` of `/pkg/main`, a folder's dots (`/pkg/a.b/main`) being the path's. A file
 *   named with a dot of its own would be misread, and the toolchain names none.
 */

/** The module's path with the dot after it, which a name with no brackets begins with. */
const qualifier = /^#?(?<path>\/(?:.*\/)?[^/.]*)\./u;

/** `key` with nothing between brackets: what stands outside its type arguments and parameters. */
const unbracketed = (key: string): string =>
  withoutBracketed(withoutBracketed(key, '<', '>'), '(', ')');

/** The function `key` spells by its module and its name alone: `/pkg/mail.send` of `/pkg/mail.send(String)`. */
export const qualifiedName = (key: string): string => unbracketed(key);

/** The path of the module the function `key` spells is declared in. */
export const modulePath = (key: string): string =>
  qualifier.exec(unbracketed(key))?.groups?.path ?? '';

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

/**
 * The name of the function a start key, an extern key, a trace's or a record's function spells:
 * `requestLeave`, a method with its type (`Leave.approve`), and the code written inside a
 * function, a block or a lambda, as `block in main`.
 */
export function functionName(key: string): string {
  const bare = unbracketed(key).replace(qualifier, '');
  return block.test(bare) ? `block in ${functionName(bare.replace(block, ''))}` : bare;
}
