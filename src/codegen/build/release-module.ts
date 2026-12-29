/**
 * A release build's module (built-module.ts), minified by swc. swc is a native addon, which only
 * Node loads, so it is imported here alone: what makes a debug build imports none of it.
 */

import { minifySync } from '@swc/core';
import type { Definition } from '../../definition/tables/index.ts';
import { releaseModuleWith, type Standalone } from './built-module.ts';

/** The module of a release build of `definition`. */
export function releaseModule(definition: Definition, standalone?: Standalone): string {
  return releaseModuleWith(minified, definition, standalone);
}

/** `text`, an ES module's, minified: names mangled and code compressed. */
function minified(text: string): string {
  return minifySync(text, { module: true, compress: true, mangle: true }).code;
}
