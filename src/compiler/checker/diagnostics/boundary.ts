/**
 * The checker's diagnostics of the host boundary, of tests and of the build running a constant's
 * call, codes 5900–5999 (§17.2, §5.5, §17.4, §18, §5.1): a part of the checker's one catalog
 * (index.ts), a block of codes per family below. A type that can't cross as JSON is a constraint
 * not met (generics.ts).
 */

import {
  capabilityNames,
  outOfFuelMessage,
} from '../../../foundation/language/failure-messages.ts';
import type { RefusedCapability } from '../../../foundation/language/run-failure.ts';

/** `text`, then the trace of where the run stood, where it has one. */
function traced(text: string, trace: string): string {
  return trace === '' ? text : `${text}\n${trace}`;
}

export const boundaryTemplates = {
  // The host boundary, 5900–5949 (§17.2, §5.5, §17.4): externs a host implements, and annotations.
  hostReference: {
    code: 5901,
    message: () =>
      "An extern the host implements can't take '&': its arguments cross as JSON, which the host can't write back.",
  },
  notAnnotation: {
    code: 5902,
    message: (found: string) => `An annotation is a struct value, and ${found} isn't one.`,
  },
  misplacedAnnotation: {
    code: 5903,
    message: (annotation: string, place: string) => `'@${annotation}' has no meaning on ${place}.`,
  },
  repeatedAnnotation: {
    code: 5904,
    message: (annotation: string) => `'@${annotation}' is already on this item.`,
  },
  skippedWithoutDefault: {
    code: 5905,
    message: (type: string) =>
      `A field '@JsonSkip' leaves out needs an initializer or its type's default(), and ${type} isn't Default.`,
  },
  bigIntNotInt: {
    code: 5906,
    message: (type: string) =>
      `'@JsonBigInt' writes an int as a string, and this field is ${type}.`,
  },
  jsonNameClash: {
    code: 5907,
    message: (name: string) => `Another field already has the JSON name '${name}'.`,
  },
  waypointWithoutWait: {
    code: 5908,
    message: () =>
      "'@Waypoint' names where a statement waits, and this one has no 'await' or 'select'.",
  },
  annotationNamesLocal: {
    code: 5909,
    message: (name: string) =>
      `An annotation's value is computed by the build, where it is declared, so it names no variable of the function it stands in (§5.5); '${name}' is one.`,
  },
  untetheredDisposable: {
    code: 5910,
    message: (type: string) =>
      `A 'dispose' can't make ${type} disposable: a disposable value has an identity of its own, which never leaves its instance, so declare it 'extern shared struct' or 'extern live struct' (§17.2, §16).`,
  },
  resourceConstant: {
    code: 5911,
    message: (type: string) =>
      `An extern constant is read once and the same value given to every read, so it can't hold ${type}, whose values each have an identity of their own.`,
  },
  anonymousStructFieldAnnotation: {
    code: 5912,
    message: () =>
      "An anonymous struct's field takes no annotation, since no declaration carries it; a field that needs one belongs to a struct.",
  },
  annotationOfInstances: {
    code: 5914,
    message: (annotation: string, place: string) =>
      `'@${annotation}' names a type parameter, yet an annotation on ${place} has one value for every instance; name the types it means (§5.5).`,
  },
  hostExternMark: {
    code: 5913,
    message: (name: string) =>
      `The host's extern '${name}' is unmarked or 'live': only the runtime runs ista code or fills an ista future (proposal 8, Rule 9). Declare it 'extern live', and reach it from ista code through 'runtime.delegate'.`,
  },

  /** `blocksRelease`: the function is also `@BlocksRelease`, so a release build refuses the use. */
  warnedFunction: {
    code: 5915,
    severity: 'warning',
    message: (name: string, message: string, blocksRelease: boolean) =>
      `${message || `'${name}' is marked @Warn.`}${blocksRelease ? ' (@BlocksRelease: a release build refuses it)' : ''}`,
  },

  unknownPlaceholder: {
    code: 5918,
    message: (annotation: string, written: string, names: readonly string[]) =>
      `'${written}' in '@${annotation}' is no placeholder: a hint's placeholder is a closed '{P}' naming a type parameter of what it annotates${names.length === 0 ? ', which takes none' : `, ${names.map((each) => `{${each}}`).join(', ')}`}, and '{{' and '}}' write braces (§5.5).`,
  },
  blocksReleaseWithoutWarn: {
    code: 5958,
    message: () =>
      "'@BlocksRelease' stands beside '@Warn' on a function or a trait requirement: a release build refuses only the uses every other build warns of (§5.5).",
  },
  annotationHoldsAny: {
    code: 5919,
    message: () =>
      "An annotation's value can't hold a value of an 'any' type, though a top-level const may (§5.1, §5.5): it is kept with what it annotates, which is laid out before every type an 'any' type holds is known.",
  },

  // Tests, 5950–5954 (§18): suite functions, and the testing module's calls whose arguments
  // its signatures can't constrain.
  suiteSignature: {
    code: 5950,
    message: () =>
      "A suite is an 'fn' or 'ista fn', not async, taking nothing and returning Array<Test>.",
  },
  suiteEffect: {
    code: 5951,
    message: () =>
      "A suite function only builds its list of tests: it can't call an extern or touch a handle, such as a shared struct or a slot, so every call builds the same list.",
  },
  mockTarget: {
    code: 5952,
    message: () =>
      "A mock's target must name a function: a lambda or a variable has no identity to replace, and a variant is built where it is called.",
  },
  handleOfNonExtern: {
    code: 5953,
    message: (type: string) =>
      `testing.handle makes a value of a host type, and ${type} isn't one.`,
  },
  annotationCycle: {
    code: 5961,
    message: () =>
      "Computing this annotation's value needs the value itself first: its code reads it, through 'annotation' or through code whose check reads it (§5.1, §5.5).",
  },
  annotationIntoSeveral: {
    code: 5962,
    message: (declaration: string, annotation: string, asked: string) =>
      `'${declaration}' reads an annotation of ${annotation} here, which converts into more than one member of ${asked}, so it is none of them; read one member at a time (§5.5).`,
  },
  mockLeavesDefaults: {
    code: 5954,
    message: (name: string) =>
      `A mock replaces '${name}' once its defaults are filled, so its replacement takes every parameter: name '${name}' at a type taking them all, not one leaving its defaults out.`,
  },

  // A value the build computes, 5970–5979 (§5.1): a constant's or an annotation's, its expression
  // run by the build, so each is about that run, reported at the value.
  // What is computed reads "this value" for a constant's or an annotation's, reported where it is
  // written, and an alias's use with its call for a type, reported at the use (§4.6).
  valuePanicked: {
    code: 5970,
    message: (computing: string, message: string, trace: string) =>
      traced(`The build panicked computing ${computing}: ${message}`, trace),
  },
  valueRefused: {
    code: 5971,
    message: (computing: string, capability: RefusedCapability, trace: string) =>
      traced(
        `Computing ${computing} can't use ${capabilityNames[capability]}: every build must compute the same value.`,
        trace,
      ),
  },
  valueOutOfFuel: {
    code: 5972,
    message: (computing: string, trace: string) =>
      traced(`The build stopped computing ${computing}: ${outOfFuelMessage}`, trace),
  },
  valueUnconvertible: {
    code: 5973,
    message: (what: string) =>
      `A value the build computes can't hold ${what}: it is kept as data, with no instance to live in.`,
  },
  computedOutsideBound: {
    code: 5974,
    message: (use: string, call: string, result: string, bound: string) =>
      `'${use}' is computed by ${call}, which gave ${result}: not ${bound}, the bound the alias states (§4.6).`,
  },
  computedNotSimple: {
    code: 5979,
    message: (use: string, call: string, result: string) =>
      `'${use}' is computed by ${call}, which gave ${result}: a use holds simple data unless a trait of a bound the alias states says otherwise (§4.6).`,
  },
  computedCycle: {
    code: 5975,
    message: (use: string, links: readonly string[]) =>
      `'${use}' is computed through itself: by ${[...links, `'${use}'`].join(', which needs ')} (§4.6).`,
  },
  // `@CompileTime` (§5.5), 5976, 5977 and 5980: what the build could not know where the function
  // is declared, each at the node doing it.
  compileTimeNames: {
    code: 5976,
    message: (
      name: string,
      through: readonly string[],
      named: string,
      holding: string | undefined,
    ) =>
      `'${name}' is @CompileTime and${throughText(through)} names '${named}', ${holding === undefined ? 'an alias computed by a call' : `which holds '${holding}', an alias computed by a call`}: its type would need a function run before this one is known (§5.5).`,
  },
  compileTimeReaches: {
    code: 5977,
    message: (name: string, through: readonly string[], reached: string, why: 'marked' | 'host') =>
      `'${name}' is @CompileTime and${throughText(through)} reaches '${reached}', which no build can use: it is ${neverRun[why]} (§5.5).`,
  },
  compileTimeReads: {
    code: 5980,
    message: (name: string, through: readonly string[], constant: string, type: string) =>
      `'${name}' is @CompileTime and${throughText(through)} reads the constant '${constant}', whose type ${type} holds a function: what it calls isn't known here (§5.5).`,
  },
  valueReachesNeverRun: {
    code: 5981,
    message: (
      computing: string,
      through: readonly string[],
      reached: string,
      why: 'marked' | 'host',
    ) =>
      `Computing ${computing}${throughText(through)} reaches '${reached}', which no build can use: it is ${neverRun[why]} (§5.5).`,
  },
  computingCall: {
    code: 5978,
    message: (found: string) =>
      `An alias is computed by a call of a named function taking type arguments alone and giving a Type; this ${found} (§4.6).`,
  },
} as const;

/** Why no build can use a function or a constant: what its annotation says, or whose it is. */
const neverRun = { marked: 'marked @CompileTime{false}', host: "a host's extern" } as const;

/** The calls leading from a `@CompileTime` function's own text to code at fault, as a message says them. */
function throughText(through: readonly string[]): string {
  return through.length === 0 ? '' : `, through ${through.map((each) => `'${each}'`).join(', ')},`;
}
