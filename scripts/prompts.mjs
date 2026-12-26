// Writes docs/image-prompts.md from src/photos.js (order, captions), scripts/prompt-data.mjs (texts) and docs/crops.json (measured by scripts/crops.mjs).
import fs from 'node:fs'; import { PHOTOS, BATCHES, file, num } from '../src/photos.js'; import { STYLE, NOTES, TEXT } from './prompt-data.mjs';
const PX = { '16:9': '3840 x 2160', '4:3': '2400 x 1800', '4:5': '2000 x 2500', '3:4': '2100 x 2800', '1:1': '2000 x 2000', '3:2': '2400 x 1600' };
const crops = JSON.parse(fs.readFileSync('docs/crops.json', 'utf8')), name = (n) => file(n).slice(7), pc = (v) => Math.round(v * 100);
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const range = (b) => { const a = num(b.photos[0][0]), z = a + b.photos.length - 1; return `photos ${a} to ${z}`; };
const info = Object.fromEntries(PHOTOS.map((p) => { const l = crops[p.id]; if (!l) throw new Error('No crop measured for ' + p.id); const kinds = new Set(l.map((x) => x.kind)); return [p.id, { w: pc(Math.min(...l.map((x) => x.keepW))), h: pc(Math.min(...l.map((x) => x.keepH))), text: kinds.has('screen') || kinds.has('banner'), full: kinds.has('screen'), foot: kinds.has('footer'), pill: kinds.has('pill') }]; }));
const nums = (f) => PHOTOS.map((p, i) => (f(p) ? i + 1 : 0)).filter(Boolean), pills = nums((p) => info[p.id].pill), people = nums((p) => TEXT[p.id][3]), full = nums((p) => info[p.id].full), foot = nums((p) => info[p.id].foot);
const keeps = ({ w, h }) => (w > 97 && h > 97 ? 'the whole picture is always shown' : `the tightest crops keep ${[w <= 97 && `the middle ${w}% of the width`, h <= 97 && `the middle ${h}% of the height`].filter(Boolean).join(', and elsewhere ')}`);
const safe = ({ w, h }) => { const a = [w < 50 && `the middle ${w}% of the width`, h < 50 && `the middle ${h}% of the height`].filter(Boolean); return a.length ? `Keep the main subject inside ${a.join(' and ')}, slightly off centre, with only background outside it.` : 'Keep the main subject inside the middle half of the frame, slightly off centre.'; };
const fullW = Math.min(...full.map((n) => info[PHOTOS[n - 1].id].w));
let o = `# Cordelva image prompts

${PHOTOS.length} photo slots, ${PHOTOS.length} files, ${PHOTOS.length} prompts. Every file name starts with its prompt number, then the caption, for example \`${name(3)}\`. Numbers run 1 to ${PHOTOS.length} in batch order, so related photos have neighbouring numbers. Save the pictures in one folder with the number at the start of each name (PNG, JPEG or WebP), then run \`npm run photos -- <folder>\`. It crops, optimizes and places them everywhere that photo is used.

Each prompt is complete on its own: copy the whole block.

## Batches

Generate each batch in one sitting, with the same tool and the same settings, so its photos match.

${BATCHES.map((b, i) => `- **Batch ${i + 1}: ${b.name}** (${range(b)}). ${NOTES[b.key][0]}`).join('\n')}

## How the pictures are cropped

These numbers were measured on the finished site at four screen sizes, from a phone to a large desktop. Every crop is taken from the centre.

- **Full-screen photos** (${list(full)}) lie behind large text. A phone shows only a tall sliver of them, down to the middle ${fullW}% of the width, so the subject has to sit close to the centre line without being on it.
- **Footer photo** (${list(foot)}) fills the bottom of every page behind the wordmark and drifts slowly.
- **Small marquee photos** (${list(pills)}) run between the words of the moving text strips at about 90 pixels wide. They need one bold, simple subject in the middle band and no people.
- **All other photos** are tiles. Each prompt lists its own tightest crop.

## Rules for the edges

- The photo fills the canvas to all four edges, with real scene content in every corner.
- No white or coloured border, frame, mat, rounded corners, drop shadow, letterbox bars or vignette box.
- Never a photo of a printed, framed or on-screen picture.
- No watermark, logo, sparkle or text in any corner. A prompt can't remove a mark that the generator adds itself. If one appears, generate again or switch tool, and don't save that file.

## People

${people.length} of the ${PHOTOS.length} photos (${pc(people.length / PHOTOS.length)}%) include people: ${list(people)}. They are always seen from behind, from far away or cropped at the shoulders. No face is ever visible, and never a blurred one. Every other photo has no people and no hands.
`;
BATCHES.forEach((b, i) => { const [note, light] = NOTES[b.key]; o += `\n# Batch ${i + 1}: ${b.name} (${range(b)})\n\n${note}\n`;
  for (const [id, ratio, alt] of b.photos) { const n = num(id), [shot, comp, own, ppl] = TEXT[id], c = info[id];
    o += `\n## ${n}. ${alt}\n\n- File: \`${name(n)}\`\n- Shape: ${ratio}, ${PX[ratio]} px\n- Crops: ${keeps(c)}${c.text ? '; also used large, with text over it' : ''}${c.foot ? '; also sits behind the footer text' : ''}${c.pill ? '; runs as a small marquee photo' : ''}\n\n\`\`\`text\n${[
      `${shot}.`, `COMPOSITION: ${comp}. Off-axis camera angle, uneven grouping. ${safe(c)}`, c.pill && 'It also appears very small between the words of a moving text strip, so use one bold, simple subject in the middle band.', c.text && 'Leave calm, darker areas in the upper left and along the bottom for large text.', c.foot && 'Keep the sky and the bottom edge calm and dark for text.',
      `LIGHT: ${own || light}`, `STYLE: ${STYLE}`, `PEOPLE: ${ppl ? 'Only as described, doing something natural, no face visible and no blurred face.' : 'No people and no hands.'}`, `EDGE TO EDGE: The photo fills the ${ratio} canvas (${PX[ratio]} px) to all four edges, with scene content in every corner.`,
      `AVOID: mirrored halves, centred subject, matching pairs, tidy rows, one-point straight-on view, catalogue-perfect look, plastic surfaces, faces, readable text, printed packaging, border, frame, mat, rounded corners, drop shadow, letterbox bars, vignette box, watermark, logo, sparkle or text in a corner, photo of a printed or framed picture.`].filter(Boolean).join('\n')}\n\`\`\`\n`; } });
fs.mkdirSync('docs', { recursive: true }); fs.writeFileSync('docs/image-prompts.md', o); console.log('prompts', PHOTOS.length, 'with people', people.length);
