/* Voxel Editor element library: 600+ procedurally defined blocks.
   Each element: { id, name, cat, hex, kind }  kind -> material family used by the renderer. */
(function (global) {
  'use strict';

  var HUE_NAMES = ['Red','Vermilion','Orange','Amber','Yellow','Chartreuse','Lime','Green','Emerald','Jade','Mint','Teal','Cyan','Sky','Azure','Cobalt','Blue','Indigo','Violet','Purple','Magenta','Fuchsia','Pink','Rose'];

  function hsl(h, s, l) {
    s /= 100; l /= 100;
    var k = function (n) { return (n + h / 30) % 12; };
    var a = s * Math.min(l, 1 - l);
    var f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    var to = function (x) { return ('0' + Math.round(x * 255).toString(16)).slice(-2); };
    return '#' + to(f(0)) + to(f(8)) + to(f(4));
  }

  var list = [];
  var CATS = [];
  function cat(name) { if (CATS.indexOf(name) < 0) CATS.push(name); }
  function add(name, c, hex, kind) {
    cat(c);
    list.push({ id: list.length, name: name, cat: c, hex: hex, kind: kind || 'solid' });
  }

  /* Solid tones: 24 hues x 10 tones */
  var TONES = [['Ink', 90, 16], ['Deep', 80, 27], ['Dark', 75, 37], ['Rich', 72, 47], ['Pure', 85, 55],
               ['Bright', 95, 62], ['Soft', 85, 72], ['Light', 80, 80], ['Pale', 70, 88], ['Mist', 60, 94]];
  HUE_NAMES.forEach(function (hn, i) {
    TONES.forEach(function (t) { add(t[0] + ' ' + hn, 'Solid', hsl(i * 15, t[1], t[2]), 'solid'); });
  });

  /* Pastel */
  HUE_NAMES.forEach(function (hn, i) {
    add('Chalk ' + hn, 'Pastel', hsl(i * 15, 70, 83), 'solid');
    add('Cream ' + hn, 'Pastel', hsl(i * 15, 55, 76), 'solid');
  });

  /* Neon glow, glass, metal, candy, matte */
  HUE_NAMES.forEach(function (hn, i) { add('Neon ' + hn, 'Neon', hsl(i * 15, 100, 58), 'glow'); });
  HUE_NAMES.forEach(function (hn, i) { add('Glass ' + hn, 'Glass', hsl(i * 15, 80, 62), 'glass'); });
  HUE_NAMES.forEach(function (hn, i) { add('Metal ' + hn, 'Metal', hsl(i * 15, 32, 56), 'metal'); });
  HUE_NAMES.forEach(function (hn, i) { add('Candy ' + hn, 'Candy', hsl(i * 15, 92, 68), 'candy'); });
  HUE_NAMES.forEach(function (hn, i) { add('Matte ' + hn, 'Matte', hsl(i * 15, 24, 28), 'matte'); });

  /* Grays */
  for (var g = 0; g < 16; g++) {
    var gl = 4 + g * (94 / 15);
    add('Gray ' + (g + 1), 'Grays', hsl(220, 6, gl), 'solid');
  }

  /* Patterns: 6 patterns x 16 colors */
  var PCOL = [['Ruby','#d6334a'],['Orange','#f57c2b'],['Gold','#f2b705'],['Lime','#8cc63f'],['Forest','#2f8f4e'],['Aqua','#19b5a5'],
              ['Sky','#3fa9f5'],['Navy','#2745b5'],['Violet','#7b4dff'],['Plum','#a02ca0'],['Pink','#ff6fa8'],['Cocoa','#7a4a2b'],
              ['Sand','#d9c18a'],['Ash','#8d939e'],['Snow','#f2f4f8'],['Coal','#2b2e36']];
  [['Brick','pat_brick'],['Checker','pat_checker'],['Stripe','pat_stripe'],['Dots','pat_dots'],['Grid','pat_grid'],['Weave','pat_weave']].forEach(function (p) {
    PCOL.forEach(function (c) { add(p[0] + ' ' + c[0], 'Patterns', c[1], p[1]); });
  });

  /* Natural and material blocks (noisy texture) */
  [['Grass','#5aa13a'],['Meadow','#79b84a'],['Moss','#4c7a34'],['Leaf','#3f8f3a'],['Pine','#25562f'],['Jungle','#1f6b3d'],
   ['Dirt','#7a5230'],['Mud','#5b3f27'],['Clay','#b0714a'],['Terracotta','#c4623a'],['Brick Red','#a1432f'],['Sand','#e0cc8f'],
   ['Desert','#d9ae6a'],['Dune','#c99b5d'],['Sandstone','#cfa97a'],['Snow','#f4f7fb'],['Ice','#bfe6f5'],['Frost','#dbeef7'],
   ['Glacier','#8fd0e8'],['Stone','#8a8d93'],['Granite','#6f7178'],['Slate','#4f5663'],['Basalt','#3a3d45'],['Cobble','#9a9a94'],
   ['Gravel','#a7a39c'],['Coal','#24262b'],['Obsidian','#1a1426'],['Oak Wood','#a67c4a'],['Birch','#dccaa4'],['Spruce','#6b4a2e'],
   ['Mahogany','#6e2f22'],['Cherry Wood','#9a4b36'],['Walnut','#563a28'],['Bamboo','#c4c27a'],['Cork','#b98e5c'],['Plank Light','#c9a36b'],
   ['Plank Dark','#7c5636'],['Bark','#4a3626'],['Gold','#f0c23b'],['Silver','#c5cad3'],['Copper','#c8714a'],['Bronze','#a87a3a'],
   ['Iron','#8c8f96'],['Steel','#aab3bf'],['Brass','#c9a43c'],['Rust','#9a4d2a'],['Lava','#ff5a1f'],['Magma','#d93a14'],
   ['Ember','#ff8a3d'],['Ash Gray','#9b9794'],['Water','#3b8fe0'],['Deep Water','#1f4fa8'],['Lagoon','#27b5c9'],['Coral','#ff7a6b'],
   ['Seashell','#f5dccd'],['Cotton','#f7f3ec'],['Wool','#e8dfd0'],['Charcoal','#33363d'],['Marble','#e9e9ee'],['Quartz','#f0d9e4'],
   ['Amethyst','#9b6bd6'],['Ruby Gem','#c2183f'],['Emerald Gem','#14a85a'],['Sapphire','#1c4fd0'],['Topaz','#f2a516'],['Jade Gem','#4fc79a']
  ].forEach(function (n) { add(n[0], 'Natural', n[1], 'noise'); });

  /* Skin tones and retro palette */
  ['#ffe0c9','#f9cfae','#f0b98e','#dfa076','#c98a5f','#b07448','#98603a','#7f4d2c','#683c22','#52301c','#3d2314','#2b180e']
    .forEach(function (h, i) { add('Skin ' + (i + 1), 'Skin', h, 'solid'); });
  ['#000000','#fcfcfc','#f8f8f8','#bcbcbc','#7c7c7c','#a4e4fc','#3cbcfc','#0078f8','#0000fc','#b8b8f8','#6888fc','#0058f8',
   '#d8b8f8','#9878f8','#6844fc','#f8b8f8'].forEach(function (h, i) { add('Retro ' + (i + 1), 'Retro', h, 'solid'); });

  var UNIT = list.length;
  var custom = [];

  global.VoxelElements = {
    list: list,
    cats: CATS,
    byId: function (id) { return id >= 10000 ? custom[id - 10000] : list[id]; },
    count: function () { return list.length + custom.length; },
    custom: custom,
    addCustom: function (hex) {
      hex = String(hex).toLowerCase();
      for (var i = 0; i < custom.length; i++) if (custom[i].hex === hex) return custom[i];
      var el = { id: 10000 + custom.length, name: 'Custom ' + hex.toUpperCase(), cat: 'Custom', hex: hex, kind: 'solid' };
      custom.push(el);
      return el;
    },
    builtinCount: UNIT
  };
})(window);
