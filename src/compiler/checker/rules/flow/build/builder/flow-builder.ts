/**
 * One flow function under construction (../../../../surface/flow/flow-ir.ts): its values, its
 * blocks and the block code is added to now. The construct tables (../expressions/index.ts,
 * ../statements.ts, …) say what each construct adds, scopes.ts what is released where; this module
 * owns the graph's shape.
 *
 * - Code is added to the current block. Once it has ended (a `return`, an exit, a stop), code built
 *   after it goes in a fresh block nothing jumps to, so it is still built, as code no path reaches.
 * - A name the body declares is one variable per function; any other name a global.
 * - The view the body's facts are read through changes inside a field loop's pass (`inView`):
 *   each pass reads the body as that pass checked it (§11.2).
 */

import type { VariableEntity } from '../../../../../binder/entities/variables.ts';
import type { Expression } from '../../../../../syntax/expressions/index.ts';
import type { Block, Statement } from '../../../../../syntax/statements/index.ts';
import type { SyntaxNode } from '../../../../../syntax/tree/index.ts';
import type { Identifier, Invalid, NodeOf } from '../../../../../syntax/tree/node.ts';
import type { CheckedBody } from '../../../../surface/body/checked-body.ts';
import { entityInBody } from '../../../../surface/body/chosen-names.ts';
import type { DecidedNode } from '../../../../surface/body/decisions.ts';
import type { ConstantForm } from '../../../../surface/declared/constants/constant-form.ts';
import type {
  BlockId,
  BranchTest,
  Computation,
  Exit,
  FlowFunction,
  FlowParameter,
  FlowValue,
  Made,
  Operation,
  ValueId,
} from '../../../../surface/flow/flow-ir.ts';
import { holdsNoValue } from '../../../../types/algebra/questions.ts';
import type { Type } from '../../../../types/type/index.ts';
import { type Constant, constantAlone, givingConstant, trailingConstants } from './constants.ts';
import type { Constructs, FlowInputs, OpenChain } from './flow-inputs.ts';
import { beginIn, builtBlock, type OpenBlock, openBlock, takeBack } from './open-blocks.ts';
import { type MadeSince, Scopes } from './scopes.ts';

/** Where an operation gives its value: a value made already, or a temporary of `type` to make. */
export type Target = { readonly into: ValueId } | { readonly type: Type | undefined };

type TemporaryValue = FlowValue & { readonly kind: 'temporary' };

export class FlowBuilder {
  readonly inputs: FlowInputs;
  readonly root: SyntaxNode;
  /** What the function returns: its body's result; undefined where checking found none. */
  readonly result: Type | undefined;
  readonly parameters: FlowParameter[] = [];
  readonly captures: ValueId[] = [];
  readonly scopes = new Scopes({
    emit: (operation) => this.emit(operation),
    end: (exit) => this.end(exit),
    made: () => this.#values.length,
    madeSince: (first) => this.#madeSince(first),
  });
  readonly #values: FlowValue[] = [];
  /** How many temporaries each site made so far, which tells apart those a role doesn't. */
  readonly #temporaries = new Map<NodeOf<string>, number>();
  readonly #blocks: OpenBlock[] = [];
  readonly #variables = new Map<VariableEntity, ValueId>();
  readonly #globals = new Map<VariableEntity, ValueId>();
  /** The temporaries that read a variable at a name: its value, which they compute nothing of. */
  readonly #reads = new Set<ValueId>();
  readonly #constructs: Constructs;
  #self: ValueId | undefined;
  #body: CheckedBody;
  #current: BlockId;
  /** The optional chain whose links are being built, if any. */
  chain: OpenChain | undefined;

  constructor(
    inputs: FlowInputs,
    root: SyntaxNode,
    constructs: Constructs,
    result: Type | undefined = inputs.body.result,
  ) {
    this.inputs = inputs;
    this.root = root;
    this.result = result;
    this.#constructs = constructs;
    this.#body = inputs.body;
    this.#current = this.newBlock();
  }

  /** `node`'s value, computed in the current block, as it fits where it is used. */
  expression(node: Expression): ValueId {
    return this.#constructs.expression(this, node);
  }

  /** `node`'s value as computed, before any conversion checking fitted it with. */
  unfitted(node: Expression): ValueId {
    return this.#constructs.unfitted(this, node);
  }

  statement(node: Statement | Invalid): void {
    this.#constructs.statement(this, node);
  }

  /** `node`'s statements in a scope of their own, and the value it gives (`Unit` with no tail). */
  block(node: Block): ValueId {
    return this.#constructs.block(this, node);
  }

  /** `node`, the function's own block, whose variables its return releases. */
  functionBlock(node: Block): ValueId {
    return this.#constructs.functionBlock(this, node);
  }

  /** The body's facts, as the pass being built reads them. */
  get body(): CheckedBody {
    return this.#body;
  }

  /** The value checking, or the instantiation read, decided `node` always has; else undefined. */
  decided(node: DecidedNode): boolean | undefined {
    return this.#body.decisionOf(node)?.value;
  }

  /** Runs `build` reading the body as `view`, a field loop's pass, reads it. */
  inView<Result>(view: CheckedBody, build: () => Result): Result {
    const outer = this.#body;
    this.#body = view;
    try {
      return build();
    } finally {
      this.#body = outer;
    }
  }

  /**
   * The value `made` of `parts` at `site`, given in `target`: one constant where its parts are
   * constants (constants.ts), else a `make` of them.
   */
  make(site: NodeOf<string>, made: Made, parts: readonly ValueId[], target: Target): ValueId {
    const given = 'into' in target ? target.into : undefined;
    const type = 'into' in target ? this.valueOf(target.into).type : target.type;
    const constant = this.folded(site, parts, { into: given, items: false }, (constants) =>
      constantAlone(this.inputs.checker, made, type, constants),
    );
    if (constant !== undefined) {
      return constant;
    }
    const into = given ?? this.temporary(site, type);
    this.emit({ op: 'make', site, into, made, parts });
    return into;
  }

  /**
   * The constant `of` makes of the constants `parts` are, given at `site` in `into`, or in a
   * temporary of its type, with what gave the parts taken back; undefined, and nothing changed,
   * where `of` makes none of them, or they are not constants and the last things built, which
   * nothing read or claimed yet and no value follows. Parts that are `items` of a collection are
   * values made of constants, no constants yet (constants.ts).
   */
  folded(
    site: NodeOf<string>,
    parts: readonly ValueId[],
    { into, items }: { readonly into?: ValueId | undefined; readonly items: boolean },
    of: (parts: readonly Constant[]) => Constant | undefined,
  ): ValueId | undefined {
    const block = this.#open(this.#live());
    const built = { operations: block.operations, values: this.#values };
    const { taken, constants } = trailingConstants(this.inputs.checker, built, parts, items);
    const first = this.#values.length - taken.length;
    const constant =
      constants && this.scopes.claimedNoneSince(first, taken) ? of(constants) : undefined;
    if (constant === undefined) {
      return undefined;
    }
    takeBack(block, taken.length);
    for (const { site: made } of this.#values.splice(first) as TemporaryValue[]) {
      this.#temporaries.set(made, (this.#temporaries.get(made) ?? 1) - 1);
    }
    const result = into ?? this.temporary(site, constant.type);
    this.emit(givingConstant(site, result, constant));
    return result;
  }

  /** The flow built: every block ended, the last one returning what reaches it. */
  finished(value: ValueId | undefined): FlowFunction {
    if (this.#open(this.#current).exit === undefined) {
      this.end({ kind: 'return', value, site: this.root });
    }
    return {
      root: this.root,
      parameters: this.parameters,
      captures: this.captures,
      self: this.#self,
      values: this.#values,
      blocks: this.#blocks.map(builtBlock),
    };
  }

  // Values.

  /**
   * A temporary holding the value of `node`, of the type checking recorded for it; a link of an
   * optional chain's, of what its own step gives, which only the chain wraps (§10.4).
   */
  temporaryOf(node: Expression): ValueId {
    return this.temporary(node, this.typeAt(node));
  }

  /** The type of the value `node` computes, as `temporaryOf` holds it. */
  typeAt(node: Expression): Type | undefined {
    return this.#body.chainOf(node)?.carried ?? this.#body.typeOf(node);
  }

  /**
   * A temporary computed at `site`, of `type`, undefined where checking recorded none. `role` tells
   * it apart where `site` makes several (a loop's `step`); a further one with none is told apart by
   * its order among `site`'s, which the flow, built from the checked tree alone, fixes. What it and
   * `emit` record, `folded` takes back: a state either gains is undone there too.
   */
  temporary(site: NodeOf<string>, type: Type | undefined, role?: string): ValueId {
    const made = this.#temporaries.get(site) ?? 0;
    this.#temporaries.set(site, made + 1);
    const told = role ?? (made === 0 ? undefined : String(made));
    return this.#value({
      kind: 'temporary',
      site,
      type,
      ...(told === undefined ? {} : { role: told }),
    });
  }

  /** `computation` of `operands`, computed at `site` into `into`, which it gives. */
  compute(
    into: ValueId,
    site: NodeOf<string>,
    computation: Computation,
    operands: readonly ValueId[] = [],
  ): ValueId {
    this.emit({ op: 'compute', site, into, computation, operands });
    return into;
  }

  /** The value `form`, of `type`, made at `site`: a literal, an offset, `Unit`. */
  constant(site: NodeOf<string>, type: Type | undefined, form: ConstantForm): ValueId {
    return this.compute(this.temporary(site, type), site, { kind: 'constant', form });
  }

  /** The temporaries computed since value `first`, the reads of variables at a name apart. */
  #madeSince(first: number): MadeSince {
    const made = this.#values
      .slice(first)
      .flatMap((value, offset) => (value.kind === 'temporary' ? [first + offset] : []));
    return {
      temporaries: made.filter((value) => !this.#reads.has(value)),
      namedReads: made.filter((value) => this.#reads.has(value)),
    };
  }

  /** The variable a name of the body declares, one value wherever it is named. */
  variable(entity: VariableEntity): ValueId {
    const known = this.#variables.get(entity);
    if (known !== undefined) {
      return known;
    }
    const value = this.#value({
      kind: 'variable',
      entity,
      type: this.#body.declaredTypeOf(entity.name),
      inCell: this.#body.inCell(entity.name),
    });
    this.#variables.set(entity, value);
    return value;
  }

  /**
   * `from`'s value, read at `site` into a temporary of `type`: a copy out of a variable, the
   * variable's value as it stands, which no release ends; or a global's, computed there.
   */
  read(from: ValueId, site: NodeOf<string>, type: Type | undefined): ValueId {
    const into = this.temporary(site, type);
    this.emit({ op: 'copy', site, into, from, fit: undefined });
    if (this.valueOf(from).kind === 'variable') {
      this.#reads.add(into);
    }
    return into;
  }

  /**
   * `value`, given past the end of the scope it is computed in, its own: a variable's moved out of
   * it, so the scope's end can't end it.
   */
  owned(value: ValueId, site: NodeOf<string>): ValueId {
    if (!this.#reads.has(value)) {
      return value;
    }
    const moved = this.temporary(site, this.valueOf(value).type);
    this.emit({ op: 'copy', site, into: moved, from: value, fit: undefined });
    return moved;
  }

  /**
   * What `entity` names: a variable the body declares, or a global, of `type` if one: the type it
   * was declared with, which a read narrowing narrowed gives as its own (../expressions/index.ts).
   */
  named(entity: VariableEntity, type: Type | undefined): ValueId {
    if (this.#variables.has(entity) || this.#body.declaredTypeOf(entity.name) !== undefined) {
      return this.variable(entity);
    }
    const known = this.#globals.get(entity);
    if (known !== undefined) {
      return known;
    }
    const value = this.#value({ kind: 'global', entity, type });
    this.#globals.set(entity, value);
    return value;
  }

  /** A variable of an enclosing function this one captures, in the order captured. */
  captured(entity: VariableEntity, type: Type): ValueId {
    const value = this.#value({
      kind: 'variable',
      entity,
      type,
      inCell: this.#body.inCell(entity.name),
    });
    this.#variables.set(entity, value);
    this.captures.push(value);
    return value;
  }

  /** `name`, the function's own name inside it, as the closure it runs as (§6.4). */
  ownName(name: Identifier, type: Type | undefined): void {
    const entity = this.entityOf(name);
    if (entity !== undefined) {
      const value = this.#value({ kind: 'variable', entity, type, inCell: false });
      this.#variables.set(entity, value);
      this.#self = value;
    }
  }

  valueOf(id: ValueId): FlowValue {
    return this.#values[id] as FlowValue;
  }

  /** The variable `name` declares or names in the body; undefined for any other name. */
  entityOf(name: Identifier): VariableEntity | undefined {
    const entity = entityInBody(this.inputs, name);
    return entity?.kind === 'variable' ? entity : undefined;
  }

  #value(value: FlowValue): ValueId {
    this.#values.push(value);
    return this.#values.length - 1;
  }

  // Blocks.

  emit(operation: Operation): void {
    this.#open(this.#live()).operations.push(operation);
  }

  /** `statement` begins here (flow-ir.ts `FlowBlock.starts`). */
  begins(statement: SyntaxNode): void {
    beginIn(this.#open(this.#live()), statement);
  }

  /** Every operation built so far, block by block. */
  operations(): readonly Operation[] {
    return this.#blocks.flatMap((block) => block.operations);
  }

  newBlock(): BlockId {
    this.#blocks.push(openBlock());
    return this.#blocks.length - 1;
  }

  /** Ends the current block with `exit`; what is built next goes in a block nothing jumps to. */
  end(exit: Exit): void {
    this.#open(this.#live()).exit = exit;
  }

  /** Goes on in `block`, jumping to it from the current one. */
  continueIn(block: BlockId): void {
    this.end({ kind: 'goto', to: block });
    this.#current = block;
  }

  /** Branches from the current block on `test` to `count` new ones, which it gives. */
  branch(test: BranchTest, count = 2): readonly BlockId[] {
    const to = Array.from({ length: count }, () => this.newBlock());
    this.end({ kind: 'branch', test, to });
    return to;
  }

  /**
   * Branches two ways on `test`, where it holds first; where `decided` fixes its value, goes to the
   * path taken alone, the other reached by none.
   */
  decidedBranch(test: BranchTest, decided: boolean | undefined): readonly [BlockId, BlockId] {
    if (decided === undefined) {
      return this.branch(test) as [BlockId, BlockId];
    }
    const to = [this.newBlock(), this.newBlock()] as const;
    this.end({ kind: 'goto', to: decided ? to[0] : to[1] });
    return to;
  }

  /**
   * Stops the route where `value`, in a body read for an instantiation, is of a type holding no
   * value, as a call giving `(Int, Int) & T` with `T = String`, or a parameter of one: it is never
   * there (§4.1), so nothing past it reads a part of it. What `stopsAt` records as checked, decided
   * for the instantiation; as checked, asking would read types checking is still settling.
   */
  stopPastNoValue(value: ValueId): void {
    const { type } = this.valueOf(value);
    const instance = this.#body.substitution.size > 0;
    if (instance && type !== undefined && holdsNoValue(type, this.inputs.checker.typeRules)) {
      this.end({ kind: 'stop' });
    }
  }

  /** Goes on in `block`, which something else jumps to. */
  resumeIn(block: BlockId): void {
    this.#current = block;
  }

  /** The current block, or a new one nothing jumps to where it has ended. */
  #live(): BlockId {
    if (this.#open(this.#current).exit !== undefined) {
      this.#current = this.newBlock();
    }
    return this.#current;
  }

  #open(block: BlockId): OpenBlock {
    return this.#blocks[block] as OpenBlock;
  }
}
