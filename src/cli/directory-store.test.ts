import { describe, expect, it } from 'vitest';
import { tempProject } from '../project/project.test-kit.ts';
import { storeRemovingOne } from '../runtime/store.test-kit.ts';
import { directoryStore } from './directory-store.ts';

describe('a store in a directory', () => {
  it('drops a removed instance and keeps the rest', () => {
    const directory = tempProject();
    expect(storeRemovingOne(directoryStore(directory))).toEqual({
      kept: ['b'],
      removed: undefined,
    });
  });
});
