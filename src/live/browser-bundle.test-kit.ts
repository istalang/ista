/**
 * What a browser bundle of some of the toolchain's modules reaches, bundled by the build's bundler
 * for the browser: the Node built-ins a page would have to shim, and the modules it holds.
 *
 * Every import of a built-in the bundler can't resolve to a browser file is one a host must shim.
 * One resolving to an npm package of the built-in's own name is such a shim, installed (the
 * examples package installs `buffer` and `util`, which its workspace hoists), so it counts too.
 * `shimmedBuiltins` is `browserShims`' list (browser-shims.ts), exactly what avsc, the Definition's encoding (definition/formats/avro/),
 * requires and its own package doesn't map for a browser: `buffer`, whose Buffers it reads and
 * writes, and `util`, whose `inherits` builds its types.
 */

import { builtinModules } from 'node:module';
import { Rolldown } from 'tsdown';
import { istaTextPlugin } from '../../scripts/ista-text-plugin.ts';
import { compareOrdered } from '../foundation/language/values/order.ts';
import { browserShims } from './browser-shims.ts';

const nodeScheme = /^node:/u;

/** The Node built-ins every browser bundle of the toolchain needs shimmed: avsc's (banner). */
export const shimmedBuiltins: readonly string[] = Object.keys(browserShims.alias);

/** What a browser bundle of `entry` reaches. */
interface Bundled {
  /** The Node built-ins its modules import and nothing resolves. */
  readonly nodeBuiltins: readonly string[];
  /** The files of the bundle's modules. */
  readonly modules: readonly string[];
}

/** Whether `id`, what the built-in `name` resolved to, is an npm package standing in for it. */
const isShim = (id: string, name: string) => id.includes(`/node_modules/${name}/`);

/** Bundles `entries` for a browser; what they reach. */
export async function bundledForBrowser(entries: string | readonly string[]): Promise<Bundled> {
  const reached = new Set<string>();
  const bundle = await Rolldown.rolldown({
    input: typeof entries === 'string' ? entries : [...entries],
    platform: 'browser',
    logLevel: 'silent',
    plugins: [
      istaTextPlugin(),
      {
        name: 'node-builtins-reached',
        async resolveId(source, importer) {
          const name = source.replace(nodeScheme, '');
          if (!builtinModules.includes(name)) {
            return null;
          }
          const resolved = await this.resolve(source, importer, { skipSelf: true });
          if (resolved !== null && !resolved.external && !isShim(resolved.id, name)) {
            return resolved;
          }
          reached.add(name);
          return { id: source, external: true };
        },
      },
    ],
  });
  // The bundler resolves imports as it generates the bundle.
  const { output } = await bundle.generate({ format: 'esm' });
  await bundle.close();
  return {
    nodeBuiltins: [...reached].toSorted(compareOrdered),
    modules: output.flatMap((chunk) => (chunk.type === 'chunk' ? chunk.moduleIds : [])),
  };
}
