/**
 * A program whose constants call functions, checked with an evaluator a test gives
 * (constant-evaluator.ts): each call it is asked for is recorded, the closed instance by its
 * function's name and its type arguments' text, so a test asserts what checking asked of it. The
 * checker is asked itself, never through compile.ts, which checks a program on its own runner's
 * evaluator alone.
 */

import { codesIn } from '../../../../../foundation/diagnostics/diagnostic.test-kit.ts';
import type { ConstantData } from '../../../../../foundation/language/values/constant-data.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { programModule } from '../../../../program/modules.ts';
import { idOf } from '../../../../program/program.test-kit.ts';
import { topLevelConstant } from '../../../../syntax/statements/top-level-constants.ts';
import type { Checker } from '../../../check.ts';
import type { FunctionInstance } from '../../../surface/calls/witness-closing/index.ts';
import { dataOf } from '../../../surface/declared/constants/constant-data.ts';
import type {
  ConstantEvaluation,
  ConstantEvaluatorOf,
} from '../../../surface/declared/constants/constant-evaluator.ts';
import type { ConstantForm } from '../../../surface/declared/constants/constant-form.ts';
import { typeText } from '../../../types/text/type-text.ts';
import { checkProgram } from '../../../wiring/program/program-checking.ts';

/** A call an evaluator was asked for: its function's name, type arguments and argument forms. */
interface AskedCall {
  readonly name: string;
  readonly typeArguments: readonly string[];
  readonly args: readonly ConstantForm[];
}

/** What an evaluator a test gives answers, for a call it is asked, with the program's checker. */
export type Answer = (
  asked: AskedCall,
  instance: FunctionInstance,
  checker: Checker,
) => ConstantEvaluation;

/** `main`'s program checked with an evaluator answering `answer`: diagnostics, calls asked, values. */
export function checkedWithEvaluator(main: string, answer: Answer) {
  const checked = stdProgramOf({ 'main.ista': main });
  const asked: AskedCall[] = [];
  const evaluatorOf: ConstantEvaluatorOf = (asking) => ({
    evaluate: (instance, args) => {
      const call = {
        name: instance.declaration.name.text,
        typeArguments: instance.typeArguments.map(typeText),
        args,
      };
      asked.push(call);
      return answer(call, instance, asking);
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
