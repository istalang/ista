/**
 * Wires the grammar categories into the parsing context (../parser.ts). This is the one module that
 * knows every category, so the categories themselves never import one another.
 */

import { lineMapOf } from '../../../foundation/text/line-map.ts';
import type { SourceText } from '../../../foundation/text/source-text.ts';
import type { ScanResult, Token } from '../../syntax/tokens/index.ts';
import { pairBrackets } from '../../syntax/tokens/lexical/brackets.ts';
import { Cursor } from '../cursor/index.ts';
import { type Grammar, Parser } from '../parser.ts';
import { parseTopLevelDeclaration } from './declarations/declaration.ts';
import { parseItemFunction } from './declarations/functions.ts';
import {
  continueExpression,
  lineStartRole,
  parseExpression,
  startsExpression,
} from './expressions/expression.ts';
import { parseValue } from './expressions/literals/indented-values.ts';
import { parseCommittedTypeApplication, parseNameTypeArguments } from './expressions/postfix.ts';
import { nested } from './nesting.ts';
import { parseParameterType } from './parts/types/parameter-types.ts';
import { parseParameterPattern, parsePattern } from './patterns.ts';
import { parseStatement } from './statements/statement.ts';
import { parseType, parseTypeArguments } from './types.ts';

/** Every entry that can recurse descends one level of nesting first (nesting.ts). */
const grammar: Grammar = {
  expression: (parser, minLevel) => nested(parser, () => parseExpression(parser, minLevel)),
  continueExpression,
  startsExpression,
  lineStartRole,
  value: (parser, opener) => nested(parser, () => parseValue(parser, opener)),
  type: (parser, minLevel) => nested(parser, () => parseType(parser, minLevel)),
  parameterType: (parser) => nested(parser, () => parseParameterType(parser)),
  typeArguments: parseTypeArguments,
  nameTypeArguments: parseNameTypeArguments,
  // Its type arguments and literal body nest through the entries that parse them.
  typeApplication: parseCommittedTypeApplication,
  pattern: (parser) => nested(parser, () => parsePattern(parser)),
  parameterPattern: (parser) => nested(parser, () => parseParameterPattern(parser)),
  statement: (parser) => nested(parser, () => parseStatement(parser)),
  topLevelDeclaration: parseTopLevelDeclaration,
  functionDeclaration: parseItemFunction,
};

/** A parser positioned at the first token of a scanned source. */
export function createParser(source: SourceText, { tokens }: Pick<ScanResult, 'tokens'>): Parser {
  const columnOf = (token: Token) => lineMapOf(source).positionAt(token.span.start).column;
  const indentation = { columnOf, unclosedEnds: pairBrackets(tokens, columnOf).unclosedEnds };
  return new Parser(source, new Cursor(tokens, undefined, indentation), grammar);
}
