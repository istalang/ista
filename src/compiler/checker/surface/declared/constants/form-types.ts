/**
 * The types a constant form names (§5.1, §5.5), rewritten in one place: a form with its types
 * made concrete (`withTypesMapped`), which lowering lays out by and a constant reading an
 * annotation substitutes by.
 */

import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import type { Type } from '../../../types/type/index.ts';
import { unfolded } from '../../../types/type/recursive-types.ts';
import type { ConstantForm } from './constant-form.ts';

/**
 * `form` with every type it names, at any depth, made concrete by `map`, which rewrites a type's
 * parts, never its kind. A union `map` makes one type is no union, so its member's value stands
 * for it, as that type's value. A function's instance stays as closing made it.
 */
export function withTypesMapped(form: ConstantForm, map: (type: Type) => Type): ConstantForm {
  const part = (each: ConstantForm) => withTypesMapped(each, map);
  const kept = <T extends Type>(type: T): T => {
    const mapped = map(type);
    return mapped.kind === type.kind
      ? (mapped as T)
      : unreachable(`Making a ${type.kind} concrete changed its kind.`);
  };
  switch (form.kind) {
    case 'primitive':
      return form;
    case 'decimal':
      return { ...form, type: kept(form.type) };
    case 'struct':
    case 'variant':
      return { ...form, type: kept(form.type), fields: form.fields.map(part) } as typeof form;
    case 'tuple':
    case 'array':
      return { ...form, elements: form.elements.map(part) };
    case 'map':
      return { kind: 'map', entries: form.entries.map(([key, value]) => [part(key), part(value)]) };
    case 'member': {
      // A recursive union is what it unfolds to.
      const holder = unfolded(map(form.holder));
      const value = part(form.value);
      return holder.kind === 'union'
        ? { kind: 'member', holder, member: map(form.member), value }
        : value;
    }
    case 'any':
      return {
        ...form,
        holder: kept(form.holder),
        member: map(form.member),
        value: part(form.value),
      };
    case 'function': {
      const { code } = form;
      return code.kind === 'converted'
        ? {
            kind: 'function',
            code: { ...code, from: kept(code.from), to: kept(code.to), value: part(code.value) },
          }
        : form;
    }
    default:
      return form satisfies never;
  }
}
