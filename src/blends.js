// The four blends. Colours drive the packaging art and the page panels.
export const BLENDS = {
  alba: { name: 'Alba', base: '#e2a03a', deep: '#c17f1d', text: '#2b1c0e', foil: '#7d3f12', roast: 'Light roast', time: 'For the first hour', notes: ['Apricot', 'Raw honey', 'Black tea'], alt: '3,740 m', body: 2, bright: 5, seed: 11,
    line: 'Bright enough to open the curtains for you.', long: 'Alba is picked last and dried first, on the terraces that catch the earliest sun. It keeps the fruit that heat-dried coffee loses: apricot, a little raw honey, and a finish like cold black tea.' },
  cumbre: { name: 'Cumbre', base: '#b5411d', deep: '#8f2f12', text: '#fff3e0', foil: '#f3c79a', roast: 'Dark roast', time: 'For the long haul', notes: ['Cacao nib', 'Burnt sugar', 'Walnut'], alt: '3,900 m', body: 5, bright: 2, seed: 23,
    line: 'The one we drink at the top.', long: 'Cumbre is the blend the drying crew keeps for itself. It spends nine nights on the highest terrace, and comes down tasting of cacao nib, burnt sugar and toasted walnut, with a body that holds its own against milk.' },
  niebla: { name: 'Niebla', base: '#d8cdb8', deep: '#b9ab92', text: '#2b241a', foil: '#a4562a', roast: 'Medium roast', time: 'For slow afternoons', notes: ['Almond milk', 'Pear', 'Toffee'], alt: '3,610 m', body: 3, bright: 3, seed: 37,
    line: 'Soft edges, like the valley at four o’clock.', long: 'Niebla is named for the fog that fills the valley most afternoons. It is the gentlest of the four: almond, baked pear and soft toffee, made for a second cup you do not have to think about.' },
  vela: { name: 'Vela', base: '#27354a', deep: '#182233', text: '#f7ead6', foil: '#e0a45c', roast: 'Medium roast, decaf', time: 'For after dark', notes: ['Fig', 'Clove', 'Dark cherry'], alt: '3,820 m', body: 4, bright: 2, seed: 53,
    line: 'All of the evening, none of the ceiling.', long: 'Vela means candle. We take the caffeine out with spring water from the glacier foot, then dry it like everything else. What stays is fig, clove and dark cherry, and a full night of sleep.' },
};
export const ORDER = ['alba', 'cumbre', 'niebla', 'vela'];
