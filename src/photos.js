// The 50 photo slots, grouped in generation batches. Numbers come from this order, so moving a line renumbers the files,
// the site and the prompts together. Pages ask for a photo by its id. The prompt texts live in scripts/prompt-data.mjs.
// [id, ratio, caption]; the file name is the number plus the caption.
export const BATCHES = [
  { key: 'open', name: 'The opening, first sun', photos: [
    ['film-still-frost', '1:1', 'Frost on a drying tray'],
    ['kitchen-first-light', '16:9', 'A kitchen in the first light of morning']] },
  { key: 'table', name: 'The dark timber table', photos: [
    ['card-aroma', '4:3', 'Steam lifting off a full cup'],
    ['card-crystals', '4:3', 'Freeze-dried crystals in a wooden scoop'],
    ['card-sachets', '4:3', 'Loose sachets on a linen cloth'],
    ['card-cup', '4:3', 'A second cup, just stirred'],
    ['blend-pour', '4:5', 'One cup, one sachet'],
    ['offer-table', '16:9', 'A long table laid for breakfast']] },
  { key: 'house', name: 'Rooms by a window', photos: [
    ['place-kitchen', '4:5', 'A small city kitchen'],
    ['place-desk', '4:5', 'A desk by the window'],
    ['voice-ilse', '4:5', 'A reader at a kitchen window'],
    ['voice-tomas', '4:5', 'A carpenter at the bench'],
    ['pill-sun', '3:2', 'Sun on plaster'],
    ['pill-cloth', '3:2', 'Checked breakfast cloth']] },
  { key: 'valley', name: 'The mountain and valley by day', photos: [
    ['valley-ridge', '16:9', 'Monte Irel at sunrise'],
    ['mountain-peak', '16:9', 'Monte Irel from the north'],
    ['valley-road', '3:4', 'The road up to Puna Irel'],
    ['mountain-village', '4:5', 'Puna Irel from the bell tower'],
    ['valley-roof', '3:4', 'Tin roofs after rain'],
    ['valley-fog', '4:3', 'Fog filling the lower terraces'],
    ['card-water', '4:3', 'Glacier water running into a stone basin']] },
  { key: 'harvest', name: 'Harvest on the terraces', photos: [
    ['card-slope', '4:3', 'Coffee drying on the high terrace'],
    ['process-pick', '3:2', 'Picking on the lower slope'],
    ['valley-mule', '4:3', 'Morning load on the terrace path'],
    ['valley-cherries', '1:1', 'Ripe cherries in a tin bowl'],
    ['valley-hands', '4:3', 'Green coffee on the sorting table']] },
  { key: 'works', name: 'Inside the works', photos: [
    ['process-brew', '3:2', 'Brewing in the copper still'],
    ['story-press', '4:5', 'The first drying frame'],
    ['gallery-kettle', '4:3', 'The works kettle'],
    ['blends-tasting', '16:9', 'Four cups on the tasting bench'],
    ['gifts-wrap', '16:9', 'Wrapping at the long bench'],
    ['journal-water', '4:3', 'Reading the water'],
    ['journal-cup', '4:3', 'A cup fresh off the wheel'],
    ['pill-beans', '3:2', 'Roasted beans']] },
  { key: 'frost', name: 'Frozen mornings', photos: [
    ['story-sisters', '16:9', 'The Teyve sisters on the first terrace'],
    ['process-dawn', '3:2', 'First sun on the ice'],
    ['story-sack', '4:5', 'The sack that froze'],
    ['pill-ice', '3:2', 'Coffee ice'],
    ['gallery-frost', '3:4', 'Frost on wool'],
    ['voice-renske', '4:5', 'A walk before work']] },
  { key: 'dusk', name: 'Blue hour, lamps coming on', photos: [
    ['process-freeze', '3:2', 'Trays set out at nightfall'],
    ['footer-dusk', '16:9', 'The valley at dusk, lamps coming on'],
    ['visit-house', '16:9', 'The tasting house in Puna Irel'],
    ['place-train', '4:5', 'A night train table']] },
  { key: 'night', name: 'Deep night on the terrace', photos: [
    ['mountain-night', '16:9', 'Stars over the high terrace'],
    ['journal-nights', '16:9', 'Nine nights below zero']] },
  { key: 'guests', name: 'Hut, hotel and doorstep', photos: [
    ['hotel-lobby', '16:9', 'Morning service at a small hotel'],
    ['hotel-tray', '4:5', 'A bedside tray'],
    ['place-hut', '4:5', 'A mountain hut at six in the morning'],
    ['order-door', '4:5', 'A parcel on the step']] },
];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const PHOTOS = BATCHES.flatMap((b) => b.photos.map(([id, ratio, alt]) => ({ id, ratio, alt, slug: slug(alt), batch: b.key })));
export const num = (id) => { const i = PHOTOS.findIndex((p) => p.id === id); if (i < 0) throw new Error(`No photo called ${id}`); return i + 1; };
// Every photo is built in three widths by scripts/photos.mjs: its own full width, and these two.
export const WIDTHS = [640, 240];
export const file = (n, w = 0) => `images/${n}-${PHOTOS[n - 1].slug}${w ? '-' + w : ''}.webp`;
