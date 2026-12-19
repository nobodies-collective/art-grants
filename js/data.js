import { LIST_URL } from './constants.js';

export async function fetchList() {
  // Earlier versions of this page kept the whole proposals sheet in the browser.
  try {
    localStorage.removeItem('art-grants-csv');
    localStorage.removeItem('art-grants-csv-ts');
  } catch { /* storage is off */ }
  const response = await fetch(LIST_URL);
  if (!response.ok) throw new Error('The proposals could not be loaded. Try again in a minute.');
  return response.json();
}

export function toProposal(artwork) {
  return { ...artwork, uniqueKey: artwork.id, titleLower: artwork.title.toLowerCase() };
}

// A proposal without a picture gets a plain colour, the same one every time.
export function plainColour(title) {
  const palette = ['d4c4a8', 'c9b99a', 'bfae8e', 'd1c0a5', 'c4b193', 'cfc0aa', 'b8a88f', 'c7b89e'];
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = title.charCodeAt(i) + ((hash << 5) - hash);
  return `#${palette[Math.abs(hash) % palette.length]}`;
}
