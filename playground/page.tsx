/**
 * The page, before its frame is built: what the workspace's build, component tests and browser
 * tests have to stand on. The frame replaces its content.
 */

const title = 'Ista playground';

/** The page's content. */
export function Page() {
  return (
    <main className="p-4">
      <h1 className="font-semibold">{title}</h1>
    </main>
  );
}
