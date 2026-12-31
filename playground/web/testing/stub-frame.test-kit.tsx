/**
 * A stub of the frame, for the web shell's browser tests: it
 * lists what the view holds and sends a few commands, with nothing of the page kit's, so the shell
 * is tested beside it and not through it. Each list is named, as a test finds it.
 */

import {
  type PanelSession,
  panelKey,
  panelSessionOf,
  type RecordedValue,
  type Viewed,
} from '@istalang/ista/playground';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { LoadPanel, PanelModule } from '../../kit/panel.ts';
import type { WebFrameProps } from '../framed-shell.tsx';

const words = { start: 'Start main', stop: 'Stop', build: 'Build' } as const;

/** What a start or a context returned, in brief: a whole number by its digits, else as JSON. */
function written(value: RecordedValue | undefined): string {
  if (value === undefined) {
    return '';
  }
  return value !== null && typeof value === 'object' && value.kind === 'int'
    ? value.text
    : JSON.stringify(value);
}

/** A panel's module loaded and rendered with its session. */
function StubPanel({
  panel,
  loadPanel,
  session,
}: {
  /** The panel's key. */
  readonly panel: string;
  readonly loadPanel: LoadPanel;
  readonly session: PanelSession;
}) {
  const [loaded, setLoaded] = useState<PanelModule<PanelSession> | string>('loading');
  useEffect(() => {
    loadPanel(panel, 0).then(
      (module) => setLoaded(module as PanelModule<PanelSession>),
      (error: unknown) => setLoaded(String(error)),
    );
  }, [panel, loadPanel]);
  if (typeof loaded === 'string') {
    return <p>{loaded}</p>;
  }
  const Panel = loaded.default;
  return <Panel session={session} />;
}

/** What goes to `line` of the file at `path`. */
function GoTo({
  path,
  line,
  to,
}: {
  readonly path: string;
  readonly line: number;
  readonly to: () => void;
}) {
  return (
    <button type="button" onClick={to}>
      {`Go to ${path}:${line}`}
    </button>
  );
}

/** What the source asks, with its answers. */
function Question({ question }: { readonly question: WebFrameProps['source']['question'] }) {
  return question === undefined ? null : (
    <div aria-label="Question" role="status">
      <p>{question.words}</p>
      {question.actions.map(({ title, press }) => (
        <button key={title} type="button" onClick={press}>
          {title}
        </button>
      ))}
    </div>
  );
}

/** A named list of lines. */
function Lines({ label, lines }: { readonly label: string; readonly lines: readonly string[] }) {
  return (
    <ul aria-label={label}>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/** How the build and the run stand, each in a line. */
function standing({ build, run }: Viewed): { readonly build: string; readonly run: string } {
  const end = run?.end;
  return {
    build:
      build === undefined
        ? 'none'
        : `build ${build.taken?.number ?? 'none'} of ${build.latest}, ${build.texts}`,
    run: [
      run?.life ?? 'none',
      end?.how,
      end !== undefined && 'message' in end ? end.message : undefined,
      run?.busySince === undefined ? undefined : 'busy',
    ]
      .filter((part) => part !== undefined)
      .join(' '),
  };
}

/** The file the editor shows, and whether it is one of the project's own, which alone are edited. */
function Shown({ source: { open, files } }: Pick<WebFrameProps, 'source'>) {
  const { shown } = useSyncExternalStore(open.subscribe, open.get);
  const listed = useSyncExternalStore(files.subscribe, files.get);
  return (
    <output aria-label="Shown">
      {shown === undefined || listed.files.includes(shown) ? shown : `${shown}, read only`}
    </output>
  );
}

/** The code as it is with nothing run: what a line gone to needs of the frame. */
const nothingRun = {
  marks: { byModule: new Map() },
  at: undefined,
  old: false,
  isRead: true,
} as const;

/** What a person presses of the whole: start `main`, stop the run, build the code. */
function Presses({
  view,
  main,
}: Pick<WebFrameProps, 'view'> & { readonly main: string | undefined }) {
  const start = useCallback(() => {
    view.send({ kind: 'start', function: main ?? '', arguments: '[]' });
  }, [view, main]);
  const stop = useCallback(() => {
    view.send({ kind: 'stop' });
  }, [view]);
  const build = useCallback(() => {
    view.send({ kind: 'build' });
  }, [view]);
  return (
    <div className="flex gap-2">
      <button type="button" disabled={main === undefined} onClick={start}>
        {words.start}
      </button>
      <button type="button" onClick={stop}>
        {words.stop}
      </button>
      <button type="button" onClick={build}>
        {words.build}
      </button>
    </div>
  );
}

export function StubFrame({ view, loadPanel, source }: WebFrameProps) {
  const viewed = useSyncExternalStore(view.subscribe, view.get);
  const main = viewed.build?.taken?.main;
  const stands = standing(viewed);
  useEffect(() => source.look(nothingRun));
  return (
    <div className="grid h-screen grid-cols-2 gap-2">
      <section aria-label="Editor" className="h-full min-h-96">
        <Shown source={source} />
        {source.editor}
      </section>
      <div className="flex flex-col gap-2 overflow-auto">
        {source.examples}
        <Question question={source.question} />
        <Presses main={main} view={view} />
        <output aria-label="Build">{stands.build}</output>
        <output aria-label="Run">{stands.run}</output>
        <Lines
          label="Diagnostics"
          lines={(viewed.build?.diagnostics ?? []).map(
            ({ message, at }) => `${at?.line}:${at?.column} ${message}`,
          )}
        />
        <ul aria-label="Files">
          {(viewed.build?.taken?.files ?? []).map(({ path, module }) => (
            <li key={path}>
              <GoTo
                path={path}
                line={2}
                to={() => view.openSource({ module, line: 2, column: 1 })}
              />
            </li>
          ))}
        </ul>
        <Lines
          label="Starts"
          lines={[...viewed.starts.values()].map(
            ({ name, state, returned, error }) =>
              `${name} ${state} ${written(returned)} ${error?.message ?? ''}`,
          )}
        />
        <Lines
          label="Contexts"
          lines={[...viewed.contexts.values()].map(
            ({ name, state, returned }) => `${name} ${state} ${written(returned)}`,
          )}
        />
        <Lines
          label="Calls"
          lines={[...viewed.calls.values()].map(
            ({ call, key, state }) => `${call} ${key} ${state}`,
          )}
        />
        <Lines
          label="Logs"
          lines={viewed.logs.map(({ text, at }, index) => `${index} ${at} ${text}`)}
        />
        <ul aria-label="Stand-ins">
          {[...viewed.standIns.values()].map(({ standIn, panels }) => (
            <li key={standIn}>
              {standIn}
              {panels.map(({ id, title }) => (
                <section key={id} aria-label={title}>
                  <StubPanel
                    panel={panelKey(standIn, id)}
                    loadPanel={loadPanel}
                    session={panelSessionOf(view, standIn, id)}
                  />
                </section>
              ))}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
