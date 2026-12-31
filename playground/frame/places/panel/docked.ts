/**
 * What every panel of the page is drawn from, given once by the frame to every place: the view,
 * the frame's own session and the plug-ins' modules it loaded.
 */

import type { View } from '@istalang/ista/playground';
import { createContext, useContext } from 'react';
import type { BaseSession } from '../../../view/base-session.ts';
import type { PanelModules } from './panel-modules.ts';

export interface Docked {
  readonly view: View;
  readonly session: BaseSession;
  readonly modules: PanelModules;
}

export const DockedGiven = createContext<Docked | undefined>(undefined);

export function useDocked(): Docked {
  const docked = useContext(DockedGiven);
  if (docked === undefined) {
    throw new Error('A panel is drawn outside a frame.');
  }
  return docked;
}
