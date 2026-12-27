/**
 * A program whose constants call functions, checked with an evaluator a test gives
 * (constant-evaluator.ts): each value it is asked for is recorded, by its constant's names, so a
 * test asserts what checking asked of it. The
 * checker is asked itself, never through compile.ts, which checks a program on its own runner's
 * evaluator alone.
 */

import { codesIn } from '../../../../../foundation/diagnostics/diagnostic.test-kit.ts';
import type { ConstantData } from '../../../../../foundation/language/values/constant-data.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { programModule } from '../../../../program/modules.ts';
import { idOf } from '../../../../program/program.test-kit.ts';
import { targetNames } from '../../../../syntax/patterns/readings.ts';
import { topLevelConstant } from '../../../../syntax/statements/top-level-constants.ts';
import type { Checker } from '../../../check.ts';
import { dataOf } from '../../../surface/declared/constants/constant-data.ts';
import type {
  ConstantEvaluation,
  ConstantEvaluatorOf,
} from '../../../surface/declared/constants/constant-evaluator.ts';
import type { ConstantForm } from '../../../surface/declared/constants/constant-form.ts';
import { checkProgram } from '../../../wiring/program/program-checking.ts';

/** What an evaluator a test gives answers, asked for the value of the constant `name`. */
export type Answer = (name: string, checker: Checker) => ConstantEvaluation;

/** `main`'s program checked with an evaluator answering `answer`: diagnostics, values asked, values. */
export function checkedWithEvaluator(main: string, answer: Answer) {
  const checked = stdProgramOf({ 'main.ista': main });
  const asked: string[] = [];
  const evaluatorOf: ConstantEvaluatorOf = (asking) => ({
    evaluate: ({ owner }) => {
      const name =
        owner.kind === 'constant'
          ? owner.declaration.targets
              .flatMap(targetNames)
              .map(({ text }) => text)
              .join(', ')
          : '@';
      asked.push(name);
      return answer(name, asking);
    },
  });
  const checker = checkProgram(checked, { evaluatorOf });
  const module = idOf('main.ista');
  const diagnostics = checker.diagnosticsOf(module);
  return {
    codes: codesIn(diagnostics),
    messages: diagnostics.map(({ message }) => message),
    asked,
    /** The value of `main`'s constant `name`, as tools read it; undefined where it has none. */
    constantValue: (name: string): ConstantData | undefined => {
      const declared = topLevelConstant(programModule(checked, module).tree, name);
      const form = declared && checker.constantNamed(module, declared.name)?.form;
      return form === undefined ? undefined : dataOf(form, checker);
    },
  };
}

/** An Int's form. */
export function intForm(value: number): ConstantForm {
  return { kind: 'primitive', value: BigInt(value) };
}

/** An Int's data, as tools read it. */
export function intData(value: number): ConstantData {
  return { kind: 'primitive', value: BigInt(value) };
}
