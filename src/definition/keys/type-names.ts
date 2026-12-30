/**
 * A named type's name read off the text a Definition and an interface name it by,
 * `/pkg/main.Box<#/pkg/main.Leave<>>`: the one reader of that spelling for what shows a type to a
 * person or finds its declaration, so no page and no second module cuts the text again.
 */

const typeArguments = /<.*$/su;
const moduleOf = /^.*\./u;

/** The type's module-qualified name, as its declaration has it: `/pkg/main.Box`. */
export const declaredName = (name: string): string => name.replace(typeArguments, '');

/** The type's own name, as its author wrote it: `Box`. A struct's literal carries no arguments. */
export const ownName = (name: string): string => declaredName(name).replace(moduleOf, '');
