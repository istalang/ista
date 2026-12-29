/**
 * Monaco's own worker (its text model's helpers: diffs, links, word lists), an entry of its own:
 * a bundler copies a worker named by an address unbundled, where it fails to load, so the editor
 * names this module instead (ista-editor.ts), and its bundle holds Monaco's worker whole
 * (research/spike-3-monaco-language-server.md §6).
 */

import 'monaco-editor/editor/editor.worker.js';
