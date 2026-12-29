/**
 * What the package exports to hosts (spec §17.3): every subpath in package.json's `exports` ships both
 * its JavaScript and its declarations, and the JavaScript has every value its declarations name,
 * so a host compiling against the declarations finds them at run time, those an entry names from
 * other modules too. A subpath may declare types
 * alone (`./binding`, what `createRuntime` takes), which a host imports only to name them.
 */

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { packageManifest, packageRoot } from '../scripts/package-exports.ts';

const manifest = packageManifest();
const declaredValue = /^export declare (?:function|class|const) (?<name>\w+)/gmu;
const declaredType = /^export (?:interface|type) \w+/mu;
/** A line of an entry naming units of several modules: `export { a, b } from '…'`. */
const namedElsewhere = /^export \{(?<names>[^}]*)\} from /gmu;

/** The values `declarations` declare, its own and those it names from other modules. */
function valuesDeclaredIn(declarations: string): readonly string[] {
  const own = [...declarations.matchAll(declaredValue)].map((match) => match.groups?.name ?? '');
  const named = [...declarations.matchAll(namedElsewhere)].flatMap((match) =>
    (match.groups?.names ?? '').split(',').map((name) => name.trim()),
  );
  return [...own, ...named].filter((name) => name !== '' && !name.startsWith('type '));
}

describe('the package exports', () => {
  it.each(Object.entries(manifest.exports))(
    '%s ships its JavaScript and declarations, with every value declared',
    async (_subpath, { types, default: javascript }) => {
      const declarations = new URL(types, packageRoot);
      const code = new URL(javascript, packageRoot);
      expect(existsSync(declarations)).toBe(true);
      expect(existsSync(code)).toBe(true);
      const declared = readFileSync(declarations, 'utf8');
      const names = valuesDeclaredIn(declared);
      expect(names.length > 0 || declaredType.test(declared)).toBe(true);
      const loaded = (await import(code.href)) as Record<string, unknown>;
      for (const name of names) {
        expect(loaded[name], name).toBeDefined();
      }
    },
  );
});
