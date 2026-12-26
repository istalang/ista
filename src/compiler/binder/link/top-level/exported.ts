/** Imports and re-exports retain a binding’s contributors. A test can also name a private
 * declaration of a directly imported module, in the import list or through its namespace (§13.1). */

import type { ModuleId } from '../../../program/module-ids.ts';
import { mayImportPrivate } from '../../../program/modules.ts';
import type { Program } from '../../../program/program.ts';
import type { Identifier } from '../../../syntax/tree/node.ts';
import type { Bindings, BoundName } from '../../bindings.ts';
import { asBinding, declaredName } from '../../bindings.ts';
import { binderDiagnostics } from '../../diagnostics.ts';
import type { ModuleBindings } from '../../module/module-bindings.ts';
import type { ModuleLinks } from '../module-links.ts';

export interface LinkedModules
  extends Pick<Bindings, 'primitiveNamed' | 'exportsOf' | 'publicationsOf'> {
  readonly program: Program;
  readonly locals: ReadonlyMap<ModuleId, ModuleBindings>;
}

/** A name as a module writes it of another, and where a miss of it is reported. */
export interface WrittenName {
  readonly text: string;
  /** Told the name isn't there, or is private, in the module `label` names. */
  readonly missing?: (isPrivate: boolean, label: string) => void;
}

/**
 * The same member selection for a source identifier (which reports a miss) or a read-only tool
 * query. An import gives its own module as `reader`, which may then name a private (§13.1).
 */
export function nameFrom(
  modules: LinkedModules,
  source: ModuleId,
  name: WrittenName,
  reader?: ModuleId,
): BoundName | undefined {
  const hidden = modules.locals.get(source)?.privates.get(name.text);
  if (
    hidden !== undefined &&
    reader !== undefined &&
    mayImportPrivate(modules.program, reader, source)
  ) {
    return declaredName(hidden);
  }
  const published = modules.publicationsOf(source).get(name.text);
  if (published === undefined) {
    const label = modules.program.modules.get(source)?.tree.source.path ?? source;
    name.missing?.(hidden !== undefined, label);
  }
  return asBinding(published);
}

/** `name` as `links`' module writes it, for `nameFrom`: a miss is reported there. */
export function written(links: ModuleLinks, name: Identifier): WrittenName {
  return {
    text: name.text,
    missing: (isPrivate, label) => {
      const rule = isPrivate ? binderDiagnostics.privateExport : binderDiagnostics.missingExport;
      links.diagnostics.push(rule(name.span, label, name.text));
    },
  };
}
