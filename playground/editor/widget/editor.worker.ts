/**
 * Monaco's own worker (its text model's helpers: diffs, links, word lists), an entry of its own:
 * a bundler copies a worker named by an address unbundled, where it fails to load, so the editor
 * names this module instead (ista-editor.ts), and its bundle holds Monaco's worker whole.
 */

import 'monaco-editor/editor/editor.worker.js';
