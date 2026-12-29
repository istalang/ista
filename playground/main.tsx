/**
 * The page's entry: mounts it where `index.html` gives it a place. Apart from the page itself, so a
 * test renders the page without a document that mounts it too.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Page } from './page.tsx';
import './page.css';

const place = document.querySelector('#page');
if (place === null) {
  throw new Error('index.html has no #page to mount the page in');
}
createRoot(place).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
