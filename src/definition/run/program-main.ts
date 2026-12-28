/**
 * A program's `main` (§17.1) as whoever runs it as a command needs to know it: `ista run`, and a
 * standalone build run by itself (`ista build --standalone`). The compiler reads it off the
 * declaration (compiler/compile.ts); a Definition keeps `main`'s start, but no word on whether its
 * outcome is a value to show, so it travels beside one.
 */

export interface ProgramMain {
  /** Whether it takes the program's arguments, an `Array<String>`. */
  readonly takesArguments: boolean;
  /** Whether its outcome is a value to show: any but `Unit`'s. */
  readonly givesValue: boolean;
}
