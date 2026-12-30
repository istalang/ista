/**
 * The code a visitor wrote, kept across a reload: which example was open and its project's files
 * as edited, under one key of the browser's storage (../../frame/layout/browser-storage.ts).
 */

import { type KeepingStorage, keep, readKept } from '../../frame/layout/browser-storage.ts';
import type { ProjectHeld } from '../editor/project-documents.ts';
import { programPath } from '../session/workspace-document.ts';

/** What is kept: the example open, and its project as it stood. */
export interface KeptCode extends ProjectHeld {
  readonly example: string;
}

const key = 'ista-playground-code';

const areTexts = (values: readonly unknown[]): boolean =>
  values.every((value) => typeof value === 'string');

function isKeptCode(value: unknown): value is KeptCode {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const { example, files, folders } = value as Record<string, unknown>;
  return (
    typeof example === 'string' &&
    files !== null &&
    typeof files === 'object' &&
    areTexts(Object.values(files)) &&
    // The program's own file is there whatever else is: a build is rooted at it.
    Object.hasOwn(files, programPath) &&
    Array.isArray(folders) &&
    areTexts(folders)
  );
}

/** What `storage` keeps; undefined where it keeps nothing readable. */
export const readKeptCode = (storage: KeepingStorage): KeptCode | undefined =>
  readKept(storage, key, isKeptCode);

/** Keeps `code` in `storage`, where it takes it. */
export const keepCode = (storage: KeepingStorage, code: KeptCode): void => keep(storage, key, code);
