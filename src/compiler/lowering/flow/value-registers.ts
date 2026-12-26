/**
 * The registers a flow's values are in while its code is written (writer.ts), asked both ways: the
 * register of a value, and whether a register is some value's.
 *
 * A value is given a register more than once, as each pass of a field loop gives its temporaries
 * theirs (§11.2), and several values may be in one, a variable's read at a name with the variable;
 * so the registers are counted by how many values are in each, as the values are given them.
 * Looking a register up among every value's instead, as was done, made writing a function
 * quadratic in its values.
 */

import type { Register } from '../../../definition/operands.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import type { ValueId } from '../../checker/surface/flow/flow-ir.ts';

export class ValueRegisters {
  readonly #registers = new Map<ValueId, Register>();
  /** How many values are in each register some value is in. */
  readonly #valuesIn = new Map<Register, number>();

  /** Each value's register, as last given. */
  get byValue(): ReadonlyMap<ValueId, Register> {
    return this.#registers;
  }

  /** The register `value` is in; undefined before it is given one. */
  of(value: ValueId): Register | undefined {
    return this.#registers.get(value);
  }

  /** Whether some value is in `register`. */
  holdsValue(register: Register): boolean {
    return this.#valuesIn.has(register);
  }

  /** Makes `register` the one `value` is in, and no more the one it was in before. */
  give(value: ValueId, register: Register): void {
    const before = this.#registers.get(value);
    if (before !== undefined) {
      const left = (this.#valuesIn.get(before) ?? unreachable('A register given is counted.')) - 1;
      if (left === 0) {
        this.#valuesIn.delete(before);
      } else {
        this.#valuesIn.set(before, left);
      }
    }
    this.#registers.set(value, register);
    this.#valuesIn.set(register, (this.#valuesIn.get(register) ?? 0) + 1);
  }
}
