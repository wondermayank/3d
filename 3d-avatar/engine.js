/* Pixel Avatar Maker engine - by wondermayank (wondermayank.in) */
(function (root) {
'use strict';
var N = 32, CH = 32;

/* ---------- colour helpers ---------- */
function h2r(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function r2h(r, g, b) { return '#' + [r, g, b].map(function (v) { return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); }).join(''); }
function shade(h, a) { var c = h2r(h); return a < 0 ? r2h(c[0] * (1 + a), c[1] * (1 + a), c[2] * (1 + a)) : r2h(c[0] + (255 - c[0]) * a, c[1] + (255 - c[1]) * a, c[2] + (255 - c[2]) * a); }
function mix(a, b, t) { var x = h2r(a), y = h2r(b); return r2h(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); }
function hsl(h, s, l) { s /= 100; l /= 100; var k = function (n) { return (n + h / 30) % 12; }, a = s * Math.min(l, 1 - l), f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); }; return r2h(f(0) * 255, f(8) * 255, f(4) * 255); }

/* ---------- palettes ---------- */
var skin = []; (function () {
  var an = ['#fde7d3', '#f6d2b5', '#e8b48c', '#d19a6e', '#b57a52', '#8d5a3b', '#6b4128', '#45291a'];
  for (var i = 0; i < 16; i++) { var p = i / 15 * 7, a = Math.floor(p), b = Math.min(7, a + 1); skin.push(mix(an[a], an[b], p - a)); }
  skin.push('#bfe3d0', '#c9b6f0', '#9fd3f2', '#f4a6c0', '#a6d96a', '#e9d36a', '#b0b7c3', '#e07a6a');
})();
var hair = ['#0f0c0b', '#231815', '#3b261b', '#533320', '#6e4426', '#8a5a32', '#a87a47', '#c49a5f', '#dcb97a', '#ecd29b', '#f3e6bd', '#b5532f', '#8f3a22', '#d9d9d9', '#9a9a9a', '#5e5e66'];
for (var i = 0; i < 24; i++) hair.push(hsl(i * 15, i % 2 ? 85 : 70, i % 3 ? 52 : 64));
var eyec = ['#2b1d14', '#5a3a22', '#8a5a2b', '#3f6b3a', '#2f6f6f', '#3b6fb5', '#6a8fc4', '#6b6f7a', '#9aa0aa', '#7a4fa8', '#c0396b', '#d98a1f', '#1c1c1c', '#e8e8f0'];
for (i = 0; i < 6; i++) eyec.push(hsl(i * 60 + 10, 75, 50));
var outc = []; for (i = 0; i < 10; i++) { outc.push(hsl(i * 36, 60, 46), hsl(i * 36, 72, 62), hsl(i * 36, 45, 28), hsl(i * 36, 25, 82)); }
var hatc = []; for (i = 0; i < 12; i++) hatc.push(hsl(i * 30, 70, 52)); for (i = 0; i < 12; i++) hatc.push(hsl(i * 30, 40, 26));
var bgc = []; for (i = 0; i < 40; i++) bgc.push(hsl(i * 9, i % 2 ? 60 : 42, i % 4 < 2 ? 80 : 66));
var glc = ['#15151a', '#c9a227', '#c0c0c8', '#f1f1f1']; for (i = 0; i < 12; i++) glc.push(hsl(i * 30 + 5, 62, 46));
var pantsc = ['#3b5b92', '#2c4470', '#5f80b8', '#1f2a44', '#8aa6cf', '#4a4a52']; for (i = 0; i < 18; i++) pantsc.push(hsl(i * 20, 45 + (i % 3) * 10, i % 2 ? 42 : 30));
var shoec = ['#f4f4f4', '#1c1c22', '#d8343e', '#3a6ae0', '#8a5a2b', '#e0b43c', '#3aaa5a', '#ff8a2a', '#9a9aa8', '#7a3ab0']; for (i = 0; i < 6; i++) shoec.push(hsl(i * 60 + 20, 70, 58));

/* ---------- parts data ---------- */
var FACES = [
 ['Round', [3,5,6,6,6,6,6,6,6,6,6,5,5,4,3,2]], ['Oval', [3,4,5,6,6,6,6,6,6,6,5,5,4,4,3,2]],
 ['Square', [4,6,6,6,6,6,6,6,6,6,6,6,6,5,5,4]], ['Long', [2,4,5,5,5,5,5,5,5,5,5,5,5,4,4,3]],
 ['Heart', [4,6,6,6,6,6,6,6,5,5,4,4,3,3,2,2]], ['Wide', [3,5,6,7,7,7,7,7,7,7,7,6,6,5,4,3]],
 ['Diamond', [2,3,4,5,6,6,6,6,6,5,5,4,4,3,3,2]], ['Chubby', [3,5,6,7,7,7,7,7,7,7,7,7,6,6,5,3]],
 ['Jaw', [3,5,6,6,6,6,6,6,6,6,6,6,6,6,5,5]], ['Pointy', [3,5,6,6,6,6,6,5,5,4,4,3,3,2,1,1]],
 ['Petite', [3,4,5,5,5,5,5,5,5,5,5,4,4,3,3,2]], ['Block', [5,6,6,6,6,6,6,6,6,6,6,6,6,6,6,5]]
];

/* hair option objects: vol=extra rows on top, wid=extra width, hl=hairline row, fr=fringe, side=sideburn rows, back=rows behind, sp=special */
var HAIR = [
 ['Bald', {bald:1}], ['Buzz', {vol:-1, wid:-1, hl:7}], ['Crew', {vol:0, hl:7}], ['Short', {vol:0, hl:8, side:3}],
 ['Side Part', {vol:0, fr:'side', side:3}], ['Quiff', {vol:2, hl:8, side:2}], ['Pompadour', {vol:3, wid:1, hl:8, side:2}], ['Mid Part', {vol:0, fr:'mid', side:3}],
 ['Curtains', {vol:0, fr:'cur', side:6}], ['Bowl', {vol:0, fr:'st', side:4, wid:1}], ['Messy', {vol:1, fr:'zig', side:3, sp:'mess'}], ['Spiky', {vol:1, hl:8, sp:'spike'}],
 ['Mohawk', {sp:'mohawk'}], ['Undercut', {vol:2, hl:7, sp:'under'}], ['Fade', {vol:0, hl:7, wid:-1, side:2}], ['Afro', {vol:3, wid:3, hl:9, sp:'afro', hideEars:1}],
 ['Curly', {vol:1, wid:1, hl:8, side:3, sp:'curl'}], ['Bob', {vol:0, fr:'st', side:7, back:9, wid:1, hideEars:1}], ['Long Bob', {vol:0, fr:'mid', side:8, back:11, wid:1, hideEars:1}], ['Lob', {vol:0, fr:'side', side:9, back:13, wid:1, hideEars:1}],
 ['Long Straight', {vol:0, fr:'mid', side:12, back:19, wid:1, hideEars:1}], ['Long Wavy', {vol:1, fr:'cur', side:12, back:18, wid:2, hideEars:1, sp:'wave'}], ['Pixie', {vol:1, fr:'side', side:2}], ['Shaggy', {vol:1, fr:'zig', side:6, back:7, wid:1, hideEars:1}],
 ['Ponytail', {fr:'side', side:2, sp:'pony'}], ['High Pony', {fr:'st', side:2, sp:'hpony'}], ['Twin Tails', {fr:'mid', side:3, sp:'twin'}], ['Side Tail', {fr:'side', side:3, sp:'stail'}],
 ['Braid', {fr:'mid', side:3, sp:'braid'}], ['Bun', {fr:'mid', side:2, sp:'bun'}], ['Top Knot', {hl:8, side:2, sp:'knot'}], ['Space Buns', {fr:'mid', side:2, sp:'sbuns'}],
 ['Layered', {vol:1, fr:'cur', side:9, back:12, wid:1, hideEars:1}], ['Mullet', {vol:1, hl:8, side:3, back:10, sp:'mullet'}], ['Wolf Cut', {vol:2, fr:'zig', side:8, back:10, wid:2, hideEars:1}], ['Shoulder', {fr:'side', side:10, back:14, wid:1, hideEars:1}],
 ['Emo', {vol:1, fr:'swoop', side:8, back:8, wid:1, hideEars:1}], ['Long Fringe', {fr:'bang', side:6, back:6, wid:1, hideEars:1}], ['Zigzag', {fr:'zig', side:2}], ['Swoop', {vol:1, fr:'swoop', side:2}],
 ['Big Volume', {vol:3, wid:2, fr:'mid', side:5, back:5, hideEars:1}], ['Cloud', {vol:4, wid:3, hl:8, side:3, sp:'curl', hideEars:1}], ['Slick', {vol:1, hl:8, side:1, sp:'slick'}], ['Tousled', {vol:2, fr:'zig', side:4, sp:'mess'}],
 ['Hime', {fr:'st', side:13, back:17, wid:1, hideEars:1, sp:'hime'}], ['Pigtails', {fr:'mid', side:3, sp:'pig'}], ['Cornrows', {vol:0, hl:7, sp:'rows'}], ['Flat Top', {sp:'flat'}]
];

var E = function (n, w, rows) { return {n:n, w:w, r:rows}; };
var EYES = [
 E('Dot', 1, ['k','k']), E('Pip', 2, ['kk','kk']), E('Round', 2, ['wi','ik']), E('Bead', 2, ['hk','kk']),
 E('Wide', 3, ['wiw','ikw']), E('Anime', 3, ['kkk','hpi','ipi']), E('Sparkle', 3, ['kkk','hhi','ipi']), E('Sleepy', 3, ['...','kkk','ipi']),
 E('Happy', 3, ['.k.','k.k']), E('Lash', 3, ['k..','kkk','wip']), E('Almond', 3, ['.kk','wip','.kk']), E('Round Big', 3, ['.k.','wiw','wpi']),
 E('Tiny', 1, ['k']), E('Narrow', 3, ['...','kik']), E('Tired', 3, ['kkk','wiw','kkk']), E('Cute', 2, ['ki','ip']),
 E('Cat', 3, ['..k','kpk','.k.']), E('Star', 3, ['.h.','hih','.h.']), E('Heart', 3, ['k.k','kik','.k.']), E('Cross', 3, ['k.k','.k.','k.k']),
 E('Surprised', 3, ['kkk','kwk','kpk']), E('Squint', 3, ['...','kkk','...']), E('Droop', 3, ['..k','kik','ipi']), E('Glow', 3, ['hhh','ipi','iii']),
 E('Doll', 3, ['kkk','ipi','ihi']), E('Slit', 2, ['k','i','k']), E('Spiral', 3, ['kkk','k.k','kk.']), E('Plain', 3, ['wkw','wkw'])
];

var B = function (n, y, rows) { return {n:n, y:y, r:rows}; };
var BROWS = [
 B('None', 11, []), B('Flat', 11, ['kkk']), B('Thick', 10, ['kkk','kkk']), B('Thin', 11, ['kk.']),
 B('Arched', 10, ['.kk','k..']), B('Angry', 10, ['k..','.kk']), B('Sad', 10, ['..k','kk.']), B('Raised', 10, ['.kk','kk.']),
 B('Unibrow', 11, ['kkk']), B('Bushy', 10, ['kkk','kkk']), B('Short', 11, ['.k.']), B('Long', 11, ['kkkk']),
 B('High Arch', 9, ['.kk','k..']), B('Slant', 10, ['..k','.k.']), B('Dash', 11, ['k.k']), B('Soft', 11, ['.kk'])
];

var NOSE = [
 {n:'None', r:[]}, {n:'Dot', r:['d']}, {n:'Button', r:['dd']}, {n:'Small', r:['dd','.d']},
 {n:'Long', r:['d','d','dd']}, {n:'Wide', r:['dddd']}, {n:'Pointy', r:['.d.','dd.']}, {n:'Upturned', r:['dd','..']},
 {n:'Hooked', r:['d','dd','d.']}, {n:'Snub', r:['dd','dd']}, {n:'Triangle', r:['.dd.','dddd']}, {n:'Shadow', r:['d.d']}
];
var NOSE_W = {0:0,1:1,2:2,3:2,4:2,5:4,6:3,7:2,8:2,9:2,10:4,11:3};

/* mouth chars: m = mouth, l = lip, t = teeth, o = tongue, g = gold */
var MOUTH = [
 {n:'Smile', y:18, r:['m....m','.mmmm.']}, {n:'Flat', y:18, r:['mmmm']}, {n:'Grin', y:18, r:['mmmmmm','mtttm.','.mmmm.']}, {n:'Open', y:18, r:['mmmm','mooom','.mmm']},
 {n:'Small O', y:18, r:['mm','mm']}, {n:'Smirk', y:18, r:['....mm','mmmm..']}, {n:'Frown', y:18, r:['.mmmm.','m....m']}, {n:'Tongue', y:18, r:['mmmm','.oo.','.oo.']},
 {n:'Cat', y:18, r:['m.m.m','.mmm.']}, {n:'Fangs', y:18, r:['mmmm','t..t']}, {n:'Tiny Smile', y:18, r:['m..m','.mm.']}, {n:'Wide Grin', y:18, r:['mmmmmmmm','mttttttm','.mmmmmm.']},
 {n:'Laugh', y:18, r:['mmmmmm','mtttom','mmoomm','.mmmm.']}, {n:'Kiss', y:18, r:['.ll.','llll','.ll.']}, {n:'Whistle', y:18, r:['.mm.','m..m','.mm.']}, {n:'Shock', y:18, r:['mmmm','m..m','m..m','mmmm']},
 {n:'Gritted', y:18, r:['mmmmmm','mtmtmm','mmmmmm']}, {n:'Braces', y:18, r:['mmmmmm','mgmgmm','.mmmm.']}, {n:'Gold Tooth', y:18, r:['mmmm','mgmm','.mm.']}, {n:'Sad Open', y:18, r:['.mmmm.','m.oo.m']},
 {n:'Lipstick Smile', y:18, r:['l....l','.llll.']}, {n:'Lipstick Pout', y:18, r:['.llll.','llllll','.llll.']}, {n:'Bite', y:18, r:['mmmm','tt..']}, {n:'Neutral Soft', y:18, r:['.mmmm.']}
];

var BEARD = ['None','Stubble','Thin Stache','Thick Stache','Handlebar','Goatee','Soul Patch','Chin Strap','Full Short','Full Long','Chops','Circle','Van Dyke','Balbo','Pencil','Viking','Neck Beard','Santa'];

var GLASS = [
 {n:'None', r:[]},
 {n:'Round', r:['.fff.','f...f','f...f','f...f','.fff.'], b:1}, {n:'Square', r:['fffff','f...f','f...f','f...f','fffff'], b:1},
 {n:'Aviator', r:['fffff','f...f','f...f','.f.f.','..f..'], b:1}, {n:'Cat Eye', r:['f...f','fffff','f...f','f...f','.fff.'], b:1},
 {n:'Sunglasses', r:['fffff','fffff','fffff','.fff.','.....'], b:1}, {n:'Shades', r:['.....','fffff','fffff','fffff','.....'], b:1},
 {n:'Nerd', r:['fffff','fLLLf','fLLLf','fLLLf','fffff'], b:1}, {n:'Half Rim', r:['fffff','f...f','f...f','.....','.....'], b:1},
 {n:'Monocle', r:['.fff.','f...f','f...f','f...f','.fff.'], one:1}, {n:'Heart', r:['f.f..','fffff','fffff','.fff.','..f..'], b:1},
 {n:'Star', r:['..f..','fffff','.fff.','fffff','f...f'], b:1}, {n:'Goggles', r:['fffff','fLLLf','fLLLf','fffff','.....'], b:1, strap:1},
 {n:'Visor', r:['.....','fffff','fffff','.....','.....'], b:1, wide:1}, {n:'Tiny', r:['.....','.fff.','.f.f.','.fff.','.....'], b:1},
 {n:'Pixel Deal', r:['.....','fffff','fffff','.ff..','.....'], b:1}
];

var OUT_COLLAR = ['Crew','V-Neck','Turtle','Hoodie','Shirt+Tie','Tank','Off-Shoulder','Sailor','Blazer','Armor','Jersey','Robe'];
var OUT_PAT = ['Plain','Striped','Dotted'];
var HATS = ['None','Beanie','Cap','Cap Back','Bucket','Fedora','Top Hat','Cowboy','Beret','Wizard','Witch','Crown','Tiara','Headband','Bandana','Sun Hat','Helmet','Viking','Pirate','Santa','Chef','Hard Hat','Headphones','Cat Ears','Bunny Ears','Horns','Halo','Antlers','Flower Crown','Party Hat','Mini Top','Sombrero'];
var EXTRAS = ['None','Stud','Studs','Hoop','Hoops','Drops','Gem Earrings','Choker','Chain','Pendant','Pearls','Bow Tie','Scarf','Neck Bandana','Medal','Badge','Eye Patch','Surgical Mask','Face Stripes','War Paint','Cheek Stars','Tear','Nose Bandage','Cheek Bandage','Flower Ear','Pencil Ear','Headset Mic','Lanyard','Strap','Hair Bow','Sparkles'];
var MARKS = ['None','Freckles','Moles','Beauty Mark','Blush','Rosy Cheeks','Eye Scar','Cheek Scar','Wrinkles','Stubble Shadow','Birthmark','Dimples','Bindi Dot','Bruise','Tattoo Tear','Heavy Freckles'];
var BGP = ['Solid','Dots','Grid','Stripes H','Stripes V','Diagonal','Checker','Stars','Border Glow','Bands','Sunburst','Bricks','Waves','Plus','Rain','Confetti'];
var FRAMES = ['None','Thin','Double','Dashed','Corners','Rounded','Thick','Ticks','Film','Checker','Dotted','Star Corners','Gold','Shadow'];

var PETS = [
 {n:'None'},
 {n:'Cat', m:{a:'#444444',b:'#f0a050',c:'#ffffff',d:'#e06080'}, r:['a.....a','aaaaaaa','aKaaaKa','aaadaaa','.aaaaa.']},
 {n:'Dog', m:{a:'#a8683c',b:'#4a2a18',c:'#ffffff'}, r:['bb...bb','bbaaabb','.aKaKa.','.aaKaa.','..aaa..']},
 {n:'Bird', m:{a:'#4aa8f0',b:'#f0b030',c:'#ffffff'}, r:['..aaa..','.aaKaa.','.aaabbb','..aaa..','..b.b..']},
 {n:'Slime', m:{a:'#6adf7a',b:'#3aaf5a',c:'#ffffff'}, r:['..aaa..','.aaaaa.','aaKaKaa','aaaaaaa','bbbbbbb']},
 {n:'Ghost', m:{a:'#f4f4ff',b:'#c4c4e0'}, r:['.aaaaa.','aaaaaaa','aKaaaKa','aaaaaaa','a.a.a.a']},
 {n:'Bunny', m:{a:'#f6f6f6',b:'#f4a0b4'}, r:['a.a.a.a'.replace(/a\.a\.a\.a/,'.a...a.'),'.a...a.','.aaaaa.','aaKaKaa','.aabaa.']},
 {n:'Frog', m:{a:'#5ac85a',b:'#3a9a3a',c:'#ffffff'}, r:['.cc.cc.','.cKcKc.','aaaaaaa','abbbbba','.a...a.']},
 {n:'Chick', m:{a:'#f8d848',b:'#f08828'}, r:['..aaa..','.aKaKa.','.abbba.','..aaa..','..b.b..']},
 {n:'Heart', m:{a:'#ff4a6e',b:'#ff98b0'}, r:['.aa.aa.','abaaaaa','aaaaaaa','.aaaaa.','..aaa..']},
 {n:'Flower', m:{a:'#ff7ab0',b:'#ffd84a',c:'#3aaa4a'}, r:['.a.a.a.','.aabaa.','..aba..','...c...','..cc...']},
 {n:'Robot', m:{a:'#b0b8c8',b:'#4a5060',c:'#ff4a4a'}, r:['...c...','.aaaaa.','aaKaKaa','.aaaaa.','.b...b.']},
 {n:'Star', m:{a:'#ffd84a',b:'#f0a020'}, r:['...a...','..aaa..','aaaaaaa','.aaaaa.','.aa.aa.']}
];


var BODY = ['Bust', 'Full Body'], POSES = ['Relaxed', 'Wave', 'Hips', 'Crossed', 'Cheer', 'Pockets'];
var PANTS = [['Jeans','p',51,6,0],['Shorts','p',45,6,0],['Skirt','s',46],['Long Skirt','s',51],['Joggers','p',51,6,0,'cuff'],['Cargo','p',51,6,0,'cargo'],['Leggings','p',51,5,0,'shine'],['Wide Leg','p',51,6,1],['Baggy','p',51,7,0],['Pleated','p',51,6,0,'crease'],['Capris','p',48,6,0],['Kilt','s',47,0,0,'plaid']];
var SHOES = ['Sneakers','Boots','Sandals','Dress Shoes','Heels','Barefoot','Hi-Tops','Clogs','Slippers','Rain Boots'];
var WINK = ['None', 'Left', 'Right'], EARS = ['None', 'Stud', 'Hoop', 'Drop', 'Gem', 'Cuff', 'Star'], SCARS = ['None', 'Left Eye', 'Right Eye', 'Left Cheek', 'Right Cheek', 'Forehead', 'Chin'];

/* hand-drawn hair sprites: 16 columns, x starts at 8, y starts at s.y. h=base d=shade l=light */
function rep(r, n) { var a = []; for (var i = 0; i < n; i++) a.push(r); return a; }
var CROWN = ['....llhhhhhh....', '...llhhhhhhhhd..', '..lhhhhhhhhhhhd.', '.lhhhhhhhhhhhhd.', '.hhhhhhhhhhhhhd.', '.hhhhhhhhhhhhhd.'];
var SOLID = '.hhhhhhhhhhhhhd.', FULL = 'hhhhhhhhhhhhhhhd', SIDE = 'hhh..........hhd';
function waves(n) { var a = []; for (var i = 0; i < n; i++) a.push(i % 2 ? 'hhhh........hhhd' : 'hhh..........hhd'); return a; }
var HAIR_ART = {
 'Short': {y:3, f: CROWN.concat([SOLID, '.hh..........hd.', '.h............d.'])},
 'Side Part': {y:3, f: ['....lllhhhhh....', '...llhhhhhhhhd..', '..lhhhhhhhhhhhd.', '.lhhhhdhhhhhhhd.', '.hhhhhdhhhhhhhd.', '.hhhhhdhhhhhhhd.', SOLID, '.hhhhhhhh....hd.', '.hhh..........d.', '.h............d.']},
 'Quiff': {y:1, f: ['......llll......', '....llhhhhhh....', '...llhhhhhhhhd..', '..lhhhhhhhhhhhd.', '..hhhhhhhhhhhhd.', '.lhhhhhhhhhhhhd.', SOLID, SOLID, SOLID, '.hh....hhh...hd.', '.h............d.']},
 'Pompadour': {y:0, f: ['....llllllll....', '..llhhhhhhhhhd..', '.llhhhhhhhhhhhd.', '.lhhhhhhhhhhhhd.'].concat(rep(SOLID, 6), ['.hh..........hd.', '.h............d.'])},
 'Mid Part': {y:3, f: ['....llhhhhhh....', '...llhhhhhhhhd..', '..lhhhhddhhhhhd.', '.lhhhhhddhhhhhd.', '.hhhhhhddhhhhhd.', '.hhhhhh..hhhhhd.', '.hhhhh....hhhhd.', '.hhh........hhd.', '.h............d.']},
 'Curtains': {y:3, f: CROWN.slice(0, 5).concat(['.hhhhh....hhhhd.', '.hhhh......hhhd.', '.hhh........hhd.', '.hh.........hhd.', '.h...........hd.'])},
 'Messy': {y:1, f: ['....h..l.h......', '..h.lhhhhh.hh...', '..hhlhhhhhhhhd..', '.hlhhhhhhhhhhhd.'].concat(rep(SOLID, 4), ['.hhhh.hhh.hhhhd.', '.hh.h..h..h.hhd.', '.h..........h.d.'])},
 'Spiky': {y:0, f: ['...l...l...l....', '..lh..lhh.lhh...', '.llhh.lhhhllhhd.', '.lhhhhhhhhhhhhd.'].concat(rep(SOLID, 5), ['.hhhh.hh.hhhhhd.', '.hh....h....hhd.', '.h............d.'])},
 'Curly': {y:2, f: ['...hh.hhh.hhh...', '..hhhhhhhhhhhh..', '.hhlhhhhhhhhhhd.', SOLID, 'hlhhhhhhhhhhhhhd', FULL, FULL, 'hhhh.hhhhhh.hhhd', 'hhh.hhh..hh..hhd', 'hh............hd', 'h.............d.']},
 'Bob': {y:3, f: CROWN.concat([SOLID, SOLID], rep(SIDE, 9), ['hhd..........dhh', '.dd..........dd.']), b: {y:8, r: rep(SOLID, 13).concat(['..dddddddddddd..'])}},
 'Long Straight': {y:3, f: ['....llhhhhhh....', '...llhhhhhhhhd..', '..lhhhhddhhhhhd.', '.lhhhhhddhhhhhd.', '.hhhhhhddhhhhhd.', '.hhhhhh..hhhhhd.', '.hhhhh....hhhhd.', 'hhhhh......hhhhd', 'hhhh........hhhd'].concat(rep(SIDE, 13), ['hh............dd', 'hh............dd', '.h............d.']), b: {y:8, r: rep(FULL, 16)}},
 'Long Wavy': {y:2, f: ['....llhhhhhh....', '..llhhhhhhhhhhd.', '.llhhhhhhhhhhhd.', '.lhhhhhhhhhhhhd.'].concat(rep(SOLID, 4), ['hhhhh......hhhhd', 'hhhh........hhhd'], waves(14), ['hh............dd', '.h............d.']), b: {y:8, r: rep(FULL, 16)}},
 'Pixie': {y:2, f: ['....llhhhhhl....', '...llhhhhhhhhd..', '..lhhhhhhhhhhhd.', '.lhhhhhhhhhhhhd.'].concat(rep(SOLID, 3), ['.hhhhhhhhhhh..d.', '.hhhhhhh....hhd.', '.hh..........hd.', '.h............d.'])},
 'Slick': {y:3, f: ['....lllllhhh....', '...lhhhhhhhhhd..', '..lhhhhhhhhhhhd.', '.lhdhhhdhhhdhhd.', '.hhhdhhhdhhhhhd.', SOLID, '.hh..........hd.']},
 'Wolf Cut': {y:1, f: ['....lhhh.hhl....', '..lhhhhhhhhhhh..', '.llhhhhhhhhhhhd.', 'hllhhhhhhhhhhhdd'].concat(rep(FULL, 4), ['hhhhh.hhh.hhhhhd', 'hhhh.h..h..h.hhd', 'hhh..h......h.hd', SIDE, 'hh............dd', SIDE, 'hh............dd', SIDE, 'hh............dd', SIDE, 'hh............dd', '.hh..........hh.']), b: {y:8, r: rep(FULL, 12).concat(['.hhhhhhhhhhhhhd.', '..h.hh.hh.hh.h..'])}}
};
function drawArt(D, spr, c, hw) {
  var rows = spr.r || spr, y0 = spr.y; var cd = shade(c, -0.22), ch = shade(c, 0.3), map = {h:c, d:cd, l:ch};
  rows.forEach(function (row, j) {
    var y = y0 + j, ex = y >= 6 ? Math.max(0, hw(y) - 6) : 0, first = -1, last = -1, i;
    for (i = 0; i < row.length; i++) if (row[i] !== '.') { if (first < 0) first = i; last = i; D.P(8 + i, y, map[row[i]]); }
    if (ex && first >= 0) for (i = 1; i <= ex; i++) { D.P(8 + first - i, y, map[row[first]]); D.P(8 + last + i, y, map[row[last]]); }
  });
}

var DATA = {faces:FACES, skin:skin, hair:HAIR, hairC:hair, eyes:EYES, eyeC:eyec, brows:BROWS, nose:NOSE, mouth:MOUTH, beard:BEARD,
 glass:GLASS, glassC:glc, outfit:{len:36}, outfitC:outc, hat:HATS, hatC:hatc, extra:EXTRAS, mark:MARKS, bgC:bgc, bgP:BGP, frame:FRAMES, pet:PETS, pantsC:pantsc, shoesC:shoec};

var KEYS = ['face','skin','hair','hairC','eyes','eyeC','brows','nose','mouth','beard','beardC','glass','glassC','outfit','outfitC','hat','hatC','extra','mark','bgC','bgP','frame','pet',
 'body','pose','pants','pantsC','shoes','shoesC','wink','earL','earR','scar'];
var LEN = {face:FACES.length, skin:skin.length, hair:HAIR.length, hairC:hair.length, eyes:EYES.length, eyeC:eyec.length, brows:BROWS.length, nose:NOSE.length, mouth:MOUTH.length,
 beard:BEARD.length, beardC:hair.length, glass:GLASS.length, glassC:glc.length, outfit:36, outfitC:outc.length, hat:HATS.length, hatC:hatc.length, extra:EXTRAS.length, mark:MARKS.length,
 bgC:bgc.length, bgP:BGP.length, frame:FRAMES.length, pet:PETS.length, body:2, pose:POSES.length, pants:PANTS.length, pantsC:pantsc.length, shoes:SHOES.length, shoesC:shoec.length,
 wink:3, earL:EARS.length, earR:EARS.length, scar:SCARS.length};
var TOTAL = 0; KEYS.forEach(function (k) { TOTAL += LEN[k]; });
var DEFAULT = {face:1, skin:3, hair:4, hairC:3, eyes:5, eyeC:5, brows:1, nose:3, mouth:0, beard:0, beardC:3, glass:0, glassC:0, outfit:0, outfitC:20, hat:0, hatC:2, extra:0, mark:0, bgC:20, bgP:0, frame:0, pet:0,
 body:0, pose:0, pants:0, pantsC:0, shoes:0, shoesC:1, wink:0, earL:0, earR:0, scar:0};

/* ---------- grid drawer ---------- */
function Drawer(g) {
  this.g = g;
}
Drawer.prototype.P = function (x, y, c) { x = Math.floor(x); y = Math.floor(y) + (this.oy || 0); if (x >= 0 && x < N && y >= 0 && y < this.g.length && c) this.g[y][x] = c; };
Drawer.prototype.R = function (x, y, w, h, c) { for (var j = y; j < y + h; j++) for (var i = x; i < x + w; i++) this.P(i, j, c); };
Drawer.prototype.M = function (x, y, c) { this.P(x, y, c); this.P(31 - x, y, c); };
Drawer.prototype.MR = function (x, y, w, h, c) { this.R(x, y, w, h, c); this.R(32 - x - w, y, w, h, c); };
Drawer.prototype.S = function (rows, x, y, map) { for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) { var ch = rows[j][i]; if (ch !== '.' && map[ch]) this.P(x + i, y + j, map[ch]); } };
Drawer.prototype.G = function (x, y) { return (x >= 0 && x < N && y >= 0 && y < this.g.length) ? this.g[y][x] : null; };
Drawer.prototype.C = function (x, y, w, h) { for (var j = y; j < y + h; j++) for (var i = x; i < x + w; i++) if (this.g[j] && i >= 0 && i < N) this.g[j][i] = null; };
function mk(h) { var g = [], H = h || CH; for (var j = 0; j < H; j++) { g.push(new Array(N).fill(null)); } return g; }

/* ---------- layers ---------- */
function hwFn(face) { var a = FACES[face][1]; return function (y) { return (y >= 6 && y <= 21) ? a[y - 6] : 0; }; }

function hairBack(D, o, c, hw, name) {
  var art = HAIR_ART[name]; if (art) { if (art.b) drawArt(D, art.b, c, hw); return; }
  var cd = shade(c, -0.22), tie = '#ff5c8a', i, y;
  var sp = o.sp, back = o.back || 0, wid = o.wid || 0;
  if (o.bald) return;
  if (back) {
    var bw = 8 + wid;
    for (y = 7; y <= 7 + back; y++) {
      var w = bw; if (y > 7 + back - 2) w -= (y - (7 + back - 2)); if (sp === 'wave' && y > 14) w += (y % 4 < 2) ? 1 : 0;
      D.R(16 - w, y, w * 2, 1, c); D.P(16 - w, y, cd); D.P(15 + w, y, cd);
    }
  }
  if (sp === 'afro') {
    for (y = 0; y < 19; y++) { var dx = 11 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 9) / 9, 2))); var w2 = Math.round(dx); if (w2 > 0) { D.R(16 - w2, y, w2 * 2, 1, c); D.P(16 - w2, y, cd); D.P(15 + w2, y, cd); } }
  }
  if (sp === 'cloud') { }
  if (sp === 'pony') { D.R(22, 9, 3, 2, c); D.R(23, 11, 3, 9, c); D.R(25, 12, 1, 7, cd); D.P(22, 9, tie); D.P(22, 10, tie); }
  if (sp === 'hpony') { D.R(19, 1, 5, 3, c); D.R(22, 4, 3, 10, c); D.R(24, 5, 1, 8, cd); D.P(19, 3, tie); D.P(20, 3, tie); }
  if (sp === 'twin') { D.MR(5, 10, 3, 2, c); D.MR(4, 12, 3, 9, c); D.MR(4, 12, 1, 8, cd); D.MR(7, 10, 1, 2, tie); }
  if (sp === 'pig') { D.MR(4, 10, 4, 3, c); D.MR(3, 13, 4, 6, c); D.MR(4, 19, 2, 2, c); D.MR(3, 13, 1, 6, cd); D.MR(7, 10, 1, 3, tie); }
  if (sp === 'stail') { D.R(5, 9, 4, 3, c); D.R(3, 12, 4, 10, c); D.R(3, 12, 1, 9, cd); D.P(8, 9, tie); D.P(8, 10, tie); }
  if (sp === 'braid') { for (i = 0; i < 14; i++) { var bx = 23 + (i % 4 < 2 ? 0 : 1); D.R(bx, 10 + i, 2, 1, i % 2 ? cd : c); } D.R(23, 24, 3, 1, tie); }
  if (sp === 'mullet') { D.R(8, 8, 16, 14, c); D.R(8, 8, 1, 14, cd); D.R(23, 8, 1, 14, cd); }
  if (sp === 'hime') { D.R(7, 8, 18, 14, c); }
  if (sp === 'sbuns') { D.MR(8, 1, 5, 5, c); D.MR(9, 0, 3, 1, c); D.MR(8, 1, 1, 5, cd); }
  if (sp === 'bun') { D.R(12, 0, 8, 5, c); D.R(13, 0, 6, 1, shade(c, 0.28)); D.R(12, 1, 1, 4, cd); D.R(19, 1, 1, 4, cd); }
  if (sp === 'knot') { D.R(14, 0, 4, 6, c); D.R(14, 0, 1, 6, cd); D.R(13, 4, 6, 1, tie); }
}

function hairFront(D, o, c, hw, st, name) {
  var art = HAIR_ART[name]; if (art) { drawArt(D, {y: art.y, r: art.f}, c, hw); return; }
  if (o.bald) return;
  var cd = shade(c, -0.2), ch = shade(c, 0.3), sp = o.sp, vol = o.vol || 0, wid = o.wid || 0, y, x, i;
  var T = 5 - vol; if (T < 3 && vol < 0) T = 6; var hl = o.hl || 8;
  if (o.fr && !o.hl) hl = 8;
  if (sp === 'mohawk') {
    D.R(14, 0, 4, 9, c); D.R(14, 0, 1, 9, ch); D.R(17, 0, 1, 9, cd);
    for (y = 7; y < 12; y++) { D.P(16 - hw(y), y, shade(c, -0.5)); D.P(15 + hw(y), y, shade(c, -0.5)); }
    return;
  }
  if (sp === 'flat') { D.R(10, 3, 12, 6, c); D.R(10, 3, 12, 1, ch); D.R(21, 3, 1, 6, cd); D.R(10, 9, 1, 3, c); D.R(21, 9, 1, 3, c); return; }
  for (y = T; y <= hl; y++) {
    var k = y - T, h = Math.min(6 + wid, 3 + k * 2); if (y >= 6) h = Math.max(h, hw(y));
    if (sp === 'under' && y > T + 1) h = Math.max(hw(y), 6) - 1; 
    D.R(16 - h, y, h * 2, 1, c);
    D.P(15 + h, y, null); D.P(16 + h - 1, y, cd);
    if (k === 1) { D.R(13, y, 3, 1, ch); }
  }
  if (sp === 'slick') { for (y = T; y < 8; y++) D.P(11 + (y - T) * 2, y, ch); }
  if (sp === 'rows') { for (x = 11; x < 21; x += 2) D.R(x, 4, 1, 4, cd); }
  if (sp === 'spike') { for (x = 10; x < 22; x += 3) { D.R(x, T - 3, 2, 3, c); D.P(x, T - 4, c); D.P(x + 1, T - 3, ch); } }
  if (sp === 'mess') { [[11,T-1],[14,T-2],[17,T-1],[19,T-2],[12,T-2],[21,T],[10,T]].forEach(function (p) { D.P(p[0], p[1], c); D.P(p[0] + 1, p[1] + 1 - 1, c); }); }
  if (sp === 'curl') { for (x = 9; x < 23; x += 2) { D.P(x, T - 1 + ((x / 2) % 2), c); D.P(x + 1, T - 2 + ((x / 2) % 2), ch); } for (y = 6; y < 11; y += 2) { D.P(9, y, c); D.P(22, y, c); } }
  if (sp === 'wave') { for (y = 8; y < 14; y++) { D.P(16 - hw(y) - 1, y, c); D.P(16 + hw(y), y, c); } }
  if (sp === 'sbuns' || sp === 'bun' || sp === 'knot') { }
  if (sp === 'pig') { }
  var f = o.fr, yy;
  function L(y) { return 16 - hw(y); } function W(y) { return hw(y) * 2; }
  if (f === 'st') { D.R(L(9), 9, W(9), 1, c); D.R(L(10), 10, W(10), 1, c); D.R(L(10), 10, W(10), 1, c); for (x = L(10); x < L(10) + W(10); x += 2) D.P(x, 10, cd); }
  if (f === 'side') { D.R(L(9), 9, hw(9) + 4, 1, c); D.R(L(10), 10, hw(10) + 1, 1, c); D.R(L(11), 11, 2, 1, c); D.P(L(10) + hw(10) + 1, 10, cd); }
  if (f === 'mid') { D.R(L(9), 9, W(9), 1, c); D.R(L(10), 10, hw(10) - 1, 1, c); D.R(17, 10, hw(10) - 1, 1, c); D.R(L(11), 11, 2, 1, c); D.R(16 + hw(11) - 2, 11, 2, 1, c); }
  if (f === 'cur') { for (yy = 9; yy <= 10; yy++) { D.R(L(yy), yy, 4, 1, c); D.R(16 + hw(yy) - 4, yy, 4, 1, c); } D.R(L(9) + 4, 9, W(9) - 8, 1, c); D.R(L(11), 11, 2, 1, c); D.R(16 + hw(11) - 2, 11, 2, 1, c); D.R(L(12), 12, 1, 1, c); D.R(15 + hw(12), 12, 1, 1, c); }
  if (f === 'zig') { D.R(L(9), 9, W(9), 1, c); for (x = L(10); x < 16 + hw(10); x++) if (x % 2 === 0) D.P(x, 10, c); for (x = L(11); x < 16 + hw(11); x += 4) D.P(x, 11, c); }
  if (f === 'swoop') { D.R(L(9), 9, W(9), 1, c); D.R(L(10), 10, hw(10) + 3, 1, c); D.R(L(11), 11, hw(11) - 1, 1, c); D.R(L(12), 12, 3, 1, c); D.P(L(13), 13, c); }
  if (f === 'bang') { D.R(L(9), 9, W(9), 1, c); D.R(L(10), 10, W(10), 1, c); for (x = L(11); x < 16 + hw(11); x++) if (x % 2) D.P(x, 11, c); }
  var s = o.side || 0, sw = Math.max(1, 1 + (wid > 1 ? 1 : 0));
  for (y = 9; y < 9 + s; y++) { D.R(16 - hw(y), y, sw, 1, c); D.R(16 + hw(y) - sw, y, sw, 1, cd); }
  if (sp === 'hime') { for (y = 9; y < 22; y++) { D.R(16 - hw(y) - 1, y, 2, 1, c); D.R(15 + hw(y), y, 2, 1, cd); } }
  if (sp === 'sbuns') { D.R(10, 4, 12, 3, c); }
}

function torso(D, st, sk, oc) {
  var oi = st.outfit, collar = oi % 12, pat = Math.floor(oi / 12), c = oc, cd = shade(c, -0.2), ch = shade(c, 0.22), y, x;
  var skd = shade(sk, -0.18);
  D.R(14, 22, 4, 2, shade(sk, -0.22)); D.R(14, 23, 4, 1, shade(sk, -0.14)); /* neck in chin shadow */
  var rows = {24:[9,22], 25:[8,23]}; var bottom = CH > 32 ? 40 : 32; for (y = 24; y < bottom; y++) { var r = rows[y] || (y >= 36 ? [9, 22] : [7, 24]); D.R(r[0], y, r[1] - r[0] + 1, 1, c); D.P(r[1], y, cd); D.P(r[1] - 1, y, cd); }
  if (pat === 1) for (y = 26; y < bottom; y += 2) for (x = 7; x <= 24; x++) if (D.G(x, y)) D.P(x, y, ch);
  if (pat === 2) for (y = 26; y < bottom; y += 2) for (x = 8 + (y % 4 ? 0 : 1); x <= 23; x += 2) D.P(x, y, ch);
  if (CH > 32) { for (y = 27; y < 36; y++) { D.P(9, y, cd); D.P(22, y, cd); } D.R(7, 36, 2, 2, sk); D.R(23, 36, 2, 2, shade(sk, -0.16)); }
  var W = '#f4f4f4';
  switch (collar) {
    case 0: D.R(14, 24, 4, 1, sk); D.R(13, 24, 1, 1, cd); D.R(18, 24, 1, 1, cd); D.R(14, 25, 4, 1, cd); break;
    case 1: D.R(13, 24, 6, 1, sk); D.R(14, 25, 4, 1, sk); D.R(15, 26, 2, 1, sk); D.P(12, 24, cd); D.P(19, 24, cd); break;
    case 2: D.R(13, 22, 6, 3, ch); D.R(13, 23, 6, 1, cd); D.R(13, 22, 6, 1, shade(c, 0.4)); break;
    case 3: D.R(11, 22, 10, 3, cd); D.R(13, 24, 6, 2, sk); D.R(14, 24, 4, 1, shade(sk, -0.1)); D.R(14, 26, 1, 3, W); D.R(17, 26, 1, 3, W); D.R(12, 29, 8, 1, cd); D.R(12, 30, 8, 2, cd); break;
    case 4: D.R(12, 24, 3, 1, W); D.R(17, 24, 3, 1, W); D.R(13, 25, 2, 1, W); D.R(17, 25, 2, 1, W); D.R(14, 24, 4, 1, sk); D.R(15, 25, 2, 1, '#c8374b'); D.R(15, 26, 2, 5, '#c8374b'); D.R(15, 26, 1, 5, '#e05a6c'); break;
    case 5: D.R(7, 24, 5, 5, sk); D.R(20, 24, 5, 5, sk); D.R(8, 29, 1, 1, null); D.R(12, 24, 8, 1, c); D.R(13, 24, 6, 1, sk); D.R(14, 25, 4, 1, sk); D.R(7, 28, 1, 1, shade(sk, -0.18)); D.R(24, 24, 1, 5, shade(sk, -0.16)); break;
    case 6: D.R(8, 24, 16, 2, sk); D.R(23, 24, 1, 2, shade(sk, -0.16)); for (x = 8; x < 24; x += 2) D.P(x, 26, cd); D.R(8, 26, 16, 1, c); break;
    case 7: D.R(11, 24, 10, 2, '#f2f2f2'); D.R(12, 26, 8, 1, '#f2f2f2'); D.R(11, 25, 10, 1, c); D.R(13, 24, 6, 1, sk); D.R(14, 25, 4, 1, sk); D.R(15, 26, 2, 3, '#e0434f'); break;
    case 8: D.R(14, 24, 4, 8, W); D.R(13, 24, 1, 8, cd); D.R(18, 24, 1, 8, cd); D.R(13, 24, 1, 3, ch); D.R(18, 24, 1, 3, ch); D.P(15, 28, '#666666'); D.P(15, 30, '#666666'); D.R(14, 24, 4, 1, sk); break;
    case 9: var st2 = '#aab2c0'; D.R(7, 24, 5, 3, st2); D.R(20, 24, 5, 3, shade(st2, -0.15)); D.R(7, 24, 5, 1, '#d6dce8'); D.R(20, 24, 5, 1, '#d6dce8'); D.R(12, 25, 8, 7, shade(st2, 0.1)); D.R(15, 25, 2, 7, shade(st2, -0.15)); D.P(13, 27, '#e4b43c'); D.P(18, 27, '#e4b43c'); D.R(14, 24, 4, 1, sk); break;
    case 10: D.R(13, 24, 6, 1, cd); D.R(14, 24, 4, 1, sk); D.R(14, 25, 4, 1, cd); D.R(7, 26, 1, 6, ch); D.R(24, 26, 1, 6, ch); D.R(13, 27, 6, 4, ch); D.R(15, 28, 2, 2, c); break;
    case 11: D.R(13, 24, 6, 1, sk); D.R(14, 25, 4, 1, sk); D.R(15, 26, 2, 1, sk); D.R(12, 24, 1, 2, '#e0b43c'); D.R(19, 24, 1, 2, '#e0b43c'); D.R(13, 26, 1, 3, '#e0b43c'); D.R(18, 26, 1, 3, '#e0b43c'); D.P(16, 27, '#e0434f'); D.R(7, 30, 18, 2, cd); break;
  }
  var hiIf = function (x, y, col) { if (D.G(x, y) === c) D.P(x, y, col); };
  hiIf(9, 24, ch); hiIf(10, 24, ch); hiIf(8, 25, ch); hiIf(9, 25, ch); hiIf(7, 26, ch); hiIf(7, 27, ch);
  hiIf(12, 29, cd); hiIf(13, 30, cd); hiIf(19, 29, cd); hiIf(18, 30, cd);
}

function drawHead(D, st, sk, hw, ears) {
  var skd = shade(sk, -0.1), sks = shade(sk, -0.18), y, x;
  for (y = 6; y <= 21; y++) {
    var h = hw(y), L = 16 - h, R = 16 + h;
    for (x = L; x < R; x++) D.P(x, y, x >= R - 1 ? sks : (x >= R - 2 ? skd : sk));
    if (y >= 20) for (x = L + 1; x < R - 1; x++) if (y === 21) D.P(x, y, skd);
  }
  if (ears) { for (y = 13; y <= 15; y++) { D.P(16 - hw(y) - 1, y, sk); D.P(16 + hw(y), y, sks); } D.P(16 - hw(14) - 1, 14, skd); }
  D.P(12, 15, shade(sk, 0.08)); D.P(19, 15, shade(sk, 0.04)); D.P(11, 16, shade(sk, 0.07)); D.P(12, 16, shade(sk, 0.1)); D.P(13, 17, shade(sk, 0.05)); D.P(15, 21, shade(sk, 0.06));
}

function drawEyes(D, st, ec, blink) {
  var e = EYES[st.eyes], w = e.w, y0 = 13;
  if (blink) { for (var bi = 0; bi < w; bi++) { D.P(14 - w + bi, 14, '#1c1620'); D.P(18 + bi, 14, '#1c1620'); } return; }
  var map = {k:'#1c1620', w:'#ffffff', i:ec, p:shade(ec, -0.55), h:'#ffffff'};
  e.r.forEach(function (row, j) {
    for (var i = 0; i < row.length; i++) {
      var ch = row[i]; if (ch === '.') continue;
      var col = map[ch]; var xl = 14 - w + i, xr = 17 + (w - 1 - i) + 1 - 1; xr = 18 + (w - 1 - i);
      D.P(xl, y0 + j, col); D.P(xr, y0 + j, col);
    }
  });
}
function drawBrows(D, st, hc) {
  var b = BROWS[st.brows]; var c = shade(hc, -0.25);
  b.r.forEach(function (row, j) {
    for (var i = 0; i < row.length; i++) { if (row[i] === '.') continue; D.P(14 - row.length + i, b.y + j, c); D.P(18 + (row.length - 1 - i), b.y + j, c); }
  });
  if (st.brows === 8) D.R(15, 11, 2, 1, c);
}
function drawNose(D, st, sk) {
  var n = NOSE[st.nose], w = NOSE_W[st.nose] || 1, x0 = 16 - Math.ceil(w / 2), c = shade(sk, -0.28);
  n.r.forEach(function (row, j) { for (var i = 0; i < row.length; i++) if (row[i] === 'd') D.P(x0 + i, 15 + j, c); });
}
function drawMouth(D, st, sk) {
  var m = MOUTH[st.mouth], map = {m:'#4a1f2a', l:'#d8465f', t:'#ffffff', o:'#e8707f', g:'#f0c040'};
  var w = 0; m.r.forEach(function (r) { w = Math.max(w, r.length); });
  var x0 = 16 - Math.ceil(w / 2);
  D.S(m.r, x0, m.y, map);
}
function drawBeard(D, st, hw, bc) {
  var b = st.beard; if (!b) return; var c = bc, cd = shade(bc, -0.2), y, x;
  function row(y, a, bb) { D.R(16 - hw(y) + a, y, hw(y) * 2 - a - (bb || 0) - 0, 1, c); }
  switch (b) {
    case 1: for (y = 16; y <= 21; y++) for (x = 16 - hw(y) + 1; x < 16 + hw(y) - 1; x++) if ((x + y) % 2 === 0 && !(y < 18 && x > 13 && x < 18)) D.P(x, y, cd); break;
    case 2: D.R(13, 17, 6, 1, c); break;
    case 3: D.R(12, 16, 8, 2, c); D.P(11, 17, c); D.P(20, 17, c); break;
    case 4: D.R(13, 17, 6, 1, c); D.P(12, 16, c); D.P(11, 15, c); D.P(19, 16, c); D.P(20, 15, c); break;
    case 5: D.R(14, 20, 4, 2, c); D.R(15, 19, 2, 1, c); break;
    case 6: D.R(15, 20, 2, 1, c); break;
    case 7: for (y = 15; y <= 21; y++) { D.P(16 - hw(y), y, c); D.P(15 + hw(y), y, c); } for (x = 16 - hw(21); x < 16 + hw(21); x++) D.P(x, 21, c); break;
    case 8: for (y = 16; y <= 21; y++) row(y, 0); D.R(13, 18, 6, 1, null); break;
    case 9: for (y = 16; y <= 24; y++) { var w = y <= 21 ? hw(y) : Math.max(2, 6 - (y - 21)); D.R(16 - w, y, w * 2, 1, c); } break;
    case 10: for (y = 13; y <= 19; y++) { D.R(16 - hw(y), y, 2, 1, c); D.R(14 + hw(y), y, 2, 1, c); } D.R(13, 17, 6, 1, c); break;
    case 11: D.R(12, 17, 8, 1, c); for (y = 19; y <= 21; y++) { D.R(16 - hw(y) + 1, y, 2, 1, c); D.R(14 + hw(y) - 1, y, 2, 1, c); } D.R(13, 21, 6, 1, c); D.R(13, 17, 6, 1, c); break;
    case 12: D.R(13, 17, 6, 1, c); D.R(14, 20, 4, 1, c); D.R(15, 21, 2, 2, c); break;
    case 13: D.R(13, 17, 6, 1, c); D.R(15, 20, 2, 3, c); break;
    case 14: D.R(13, 17, 6, 1, cd); break;
    case 15: for (y = 16; y <= 21; y++) row(y, 0); D.R(14, 22, 4, 5, c); D.R(14, 22, 1, 5, cd); D.R(15, 27, 2, 1, '#e0b43c'); D.R(13, 18, 6, 1, null); break;
    case 16: for (y = 20; y <= 23; y++) D.R(16 - 5, y, 10, 1, c); break;
    case 17: for (y = 15; y <= 21; y++) row(y, 0); for (y = 22; y <= 28; y++) D.R(16 - (6 - (y - 22) * 0.3 | 0) - 1, y, 14 - ((y - 22) * 0.6 | 0), 1, c); D.R(13, 18, 6, 1, null); break;
  }
}
function drawGlasses(D, st, gc) {
  var g = GLASS[st.glass]; if (!g.r.length) return;
  var lens = shade(gc, 0.55);
  var map = {f:gc, L:shade(gc, 0.45)}, darkLens = (st.glass === 5 || st.glass === 6 || st.glass === 13 || st.glass === 15);
  var rows = g.r, x0 = 14 - 5 + (g.wide ? -1 : 0), y0 = 12;
  var x1 = 10;
  for (var j = 0; j < rows.length; j++) for (var i = 0; i < 5; i++) {
    var ch = rows[j][i]; if (ch === '.') continue;
    var c = map[ch] || gc;
    D.P(x1 + i, y0 + j, c);
    if (!g.one) D.P(31 - (x1 + i), y0 + j, c);
  }
  if (g.b) { D.P(15, 13, gc); D.P(16, 13, gc); }
  if (g.strap) { D.R(8, 13, 2, 2, gc); D.R(22, 13, 2, 2, gc); }
  if (g.wide) { D.R(15, 13, 2, 2, gc); }
  if (g.one) { D.P(21, 17, gc); D.P(21, 18, gc); D.P(21, 19, gc); }
  if (st.glass === 15 && 0) {}
}
function drawMarks(D, st, sk, hw) {
  var m = st.mark; if (!m) return; var d = shade(sk, -0.28), k = shade(sk, -0.4), pink = mix(sk, '#ff6a8a', 0.5), y;
  switch (m) {
    case 1: [[11,16],[13,17],[18,17],[20,16],[12,17]].forEach(function (p) { D.P(p[0], p[1], d); }); break;
    case 2: D.P(12, 19, k); D.P(20, 14, k); break;
    case 3: D.P(19, 18, k); break;
    case 4: D.R(11, 16, 2, 1, pink); D.R(19, 16, 2, 1, pink); break;
    case 5: D.R(10, 16, 3, 2, pink); D.R(19, 16, 3, 2, pink); break;
    case 6: D.R(19, 11, 1, 5, '#b9455a'); D.P(19, 13, sk); break;
    case 7: D.R(11, 16, 1, 3, '#b9455a'); D.P(12, 17, '#b9455a'); break;
    case 8: D.R(12, 9, 8, 1, d); D.R(13, 10, 6, 1, d); break;
    case 9: for (y = 17; y <= 21; y++) for (var x = 16 - hw(y) + 1; x < 16 + hw(y) - 1; x++) if ((x + y) % 2) D.P(x, y, shade(sk, -0.1)); break;
    case 10: D.R(20, 8, 2, 2, '#9a5a3a'); break;
    case 11: D.P(12, 18, d); D.P(19, 18, d); break;
    case 12: D.P(15, 10, '#d8243a'); D.P(16, 10, '#d8243a'); break;
    case 13: D.R(11, 15, 2, 2, '#8a5a9a'); break;
    case 14: D.R(18, 16, 1, 3, '#2a4a8a'); break;
    case 15: for (var xx = 11; xx < 21; xx += 2) { D.P(xx, 16, d); D.P(xx + 1, 17, d); } D.P(14, 15, d); D.P(17, 15, d); break;
  }
}
function drawExtra(D, st, hw, sk, oc) {
  var e = st.extra, g = '#f0c040', s = '#cfd6e0', y;
  var ey = function (side) { return side ? 16 + hw(15) : 15 - hw(15); };
  switch (e) {
    case 1: D.P(ey(0), 16, g); break;
    case 2: D.P(ey(0), 16, g); D.P(ey(1), 16, g); break;
    case 3: D.R(ey(0), 16, 1, 3, g); break;
    case 4: D.R(ey(0), 16, 1, 3, s); D.R(ey(1), 16, 1, 3, s); break;
    case 5: D.R(ey(0), 16, 1, 4, g); D.P(ey(0), 20, '#e0434f'); D.R(ey(1), 16, 1, 4, g); D.P(ey(1), 20, '#e0434f'); break;
    case 6: D.P(ey(0), 16, '#4ad8e8'); D.P(ey(0), 17, '#4ad8e8'); D.P(ey(1), 16, '#e84a9a'); D.P(ey(1), 17, '#e84a9a'); break;
    case 7: D.R(13, 22, 6, 1, '#1a1a22'); D.P(16, 23, g); break;
    case 8: D.P(13, 24, g); D.P(14, 25, g); D.P(15, 26, g); D.P(16, 26, g); D.P(17, 25, g); D.P(18, 24, g); break;
    case 9: D.P(13, 24, s); D.P(18, 24, s); D.P(14, 25, s); D.P(17, 25, s); D.P(15, 26, s); D.P(16, 26, s); D.R(15, 27, 2, 2, '#e0434f'); break;
    case 10: [[12,24],[14,25],[16,26],[17,26],[19,25]].forEach(function (p, i) { D.P(p[0], p[1], '#f4f0e8'); }); D.P(13, 24, '#f4f0e8'); D.P(18, 24, '#f4f0e8'); D.P(15, 25, '#f4f0e8'); break;
    case 11: D.R(13, 24, 2, 2, '#e0434f'); D.R(17, 24, 2, 2, '#e0434f'); D.R(15, 24, 2, 2, '#9a2434'); break;
    case 12: D.R(11, 22, 10, 3, '#e8574a'); D.R(11, 24, 10, 1, '#b83a30'); D.R(11, 22, 10, 1, '#f08a7a'); D.R(18, 25, 3, 5, '#e8574a'); D.R(18, 29, 3, 1, '#b83a30'); break;
    case 13: D.R(12, 22, 8, 2, '#2a6ae0'); D.R(14, 24, 4, 2, '#2a6ae0'); D.R(16, 26, 1, 1, '#2a6ae0'); D.P(14, 23, '#ffffff'); D.P(17, 22, '#ffffff'); break;
    case 14: D.R(10, 26, 1, 2, '#e04a4a'); D.R(10, 28, 2, 2, g); D.P(11, 28, '#fff3a0'); break;
    case 15: D.R(10, 28, 3, 3, '#3a8ae0'); D.P(11, 29, '#ffffff'); break;
    case 16: D.R(10, 13, 4, 3, '#16161c'); D.P(9, 12, '#16161c'); D.R(9, 11, 1, 1, '#16161c'); D.R(14, 12, 8, 1, '#16161c'); D.R(21, 11, 1, 2, '#16161c'); break;
    case 17: for (y = 16; y <= 20; y++) D.R(16 - hw(y), y, hw(y) * 2, 1, '#cfe9f2'); D.R(10, 18, 1, 1, '#9fc8d8'); D.R(21, 18, 1, 1, '#9fc8d8'); D.R(11, 17, 10, 1, '#b4d8e6'); break;
    case 18: D.R(10, 15, 3, 1, '#e8404a'); D.R(10, 17, 3, 1, '#e8404a'); D.R(19, 15, 3, 1, '#e8404a'); D.R(19, 17, 3, 1, '#e8404a'); break;
    case 19: D.R(10, 14, 12, 1, '#2a2a2a'); D.R(11, 15, 2, 2, '#e8404a'); D.R(19, 15, 2, 2, '#e8404a'); break;
    case 20: D.P(11, 16, '#ffd84a'); D.P(12, 17, '#ffd84a'); D.P(10, 17, '#ffd84a'); D.P(11, 18, '#ffd84a'); D.P(20, 16, '#ffd84a'); D.P(19, 17, '#ffd84a'); D.P(21, 17, '#ffd84a'); D.P(20, 18, '#ffd84a'); break;
    case 21: D.R(12, 16, 1, 2, '#6ac8ff'); D.P(12, 18, '#a8e4ff'); break;
    case 22: D.R(14, 15, 4, 1, '#f4d4a4'); D.R(15, 14, 2, 3, '#f4d4a4'); D.P(15, 15, '#d8a060'); break;
    case 23: D.R(18, 16, 3, 2, '#f4d4a4'); D.P(19, 16, '#d8a060'); break;
    case 24: D.R(ey(1) + 0, 11, 2, 2, '#ff7ab0'); D.P(ey(1) + 1, 12, '#ffd84a'); D.P(ey(1), 11, '#ffffff'); break;
    case 25: D.R(ey(1), 11, 1, 3, '#f0c040'); D.P(ey(1), 10, '#e07a7a'); break;
    case 26: D.R(9, 13, 3, 5, '#2a2a34'); D.R(10, 18, 5, 1, '#2a2a34'); D.P(15, 19, '#e8404a'); break;
    case 27: D.R(13, 24, 1, 8, '#e8404a'); D.R(18, 24, 1, 8, '#e8404a'); D.R(13, 30, 6, 2, '#f4f4f4'); D.P(15, 31, '#222222'); break;
    case 28: D.R(9, 24, 2, 8, '#3a3a42'); D.R(21, 24, 2, 8, '#3a3a42'); D.R(9, 24, 1, 8, '#55555e'); break;
    case 29: D.R(21, 7, 4, 3, '#ff5c8a'); D.R(24, 6, 2, 5, '#ff5c8a'); D.P(23, 8, '#ffb0c8'); break;
    case 30: [[4,6],[27,5],[6,18],[26,14],[3,12],[28,24]].forEach(function (p) { D.P(p[0], p[1], '#ffffff'); D.P(p[0] - 1, p[1], '#ffe88a'); D.P(p[0] + 1, p[1], '#ffe88a'); D.P(p[0], p[1] - 1, '#ffe88a'); D.P(p[0], p[1] + 1, '#ffe88a'); }); break;
  }
}
function drawHat(D, st, hc, hw) {
  var h = st.hat; if (!h) return; var c = hc, cd = shade(hc, -0.25), ch = shade(hc, 0.3), y, i;
  switch (h) {
    case 1: D.R(10, 3, 12, 5, c); D.R(11, 2, 10, 1, c); D.R(12, 1, 8, 1, c); D.R(9, 7, 14, 2, cd); D.R(14, -1 + 0, 4, 1, ch); for (i = 11; i < 21; i += 2) D.R(i, 3, 1, 4, cd); D.R(15, 0, 2, 1, ch); break;
    case 2: D.R(10, 3, 12, 4, c); D.R(11, 2, 10, 1, c); D.R(12, 6, 12, 1, cd); D.R(21, 7, 5, 1, cd); D.R(10, 3, 1, 4, cd); D.R(15, 2, 2, 1, ch); D.R(10, 6, 12, 1, shade(c, -0.12)); break;
    case 3: D.R(10, 3, 12, 4, c); D.R(11, 2, 10, 1, c); D.R(7, 6, 4, 1, cd); D.R(10, 6, 12, 1, shade(c, -0.12)); break;
    case 4: D.R(10, 2, 12, 4, c); D.R(8, 6, 16, 2, cd); D.R(10, 5, 12, 1, shade(c, 0.1)); D.R(11, 1, 10, 1, c); break;
    case 5: D.R(11, 2, 10, 4, c); D.R(11, 3, 10, 1, cd); D.R(7, 6, 18, 2, cd); D.R(11, 5, 10, 1, '#1a1a22'); D.R(13, 2, 2, 1, shade(c, 0.25)); break;
    case 6: D.R(11, -3 + 3, 10, 5, '#1a1a22'); D.R(10, 6, 12, 1, c); D.R(8, 7, 16, 1, '#1a1a22'); D.R(11, 1, 10, 1, '#1a1a22'); D.R(11, 2, 1, 4, '#33333c'); D.R(10, 5, 12, 1, c); break;
    case 7: D.R(11, 1, 10, 5, c); D.R(5, 6, 22, 2, cd); D.R(4, 5, 2, 2, cd); D.R(26, 5, 2, 2, cd); D.R(11, 5, 10, 1, '#e0b43c'); D.R(14, 1, 4, 1, shade(c, -0.1)); D.R(15, 2, 2, 2, cd); break;
    case 8: D.R(8, 4, 15, 3, c); D.R(10, 3, 11, 1, c); D.R(12, 2, 8, 1, c); D.R(15, 1, 2, 1, cd); D.R(8, 6, 15, 1, cd); break;
    case 9: D.R(9, 6, 14, 2, c); D.R(11, 4, 10, 2, c); D.R(13, 2, 6, 2, c); D.R(15, 0, 3, 2, c); D.R(17, -1, 1, 1, c); D.R(9, 7, 14, 1, cd); D.R(15, 4, 1, 1, '#ffd84a'); D.R(18, 6, 1, 1, '#ffd84a'); D.R(12, 6, 1, 1, '#ffd84a'); break;
    case 10: D.R(8, 6, 16, 2, '#1a1a22'); D.R(11, 4, 10, 2, '#1a1a22'); D.R(13, 2, 6, 2, '#1a1a22'); D.R(15, 0, 3, 2, '#1a1a22'); D.R(17, -1, 2, 1, '#1a1a22'); D.R(11, 5, 10, 1, c); D.R(14, 5, 3, 1, '#e0b43c'); break;
    case 11: D.R(10, 3, 12, 4, '#f0c040'); D.R(10, 1, 2, 2, '#f0c040'); D.R(15, 0, 2, 3, '#f0c040'); D.R(20, 1, 2, 2, '#f0c040'); D.R(11, 2, 10, 1, '#f0c040'); D.R(10, 6, 12, 1, '#c89a20'); D.P(13, 4, '#e0434f'); D.P(16, 4, '#4ad8e8'); D.P(19, 4, '#e0434f'); break;
    case 12: D.R(11, 5, 10, 1, '#cfd6e0'); D.P(15, 4, '#cfd6e0'); D.P(16, 3, '#cfd6e0'); D.P(16, 4, '#ff5cae'); D.P(14, 4, '#cfd6e0'); D.P(17, 4, '#cfd6e0'); D.P(18, 5, '#cfd6e0'); break;
    case 13: D.R(10, 6, 12, 2, c); D.R(10, 6, 12, 1, ch); D.R(21, 6, 1, 2, cd); break;
    case 14: D.R(10, 4, 12, 4, c); D.R(10, 4, 12, 1, ch); for (i = 11; i < 21; i += 3) D.P(i, 6, '#ffffff'); D.R(21, 7, 4, 3, c); D.P(23, 8, cd); break;
    case 15: D.R(10, 3, 12, 3, '#e8c878'); D.R(4, 6, 24, 2, '#d8b060'); D.R(11, 2, 10, 1, '#e8c878'); D.R(10, 5, 12, 1, c); D.R(4, 7, 24, 1, '#b89040'); break;
    case 16: D.R(10, 2, 12, 5, '#8a96a8'); D.R(11, 1, 10, 1, '#8a96a8'); D.R(15, 3, 2, 4, '#5a6478'); D.R(10, 6, 12, 1, '#aab4c4'); D.R(11, 2, 3, 1, '#d6dce8'); D.R(10, 7, 3, 4, '#8a96a8'); D.R(19, 7, 3, 4, '#6a7488'); break;
    case 17: D.R(10, 3, 12, 4, '#8a96a8'); D.R(11, 2, 10, 1, '#8a96a8'); D.R(10, 6, 12, 1, '#c8d0dc'); D.R(5, 2, 3, 2, '#f4f0e0'); D.R(4, 0, 2, 3, '#f4f0e0'); D.R(24, 2, 3, 2, '#f4f0e0'); D.R(26, 0, 2, 3, '#f4f0e0'); D.R(7, 3, 3, 1, '#f4f0e0'); D.R(22, 3, 3, 1, '#f4f0e0'); D.R(15, 2, 2, 4, '#c8d0dc'); break;
    case 18: D.R(9, 5, 14, 3, c); D.R(11, 3, 10, 2, c); D.R(13, 2, 6, 1, c); D.R(9, 7, 14, 1, '#f4f4f4'); D.R(14, 4, 4, 1, '#ffffff'); D.P(15, 5, '#1a1a22'); D.P(16, 5, '#1a1a22'); D.R(12, 3, 1, 1, cd); break;
    case 19: D.R(10, 3, 12, 4, '#d8343e'); D.R(11, 2, 10, 1, '#d8343e'); D.R(9, 6, 14, 2, '#f4f4f4'); D.R(22, 1, 4, 5, '#d8343e'); D.R(24, 5, 3, 2, '#f4f4f4'); D.R(25, 6, 1, 1, '#ffffff'); break;
    case 20: D.R(10, 4, 12, 3, '#f8f8f8'); D.R(8, 1, 16, 4, '#f8f8f8'); D.R(10, 0, 12, 1, '#f8f8f8'); D.R(10, 6, 12, 1, '#dcdcdc'); D.R(10, 5, 12, 1, '#e8e8e8'); D.R(11, 2, 1, 3, '#e8e8e8'); D.R(20, 2, 1, 3, '#e8e8e8'); break;
    case 21: D.R(10, 3, 12, 4, '#f0c020'); D.R(11, 2, 10, 1, '#f0c020'); D.R(8, 6, 16, 2, '#d8a810'); D.R(14, 1, 4, 3, '#f0c020'); D.R(15, 1, 1, 3, '#f8e070'); break;
    case 22: D.R(10, 3, 12, 1, '#3a3a42'); D.R(9, 4, 2, 7, '#3a3a42'); D.R(21, 4, 2, 7, '#3a3a42'); D.R(7, 8, 3, 5, c); D.R(22, 8, 3, 5, c); D.R(7, 8, 1, 5, ch); D.R(11, 2, 10, 1, '#3a3a42'); D.R(7, 8, 3, 1, ch); break;
    case 23: D.R(9, 3, 4, 4, c); D.R(19, 3, 4, 4, c); D.R(10, 4, 2, 2, '#ff9ab0'); D.R(20, 4, 2, 2, '#ff9ab0'); D.R(10, 2, 2, 1, c); D.R(20, 2, 2, 1, c); D.R(11, 1, 1, 1, c); D.R(20, 1, 1, 1, c); break;
    case 24: D.R(10, 0, 3, 7, '#f6f6f6'); D.R(19, 0, 3, 7, '#f6f6f6'); D.R(11, 1, 1, 5, '#ff9ab0'); D.R(20, 1, 1, 5, '#ff9ab0'); D.R(11, 6, 10, 1, '#f6f6f6'); break;
    case 25: D.R(8, 2, 3, 5, '#d8d0c0'); D.R(7, 0, 2, 3, '#e8e0d0'); D.R(21, 2, 3, 5, '#d8d0c0'); D.R(23, 0, 2, 3, '#e8e0d0'); D.R(10, 5, 12, 2, '#3a2a2a'); break;
    case 26: D.R(12, -1, 8, 1, '#ffe88a'); D.R(11, 0, 1, 1, '#ffe88a'); D.R(20, 0, 1, 1, '#ffe88a'); D.R(12, 1, 8, 1, '#ffe88a'); D.R(13, 0, 6, 1, '#fff8c8'); break;
    case 27: D.R(8, 1, 1, 6, '#9a6a3a'); D.R(23, 1, 1, 6, '#9a6a3a'); D.R(6, 1, 3, 1, '#9a6a3a'); D.R(23, 1, 3, 1, '#9a6a3a'); D.R(7, 4, 2, 1, '#9a6a3a'); D.R(23, 4, 2, 1, '#9a6a3a'); D.R(5, 0, 1, 2, '#9a6a3a'); D.R(26, 0, 1, 2, '#9a6a3a'); D.R(10, 6, 12, 1, '#7a5a30'); break;
    case 28: D.R(10, 5, 12, 2, '#3aa84a'); for (i = 11; i < 21; i += 3) { D.R(i, 4, 2, 2, ['#ff7ab0', '#ffd84a', '#8ad8ff', '#ff9a5a'][(i / 3 | 0) % 4]); D.P(i, 5, '#ffffff'); } break;
    case 29: D.R(11, 5, 10, 1, c); D.R(12, 3, 8, 2, c); D.R(14, 1, 4, 2, c); D.R(15, 0, 2, 1, '#ffd84a'); D.R(13, 4, 1, 1, '#ffffff'); D.R(17, 3, 1, 1, '#ffffff'); D.R(15, 2, 1, 1, ch); break;
    case 30: D.R(12, 3, 9, 2, '#1a1a22'); D.R(14, 1, 5, 2, '#1a1a22'); D.R(13, 4, 7, 1, c); D.R(21, 5, 2, 3, '#1a1a22'); break;
    case 31: D.R(11, 2, 10, 3, c); D.R(13, 1, 6, 1, c); D.R(2, 5, 28, 2, cd); D.R(8, 4, 16, 1, c); D.R(11, 4, 10, 1, '#e0b43c'); D.R(1, 6, 1, 1, cd); D.R(30, 6, 1, 1, cd); D.R(2, 5, 28, 1, ch); break;
  }
}
function bgPattern(D, st, base) {
  var p = st.bgP, dk = shade(base, -0.09), lt = shade(base, 0.28), x, y;
  D.R(0, 0, N, CH, base);
  for (y = 0; y < CH; y++) for (x = 0; x < N; x++) {
    var v = 0;
    switch (p) {
      case 1: v = (x % 4 === 1 && y % 4 === 1) ? 2 : 0; break;
      case 2: v = (x % 4 === 0 || y % 4 === 0) ? 1 : 0; break;
      case 3: v = (y % 4 < 2) ? 1 : 0; break;
      case 4: v = (x % 4 < 2) ? 1 : 0; break;
      case 5: v = ((x + y) % 6 < 2) ? 1 : 0; break;
      case 6: v = ((x >> 2) + (y >> 2)) % 2 ? 1 : 0; break;
      case 7: v = ((x * 7 + y * 13) % 29 === 0) ? 2 : 0; break;
      case 8: v = Math.min(x, y, 31 - x, CH - 1 - y) < 2 ? 2 : (Math.min(x, y, 31 - x, CH - 1 - y) < 4 ? 1 : 0); break;
      case 9: v = (Math.floor(y / 6) % 2) ? 1 : 0; break;
      case 10: v = (Math.floor(Math.atan2(y - CH / 2, x - 16) / (Math.PI / 8) + 16) % 2) ? 1 : 0; break;
      case 11: v = (y % 4 === 0 || (x + ((y >> 2) % 2) * 4) % 8 === 0) ? 1 : 0; break;
      case 12: v = ((y + Math.round(Math.sin(x / 2.4) * 2)) % 6 === 0) ? 1 : 0; break;
      case 13: v = ((x % 8 === 3 && (y % 8 >= 2 && y % 8 <= 4)) || (y % 8 === 3 && (x % 8 >= 2 && x % 8 <= 4))) ? 2 : 0; break;
      case 14: v = ((x + y * 3) % 9 === 0) ? 1 : 0; break;
      case 15: v = ((x * 5 + y * 11) % 17 === 0) ? 2 : (((x * 3 + y * 7) % 23 === 0) ? 1 : 0); break;
    }
    if (v === 1) D.P(x, y, dk); else if (v === 2) D.P(x, y, lt);
  }
}
function drawFrame(D, st, bg) {
  var f = st.frame; if (!f) return; var c = shade(bg, -0.5), H = CH, x, y;
  for (y = 0; y < H; y++) for (x = 0; x < N; x++) {
    var d = Math.min(x, y, N - 1 - x, H - 1 - y), cx = Math.min(x, N - 1 - x), cy = Math.min(y, H - 1 - y), col = null;
    switch (f) {
      case 1: if (d === 0) col = c; break;
      case 2: if (d === 0 || d === 2) col = c; break;
      case 3: if (d === 0 && (x + y) % 2 === 0) col = c; break;
      case 4: if (d === 0 && cx < 6 && cy < 6) col = c; break;
      case 5: if ((d === 0 && !(cx < 2 && cy < 2)) || (cx === 1 && cy === 1)) col = c; break;
      case 6: if (d <= 1) col = c; break;
      case 7: if (d <= 1 && ((x % 4 === 0 && (y < 2 || y >= H - 2)) || (y % 4 === 0 && (x < 2 || x >= N - 2)))) col = c; break;
      case 8: if (y < 3 || y >= H - 3) col = ((y === 1 || y === H - 2) && x % 4 === 1) ? '#f4f4f4' : '#1a1a22'; break;
      case 9: if (d === 0) col = (x + y) % 2 ? '#1a1a22' : '#f4f4f4'; break;
      case 10: if (d === 1 && (x + y) % 3 === 0) col = c; break;
      case 11: if (cx < 2 && cy < 2 && cx + cy < 2) col = cx + cy === 0 ? '#ffd84a' : '#fff3a0'; break;
      case 12: if (d === 0) col = '#e0b43c'; else if (d === 1 && (x + y) % 3) col = '#c89a20'; break;
      case 13: if (x >= N - 2 || y >= H - 2) col = (x >= N - 1 || y >= H - 1) ? c : shade(bg, -0.25); break;
    }
    if (col) D.P(x, y, col);
  }
}
function drawWink(D, st, sk, hw) {
  var w = Math.max(2, EYES[st.eyes].w), left = st.wink === 1, x0 = left ? 14 - w : 18, i;
  for (var y = 13; y <= 15; y++) for (i = 0; i < w; i++) { var x = x0 + i, R = 16 + hw(y); D.P(x, y, x >= R - 1 ? shade(sk, -0.18) : (x >= R - 2 ? shade(sk, -0.1) : sk)); }
  for (i = 0; i < w; i++) D.P(x0 + i, 14, '#1c1620'); D.P(left ? x0 : x0 + w - 1, 13, '#1c1620');
}
function earring(D, x, k) {
  var g = '#f0c040', s2 = '#cfd6e0';
  switch (k) {
    case 1: D.P(x, 16, g); break;
    case 2: D.R(x, 16, 1, 3, s2); break;
    case 3: D.R(x, 16, 1, 4, g); D.P(x, 20, '#e0434f'); break;
    case 4: D.P(x, 16, '#4ad8e8'); D.P(x, 17, '#7af0ff'); break;
    case 5: D.R(x, 13, 1, 2, s2); D.P(x, 15, g); break;
    case 6: D.P(x, 16, '#ffe066'); D.P(x, 17, '#fff3a0'); D.P(x + (x < 16 ? -1 : 1), 17, '#ffe066'); break;
  }
}
function drawEars(D, st, hw) { if (st.earL) earring(D, 15 - hw(15), st.earL); if (st.earR) earring(D, 16 + hw(15), st.earR); }
function drawScar(D, st) {
  var c = '#b9455a'; switch (st.scar) {
    case 1: D.R(12, 11, 1, 5, c); D.P(12, 13, '#f4d4c0'); break;
    case 2: D.R(19, 11, 1, 5, c); D.P(19, 13, '#f4d4c0'); break;
    case 3: D.R(11, 16, 1, 3, c); D.P(12, 17, c); break;
    case 4: D.R(20, 16, 1, 3, c); D.P(19, 17, c); break;
    case 5: D.P(17, 8, c); D.P(16, 9, c); D.P(15, 10, c); break;
    case 6: D.R(15, 20, 3, 1, c); D.P(16, 21, c); break;
  }
}
function pose(D, st, sk, c) {
  var p = st.pose; if (!p) return; var cd = shade(c, -0.2), ch = shade(c, 0.2), sd = shade(sk, -0.16), full = CH > 32;
  if (p === 5) { if (full) { D.R(7, 36, 2, 2, c); D.R(23, 36, 2, 2, cd); } return; }
  if (p === 1) { D.C(23, 26, 2, 14); D.R(24, 16, 2, 10, c); D.R(24, 12, 3, 4, sk); D.P(26, 12, sd); D.P(26, 13, sd); return; }
  D.C(7, 26, 2, 14); D.C(23, 26, 2, 14);
  if (p === 2) { D.R(6, 26, 2, 4, c); D.R(7, 30, 2, 2, c); D.R(9, 32, 2, 2, sk); D.R(24, 26, 2, 4, cd); D.R(23, 30, 2, 2, cd); D.R(21, 32, 2, 2, sd); }
  if (p === 3) { D.R(7, 26, 2, 3, c); D.R(23, 26, 2, 3, cd); D.R(8, 28, 16, 3, c); D.R(8, 28, 16, 1, ch); D.R(8, 30, 16, 1, cd); D.R(8, 29, 2, 2, sk); D.R(22, 29, 2, 2, sd); }
  if (p === 4) { D.R(6, 16, 2, 10, c); D.R(5, 12, 3, 4, sk); D.R(24, 16, 2, 10, cd); D.R(24, 12, 3, 4, sd); }
}
function legs(D, st, sk) {
  var P = PANTS[st.pants], c = pantsc[st.pantsC], cd = shade(c, -0.22), ch = shade(c, 0.2), kind = P[1], ey = P[2], w = P[3] || 6, ex = P[4], xt = P[5], y, i;
  var lx = w === 7 ? 8 : 9, rx = w === 7 ? 17 : 22 - w + 1, skd = shade(sk, -0.16);
  function skinLegs(from) { for (var yy = from; yy <= 51; yy++) { D.R(11, yy, 4, 1, sk); D.R(17, yy, 4, 1, sk); D.P(14, yy, skd); D.P(20, yy, skd); } }
  if (kind === 'p') {
    D.R(9, 40, 14, 3, c); D.R(9, 40, 14, 1, shade(c, -0.4)); D.P(15, 40, '#e0b43c'); D.P(16, 40, '#e0b43c');
    for (y = 43; y <= ey; y++) { var fl = (ex === 1 && y >= 48) ? 1 : 0; D.R(lx - fl, y, w + fl, 1, c); D.R(rx, y, w + fl, 1, c); D.P(lx + w - 1, y, cd); D.P(rx + w + fl - 1, y, cd); }
    if (xt === 'cuff') for (y = 50; y <= 51; y++) { D.R(lx, y, w, 1, cd); D.R(rx, y, w, 1, cd); }
    if (xt === 'cargo') { D.R(lx + 1, 45, 3, 3, cd); D.R(rx + 2, 45, 3, 3, cd); D.R(lx + 1, 45, 3, 1, ch); D.R(rx + 2, 45, 3, 1, ch); }
    if (xt === 'shine') for (y = 44; y <= 48; y++) { D.P(lx + 1, y, ch); D.P(rx + w - 2, y, ch); }
    if (xt === 'crease') for (y = 43; y <= 51; y++) { D.P(lx + 2, y, cd); D.P(rx + 2, y, cd); }
    if (ey < 51) skinLegs(ey + 1);
  } else {
    D.R(9, 40, 14, 1, shade(c, -0.4));
    for (y = 40; y <= ey; y++) {
      var half = 7 + (((y - 40) / 3) | 0); D.R(16 - half, y, half * 2, 1, c); D.P(15 + half, y, cd);
      for (i = 16 - half; i < 16 + half; i += 3) if (y > 41) D.P(i, y, xt === 'plaid' ? ch : cd);
      if (xt === 'plaid' && y % 3 === 0) D.R(16 - half, y, half * 2, 1, ch);
    }
    if (ey < 51) skinLegs(ey + 1);
  }
}
function drawShoes(D, st, sk) {
  var c = shoec[st.shoesC], d = shade(c, -0.28), h = shade(c, 0.35), W = '#f4f4f4', skd = shade(sk, -0.16);
  switch (st.shoes) {
    case 0: D.MR(8, 52, 7, 3, c); D.MR(8, 55, 7, 1, W); D.MR(9, 52, 4, 1, h); D.MR(11, 53, 1, 1, W); D.MR(9, 54, 5, 1, d); break;
    case 1: D.MR(8, 48, 7, 8, c); D.MR(8, 48, 7, 1, d); D.MR(8, 55, 7, 1, d); D.MR(9, 49, 1, 5, h); break;
    case 2: D.MR(9, 52, 6, 3, sk); D.MR(9, 53, 5, 1, c); D.MR(8, 55, 7, 1, c); D.MR(9, 54, 1, 1, skd); break;
    case 3: D.MR(8, 53, 7, 2, c); D.MR(9, 52, 4, 1, c); D.MR(8, 55, 7, 1, d); D.MR(9, 53, 3, 1, h); break;
    case 4: D.MR(9, 52, 5, 2, c); D.MR(9, 54, 1, 2, d); D.MR(13, 54, 1, 1, c); D.MR(10, 52, 2, 1, h); break;
    case 5: D.MR(9, 52, 6, 3, sk); D.MR(9, 55, 6, 1, skd); D.MR(9, 54, 1, 1, skd); break;
    case 6: D.MR(8, 50, 7, 6, c); D.MR(8, 55, 7, 1, W); D.MR(9, 50, 5, 1, W); D.MR(9, 52, 5, 1, h); D.MR(9, 53, 1, 1, W); break;
    case 7: D.MR(8, 52, 7, 4, c); D.MR(8, 55, 7, 1, d); D.MR(9, 53, 1, 1, d); D.MR(11, 53, 1, 1, d); D.MR(9, 52, 5, 1, h); break;
    case 8: D.MR(8, 53, 7, 3, c); D.MR(8, 53, 7, 1, h); D.MR(8, 55, 7, 1, d); break;
    case 9: D.MR(8, 47, 7, 9, c); D.MR(8, 47, 7, 1, h); D.MR(8, 55, 7, 1, d); D.MR(9, 49, 1, 5, h); break;
  }
}

/* ---------- compose ---------- */
function clampState(st) {
  var o = {}; KEYS.forEach(function (k) { var v = parseInt(st[k], 10); if (isNaN(v) || v < 0) v = DEFAULT[k]; o[k] = Math.min(LEN[k] - 1, v); }); return o;
}
function render(stIn, opt) {
  opt = opt || {}; var st = clampState(stIn); CH = st.body ? 56 : 32;
  var fg = mk(CH), D = new Drawer(fg), hw = hwFn(st.face), sk = skin[st.skin], hc = hair[st.hairC], hn = HAIR[st.hair][0], hobj = HAIR[st.hair][1], dy = opt.dy || 0, oc = outc[st.outfitC], y, x;
  D.oy = dy; hairBack(D, hobj, hc, hw, hn);
  D.oy = 0; torso(D, st, sk, oc); pose(D, st, sk, oc); if (CH > 32) { legs(D, st, sk); drawShoes(D, st, sk); }
  D.oy = dy;
  drawHead(D, st, sk, hw, !hobj.hideEars);
  drawMarks(D, st, sk, hw);
  drawBeard(D, st, hw, hair[st.beardC]);
  drawNose(D, st, sk); drawMouth(D, st, sk); drawEyes(D, st, eyec[st.eyeC], opt.blink); if (st.wink) drawWink(D, st, sk, hw); drawBrows(D, st, hc);
  var hf = mk(CH), HD = new Drawer(hf); HD.oy = dy; hairFront(HD, hobj, hc, hw, st, hn);
  var ss = {}; ss[sk] = 1; ss[shade(sk, -0.1)] = 1; ss[shade(sk, -0.18)] = 1;
  for (y = 0; y < CH - 1; y++) for (x = 0; x < N; x++) if (hf[y][x] && !hf[y + 1][x]) { var b = fg[y + 1][x]; if (b && ss[b]) fg[y + 1][x] = shade(b, -0.14); }
  for (y = 0; y < CH; y++) for (x = 0; x < N; x++) if (hf[y][x]) fg[y][x] = hf[y][x];
  drawScar(D, st);
  drawGlasses(D, st, glc[st.glassC]);
  drawExtra(D, st, hw, sk, oc);
  drawEars(D, st, hw);
  drawHat(D, st, hatc[st.hatC], hw);
  D.oy = 0; var p = PETS[st.pet]; if (p && p.r) D.S(p.r, 0, CH - 7, Object.assign({K:'#1c1620'}, p.m));
  if (opt.outline !== false) {
    var ol = '#2b2233', add = [];
    for (y = 0; y < CH; y++) for (x = 0; x < N; x++) if (!fg[y][x]) {
      if ((y > 0 && fg[y - 1][x]) || (y < CH - 1 && fg[y + 1][x]) || (x > 0 && fg[y][x - 1]) || (x < N - 1 && fg[y][x + 1])) add.push([x, y]);
    }
    add.forEach(function (a) { fg[a[1]][a[0]] = ol; });
  }
  var out = mk(CH), O = new Drawer(out);
  if (!opt.transparent) { bgPattern(O, st, bgc[st.bgC]); drawFrame(O, st, bgc[st.bgC]); }
  for (y = 0; y < CH; y++) for (x = 0; x < N; x++) if (fg[y][x]) out[y][x] = fg[y][x];
  if (opt.sticker) {
    var ring = [];
    for (y = 0; y < CH; y++) for (x = 0; x < N; x++) if (!out[y][x]) { var near = false; for (var j = -1; j <= 1 && !near; j++) for (var i = -1; i <= 1; i++) if (out[y + j] && out[y + j][x + i]) { near = true; break; } if (near) ring.push([x, y]); }
    ring.forEach(function (a) { out[a[1]][a[0]] = '#ffffff'; });
  }
  if (opt.flip) for (y = 0; y < CH; y++) out[y].reverse();
  return out;
}
function toSVG(grid, scale) {
  scale = scale || 16; var H = grid.length, s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + N * scale + '" height="' + H * scale + '" viewBox="0 0 ' + N + ' ' + H + '" shape-rendering="crispEdges">';
  for (var y = 0; y < H; y++) { var x = 0; while (x < N) { var c = grid[y][x]; if (!c) { x++; continue; } var e = x; while (e + 1 < N && grid[y][e + 1] === c) e++; s += '<rect x="' + x + '" y="' + y + '" width="' + (e - x + 1) + '" height="1" fill="' + c + '"/>'; x = e + 1; } }
  return s + '</svg>';
}

var NAMES = {face:FACES.map(function (f) { return f[0]; }), hair:HAIR.map(function (f) { return f[0]; }), eyes:EYES.map(function (f) { return f.n; }), brows:BROWS.map(function (f) { return f.n; }),
  nose:NOSE.map(function (f) { return f.n; }), mouth:MOUTH.map(function (f) { return f.n; }), beard:BEARD, glass:GLASS.map(function (f) { return f.n; }),
  outfit:(function () { var a = []; for (var p = 0; p < 3; p++) for (var c = 0; c < 12; c++) a.push(OUT_COLLAR[c] + (p ? ' ' + OUT_PAT[p] : '')); return a; })(),
  hat:HATS, extra:EXTRAS, mark:MARKS, bgP:BGP, frame:FRAMES, pet:PETS.map(function (f) { return f.n; }),
  body:BODY, pose:POSES, pants:PANTS.map(function (f) { return f[0]; }), shoes:SHOES, wink:WINK, earL:EARS, earR:EARS, scar:SCARS};
function idx(k, n) { var i = NAMES[k] ? NAMES[k].indexOf(n) : -1; return i < 0 ? 0 : i; }
function mkState(o) { var s2 = Object.assign({}, DEFAULT); for (var k in o) s2[k] = typeof o[k] === 'string' ? idx(k, o[k]) : o[k]; return clampState(s2); }

var EXPR = [
 ['Happy', {eyes:'Happy', brows:'Arched', mouth:'Grin'}], ['Laughing', {eyes:'Squint', brows:'High Arch', mouth:'Laugh'}], ['Angry', {eyes:'Narrow', brows:'Angry', mouth:'Gritted'}],
 ['Sleepy', {eyes:'Sleepy', brows:'Soft', mouth:'Small O'}], ['Surprised', {eyes:'Surprised', brows:'High Arch', mouth:'Shock'}], ['Sad', {eyes:'Droop', brows:'Sad', mouth:'Frown'}],
 ['Cool', {eyes:'Narrow', brows:'Flat', mouth:'Smirk'}], ['Cute', {eyes:'Cute', brows:'Soft', mouth:'Tiny Smile'}], ['Love', {eyes:'Heart', brows:'Arched', mouth:'Kiss'}],
 ['Silly', {eyes:'Spiral', brows:'Raised', mouth:'Tongue'}], ['Wink', {eyes:'Round', brows:'Raised', mouth:'Smirk', wink:'Right'}], ['Determined', {eyes:'Slit', brows:'Thick', mouth:'Flat'}],
 ['Dizzy', {eyes:'Cross', brows:'Dash', mouth:'Whistle'}], ['Calm', {eyes:'Anime', brows:'Soft', mouth:'Neutral Soft'}]
];
function applyExpression(st, i) { var o = Object.assign({wink:'None'}, EXPR[i][1]), s2 = Object.assign({}, st); for (var k in o) s2[k] = typeof o[k] === 'string' ? idx(k, o[k]) : o[k]; return clampState(s2); }
var STICKERS = ['Happy', 'Angry', 'Sleepy', 'Surprised', 'Sad', 'Wink'];

var PRESETS = [
 ['Wizard', {face:'Oval', skin:1, hair:'Long Straight', hairC:13, beard:'Full Long', beardC:13, glass:'Round', glassC:1, hat:'Wizard', hatC:8, eyes:'Round', eyeC:5, brows:'Bushy', mouth:'Neutral Soft', outfit:'Robe', outfitC:28, bgC:31, bgP:'Stars', extra:'Pendant', pants:'Long Skirt', pantsC:3, shoes:'Boots', shoesC:4}],
 ['Robot', {face:'Block', skin:22, hair:'Bald', eyes:'Pip', eyeC:5, brows:'None', nose:'None', mouth:'Flat', glass:'Visor', glassC:6, hat:'Headphones', hatC:20, outfit:'Armor', outfitC:3, extra:'Headset Mic', bgP:'Grid', bgC:12, pet:'Robot', pants:'Joggers', pantsC:5, shoes:'Hi-Tops', shoesC:8}],
 ['Student', {face:'Round', skin:2, hair:'Side Part', hairC:4, glass:'Nerd', glassC:0, outfit:'Shirt+Tie', outfitC:16, extra:'Strap', eyes:'Round', eyeC:4, brows:'Flat', mouth:'Smile', bgC:20, bgP:'Stripes H', pants:'Jeans', pantsC:0, shoes:'Sneakers', shoesC:2}],
 ['Gamer', {face:'Square', skin:6, hair:'Spiky', hairC:24, hat:'Headphones', hatC:3, glass:'Pixel Deal', glassC:0, outfit:'Hoodie', outfitC:24, mouth:'Smirk', eyes:'Plain', brows:'Slant', extra:'Headset Mic', bgP:'Grid', bgC:7, pet:'Slime', pants:'Cargo', pantsC:3, shoes:'Hi-Tops', shoesC:3}],
 ['Pirate', {face:'Jaw', skin:4, hair:'Long Wavy', hairC:1, hat:'Pirate', hatC:12, beard:'Full Short', beardC:1, extra:'Eye Patch', outfit:'Jersey Striped', outfitC:2, mouth:'Grin', eyes:'Narrow', brows:'Thick', scar:'Right Cheek', bgC:26, bgP:'Waves', pants:'Baggy', pantsC:3, shoes:'Boots', shoesC:4}],
 ['Knight', {face:'Square', skin:3, hair:'Short', hairC:2, hat:'Helmet', outfit:'Armor', outfitC:3, eyes:'Narrow', brows:'Thick', mouth:'Flat', pose:'Hips', bgP:'Bricks', bgC:3, pants:'Leggings', pantsC:5, shoes:'Boots', shoesC:8}],
 ['Chef', {face:'Chubby', skin:1, hair:'Short', hairC:5, hat:'Chef', beard:'Thin Stache', beardC:5, outfit:'Blazer', outfitC:3, mouth:'Grin', eyes:'Happy', brows:'Arched', bgC:2, bgP:'Checker', pants:'Pleated', pantsC:3, shoes:'Dress Shoes', shoesC:1}],
 ['Rockstar', {face:'Heart', skin:8, hair:'Mullet', hairC:20, glass:'Sunglasses', outfit:'Jersey', outfitC:4, earR:'Hoop', mouth:'Smirk', extra:'Chain', bgP:'Sunburst', bgC:34, pose:'Cheer', pants:'Jeans', pantsC:3, shoes:'Hi-Tops', shoesC:2}],
 ['Cowboy', {face:'Jaw', skin:5, hair:'Short', hairC:3, hat:'Cowboy', hatC:15, beard:'Handlebar', beardC:3, extra:'Neck Bandana', outfit:'V-Neck', outfitC:13, mouth:'Smirk', eyes:'Narrow', bgC:5, bgP:'Sunburst', pants:'Jeans', pantsC:0, shoes:'Boots', shoesC:4}],
 ['Princess', {face:'Heart', skin:1, hair:'Long Wavy', hairC:9, hat:'Tiara', outfit:'Off-Shoulder', outfitC:21, extra:'Pearls', earL:'Gem', mouth:'Lipstick Smile', eyes:'Sparkle', brows:'Arched', mark:'Blush', bgC:36, bgP:'Dots', pants:'Long Skirt', pantsC:13, shoes:'Heels', shoesC:2}]
].map(function (a) { return {n:a[0], s:mkState(a[1])}; });

function frames(st, kind, opt) {
  opt = opt || {}; var seq;
  if (kind === 'blink') seq = [{d:1500}, {b:1, d:110}];
  else if (kind === 'bounce') seq = [{d:280}, {dy:1, d:280}];
  else seq = [{d:220}, {d:220}, {d:220}, {dy:1, d:220}, {dy:1, d:220}, {dy:1, b:1, d:140}, {d:220}, {d:220}];
  var g = [], d = []; seq.forEach(function (f) { g.push(render(st, Object.assign({}, opt, {blink:!!f.b, dy:f.dy || 0}))); d.push(f.d); });
  return {grids:g, delays:d};
}
function randomState(base, locks) {
  var st = {}, o; locks = locks || {}; base = base ? clampState(base) : DEFAULT;
  KEYS.forEach(function (k) { st[k] = Math.floor(Math.random() * LEN[k]); });
  st.skin = Math.random() < 0.88 ? Math.floor(Math.random() * 16) : st.skin;
  st.hairC = Math.random() < 0.7 ? Math.floor(Math.random() * 16) : st.hairC;
  st.eyeC = Math.random() < 0.8 ? Math.floor(Math.random() * 14) : st.eyeC;
  st.beard = Math.random() < 0.7 ? 0 : st.beard; st.glass = Math.random() < 0.6 ? 0 : st.glass; st.hat = Math.random() < 0.65 ? 0 : st.hat;
  st.extra = Math.random() < 0.6 ? 0 : st.extra; st.mark = Math.random() < 0.55 ? 0 : st.mark; st.pet = Math.random() < 0.75 ? 0 : st.pet; st.frame = Math.random() < 0.6 ? 0 : st.frame;
  st.wink = Math.random() < 0.88 ? 0 : st.wink; st.earL = Math.random() < 0.8 ? 0 : st.earL; st.earR = Math.random() < 0.8 ? 0 : st.earR; st.scar = Math.random() < 0.85 ? 0 : st.scar;
  st.pose = Math.random() < 0.5 ? 0 : st.pose; st.body = base.body;
  KEYS.forEach(function (k) { if (locks[k]) st[k] = base[k]; });
  if (!locks.beardC) st.beardC = st.hairC;
  return st;
}

var API = {N:N, KEYS:KEYS, LEN:LEN, TOTAL:TOTAL, DEFAULT:DEFAULT, DATA:DATA, render:render, toSVG:toSVG, randomState:randomState, clampState:clampState, shade:shade,
 NAMES:NAMES, idx:idx, mkState:mkState, EXPR:EXPR.map(function (e) { return e[0]; }), applyExpression:applyExpression, STICKERS:STICKERS, PRESETS:PRESETS, frames:frames, HAIR_ART:HAIR_ART};
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.AvatarEngine = API;
})(typeof window !== 'undefined' ? window : this);
