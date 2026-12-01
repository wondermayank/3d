/* Pixel Avatar Maker - GIF / APNG / ZIP / PNG helpers - by wondermayank (wondermayank.in) */
(function (root) {
'use strict';
var T = null;
function crc32(u8, c) { if (!T) { T = new Uint32Array(256); for (var n = 0; n < 256; n++) { var k = n; for (var j = 0; j < 8; j++) k = k & 1 ? 0xEDB88320 ^ (k >>> 1) : k >>> 1; T[n] = k >>> 0; } } c = c === undefined ? 0xFFFFFFFF : c; for (var i = 0; i < u8.length; i++) c = T[(c ^ u8[i]) & 255] ^ (c >>> 8); return c >>> 0; }
function crcFinal(u8) { return (crc32(u8) ^ 0xFFFFFFFF) >>> 0; }
function hex(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
function u32(n) { return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]; }
function cat(parts) { var n = 0, i; for (i = 0; i < parts.length; i++) n += parts[i].length; var o = new Uint8Array(n), p = 0; for (i = 0; i < parts.length; i++) { o.set(parts[i], p); p += parts[i].length; } return o; }

/* ---------- GIF ---------- */
function lzw(px, minCode) {
  var clear = 1 << minCode, eoi = clear + 1, size = minCode + 1, next = eoi + 1, dict = new Map(), out = [], acc = 0, nb = 0;
  function put(c) { acc |= c << nb; nb += size; while (nb >= 8) { out.push(acc & 255); acc >>>= 8; nb -= 8; } }
  put(clear); var prefix = px[0];
  for (var i = 1; i < px.length; i++) {
    var k = px[i], key = prefix * 256 + k, v = dict.get(key);
    if (v !== undefined) { prefix = v; continue; }
    put(prefix);
    if (next === 4096) { put(clear); dict.clear(); next = eoi + 1; size = minCode + 1; }
    else { if (next >= (1 << size)) size++; dict.set(key, next++); }
    prefix = k;
  }
  put(prefix); put(eoi); if (nb > 0) out.push(acc & 255);
  return out;
}
function encodeGIF(grids, delays, scale) {
  var H = grids[0].length, W = 32, w = W * scale, h = H * scale, pal = [], map = {}, hasT = false, i, f, x, y;
  grids.forEach(function (g) { for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var c = g[y][x]; if (!c) hasT = true; else if (!(c in map)) { map[c] = 0; pal.push(c); } } });
  if (pal.length > 255) { var q = {}, np = []; pal.forEach(function (c) { var r = hex(c).map(function (v) { return (v >> 4) * 17; }), k = '#' + r.map(function (v) { return v.toString(16).padStart(2, '0'); }).join(''); if (!(k in q)) { q[k] = 1; np.push(k); } }); pal = np.slice(0, 255); }
  var base = hasT ? 1 : 0, colors = [[0, 0, 0]].slice(0, base); pal.forEach(function (c, j) { map[c] = j + base; colors.push(hex(c)); });
  var bits = 1; while ((1 << bits) < colors.length) bits++; var size = 1 << bits; while (colors.length < size) colors.push([0, 0, 0]);
  function nearest(c) { if (c in map) return map[c]; var a = hex(c), best = base, bd = 1e9; for (var j = base; j < colors.length; j++) { var d = Math.pow(a[0] - colors[j][0], 2) + Math.pow(a[1] - colors[j][1], 2) + Math.pow(a[2] - colors[j][2], 2); if (d < bd) { bd = d; best = j; } } map[c] = best; return best; }
  var out = [71, 73, 70, 56, 57, 97, w & 255, w >> 8, h & 255, h >> 8, 0x80 | ((bits - 1) << 4) | (bits - 1), 0, 0];
  colors.forEach(function (c) { out.push(c[0], c[1], c[2]); });
  out.push(0x21, 0xFF, 11, 78, 69, 84, 83, 67, 65, 80, 69, 50, 46, 48, 3, 1, 0, 0, 0);
  var minCode = Math.max(2, bits);
  for (f = 0; f < grids.length; f++) {
    var cs = Math.max(2, Math.round(delays[f] / 10));
    out.push(0x21, 0xF9, 4, (hasT ? 9 : 4) | 0, cs & 255, cs >> 8, 0, 0);  /* disposal 2 */
    out[out.length - 5] = (2 << 2) | (hasT ? 1 : 0);
    out.push(0x2C, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0, minCode);
    var px = new Uint8Array(w * h), g = grids[f];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var c = g[y][x], idx = c ? nearest(c) : 0; for (var yy = 0; yy < scale; yy++) { var row = (y * scale + yy) * w + x * scale; for (var xx = 0; xx < scale; xx++) px[row + xx] = idx; } }
    var data = lzw(px, minCode);
    for (i = 0; i < data.length; i += 255) { var n = Math.min(255, data.length - i); out.push(n); for (var k = 0; k < n; k++) out.push(data[i + k]); }
    out.push(0);
  }
  out.push(0x3B); return new Uint8Array(out);
}

/* ---------- PNG / APNG ---------- */
function chunk(type, data) { var t = [type.charCodeAt(0), type.charCodeAt(1), type.charCodeAt(2), type.charCodeAt(3)], body = cat([new Uint8Array(t), data]); return cat([new Uint8Array(u32(data.length)), body, new Uint8Array(u32(crcFinal(body)))]); }
function rgba(grid, scale) {
  var H = grid.length, w = 32 * scale, h = H * scale, raw = new Uint8Array((w * 4 + 1) * h), y, x, p = 0;
  for (y = 0; y < h; y++) { raw[p++] = 0; var gy = (y / scale) | 0; for (x = 0; x < w; x++) { var c = grid[gy][(x / scale) | 0]; if (c) { var a = hex(c); raw[p++] = a[0]; raw[p++] = a[1]; raw[p++] = a[2]; raw[p++] = 255; } else { raw[p++] = 0; raw[p++] = 0; raw[p++] = 0; raw[p++] = 0; } } }
  return raw;
}
async function encodeAPNG(grids, delays, scale, deflate) {
  var H = grids[0].length, w = 32 * scale, h = H * scale, parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], seq = 0;
  parts.push(chunk('IHDR', new Uint8Array([].concat(u32(w), u32(h), [8, 6, 0, 0, 0]))));
  parts.push(chunk('acTL', new Uint8Array([].concat(u32(grids.length), u32(0)))));
  for (var f = 0; f < grids.length; f++) {
    var z = await deflate(rgba(grids[f], scale));
    parts.push(chunk('fcTL', new Uint8Array([].concat(u32(seq++), u32(w), u32(h), u32(0), u32(0), [(delays[f] >> 8) & 255, delays[f] & 255, 3, 232, 1, 0]))));
    if (f === 0) parts.push(chunk('IDAT', z)); else parts.push(chunk('fdAT', cat([new Uint8Array(u32(seq++)), z])));
  }
  parts.push(chunk('IEND', new Uint8Array(0))); return cat(parts);
}
function addDPI(png, dpi) {
  var ppm = Math.round(dpi / 0.0254), data = new Uint8Array([].concat(u32(ppm), u32(ppm), [1])), at = 33;
  return cat([png.subarray(0, at), chunk('pHYs', data), png.subarray(at)]);
}

/* ---------- ZIP (stored) ---------- */
function zip(files) {
  var parts = [], cen = [], off = 0, d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  function le(n, b) { var a = []; for (var i = 0; i < b; i++) a.push((n >>> (8 * i)) & 255); return a; }
  files.forEach(function (f) {
    var nm = new Uint8Array(Array.prototype.map.call(unescape(encodeURIComponent(f.name)), function (c) { return c.charCodeAt(0); })), crc = crcFinal(f.data);
    var head = new Uint8Array([].concat([0x50, 0x4B, 3, 4], le(20, 2), le(0x0800, 2), le(0, 2), le(time, 2), le(date, 2), le(crc, 4), le(f.data.length, 4), le(f.data.length, 4), le(nm.length, 2), le(0, 2)));
    parts.push(head, nm, f.data);
    cen.push(new Uint8Array([].concat([0x50, 0x4B, 1, 2], le(20, 2), le(20, 2), le(0x0800, 2), le(0, 2), le(time, 2), le(date, 2), le(crc, 4), le(f.data.length, 4), le(f.data.length, 4), le(nm.length, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(off, 4))), nm);
    off += head.length + nm.length + f.data.length;
  });
  var cd = cat(cen);
  parts.push(cd, new Uint8Array([].concat([0x50, 0x4B, 5, 6], le(0, 2), le(0, 2), le(files.length, 2), le(files.length, 2), le(cd.length, 4), le(off, 4), le(0, 2))));
  return cat(parts);
}
var API = { encodeGIF: encodeGIF, encodeAPNG: encodeAPNG, addDPI: addDPI, zip: zip, crc32: crcFinal };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.AvatarAnim = API;
})(typeof window !== 'undefined' ? window : this);
