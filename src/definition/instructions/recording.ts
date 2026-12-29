/**
 * What only a recording build's code holds (docs/arch/definition.md, "Recording"): where the
 * statements of the code a person wrote begin, which no other build says.
 *
 * - **An instruction, not a table of positions:** a statement begins between two instructions of
 *   its entry, a place every pass moving instructions would have to carry a table through; an
 *   instruction is carried as any other.
 * - **Its span is the statement's,** so the line a statement is on is read as any instruction's.
 * - It reads and writes nothing, so no analysis of registers sees it; it is told as it runs, so no
 *   pass may take it for dead code.
 */

import { defineInstruction } from './define-instruction.ts';

/** A statement begins here. */
const statement = defineInstruction('statement', {});

export const recordingInstructions = [statement] as const;
