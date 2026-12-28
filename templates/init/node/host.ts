// Starts the built program (`npm run build` writes main.mjs) with the functions of externs.ts, as
// your own application would: `npm start`.
import process from 'node:process';
import externs from './externs.ts';
import program from './main.mjs';

const end = await program.start({ externs });
for (const { level, message } of end.logs) {
  console.log(`${level}: ${message}`);
}
if (end.kind !== 'finished') {
  console.error(end);
  process.exitCode = 1;
}
