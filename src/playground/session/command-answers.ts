/** How a session words a command's answer (protocol/page-commands.ts `Answered`), in one place. */

export const done = <Result>(result: Result) => ({ kind: 'done', result }) as const;

export const refused = (why: string) => ({ kind: 'refused', why }) as const;
