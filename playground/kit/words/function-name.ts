/**
 * A function and a type as their author wrote them: a start key, an extern key, a trace and the
 * statement record spell each whole (`/pkg/main.requestLeave(/pkg/main.Leave)`,
 * `/std/runtime.delegate<#/std/prelude.Result<#/pkg/main.Receipt<>,String>>.lambda`), and a
 * person reads `requestLeave` and `Result<Receipt, String>`.
 *
 * - **A name is read by its structure, never cut at a dot:** type arguments hold modules' dots and
 *   parameters' brackets of their own, so they are taken off by their brackets first.
 * - **A module's path ends at its first dot:** `/pkg/main.Leave.approve` is `Leave.approve` of
 *   `/pkg/main`. A file named with a dot of its own would be misread, and the toolchain names none.
 */

/** A module's path with the dot after it, wherever a name is qualified by one. */
const qualifier = /#?(?:\/[^/.<>(),|\s]+)+\./gu;

/** The path of the module `key` is declared in: what stands before its first dot. */
export const modulePath = (key: string): string => key.slice(0, Math.max(0, key.indexOf('.')));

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
  const bare = withoutBracketed(withoutBracketed(key, '<', '>'), '(', ')').replace(qualifier, '');
  return block.test(bare) ? `block in ${functionName(bare.replace(block, ''))}` : bare;
}

/** A union of types as the record names it: `|<None,String>`, its members by commas, none nested. */
const union = /\|<(?<members>[^<>]*)>/gu;

const none = 'None';

/** A union's members as Ista writes the type: `String?`, `Int | String`. */
function unionWords(members: string): string {
  const all = members.split(',');
  const others = all.filter((member) => member !== none);
  const written = others.join(' | ');
  if (others.length === all.length) {
    return written;
  }
  return others.length === 1 ? `${written}?` : `(${written})?`;
}

/** The name of the type `key` spells, its arguments with it: `Result<Receipt, String>`, `String?`. */
export function typeName(key: string): string {
  return key
    .replace(qualifier, '')
    .replaceAll('<>', '')
    .replace(union, (_, members: string) => unionWords(members))
    .replaceAll(',', ', ');
}
