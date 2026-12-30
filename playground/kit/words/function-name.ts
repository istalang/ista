/**
 * A function as its author wrote it: a start key, an extern key and a trace spell it whole
 * (`/pkg/main.requestLeave(/pkg/main.Leave)`), and a person reads `requestLeave`. A type's name
 * is read the same way.
 */

/**
 * A key as the toolchain spells one: its module, a dot, the function's name, then its type
 * arguments (a trace's frame of a generic function) or its parameters, whose names hold dots of
 * their own and are no part of it.
 */
const spelled = /^(?:(?<module>[^(<]*)\.)?(?<name>[^.(<]*)/u;

/** The name of the function a start key, an extern key or a trace's function spells. */
export const functionName = (key: string): string => spelled.exec(key)?.groups?.name ?? key;

/** The module of the function such a key spells; none where it names no module. */
export const moduleOfKey = (key: string): string | undefined => spelled.exec(key)?.groups?.module;
