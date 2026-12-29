/**
 * A function as its author wrote it: a start key, an extern key and a trace spell it whole
 * (`/pkg/main.requestLeave(/pkg/main.Leave)`), and a person reads `requestLeave`. A type's name
 * is read the same way.
 */

const parameters = /\(.*$/su;
const module = /^.*\./u;

/** The name of the function a start key, an extern key or a trace's function spells. */
export function functionName(key: string): string {
  return key.replace(parameters, '').replace(module, '');
}
