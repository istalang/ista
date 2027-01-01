/**
 * A project's panels as `ista dev` serves them (panels.ts): each bundled sharing the page's
 * modules, one stylesheet over the page's classes and theirs, and a panel bundled again only
 * once a file it read changed.
 */

import { writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { settledFile } from '../../../../test/project.test-kit.ts';
import { panelKey } from '../../../playground/page/local/local-addresses.ts';
import { fixtureProject, pageOutputs, pageScript } from './dev.test-kit.ts';
import { Panels } from './panels.ts';

const outbox = panelKey('mail', 'outbox');
const held = panelKey('mail', 'held');

const importsReact = /from\s*["']react["']/u;
const importsItsOwn = /from\s*["'][^"']*(?:ran-by|scope)/u;
const exportsDefault = /export\s*\{[^}]*\bdefault\b/u;
const throwsOnly = /^throw new Error\(".+"\);\n$/su;
const hiddenRule = /\.hidden\s*\{/gu;

/** The fixture's panels listed, with where each one's file is. */
function fixturePanels() {
  const host = join(fixtureProject(), 'host');
  const panels = new Panels(pageOutputs, [pageScript]);
  const files = { [outbox]: join(host, 'outbox-panel.ts'), [held]: join(host, 'held-panel.ts') };
  for (const [key, file] of Object.entries(files)) {
    panels.listed(key, pathToFileURL(file).href);
  }
  return { panels, files, module: (key: string) => panels.module(key) };
}

describe("a stand-in's panel", () => {
  it('is bundled with what it imports of its own, the modules the page shares left to the page', async () => {
    const { module } = fixturePanels();
    const code = (await module(outbox)) ?? '';
    expect(code).toContain('Leave the next to me');
    // The fixture's own import, bundled; React, shared, an import the page's map answers.
    expect(code).toMatch(importsReact);
    expect(code).toContain('function scoped(');
    expect(code).not.toMatch(importsItsOwn);
    expect(code).not.toContain('require(');
    expect(code).toMatch(exportsDefault);
  });

  it('is none where nobody listed it, or where its address is no file', async () => {
    const { panels } = fixturePanels();
    panels.listed('mail/remote', 'https://example.com/panel.js');
    expect(panels.module('mail/remote')).toBeUndefined();
    expect(panels.module('mail/other')).toBeUndefined();
    expect(await panels.read()).toEqual([]);
  });

  it('that fails to bundle is a module throwing why, which its own place in the page shows', async () => {
    const { module, files } = fixturePanels();
    writeFileSync(files[held] ?? '', 'export default function Held( {\n');
    const code = (await module(held)) ?? '';
    expect(code).toMatch(throwsOnly);
    expect(code).toContain('held-panel.ts');
  });

  // A panel importing a value of a package the page holds, from a module the page does not share,
  // would bundle a second copy of it: the toolchain's whole entry, which reads `process` as it
  // loads in a browser, or a second React.
  it('is refused a value of a module the page does not share, of a package it shares', async () => {
    const { module, files } = fixturePanels();
    settledFile(
      files[held] ?? '',
      'import { jsx } from "react/jsx-runtime";\nexport default () => jsx("p", {});\n',
    );
    const code = (await module(held)) ?? '';
    expect(code).toMatch(throwsOnly);
    expect(code).toContain('react/jsx-runtime');
    expect(code).toContain('import type');
    expect(code).not.toContain('    at ');
  });

  it('takes the types of such a module, which leave nothing in its bundle', async () => {
    const { module, files } = fixturePanels();
    settledFile(
      files[held] ?? '',
      'import type { JSX } from "react/jsx-runtime";\nimport { type ReactNode, createElement } from "react";\nexport default (): JSX.Element | ReactNode => createElement("p");\n',
    );
    expect(await module(held)).not.toMatch(throwsOnly);
  });

  // A changed panel is bundled again and loaded again, and one that throws is loaded again with
  // the next `attempt` (docs/arch/playground-plugins.md). What a failed bundle looked
  // for and didn't find is a file of the panel's too: made, it mends the panel.
  it('that failed for a file it imports and nobody made yet is bundled again once the file is made', async () => {
    const { panels, module, files } = fixturePanels();
    const file = files[outbox] ?? '';
    settledFile(file, 'import { label } from "./label.ts";\nexport default () => label;\n');
    expect(await module(outbox)).toMatch(throwsOnly);
    // Where it looked is read too: nothing moved there, the failed bundle stands as a good one does.
    expect((await panels.read()).map((path) => basename(path))).toContain('label.ts');
    expect(await panels.changed()).toEqual([]);
    writeFileSync(join(file, '..', 'label.ts'), 'export const label = "Made later";\n');
    expect(await panels.changed()).toEqual([outbox]);
    expect(await module(outbox)).toContain('Made later');
  });

  it('that failed for a file it names without its ending is bundled again once one such is made', async () => {
    const { panels, module, files } = fixturePanels();
    const file = files[outbox] ?? '';
    settledFile(file, 'import { label } from "./label";\nexport default () => label;\n');
    expect(await module(outbox)).toMatch(throwsOnly);
    expect(await panels.changed()).toEqual([]);
    writeFileSync(join(file, '..', 'label.tsx'), 'export const label = "Made later";\n');
    expect(await panels.changed()).toEqual([outbox]);
    expect(await module(outbox)).toContain('Made later');
  });

  it('is bundled again once a file it read changed, and it alone', async () => {
    const { panels, module, files } = fixturePanels();
    await module(outbox);
    const heldBefore = await module(held);
    expect(await panels.changed()).toEqual([]);
    const file = files[outbox] ?? '';
    settledFile(file, 'export default () => "Sent mail";\n');
    expect(await panels.changed()).toEqual([outbox]);
    expect(await panels.changed()).toEqual([]);
    expect(await module(outbox)).toContain('Sent mail');
    expect(await module(held)).toBe(heldBefore);
    // The module both import: each bundle read it, so each is bundled again.
    const shared = (await panels.read()).find((read) => read.endsWith('ran-by.ts')) ?? '';
    settledFile(
      file,
      'import { sameRan } from "../../../protocol/ran-by.ts";\nexport default sameRan;\n',
    );
    await module(outbox);
    writeFileSync(shared, 'export const sameRan = () => "edited";\n');
    expect(new Set(await panels.changed())).toEqual(new Set([outbox, held]));
  });
});

describe('the one stylesheet', () => {
  it("holds the page's classes and those of every panel bundled so far, no other's", async () => {
    const { panels, module } = fixturePanels();
    const alone = await panels.stylesheet();
    expect(alone).toContain('.hidden');
    expect(alone).toContain('.sm\\:block');
    expect(alone).not.toContain('.gap-2');
    await module(outbox);
    const withOutbox = await panels.stylesheet();
    expect(withOutbox).toContain('.gap-2');
    expect(withOutbox).toContain('.underline');
    // One sheet: the page's own rules are in it once, and a panel's never outrank them.
    expect(withOutbox.match(hiddenRule)).toHaveLength(1);
    expect(withOutbox.indexOf('.hidden')).toBeLessThan(withOutbox.indexOf('.sm\\:block'));
  });
});
