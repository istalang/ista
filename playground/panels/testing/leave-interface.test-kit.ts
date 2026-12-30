/**
 * The interface of the program the component tests run (leave.test-kit.ts): its starts, its
 * external calls and their types, as a build tells them.
 */

import type { ProgramInterface } from '@istalang/ista/interface';

const string = { kind: 'primitive', name: 'String' } as const;
const none = { kind: 'primitive', name: 'None' } as const;
const leave = { kind: 'named', name: '/pkg/main.Leave', arguments: [] } as const;
const result = { kind: 'named', name: '/std/prelude.Result', arguments: [string, string] } as const;

const leaveRef = { $ref: '#/$defs/~1pkg~1main.Leave' };
const resultRef = { $ref: '#/$defs/~1std~1prelude.Result<String, String>' };

const types = {
  '/pkg/main.Leave': {
    type: 'object',
    properties: { days: { type: 'integer' }, reason: { type: 'string' } },
    required: ['days', 'reason'],
  },
  '/std/prelude.Result<String, String>': {
    typeArguments: [{ type: 'string' }, { type: 'string' }],
    oneOf: [
      {
        type: 'object',
        properties: { _type: { const: 'Ok' }, value: { type: 'string' } },
        required: ['_type', 'value'],
      },
      {
        type: 'object',
        properties: { _type: { const: 'Err' }, error: { type: 'string' } },
        required: ['_type', 'error'],
      },
    ],
  },
};

export const keys = {
  main: '/pkg/main.main()',
  requestLeave: '/pkg/main.requestLeave(/pkg/main.Leave, String)',
  approve: '/pkg/hr.approve(/pkg/main.Leave)',
  send: '/pkg/mail.send(String, String)',
} as const;

export const leaveInterface: ProgramInterface = {
  program: 'leave',
  packages: { '/pkg': { name: 'leave-desk', version: '1.0.0', links: {} } },
  types: { read: types, write: types },
  starts: [
    {
      key: keys.main,
      mark: null,
      async: true,
      module: '/pkg/main',
      name: 'main',
      parameters: [],
      result: { type: none, schema: { type: 'null' } },
      location: '/pkg/main:20:1',
    },
    {
      key: keys.requestLeave,
      mark: null,
      async: true,
      module: '/pkg/main',
      name: 'requestLeave',
      parameters: [
        { name: 'leave', type: leave, schema: leaveRef },
        { name: 'by', type: string, schema: { type: 'string' } },
      ],
      result: { type: string, schema: { type: 'string' } },
      location: '/pkg/main:10:1',
    },
  ],
  externs: [
    {
      key: keys.approve,
      kind: 'fn',
      mark: null,
      async: true,
      module: '/pkg/hr',
      parameters: [{ name: 'leave', type: leave, schema: leaveRef }],
      result: { type: result, schema: resultRef },
      annotations: [],
      location: '/pkg/hr:3:1',
    },
    {
      key: keys.send,
      kind: 'fn',
      mark: null,
      async: true,
      module: '/pkg/mail',
      parameters: [
        { name: 'to', type: string, schema: { type: 'string' } },
        { name: 'text', type: string, schema: { type: 'string' } },
      ],
      result: { type: none, schema: { type: 'null' } },
      annotations: [],
      location: '/pkg/mail:3:1',
    },
  ],
  constants: {},
  annotations: {},
};
