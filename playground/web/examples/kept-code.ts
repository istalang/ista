/**
 * The code a visitor wrote, kept across a reload: which example was open and its project's files
 * as edited, with the breakpoints in them, under one key of the browser's storage (../../frame/layout/browser-storage.ts).
 */

import type { LeftCode } from '../../editor/breakpoints/project-breakpoints.ts';
import { type KeepingStorage, keep, readKept } from '../../frame/layout/browser-storage.ts';
import { programPath } from '../session/workspace-document.ts';

/** What is kept: the example open, its project as it stood, and where its runs stop. */
export interface KeptCode extends LeftCode {
  readonly example: string;
}

const key = 'ista-playground-code';

const areTexts = (values: readonly unknown[]): boolean =>
  values.every((value) => typeof value === 'string');

/** Whether `value` is breakpoints as a page keeps them; none, as an older page kept, are too. */
function isBreakpoints(value: unknown): boolean {
  if (value === undefined) {
    return true;
  }
  const { at, on } = (value ?? {}) as Record<string, unknown>;
  return (
    typeof on === 'boolean' &&
    Array.isArray(at) &&
    at.every(
      (each: Partial<Record<'module' | 'line' | 'on', unknown>> | null) =>
        typeof each?.module === 'string' &&
        typeof each.line === 'number' &&
        typeof each.on === 'boolean',
    )
  );
}

function isKeptCode(value: unknown): value is KeptCode {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const { example, files, folders, breakpoints } = value as Record<string, unknown>;
  return (
    typeof example === 'string' &&
    files !== null &&
    typeof files === 'object' &&
    areTexts(Object.values(files)) &&
    // The program's own file is there whatever else is: a build is rooted at it.
    Object.hasOwn(files, programPath) &&
    Array.isArray(folders) &&
    areTexts(folders) &&
    isBreakpoints(breakpoints)
  );
}

/** What `storage` keeps; undefined where it keeps nothing readable. */
export const readKeptCode = (storage: KeepingStorage): KeptCode | undefined =>
  readKept(storage, key, isKeptCode);

/** Keeps `code` in `storage`, where it takes it. */
export const keepCode = (storage: KeepingStorage, code: KeptCode): void => keep(storage, key, code);
