/**
 * How a client names a std module's document and asks the server its text
 * (`@istalang/ista/language-client`, an entry by itself): the request's name and the test of a
 * document's address, stated once for the server, its VS Code client (client-protocol.ts builds
 * the typed request on it) and a page's editor.
 *
 * It imports nothing but the scheme, so a page's bundle takes these few lines, where the
 * server's entry would bring the compiler into the page.
 */

import { stdScheme } from '../../foundation/language/well-known/std-paths.ts';

/** The request for a std module's text, by its document's URI; answered with the text, or null. */
export const stdSourceMethod = 'ista/source';

/** How a std module's document is addressed: `std:time.ista`. */
export const stdProtocol = `${stdScheme}:`;

/** Whether `uri` is the address of a std module's document. */
export const isStdDocument = (uri: string): boolean => uri.startsWith(stdProtocol);
