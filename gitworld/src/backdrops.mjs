// Painted backdrops: a few themes draw a picture behind the city instead of
// a plain sky. The pictures live in gitworld/art/ (made by art/paint.py) and
// are embedded in the SVG as base64, because a README image can't load
// anything from outside itself. Same file in, same bytes out, so the city's
// file only changes when the city does.
//
// In a browser (city.html) there are no files to read, so the page fetches
// the picture first and hands it over with setBackdrop.
const { readFileSync } = typeof process === 'object' && process.versions?.node ? await import('node:fs') : {};

const cache = new Map();
export const setBackdrop = (name, dataUri) => cache.set(name, dataUri);
export const hasBackdrop = (name) => cache.has(name);
export function backdrop(name) {
  if (!cache.has(name)) cache.set(name, 'data:image/jpeg;base64,' + readFileSync(new URL(`../art/${name}.jpg`, import.meta.url)).toString('base64'));
  return cache.get(name);
}
