/**
 * What keeps one panel's failure its own (docs/arch/playground-plugins.md): a panel that
 * throws is replaced by its error, with a way to load it again, and the program, the frame and
 * every other panel go on.
 *
 * A class, since only a class catches what its children throw while rendering. It holds the
 * error for good: whoever draws it keys it by the panel's attempt, so the next attempt, another
 * module or another try of the same, is drawn by a boundary of its own.
 */

import { Component, type ReactNode } from 'react';
import { Button } from '../../../kit/blocks/buttons/button.tsx';
import { Blocks, ErrorBox } from '../../../kit/blocks/layout.tsx';
import { copyText } from '../../browser/clipboard.ts';
import { thrownWords } from './panel-read.tsx';

interface Props {
  readonly onReload: () => void;
  readonly children: ReactNode;
}

interface State {
  readonly thrown: string | undefined;
}

const RELOAD = 'Reload this panel';
const COPY = 'Copy the error';
const ONLY_THIS = 'Only this panel is affected. Your program and the other panels go on.';

/** A panel's failure, said in its place. */
export function PanelFailure({
  title,
  message,
  onReload,
}: {
  readonly title: string;
  readonly message: string;
  readonly onReload: () => void;
}): ReactNode {
  return (
    <Blocks>
      <ErrorBox message={message} title={title} why={ONLY_THIS}>
        <Button onPress={onReload}>{RELOAD}</Button>
        <Button onPress={() => copyText(message)} tone="ghost">
          {COPY}
        </Button>
      </ErrorBox>
    </Blocks>
  );
}

/** A panel whose own code threw `message`, in its place. */
export function PanelStopped({
  message,
  onReload,
}: {
  readonly message: string;
  readonly onReload: () => void;
}): ReactNode {
  return <PanelFailure message={message} onReload={onReload} title="This panel stopped working" />;
}

// biome-ignore lint/style/useReactFunctionComponents: only a class catches what its children throw while rendering; React has no hook for it.
export class PanelBoundary extends Component<Props, State> {
  override state: State = { thrown: undefined };

  static getDerivedStateFromError(error: unknown): State {
    return { thrown: thrownWords(error) };
  }

  override render(): ReactNode {
    const { thrown } = this.state;
    return thrown === undefined ? (
      this.props.children
    ) : (
      <PanelStopped message={thrown} onReload={this.props.onReload} />
    );
  }
}
