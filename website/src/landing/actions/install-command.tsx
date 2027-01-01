/** The install command, and the button that copies it. */

import { useState } from 'preact/hooks';
import { site } from '../../site.ts';

const shownFor = 1600;

export function InstallCommand() {
  const [isCopied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(site.install);
    setCopied(true);
    setTimeout(() => setCopied(false), shownFor);
  };
  return (
    <div class="install">
      <span>
        <span class="install-prompt" aria-hidden="true">
          $
        </span>
        {site.install}
      </span>
      <button type="button" class="install-copy" aria-live="polite" onClick={copy}>
        {isCopied ? 'copied' : 'copy'}
      </button>
    </div>
  );
}
