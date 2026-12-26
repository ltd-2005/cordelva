import { DRAW } from './draw.js'; import { pageTextures } from './page.js';
onmessage = async ({ data: k }) => {
  try {
    if (k === 'page') { await pageTextures((name, blob, tail) => postMessage({ k, name, blob, tail })); postMessage({ k, done: true }); return; }
    const out = [].concat(DRAW[k]()).map((c) => c.transferToImageBitmap()); postMessage({ k, out }, out);
  } catch (e) { postMessage({ k, fail: String(e) }); }
};
