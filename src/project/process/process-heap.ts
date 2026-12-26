/**
 * The heap of this process, as a side program's runner reads it (definition/run/side-programs.ts
 * `ProcessHeap`): the one place naming the engine's readings, for every app that makes a runner
 * (the CLI, the documents' checker). In `project`, the folder of what an app is given on a
 * machine, which they all may import; the runtime stays free of Node built-ins.
 */

import process from 'node:process';
import { getHeapStatistics } from 'node:v8';
import type { ProcessHeap } from '../../definition/run/side-programs.ts';

export const processHeap: ProcessHeap = {
  used: () => process.memoryUsage().heapUsed,
  limit: getHeapStatistics().heap_size_limit,
};
