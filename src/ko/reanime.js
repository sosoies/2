const mangayomiSources = [
  {
    "name": "ReAnime",
    "id": 631942785,
    "baseUrl": "https://reanime.cz",
    "lang": "en",
    "typeSource": "single",
    "iconUrl":
      "https://www.google.com/s2/favicons?sz=256&domain=https://reanime.cz",
    "dateFormat": "",
    "dateFormatLocale": "",
    "isNsfw": false,
    "hasCloudflare": false,
    "sourceCodeUrl":
      "https://raw.githubusercontent.com/Mallyd11/mangayomi-anime-extensions/refs/heads/main/javascript/anime/src/en/reanime.js",
    "apiUrl": "https://reanime.cz",
    "version": "0.6.5",
    "isManga": false,
    "itemType": 1,
    "isFullData": false,
    "appMinVerReq": "0.5.0",
    "additionalParams": "",
    "sourceCodeLanguage": 1,
    "notes": "애니시아 한국어 자막 + Jimaku 자막 + Gemini 번역",
    "pkgPath": "anime/src/en/reanime.js",
  },
];

// ════════════════════════════════════════════════════════════════════════════
//  Pure-JS crypto (SHA-256 / HMAC / PBKDF2 / AES-256-CBC)
//
//  Mangayomi runs extensions in QuickJS, which has neither WebCrypto
//  (crypto.subtle) nor WebAssembly.  The flixcloud stream payload is protected
//  by an AES-256-CBC key derived through PBKDF2 + a per-request WASM cipher, so
//  every primitive below is reimplemented from scratch.  Each one was validated
//  byte-for-byte against the browser's native crypto.subtle / WebAssembly.
// ════════════════════════════════════════════════════════════════════════════

const _K256 = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function sha256(msg) {
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const l = msg.length, bitLen = l * 8;
  const total = (((l + 8) >> 6) + 1) << 6;
  const b = new Uint8Array(total);
  b.set(msg);
  b[l] = 0x80;
  for (let i = 0; i < 4; i++) b[total - 1 - i] = (bitLen >>> (8 * i)) & 0xff;
  const w = new Int32Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++)
      w[i] = (b[off + 4 * i] << 24) | (b[off + 4 * i + 1] << 16) | (b[off + 4 * i + 2] << 8) | b[off + 4 * i + 3];
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15], s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const y = w[i - 2], s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let a = h0, bb = h1, c = h2, d = h3, e = h4, f = h5, g = h6, hh = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + _K256[i] + w[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & bb) ^ (a & c) ^ (bb & c);
      const t2 = (S0 + maj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + bb) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + hh) | 0;
  }
  const out = new Uint8Array(32), hs = [h0, h1, h2, h3, h4, h5, h6, h7];
  for (let i = 0; i < 8; i++) {
    out[4 * i] = (hs[i] >>> 24) & 0xff; out[4 * i + 1] = (hs[i] >>> 16) & 0xff;
    out[4 * i + 2] = (hs[i] >>> 8) & 0xff; out[4 * i + 3] = hs[i] & 0xff;
  }
  return out;
}

function sha256Hex(str) {
  const bytes = sha256(utf8(str));
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s;
}

function hmacSha256(key, msg) {
  const blockSize = 64;
  let k = key;
  if (k.length > blockSize) k = sha256(k);
  const ki = new Uint8Array(blockSize), ko = new Uint8Array(blockSize);
  ki.set(k); ko.set(k);
  for (let i = 0; i < blockSize; i++) { ki[i] ^= 0x36; ko[i] ^= 0x5c; }
  const inner = new Uint8Array(blockSize + msg.length);
  inner.set(ki); inner.set(msg, blockSize);
  const ih = sha256(inner);
  const outer = new Uint8Array(blockSize + 32);
  outer.set(ko); outer.set(ih, blockSize);
  return sha256(outer);
}

// PBKDF2-HMAC-SHA256, single output block (dkLen <= 32).
function pbkdf2(password, salt, iterations, dkLen) {
  const block = new Uint8Array(salt.length + 4);
  block.set(salt);
  block[salt.length + 3] = 1;
  let u = hmacSha256(password, block);
  const t = u.slice();
  for (let i = 1; i < iterations; i++) {
    u = hmacSha256(password, u);
    for (let j = 0; j < 32; j++) t[j] ^= u[j];
  }
  return t.slice(0, dkLen);
}

// ── AES (decrypt only) ────────────────────────────────────────────────────────
const _AES_SBOX = new Uint8Array(256), _AES_INV = new Uint8Array(256);
(function () {
  let p = 1, q = 1;
  do {
    p = p ^ (p << 1) ^ ((p & 0x80) ? 0x11b : 0); p &= 0xff;
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xff; if (q & 0x80) q ^= 0x09;
    const x = q ^ ((q << 1) | (q >> 7)) ^ ((q << 2) | (q >> 6)) ^ ((q << 3) | (q >> 5)) ^ ((q << 4) | (q >> 4));
    _AES_SBOX[p] = (x & 0xff) ^ 0x63;
  } while (p !== 1);
  _AES_SBOX[0] = 0x63;
  for (let i = 0; i < 256; i++) _AES_INV[_AES_SBOX[i]] = i;
})();

function _gmul(a, b) {
  let r = 0;
  for (let i = 0; i < 8; i++) {
    if (b & 1) r ^= a;
    const hi = a & 0x80; a = (a << 1) & 0xff; if (hi) a ^= 0x1b; b >>= 1;
  }
  return r;
}

function _aesExpandKey(key) {
  const Nk = key.length >> 2, Nr = Nk + 6, w = new Array(4 * (Nr + 1));
  for (let i = 0; i < Nk; i++) w[i] = [key[4 * i], key[4 * i + 1], key[4 * i + 2], key[4 * i + 3]];
  let rcon = 1;
  for (let i = Nk; i < 4 * (Nr + 1); i++) {
    let t = w[i - 1].slice();
    if (i % Nk === 0) {
      t = [t[1], t[2], t[3], t[0]].map((x) => _AES_SBOX[x]);
      t[0] ^= rcon;
      rcon = ((rcon << 1) ^ ((rcon & 0x80) ? 0x1b : 0)) & 0xff;
    } else if (Nk > 6 && i % Nk === 4) {
      t = t.map((x) => _AES_SBOX[x]);
    }
    w[i] = w[i - Nk].map((x, j) => x ^ t[j]);
  }
  return w;
}

function _aesInvCipher(blk, w) {
  const Nr = (w.length >> 2) - 1;
  const s = [[], [], [], []];
  for (let i = 0; i < 16; i++) s[i % 4][(i / 4) | 0] = blk[i];
  const ark = (r) => { for (let c = 0; c < 4; c++) for (let row = 0; row < 4; row++) s[row][c] ^= w[r * 4 + c][row]; };
  const isr = () => {
    for (let row = 1; row < 4; row++) {
      const t = [s[row][0], s[row][1], s[row][2], s[row][3]];
      for (let c = 0; c < 4; c++) s[row][c] = t[(c - row + 4) % 4];
    }
  };
  const isb = () => { for (let i = 0; i < 4; i++) for (let c = 0; c < 4; c++) s[i][c] = _AES_INV[s[i][c]]; };
  const imc = () => {
    for (let c = 0; c < 4; c++) {
      const a0 = s[0][c], a1 = s[1][c], a2 = s[2][c], a3 = s[3][c];
      s[0][c] = _gmul(a0, 14) ^ _gmul(a1, 11) ^ _gmul(a2, 13) ^ _gmul(a3, 9);
      s[1][c] = _gmul(a0, 9) ^ _gmul(a1, 14) ^ _gmul(a2, 11) ^ _gmul(a3, 13);
      s[2][c] = _gmul(a0, 13) ^ _gmul(a1, 9) ^ _gmul(a2, 14) ^ _gmul(a3, 11);
      s[3][c] = _gmul(a0, 11) ^ _gmul(a1, 13) ^ _gmul(a2, 9) ^ _gmul(a3, 14);
    }
  };
  ark(Nr);
  for (let r = Nr - 1; r >= 1; r--) { isr(); isb(); ark(r); imc(); }
  isr(); isb(); ark(0);
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) out[i] = s[i % 4][(i / 4) | 0];
  return out;
}

function aesCbcDecrypt(key, iv, ct, keepPadding) {
  const w = _aesExpandKey(key);
  const out = new Uint8Array(ct.length);
  let prev = iv;
  for (let o = 0; o < ct.length; o += 16) {
    const blk = ct.slice(o, o + 16);
    const dec = _aesInvCipher(blk, w);
    for (let i = 0; i < 16; i++) out[o + i] = dec[i] ^ prev[i];
    prev = blk;
  }
  if (keepPadding) return out;
  const pad = out[out.length - 1];
  return out.slice(0, out.length - (pad > 0 && pad <= 16 ? pad : 0));
}

// ── Encoding helpers ──────────────────────────────────────────────────────────
function utf8(str) {
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else if (c >= 0xd800 && c <= 0xdbff) {
      const c2 = str.charCodeAt(++i);
      c = 0x10000 + ((c & 0x3ff) << 10) + (c2 & 0x3ff);
      bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    } else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return new Uint8Array(bytes);
}

function utf8Decode(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length;) {
    const c = bytes[i++];
    if (c < 0x80) s += String.fromCharCode(c);
    else if (c < 0xe0) s += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i++] & 0x3f));
    else if (c < 0xf0) s += String.fromCharCode(((c & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
    else {
      const cp = ((c & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
      const u = cp - 0x10000;
      s += String.fromCharCode(0xd800 + (u >> 10), 0xdc00 + (u & 0x3ff));
    }
  }
  return s;
}

const _B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function bytesToB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i], b1 = i + 1 < bytes.length ? bytes[i + 1] : 0, b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    s += _B64[b0 >> 2];
    s += _B64[((b0 & 3) << 4) | (b1 >> 4)];
    s += i + 1 < bytes.length ? _B64[((b1 & 15) << 2) | (b2 >> 6)] : "=";
    s += i + 2 < bytes.length ? _B64[b2 & 63] : "=";
  }
  return s;
}
function b64ToBytes(str) {
  str = str.replace(/[^A-Za-z0-9+/=]/g, "");
  const out = [];
  let buf = 0, bits = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "=") break;
    const v = _B64.indexOf(ch);
    if (v < 0) continue;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }
  }
  return new Uint8Array(out);
}

// ════════════════════════════════════════════════════════════════════════════
//  Minimal WASM interpreter
//
//  flixcloud ships a tiny (~400-byte) WebAssembly module ("w_payload") with each
//  embed and randomizes its constants per request, so the cipher table can't be
//  hardcoded.  This interpreter executes the module's exported _s / _r functions
//  directly.  Validated against the native WebAssembly engine over many random
//  payloads + inputs.
// ════════════════════════════════════════════════════════════════════════════

function wasmModule(bytes) {
  const u8 = bytes;
  let pos = 0;
  const leb = () => { let r = 0, s = 0, b; do { b = u8[pos++]; r |= (b & 0x7f) << s; s += 7; } while (b & 0x80); return r >>> 0; };
  const sleb = () => { let r = 0, s = 0, b; do { b = u8[pos++]; r |= (b & 0x7f) << s; s += 7; } while (b & 0x80); if (s < 32 && (b & 0x40)) r |= (-1 << s); return r | 0; };

  const types = [], funcs = [], exports = {}, code = [], data = [];
  let mem = { min: 1 };
  pos = 8; // skip magic + version
  while (pos < u8.length) {
    const id = u8[pos++], size = leb(), secEnd = pos + size;
    if (id === 1) {
      const n = leb();
      for (let i = 0; i < n; i++) {
        pos++; // 0x60
        const np = leb(); const params = [];
        for (let j = 0; j < np; j++) params.push(u8[pos++]);
        const nr = leb(); const res = [];
        for (let j = 0; j < nr; j++) res.push(u8[pos++]);
        types.push({ params, res });
      }
    } else if (id === 3) {
      const n = leb();
      for (let i = 0; i < n; i++) funcs.push(leb());
    } else if (id === 5) {
      const n = leb();
      for (let i = 0; i < n; i++) { const fl = u8[pos++]; const mn = leb(); let mx = null; if (fl) mx = leb(); mem = { min: mn, max: mx }; }
    } else if (id === 6) {
      const n = leb();
      for (let i = 0; i < n; i++) { pos++; pos++; const op = u8[pos++]; if (op === 0x41) sleb(); pos++; }
    } else if (id === 7) {
      const n = leb();
      for (let i = 0; i < n; i++) {
        const nl = leb(); let nm = "";
        for (let j = 0; j < nl; j++) nm += String.fromCharCode(u8[pos++]);
        const kind = u8[pos++], idx = leb();
        exports[nm] = { kind, idx };
      }
    } else if (id === 10) {
      const n = leb();
      for (let i = 0; i < n; i++) {
        const cs = leb(), cend = pos + cs;
        const nl = leb(); let lc = 0;
        for (let j = 0; j < nl; j++) { const cnt = leb(); u8[pos++]; lc += cnt; }
        code.push({ localsCount: lc, bodyStart: pos, bodyEnd: cend });
        pos = cend;
      }
    } else if (id === 11) {
      const n = leb();
      for (let i = 0; i < n; i++) {
        leb(); // flag
        let off = 0; const op = u8[pos++]; if (op === 0x41) off = sleb(); pos++;
        const dl = leb(); const bb = u8.slice(pos, pos + dl); pos += dl;
        data.push({ off, bytes: bb });
      }
    }
    pos = secEnd;
  }

  const globals = [0];
  const M = new Uint8Array(Math.max(mem.min, 1) * 65536);
  data.forEach((d) => M.set(d.bytes, d.off));

  // advance past one instruction (immediates included)
  const skip = (p) => {
    const op = u8[p++];
    if (op === 0x02 || op === 0x03 || op === 0x04) return p + 1; // blocktype byte
    if (op === 0x0c || op === 0x0d || op === 0x10 || (op >= 0x20 && op <= 0x24)) { const sv = pos; pos = p; leb(); const np = pos; pos = sv; return np; }
    if (op === 0x41) { const sv = pos; pos = p; sleb(); const np = pos; pos = sv; return np; }
    if (op >= 0x28 && op <= 0x3e) { const sv = pos; pos = p; leb(); leb(); const np = pos; pos = sv; return np; }
    return p;
  };
  const matchEnd = (p) => {
    let depth = 0, q = p;
    while (q < u8.length) {
      const op = u8[q];
      if (op === 0x02 || op === 0x03 || op === 0x04) depth++;
      else if (op === 0x0b) { if (depth === 0) return q; depth--; }
      q = skip(q);
    }
    return u8.length;
  };

  function run(fidx, args) {
    const fn = code[fidx], ty = types[funcs[fidx]];
    const np = ty.params.length;
    const loc = new Int32Array(np + fn.localsCount);
    for (let i = 0; i < np; i++) loc[i] = args[i] | 0;
    const st = [], ctrl = [];
    let ip = fn.bodyStart;
    const END = fn.bodyEnd;
    const rdLeb = () => { let r = 0, s = 0, b; do { b = u8[ip++]; r |= (b & 0x7f) << s; s += 7; } while (b & 0x80); return r >>> 0; };
    const rdSleb = () => { let r = 0, s = 0, b; do { b = u8[ip++]; r |= (b & 0x7f) << s; s += 7; } while (b & 0x80); if (s < 32 && (b & 0x40)) r |= (-1 << s); return r | 0; };
    const branch = (k) => {
      const idx = ctrl.length - 1 - k, f = ctrl[idx];
      if (f.kind === 3) { ctrl.length = idx + 1; ip = f.start; }  // loop → jump to start
      else { ctrl.length = idx; ip = f.end + 1; }                  // block → jump past end
    };
    while (ip < END) {
      const op = u8[ip++];
      if (op === 0x02) { ip++; ctrl.push({ kind: 2, end: matchEnd(ip) }); }
      else if (op === 0x03) { ip++; ctrl.push({ kind: 3, start: ip, end: matchEnd(ip) }); }
      else if (op === 0x0b) { if (ctrl.length === 0) break; ctrl.pop(); }
      else if (op === 0x0c) { branch(rdLeb()); }
      else if (op === 0x0d) { const k = rdLeb(); if (st.pop()) branch(k); }
      else if (op === 0x0f) { break; }
      else if (op === 0x20) { st.push(loc[rdLeb()]); }
      else if (op === 0x21) { loc[rdLeb()] = st.pop(); }
      else if (op === 0x22) { loc[rdLeb()] = st[st.length - 1]; }
      else if (op === 0x23) { st.push(globals[rdLeb()]); }
      else if (op === 0x24) { globals[rdLeb()] = st.pop(); }
      else if (op === 0x41) { st.push(rdSleb()); }
      else if (op === 0x2d) { rdLeb(); const off = rdLeb(); const a = st.pop(); st.push(M[(a >>> 0) + off]); }
      else if (op === 0x3a) { rdLeb(); const off = rdLeb(); const v = st.pop(); const a = st.pop(); M[(a >>> 0) + off] = v & 0xff; }
      else if (op === 0x6a) { const b = st.pop(), a = st.pop(); st.push((a + b) | 0); }
      else if (op === 0x6b) { const b = st.pop(), a = st.pop(); st.push((a - b) | 0); }
      else if (op === 0x6c) { const b = st.pop(), a = st.pop(); st.push(Math.imul(a, b)); }
      else if (op === 0x71) { const b = st.pop(), a = st.pop(); st.push(a & b); }
      else if (op === 0x72) { const b = st.pop(), a = st.pop(); st.push(a | b); }
      else if (op === 0x73) { const b = st.pop(), a = st.pop(); st.push(a ^ b); }
      else if (op === 0x74) { const b = st.pop(), a = st.pop(); st.push((a << (b & 31)) | 0); }
      else if (op === 0x76) { const b = st.pop(), a = st.pop(); st.push((a >>> (b & 31)) | 0); }
      else if (op === 0x75) { const b = st.pop(), a = st.pop(); st.push((a >> (b & 31)) | 0); }
      else if (op === 0x4f) { const b = st.pop(), a = st.pop(); st.push((a >>> 0) >= (b >>> 0) ? 1 : 0); }
      else if (op === 0x49) { const b = st.pop(), a = st.pop(); st.push((a >>> 0) < (b >>> 0) ? 1 : 0); }
      else if (op === 0x48) { const b = st.pop(), a = st.pop(); st.push((a | 0) < (b | 0) ? 1 : 0); }
      else if (op === 0x46) { const b = st.pop(), a = st.pop(); st.push(a === b ? 1 : 0); }
      else if (op === 0x45) { const a = st.pop(); st.push(a === 0 ? 1 : 0); }
      else throw new Error("unsupported wasm opcode 0x" + op.toString(16));
    }
    return st.pop();
  }

  return {
    memory: M,
    call: (name, args) => run(exports[name].idx, args),
  };
}

// ════════════════════════════════════════════════════════════════════════════
//  Extension
// ════════════════════════════════════════════════════════════════════════════

const GENRE_KO = {
  "Action": "액션", "Adventure": "모험", "Comedy": "코미디", "Drama": "드라마", "Ecchi": "에치", "Fantasy": "판타지",
  "Horror": "공포", "Mahou Shoujo": "마법소녀", "Mecha": "메카", "Music": "음악", "Mystery": "미스터리",
  "Psychological": "심리", "Romance": "로맨스", "Sci-Fi": "SF", "Slice of Life": "일상", "Sports": "스포츠",
  "Supernatural": "초자연", "Suspense": "서스펜스", "Thriller": "스릴러",
};

const PAGE_SIZE = 30;
const EMBED_HOST = "https://flixcloud.cc";

// The site itself offers two servers per episode, HD-1 and HD-2 (see
// getVideoList) — but both point at the exact same video_id, just fetched
// through a different flixcloud gateway (fetch8 vs fetch9), so they are
// mirrors of one another rather than different encodes.  HD-1 is the default;
// HD-2 is only resolved if the viewer ticks it on too, as a backup.
//
// Independently of that, the segment *files* themselves are handed out on a
// mix of CDN mirrors (currently *.rundowncdn.top and *.atomic4cdn.top), which
// serve byte-identical files at the same path but do NOT behave the same for
// every player: atomic4cdn fails its TLS handshake under mbedtls
// ("mbedtls_ssl_handshake returned -0x3e80"), which is the TLS library in the
// iOS player — every segment then fails to open and the app jumps to the next
// episode.  rundowncdn works everywhere tested (desktop and the iOS-equivalent
// mpv/mbedtls stack), so a segment is always requested from rundowncdn.
//
// Which *vault* holds a video is NOT interchangeable, though: a given video
// exists on only some vaults, and any other one answers 404 for every segment
// (Fool Night lives on vault-98/99 but 404s on vault-90 and vault-93; One Piece
// is on 90 and 93).  Pinning one fixed vault (v0.3.2-v0.5.4) therefore broke
// every video that vault does not hold: all segments 404, the timeline races to
// the end and the app skips through the whole season.  So the vault the
// playlist names is kept; only an atomic4cdn (or other) host is swapped to the
// rundowncdn mirror of the same vault number.  This is an implementation
// detail, not something worth exposing as a "server" — it was briefly a picker
// of its own (v0.4.0) and just confused viewers who don't recognise CDN vault
// names as playback quality.
// Fallback only, for a playlist host that doesn't name a vault number.
const SEGMENT_HOST = "vault-93.rundowncdn.top";

// The rundowncdn host to fetch a segment from, given the host the playlist
// named: rundowncdn stays as is, anything else keeps its vault number.
function segmentHost(host) {
  if (/\.rundowncdn\.top$/i.test(host)) return host;
  const m = /^(vault-\d+)\./i.exec(host);
  return m ? m[1] + ".rundowncdn.top" : SEGMENT_HOST;
}

// The CDN wraps a segment requested with a fake image extension: a fake header
// (8 bytes for .png) and the MPEG-TS XORed with this fixed 16-byte key.
const SEGMENT_WRAP_KEY = [
  0x9d, 0x2a, 0xf1, 0x47, 0xb3, 0x8e, 0x5c, 0x70, 0xa6, 0x19, 0xe4, 0x3b, 0xd8, 0x62, 0x0f, 0xc5,
];

// See toEdl().  The lead is how far before a segment's first timestamp the seek
// is aimed; the fallback is the first timestamp assumed when it cannot be read
// (both renditions of the streams checked start at 1.4 s + a frame or two).
const EDL_PTS_LEAD = 0.05;
const EDL_PTS_FALLBACK = 1.4;

// The "latest aired" feed paginates by opaque cursor, while Mangayomi requests
// pages by number.  Mangayomi asks for pages sequentially as the user scrolls,
// so we remember the cursor that fetches each page.  page -> cursor ("" / null
// means "no cursor", i.e. the first page).
var _latestAiredCursors = {};

// getVideoList is called for both playback and download of the same episode;
// cache results briefly to avoid re-running the whole resolve/decrypt pipeline.
var _vlCache = {};
var _vlCacheTs = {};
var VL_CACHE_TTL_MS = 5 * 60 * 1000;

// Where the playlist helper (proxy/proxy.js or a deployed worker) lives, when it answered its
// health check lately: { base, ok, ts }. See playlistHost().
var _playlistHost = null;
var DEFAULT_PLAYLIST_HOST = "http://localhost:8765";

// Episodes whose file was already asked for ahead of time (anime|episode -> time), so opening
// one episode after another does not repeat the work for the same next episode.
var _prefetchedAt = {};
// 조각(EDL) 재생이 안 되는 서버로 확인되면 이 시각까지 다시 시도하지 않는다 (매번 약 1초 절약)
var _edlSkipUntil = 0;
var PREFETCH_MEMO_MS = 20 * 60 * 1000;

var GEMINI_MODEL = "gemini-3.5-flash-lite";
var GEMINI_PREF_KEY = "reanime_gemini_api_key";
var GEMINI_BATCH = 150;          // 한 번에 번역할 자막 줄 수
var GEMINI_CONCURRENCY = 3;     // 동시 요청 수 (429가 나면 2로 낮추세요)
var GEMINI_BUDGET_MS = 22000;   // 번역에 쓸 최대 시간 (스트림 추출 시간 포함해 앱 제한시간 약 40초 고려)
var GEMINI_HARD_CAP_MS = 28000; // 이 시간이 지나면 번역을 중단하고 있는 만큼만 사용
var GEMINI_BG_MS = 240000;       // 앱에 응답한 뒤에도 뒤에서 번역을 이어가는 최대 시간
// ── 효과음·노래 줄 제거 (번역 전에 영어 자막에서 뺀다) ─────────────────────────
// 지우는 것: 괄호 효과음 라벨 [sighs] (laughs), 대문자 화자 표시 SAKURA:, 신음·비명만 있는 줄, ♪ 가 붙은 노래 줄, 글자가 없는 줄
var _VOCAL_RE = /^(?:a+h+|aa+h*|u+g*h+|uh+|u+n+|h+m+|m{2,}|n{2,}g*h*|(?:h[aeio]){2,}h*|ha{2,}h+|h+a+h+|k+h+|g+h+|ngh+|o{2,}h*|oo+h+|oh{2,}|hn+|a+n+)$/i;
// 효과음·화자 표시 중 문장 속 설명 괄호는 건드리지 않도록, 괄호 라벨은 줄의 맨 앞/맨 끝에 있을 때만 지운다.
var _NOT_SPEAKER = /^(?:NOTE|WARNING|CAUTION|ATTENTION|TIME|TITLE|SIGN|TEXT|NEXT|EPISODE|TL|TN|PS)$/;
function _dropCaptionLines(text) {
  const out = [];
  const lines = String(text).split("\n");
  const isLabel = function (inner) {
    const s = inner.trim();
    return !!s && !/[.,!?…:]/.test(s) && s.split(/\s+/).length <= 3;   // 짧고 문장부호 없는 괄호만 효과음/화자 라벨로 본다
  };
  const head = /^[\[(（［]([^\[\]()（）［］\n]{1,24})[\])）］]\s*/;
  const tail = /\s*[\[(（［]([^\[\]()（）［］\n]{1,24})[\])）］]$/;
  for (let li = 0; li < lines.length; li++) {
    let v = lines[li].trim();
    if (!v) continue;
    if (/[♪♫♬♩]/.test(v)) continue;                         // ♪ 가사
    let m;
    while ((m = head.exec(v)) && isLabel(m[1])) v = v.slice(m[0].length);        // (laughs) 대사 / [Yuki] 대사
    while ((m = tail.exec(v)) && isLabel(m[1])) v = v.slice(0, m.index);         // 대사 (sniffs)
    v = v.trim();
    const sp = /^([A-Z][A-Z0-9 .'-]{0,20}):\s+/.exec(v);                         // SAKURA: 대사 (NOTE: 같은 머리말은 유지)
    if (sp && !_NOT_SPEAKER.test(sp[1].trim())) v = v.slice(sp[0].length).trim();
    if (!/[A-Za-z0-9]/.test(v)) continue;                                        // 남은 글자가 없음
    const words = v.split(/[\s,.!?…~-]+/).filter(Boolean);
    if (words.length && words.every(function (w) { return _VOCAL_RE.test(w); })) continue;   // 신음·비명
    out.push(v.replace(/\s{2,}/g, " "));
  }
  return out.join("\n");
}

function _prefBool(ext, key, defaultVal) {
  try {
    var v = ext.getPreference(key);
    if (v === undefined || v === null || String(v) === "") return defaultVal;
    if (typeof v === "boolean") return v;
    var s = String(v).toLowerCase();
    if (s === "true" || s === "on" || s === "1") return true;
    if (s === "false" || s === "off" || s === "0") return false;
    return defaultVal;
  } catch (e) {
    return defaultVal;
  }
}

var _geminiCoolDaily = false;    // 쉬는 이유가 "하루 사용량 소진"인지
var _geminiCfgOk = 0;             // 모델이 받아 준 요청 설정 번호 (0: 생각 수준 낮춤 + 응답 형식 지정, 2: 가장 단순)
var GEMINI_SYSTEM_PROMPT = [
    "You are an expert anime subtitle translator. Translate English or Japanese subtitle lines into natural spoken Korean.",
    'The user message is a JSON array of {"i": number, "t": string}. Reply with a JSON array of {"i": number, "t": string}: every input line exactly once, with the same "i" and the Korean translation in "t". Never merge, split, drop or reorder lines.',
    "- Read the lines as one scene: work out from the flow who is speaking to whom, and translate each line for that speaker and listener.",
    "- Translate the meaning faithfully. Do not add, explain, soften or censor anything (including sexual or violent content), and do not invent what is not said.",
    "- Write natural, concise spoken Korean, as short as a subtitle should be. Avoid translationese (needless 그녀/그, 당신, ~하는 것이다, literal idioms).",
    "- Choose 반말 or 존댓말 from the relationship (friends, family, lovers, classmates: 반말; strangers, superiors, polite characters: 존댓말) and keep each character's voice the same throughout: rough or gentle, old-fashioned or childish speech, verbal tics.",
    "- Words for people follow the speaker: brother → 오빠 from a girl, 형 from a boy; sister → 언니 from a girl, 누나 from a boy; senpai → 선배; sensei → 선생님.",
    "- Japanese names in Hangul by the usual Korean fan spelling, keeping the original name order. Honorifics: -san → 씨 or nothing, -kun / -chan → nothing, -sama → 님.",
    "- Stammers and cut-off words stay stammers; interjections, moans and vocal sounds become natural Korean ones of similar length.",
    "- Jokes and wordplay: keep the effect in Korean rather than the literal words. Song lyrics: translate as lyrics.",
    "- Lines that are only sounds, music marks or symbols stay exactly as they are. Keep bracketed captions in their brackets, translated: [sighs] → [한숨].",
    "- Japanese source: Japanese drops subjects and pronouns, so work out who is meant from the scene and do not translate 私 / あなた / 彼 literally. Keep sentence-final nuance (よ, ね, わ, ぞ, さ) as Korean speech style, and translate 先輩 / 先生 / お兄ちゃん / お姉ちゃん by the speaker as above.",
    "- Keep a line break (\\n) where the original has one if it still reads well."
].join("\n");
var _geminiCoolUntil = 0;       // 429 이후 이 시각까지 새 번역 요청을 보내지 않음
var _subTransJobs = {};         // 자막 URL -> 진행 중인 백그라운드 번역
var _subTransCache = {};        // 자막 URL -> { cue 인덱스: 번역문 }
var _sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ============================================================================
//    애니시아(Anissia) 한국어 자막 모듈
//  - 애니시아 API는 "작품 목록"과 "자막 제작자(블로그 주소)"만 제공합니다.
//    실제 자막 파일은 제작자 블로그/드라이브에 있으므로
//    애니시아 → 제작자 블로그 → 해당 회차 글 → 첨부파일 순서로 찾습니다.
//  - 이 모듈의 모든 오류는 내부에서 처리되며 영상 재생에 영향을 주지 않습니다.
// ============================================================================

var ANISSIA_API = "https://api.anissia.net";
var ANILIST_API = "https://graphql.anilist.co";
var ANISSIA_BUDGET_MS = 20000;   // 애니시아 검색 전체 제한 시간 (스트림 추출과 병렬 실행)
var ANISSIA_REQ_LIMIT = 40;      // 제작자 1명당 최대 HTTP 요청 수
var ANISSIA_MAX_CREATORS = 5;    // 확인할 제작자 수
var ANISSIA_CONCURRENCY = 3;     // 제작자 동시 조회 수
// 애니시아 조회와 동시에 바로 확인하는 한국어 자막 블로그. 애니시아가 확인한 작품의 한국어 제목으로 글을 찾는다.
var ANISSIA_EXTRA_BLOGS = [
  { name: "Kairan", website: "https://kairan03.blogspot.com" },
  { name: "Csora", website: "https://csora556.blogspot.com" },
];
var ANISSIA_OK_TTL = 30 * 60 * 1000;
var ANISSIA_MISS_TTL = 10 * 60 * 1000;
var _anissiaCache = {};          // "anilistId|회차" -> { ts, result }
var _anissiaPending = {};        // 진행 중인 검색 (중복 실행 방지)
var _anilistInfoCache = {};
var _cp949Map = null;

// 한글 완성형 11172자 중 KS X 1001(EUC-KR)에 포함된 글자 표시용 비트맵 (1 = 포함)
var _CP949_HANGUL_BITS = "kwf/PhGwAxMBKBARAACTBXseEbADlwE7EhGgAJOVazBRsAIRATIwEbACEQEKMHm4BhMBMBAAgAATAQsQEQAAkwMrEAAAAJMFa3RRsCMTATswEAAAAAAAcBGwAxMAKRARgCEBAAAwFbAOAwEwMAAAAhEBIxAAAAATgWsQEAADEwETEBEwAAEAADBVuCIAAAAwEbAClwf7OhGwAxMBIQAAAAAbDTs4EbADEwEzEQEAABMFKxwRAAEAAAAQEbAAEwEqMBmwAgEAEBAAAAARAQMwEDACEwdrFBEAABMFK3T5uI8TATsQAAAAAAAAcNmwShMBOxARAAMRAAAwWbEqEQEAEAAAAREBCxAAAAATASsQAAABAQAgEBGgAhEBITBZsAIBAAAwGbAHEwE7OBGwAwAAAAAAAAATDTs4EbADAQAQAAAAABMBIBAQAAABAAAQAQAAAAAAMBEYAgAAABAAAAARASMAAAAAkwELEBEwABEBKzARsMcTATswAYACAAAAMBGwgxMBKzARsAMRAAowEbACEQAgAAAAAREBKxARoAITASsQAAABAQAAMBGQAhMBKzARsGYAAAAwEbAC0wdrOhGwBwMBIAAAAAATBWs4EbADEwG4EAAAABsFKxABAAMAAAAQEaACEQEKcHmwohEBChAAAAARAQAQEZAAEQEJAAAAAJMFu/L5sCITATsyASAAAAAAMFmwBpMBOzARoCMRAABwEbACEQAQEAAAARMBAxABAACTBysWEAABAQAAMBEAAhEBKTARsAAAAAAwUbAOEwU7OBGwAwMAAQAAAACTATkQAAACAwA7AAAAABMBIwAAAAAAAAAQAAAAAQAgMBGQAgAAAAAAAAAAAAAQAAACEQEDAAAAABMBK7B5sCMTATswEbACEQEh8NmwQxMBOzARsAMRASBwUbAiEwEgEBGQAREBCzARsAKTAasWAAABEwEhMBGwAgMBKTAxsAIAAAAwGbhCGwEzOBEwAwAAIAAAAAATBTMQEQAAAAAAAAEAAJMFIzABAAEBABAQETAAAQAAMBEwAgEAEBAAAAARAAAAAAACE4UDEBEQABMBKzB3uGMTATswkbCiEQECMHvwVxMBK3DR8OMRARswcbkKEwE7MAGQAhMBKzARsAITByswETADEwEjMBGwAhMBqzARtP4RAQkwcbhH0wV7MBGwA1MBIRARAAATBWswEbACEQEzEAAAABMF6zgQoAIBADAQEbACEwAgMHGwAgEAEBAAAAATAQsQERAAEwErAAAAAJMFazaVsAMTATsQAQACAAAAMBGwAwEAIBAAAAEAAAAwEbAKAwEQEAAAAREBAwAAAAITASMQAAADAAAAEAAAAAEAABAAkAIAAAAwETCGUwF7MBGwA1EBIQAAAAATATswEbACEQAQEAEAAhMBKxARAAIAAAAQEbACAQABMBGwAgEAEBABAAARASsQERACEwErAAAAAJMDKzARsAITATswAAACAAAAMBmwAxMBKxARsAMBAAAwEbACEwEhEAAAAgEBABAAAAATASsQEQACAQAgMBGwAhEBATARMAIAAAAwEbACEwM7MBGwAwEAIAAAAAATBTswEbACEQAQEAEAABMBKxQBAAABAAAQAYACAQAAMBGwAgEAEBAAAAATASMQERACkwULEBEwABMBK3BRsCMTATswAAAAAAAAMBGwAxMBKxARMAMBAQowEbACAQAgAAAAABEAABARoACTBSsQAAACAAAAEBGQABEBKRARsAAAAAAwEbACEyErMBGwAwEAIAAAAAATBSswEbACEwE7EBEgABMhKzIRgAITACgwEaACEQEKMBGSAhEBITARAAITASswEZAC0wMrEhEwAhMBKwA=";
// CP949 0xA1~0xAF 행(특수문자, 일본어 가나 등) 94자씩 15행, 미할당은 \u0000
var _CP949_SYMBOLS = "　、。·‥…¨〃­―∥＼∼‘’“”〔〕〈〉《》「」『』【】±×÷≠≤≥∞∴°′″℃Å￠￡￥♂♀∠⊥⌒∂∇≡≒§※☆★○●◎◇◆□■△▲▽▼→←↑↓↔〓≪≫√∽∝∵∫∬∈∋⊆⊇⊂⊃∪∩∧∨￢⇒⇔∀∃´～ˇ˘˝˚˙¸˛¡¿ː∮∑∏¤℉‰◁◀▷▶♤♠♡♥♧♣⊙◈▣◐◑▒▤▥▨▧▦▩♨☏☎☜☞¶†‡↕↗↙↖↘♭♩♪♬㉿㈜№㏇™㏂㏘℡€®\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000！＂＃＄％＆＇（）＊＋，－．／０１２３４５６７８９：；＜＝＞？＠ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ［￦］＾＿｀ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ｛｜｝￣ㄱㄲㄳㄴㄵㄶㄷㄸㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅃㅄㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣㅤㅥㅦㅧㅨㅩㅪㅫㅬㅭㅮㅯㅰㅱㅲㅳㅴㅵㅶㅷㅸㅹㅺㅻㅼㅽㅾㅿㆀㆁㆂㆃㆄㆅㆆㆇㆈㆉㆊㆋㆌㆍㆎⅰⅱⅲⅳⅴⅵⅶⅷⅸⅹ\u0000\u0000\u0000\u0000\u0000ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ\u0000\u0000\u0000\u0000\u0000\u0000\u0000ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000αβγδεζηθικλμνξοπρστυφχψω\u0000\u0000\u0000\u0000\u0000\u0000─│┌┐┘└├┬┤┴┼━┃┏┓┛┗┣┳┫┻╋┠┯┨┷┿┝┰┥┸╂┒┑┚┙┖┕┎┍┞┟┡┢┦┧┩┪┭┮┱┲┵┶┹┺┽┾╀╁╃╄╅╆╇╈╉╊\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000㎕㎖㎗ℓ㎘㏄㎣㎤㎥㎦㎙㎚㎛㎜㎝㎞㎟㎠㎡㎢㏊㎍㎎㎏㏏㎈㎉㏈㎧㎨㎰㎱㎲㎳㎴㎵㎶㎷㎸㎹㎀㎁㎂㎃㎄㎺㎻㎼㎽㎾㎿㎐㎑㎒㎓㎔Ω㏀㏁㎊㎋㎌㏖㏅㎭㎮㎯㏛㎩㎪㎫㎬㏝㏐㏓㏃㏉㏜㏆\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000ÆÐªĦ\u0000Ĳ\u0000ĿŁØŒºÞŦŊ\u0000㉠㉡㉢㉣㉤㉥㉦㉧㉨㉩㉪㉫㉬㉭㉮㉯㉰㉱㉲㉳㉴㉵㉶㉷㉸㉹㉺㉻ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮½⅓⅔¼¾⅛⅜⅝⅞æđðħıĳĸŀłøœßþŧŋŉ㈀㈁㈂㈃㈄㈅㈆㈇㈈㈉㈊㈋㈌㈍㈎㈏㈐㈑㈒㈓㈔㈕㈖㈗㈘㈙㈚㈛⒜⒝⒞⒟⒠⒡⒢⒣⒤⒥⒦⒧⒨⒩⒪⒫⒬⒭⒮⒯⒰⒱⒲⒳⒴⒵⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽⑾⑿⒀⒁⒂¹²³⁴ⁿ₁₂₃₄ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをん\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000абвгдеёжзийклмнопрстуфхцчшщъыьэюя\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000";

// ── 문자열/인코딩 유틸 ───────────────────────────────────────────────────────

function _nfkc(s) {
  s = String(s == null ? "" : s);
  try { return s.normalize("NFKC"); } catch (e) { return s; }
}

function _unitsToStr(units) {
  let out = "";
  for (let i = 0; i < units.length; i += 4096) out += String.fromCharCode.apply(null, units.slice(i, i + 4096));
  return out;
}

function _isByteString(s) {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 255) return false;
  return true;
}

function _strToBytes(s) {
  const b = new Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

// 엄격한 UTF-8 디코더 (잘못된 시퀀스가 있으면 null)
function _utf8Strict(b, i) {
  const u = [], n = b.length;
  i = i || 0;
  while (i < n) {
    const c = b[i++];
    if (c < 0x80) { u.push(c); continue; }
    let need, cp;
    if (c >= 0xc2 && c <= 0xdf) { need = 1; cp = c & 0x1f; }
    else if (c >= 0xe0 && c <= 0xef) { need = 2; cp = c & 0x0f; }
    else if (c >= 0xf0 && c <= 0xf4) { need = 3; cp = c & 0x07; }
    else return null;
    if (i + need > n) return null;
    for (let k = 0; k < need; k++) {
      const d = b[i++];
      if ((d & 0xc0) !== 0x80) return null;
      cp = (cp << 6) | (d & 0x3f);
    }
    if (need === 2 && (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff))) return null;
    if (need === 3 && (cp < 0x10000 || cp > 0x10ffff)) return null;
    if (cp >= 0x10000) { cp -= 0x10000; u.push(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)); }
    else u.push(cp);
  }
  return _unitsToStr(u);
}

function _utf16(b, start, le) {
  const u = [];
  for (let i = start; i + 1 < b.length; i += 2) u.push(le ? (b[i] | (b[i + 1] << 8)) : ((b[i] << 8) | b[i + 1]));
  return _unitsToStr(u);
}

function _cp949Table() {
  if (_cp949Map) return _cp949Map;
  const bits = b64ToBytes(_CP949_HANGUL_BITS);
  const ksx = [], ext = [];
  for (let i = 0; i < 11172; i++) {
    const code = 0xac00 + i;
    if ((bits[i >> 3] >> (i & 7)) & 1) ksx.push(code); else ext.push(code);
  }
  const map = {};
  let k = 0;
  for (let l = 0xb0; l <= 0xc8; l++) for (let t = 0xa1; t <= 0xfe; t++) map[(l << 8) | t] = ksx[k++];
  let e = 0;
  for (let l = 0x81; l <= 0xc6; l++) {
    for (let t = 0x41; t <= 0xfe && e < ext.length; t++) {
      const ok = t <= 0x5a || (t >= 0x61 && t <= 0x7a) || (t >= 0x81 && (l <= 0xa0 || t <= 0xa0));
      if (ok) map[(l << 8) | t] = ext[e++];
    }
  }
  _cp949Map = map;
  return map;
}

// CP949(EUC-KR 확장) 디코더: 한글 11172자 + 특수문자/가나. 한자는 '?'로 대체됩니다.
function _decodeCp949(b) {
  const T = _cp949Table(), u = [], n = b.length;
  for (let i = 0; i < n; i++) {
    const c = b[i];
    if (c < 0x80) { u.push(c); continue; }
    if (c >= 0x81 && c <= 0xfe && i + 1 < n) {
      const t = b[i + 1];
      let ch = 0;
      if (c >= 0xa1 && c <= 0xaf && t >= 0xa1 && t <= 0xfe) ch = _CP949_SYMBOLS.charCodeAt((c - 0xa1) * 94 + (t - 0xa1)) || 0;
      else ch = T[(c << 8) | t] || 0;
      if (ch) { u.push(ch); i++; continue; }
      if (t >= 0x41) { u.push(0x3f); i++; continue; }
    }
    u.push(0xfffd);
  }
  return _unitsToStr(u);
}

// Mangayomi의 Client는 본문을 문자열로 돌려줍니다.
//  - 문자 코드가 255를 넘는 글자가 있으면 이미 유니코드로 디코딩된 텍스트입니다.
//  - 전부 0~255이면 "바이트당 한 글자" 문자열이므로 BOM / UTF-8 / CP949 순서로 판별합니다.
function _decodeText(body) {
  const s = String(body == null ? "" : body);
  if (!_isByteString(s)) {
    let bad = 0, hang = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c === 0xfffd) bad++;
      else if (c >= 0xac00 && c <= 0xd7a3) hang++;
    }
    return { text: s.replace(/^﻿/, ""), lossy: bad > 0 && bad > hang * 0.02, enc: "unicode" };
  }
  let ascii = true;
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) >= 0x80) { ascii = false; break; }
  if (ascii) return { text: s, lossy: false, enc: "ascii" };
  const b = _strToBytes(s);
  if (b[0] === 0xff && b[1] === 0xfe) return { text: _utf16(b, 2, true), lossy: false, enc: "utf-16le" };
  if (b[0] === 0xfe && b[1] === 0xff) return { text: _utf16(b, 2, false), lossy: false, enc: "utf-16be" };
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) {
    const t = _utf8Strict(b, 3);
    if (t !== null) return { text: t, lossy: false, enc: "utf-8" };
  }
  let even = 0, odd = 0;
  const lim = Math.min(b.length, 4096);
  for (let i = 0; i < lim; i++) if (b[i] === 0) { if (i % 2) odd++; else even++; }
  if (odd > lim * 0.08 && odd > even * 2) return { text: _utf16(b, 0, true), lossy: false, enc: "utf-16le" };
  if (even > lim * 0.08 && even > odd * 2) return { text: _utf16(b, 0, false), lossy: false, enc: "utf-16be" };
  const u8 = _utf8Strict(b, 0);
  if (u8 !== null) return { text: u8, lossy: false, enc: "utf-8" };
  return { text: _decodeCp949(b), lossy: false, enc: "cp949" };
}

function _decodeEntities(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCharCode(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(parseInt(d, 10)); })
    .replace(/&nbsp;/gi, " ").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&apos;/gi, "'").replace(/&amp;/gi, "&");
}

function _stripTags(h) {
  return _decodeEntities(String(h).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

// ── 제목 / 시즌 / 회차 정규화 (MOA normalize.ts 이식) ────────────────────────

var _LN = "0-9A-Za-z\\u00c0-\\u024f\\u3040-\\u30ff\\u3130-\\u318f\\u3400-\\u9fff\\uac00-\\ud7a3";
var _NOT_LN_RX = new RegExp("[^" + _LN + "]", "g");
var _SEASON_RX = /(?:\bS(\d{1,2})(?=E\d|\b)|\bSeason\s*(\d{1,2})\b|\b(\d{1,2})(?:st|nd|rd|th)\s+Season\b|시즌\s*(\d{1,2})|(\d{1,2})\s*기|第\s*(\d{1,2})\s*期|\b(\d{1,2})(?:st|nd|rd|th)\b)/i;
var _SEASON_G_RX = /(?:\bS\d{1,2}\b|\bSeason\s*\d{1,2}\b|\b\d{1,2}(?:st|nd|rd|th)\s+Season\b|시즌\s*\d{1,2}|\d{1,2}\s*기|第\s*\d{1,2}\s*期)/gi;
var _ROMANS = { II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
var _EXPL_EP_RX = /\d+\s*(?:화|話)|\b(?:EP?(?:ISODE)?\s*|S\d+E)\d+/i;
var _AFTER_RX = "(?=$|[^" + _LN + "])";

function _titleKey(s) {
  return _nfkc(s).toLowerCase().replace(_NOT_LN_RX, "");
}

function _parseSeason(raw) {
  const text = _nfkc(raw).replace(/[._]/g, " ");
  const m = _SEASON_RX.exec(text);
  if (m) {
    for (let i = 1; i < m.length; i++) if (m[i]) return Number(m[i]) || undefined;
  }
  const r = /\s(II|III|IV|V|VI|VII|VIII|IX|X)$/i.exec(text.trim());
  return r ? _ROMANS[r[1].toUpperCase()] : undefined;
}

function _normalizeTitle(raw, season) {
  raw = String(raw == null ? "" : raw);
  const parsed = season || _parseSeason(raw) || 1;
  let t = _nfkc(raw).replace(/\.(?:mkv|mp4|avi|webm|ass|srt|smi|vtt)$/i, "");
  t = t.replace(/^\[[^\]]+\]\s*(?=\S)/, "").replace(/\[[^\]]*(?:\d{3,4}p|HEVC|AVC|[A-F\d]{8})[^\]]*\]/gi, "");
  t = t.replace(/[【】「」『』\[\]]/g, " ").replace(/[._]/g, " ");
  t = t.replace(_SEASON_RX, " ").replace(/\bE\d{1,4}(?:\.\d)?\b/gi, " ");
  t = t.replace(/\s(?:II|III|IV|V|VI|VII|VIII|IX|X)$/i, " ");
  t = t.replace(/\s*-\s*\d{1,4}(?:\.\d)?(?:\s.*)?$/, " ").replace(/\s\d{1,4}(?:\.\d)?\s*(?:화|話)\s*$/, " ");
  t = t.replace(/\([^)]*(?:\d{3,4}p|HEVC|WEB|BD|AAC|자막|더빙)[^)]*\)/gi, " ");
  const base = t.replace(/\s+/g, " ").trim() || _nfkc(raw).trim();
  return { base: base, season: parsed };
}

// 회차 번호 추출 (제목에 포함된 숫자/시즌/화질 표기는 회차로 취급하지 않음)

// 게시글 제목에서 회차/자막 표기 등 부가 정보를 제거 (시즌·부제는 유지)

// ── 작품/회차 일치 판정 (MOA blogs.ts 이식, ctx = 매칭 기준 정보) ────────────
// ctx: { title, baseNames[], nameKeys[], baseKeys[], season, offset }







// 파일명이 다른 작품임이 명확하면 false, 확인 불가면 undefined

// ── URL / HTML 유틸 ──────────────────────────────────────────────────────────

function _publicHttpUrl(u) {
  const m = /^https?:\/\/([^\/:?#@]+)(?::(\d+))?(?:[\/?#]|$)/i.exec(String(u || ""));
  if (!m) return false;
  const h = m[1].toLowerCase();
  if (m[2] && m[2] !== "80" && m[2] !== "443") return false;
  if (h === "localhost" || /\.(?:local|localhost|internal)$/.test(h) || h.indexOf(".") < 0) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const p = h.split(".").map(Number);
    if (p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224 || (p[0] === 169 && p[1] === 254) ||
        (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127)) return false;
  }
  return true;
}

function _urlHost(u) { const m = /^https?:\/\/([^\/:?#]+)/i.exec(String(u)); return m ? m[1].toLowerCase() : ""; }
function _urlOrigin(u) { const m = /^(https?:\/\/[^\/?#]+)/i.exec(String(u)); return m ? m[1] : ""; }

function _resolveUrl(href, base) {
  href = _decodeEntities(String(href || "")).trim();
  if (!href || /^(?:javascript|mailto|tel|data):/i.test(href) || href.charAt(0) === "#") return "";
  let out;
  if (/^https?:\/\//i.test(href)) out = href;
  else if (href.indexOf("//") === 0) out = "https:" + href;
  else if (href.charAt(0) === "/") out = _urlOrigin(base) + href;
  else if (href.charAt(0) === "?") out = String(base).replace(/[?#].*$/, "") + href;
  else out = String(base).replace(/[?#].*$/, "").replace(/[^\/]*$/, "") + href;
  out = out.replace(/#.*$/, "");
  return _publicHttpUrl(out) ? out : "";
}

function _safeDecodeURI(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

function _naverPostUrl(raw) {
  const m = /^https?:\/\/(?:m\.)?blog\.naver\.com(\/[^?#]*)?(?:\?([^#]*))?/i.exec(raw);
  if (!m) return raw;
  const path = /^\/([^\/]+)\/(\d+)\/?$/.exec(m[1] || "");
  const q = m[2] || "";
  const id = path ? path[1] : (/(?:^|&)blogId=([^&]+)/.exec(q) || [])[1];
  const no = path ? path[2] : (/(?:^|&)logNo=(\d+)/.exec(q) || [])[1];
  if (id && no) return "https://blog.naver.com/PostView.naver?blogId=" + id + "&logNo=" + no;
  return raw;
}

function _naverBlogId(u) {
  const m = /^https?:\/\/(?:m\.)?blog\.naver\.com(\/[^?#]*)?(?:\?([^#]*))?/i.exec(u);
  if (!m) return "";
  const byQuery = /(?:^|&)blogId=([^&]+)/.exec(m[2] || "");
  if (byQuery) return byQuery[1];
  const seg = (m[1] || "").split("/")[1];
  return seg && seg !== "PostView.naver" && seg !== "PostList.naver" ? seg : "";
}

function _driveDownloadUrl(u) {
  if (!/^https?:\/\/(?:drive\.google\.com|docs\.google\.com|drive\.usercontent\.google\.com)\//i.test(u)) return "";
  const id = (/\/file\/d\/([\w-]+)/.exec(u) || /[?&]id=([\w-]+)/.exec(u) || [])[1];
  if (!id || !/^[\w-]{10,200}$/.test(id)) return "";
  return "https://drive.usercontent.google.com/download?id=" + id + "&export=download&confirm=t";
}

var _FILE_RX = /\.(?:ass|ssa|srt|smi|vtt|zip|7z|rar|tar)(?:[?#\s&]|$)/i;

// 게시글 본문 영역만 잘라서(사이드바/최근글 첨부 오인 방지) 첨부파일 링크를 추출
function _bodyRegion(html) {
  const markers = ["post-body", "tt_article_useless_p_margin", "entry-content", "se-main-container", "postViewArea"];
  let idx = -1;
  markers.forEach(function (m) {
    const i = html.indexOf(m);
    if (i >= 0 && (idx < 0 || i < idx)) idx = i;
  });
  if (idx < 0) return html;
  let end = Math.min(html.length, idx + 400000);
  ["post-footer", "id=\"comments\"", "id='comments'", "</article>", "tt-comment"].forEach(function (m) {
    const j = html.indexOf(m, idx);
    if (j > idx && j < end) end = j;
  });
  return html.slice(idx, end);
}


function _metaTitle(html) {
  let m = /<meta[^>]+property\s*=\s*["']og:title["'][^>]*content\s*=\s*["']([^"']*)["']/i.exec(html) ||
          /<meta[^>]+content\s*=\s*["']([^"']*)["'][^>]*property\s*=\s*["']og:title["']/i.exec(html);
  if (m && m[1].trim()) return _decodeEntities(m[1]).trim();
  m = /<(?:h1|h2|div|span)[^>]+class\s*=\s*["'][^"']*(?:post-title|se-title-text|entry-title)[^"']*["'][^>]*>([\s\S]*?)<\/(?:h1|h2|div|span)>/i.exec(html);
  if (m && _stripTags(m[1])) return _stripTags(m[1]);
  m = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  if (m && _stripTags(m[1])) return _stripTags(m[1]);
  m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return m ? _stripTags(m[1]).replace(/\s*:\s*네이버 블로그\s*$/, "") : "";
}

// 글 목록(검색 결과/피드)에서 제목·회차·시즌이 모두 맞는 글만 골라 우선순위 순으로 반환
// items: [{ url(절대주소), title }]

// HTML(검색 결과 페이지) 또는 RSS/Atom 문자열에서 글 목록 추출

function _parseFeedItems(xml) {
  const items = [];
  const rx = /<(item|entry)\b[\s\S]*?<\/\1>/gi;
  let m;
  const clean = function (s) { return String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim(); };
  while ((m = rx.exec(xml)) !== null) {
    const b = m[0];
    const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(b);
    const l = /<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i.exec(b) ||
              /<link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["']/i.exec(b) ||
              /<link[^>]*>([^<]+)<\/link>/i.exec(b) || /<link[^>]*href=["']([^"']+)["']/i.exec(b);
    if (t && l) items.push({ title: _decodeEntities(clean(t[1])), url: clean(l[1]) });
  }
  return items;
}

// ── 자막 형식 판별 및 WebVTT 변환 ────────────────────────────────────────────

function _detectSubFormat(text) {
  const sample = text.slice(0, 32000).replace(/^﻿/, "");
  if (/<!doctype\s+html|<html\b/i.test(sample)) return null;
  if (/^\s*\[(?:Script Info|Events)\]/im.test(sample) && /^\s*Dialogue\s*:/im.test(text)) return "ass";
  if (/<sami\b/i.test(sample) || /<sync\b[^>]*start\s*=/i.test(text)) return "smi";
  if (/^WEBVTT(?:\s|$)/.test(sample)) return "vtt";
  if (/\d{1,}:\d{2}:\d{2}[.,]\d{1,3}\s*-->/.test(sample)) return "srt";
  return null;
}

function _tsMs(ms) {
  const w = Math.max(0, Math.round(ms));
  const p = function (n, l) { return String(n).padStart(l, "0"); };
  return p(Math.floor(w / 3600000), 2) + ":" + p(Math.floor(w / 60000) % 60, 2) + ":" + p(Math.floor(w / 1000) % 60, 2) + "." + p(w % 1000, 3);
}

function _smiPlain(fragment) {
  return _decodeEntities(String(fragment).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, ""))
    .replace(/ /g, " ").split("\n").map(function (l) { return l.trim(); }).filter(Boolean).join("\n");
}

// SMI(SAMI): 한국어 클래스(KRCC 등)가 있으면 그 문단만 사용
function _parseSmi(text) {
  const stripped = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  const syncs = [];
  const srx = /<sync\b[^>]*\bstart\s*=\s*["']?(\d+)["']?[^>]*>/gi;
  let m;
  while ((m = srx.exec(stripped)) !== null) syncs.push({ start: Number(m[1]), idx: m.index, len: m[0].length });
  const ko = { krcc: 1, kocc: 1, korean: 1, ko: 1 };
  const crx = /\.([\w-]+)\s*\{([^}]+)\}/g;
  while ((m = crx.exec(text)) !== null) {
    if (/lang\s*:\s*ko(?:-kr)?|name\s*:\s*korean/i.test(m[2])) ko[m[1].toLowerCase()] = 1;
  }
  const cues = [];
  for (let i = 0; i < syncs.length; i++) {
    const sy = syncs[i];
    const next = syncs[i + 1];
    const frag = stripped.slice(sy.idx + sy.len, next ? next.idx : stripped.length).replace(/<\/(?:body|sami)>/gi, "");
    const paras = [];
    const prx = /<p\b([^>]*)>([\s\S]*?)(?=<p\b|$)/gi;
    let pm;
    while ((pm = prx.exec(frag)) !== null) paras.push({ attrs: pm[1], body: pm[2] });
    let selected = frag;
    if (paras.length) {
      const kor = paras.filter(function (p) {
        const c = /\bclass\s*=\s*["']?([\w-]+)/i.exec(p.attrs);
        return c && ko[c[1].toLowerCase()];
      });
      selected = (kor.length ? kor : [paras[0]]).map(function (p) { return p.body; }).join("\n");
    }
    const t = _smiPlain(selected);
    const end = next ? next.start : sy.start + 5000;
    if (t && end > sy.start) cues.push({ timing: _tsMs(sy.start) + " --> " + _tsMs(end), text: t });
  }
  return cues;
}

function _renderVtt(cues) {
  const list = [];
  const trx = /^(\d{2}):(\d{2}):(\d{2})\.(\d{3}) --> (\d{2}):(\d{2}):(\d{2})\.(\d{3})$/;
  cues.forEach(function (c, i) {
    const t = trx.exec(String(c.timing || "").trim());
    if (!t) return;
    const s = ((+t[1] * 60 + +t[2]) * 60 + +t[3]) * 1000 + +t[4];
    const e = ((+t[5] * 60 + +t[6]) * 60 + +t[7]) * 1000 + +t[8];
    let text = _decodeEntities(String(c.text || "")).replace(/\{\\[^}]*\}/g, "").replace(/ /g, " ")
      .split("\n").map(function (l) { return l.trim(); }).filter(Boolean).join("\n");
    if (!text || !(e > s)) return;
    text = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    list.push({ s: s, i: i, timing: c.timing.trim(), text: text });
  });
  if (!list.length) throw new Error("유효한 자막 구간이 없습니다.");
  list.sort(function (a, b) { return a.s - b.s || a.i - b.i; });
  let out = "WEBVTT\n\n", prev = "";
  list.forEach(function (c) {
    const sig = c.timing + "\n" + c.text;
    if (sig === prev) return;
    prev = sig;
    out += sig + "\n\n";
  });
  return out.trim() + "\n";
}

// SRT / ASS / SSA / SMI / VTT 텍스트를 WebVTT로 변환 (기존 parseVtt/parseAss 재사용)
// ── ASS 자막 보조 ────────────────────────────────────────────────────────────────
// 글자 자막(VTT)으로 바꿀 때 대사가 아닌 줄(간판·노래 가사·크레딧)을 가려내는 스타일 이름. 제작자마다 이름이 달라 완벽하지는 않다.
var _SIGN_STYLE_RX = /(?:^|[^a-z])(?:signs?|op|ed|opening|ending|songs?|lyrics?|karaoke|romaji|kanji|credits?|staff|eyecatch|logo|titles?|screen)(?:$|[^a-z])|간판|화면|사인|가사|노래|오프닝|엔딩|스태프|크레딧/i;

// ASS 원문을 플레이어에 그대로 넘기기 위해 정리한다: BOM·줄바꿈 정리, 내장 글꼴/그림([Fonts], [Graphics]) 제거
function _assClean(text) {
  var t = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  t = t.replace(/\n\[(?:Fonts|Graphics)\][\s\S]*?(?=\n\[[^\]\n]+\][ \t]*(?:\n|$)|$)/gi, "");
  return t;
}

function _subtitleToVtt(ext, text) {
  const fmt = _detectSubFormat(text);
  if (!fmt) throw new Error("지원하지 않는 자막 형식입니다.");
  let cues;
  if (fmt === "smi") cues = _parseSmi(text);
  else cues = ext.parseVtt(text.replace(/^﻿/, "").replace(/\r\n?/g, "\n"));
  return { format: fmt, vtt: _renderVtt(cues) };
}

// ── 애니시아 HTTP 헬퍼 ───────────────────────────────────────────────────────

function _withTimeout(promise, ms) {
  return Promise.race([promise, _sleep(ms).then(function () { throw new Error("시간 초과 (" + ms + "ms)"); })]);
}

function _errMsg(e) {
  return String(e && e.message ? e.message : e).replace(/[\r\n]+/g, " ").slice(0, 160);
}

function _anHeaders(ext, referer) {
  const h = {
    "User-Agent": ext.ua,
    "Accept": "*/*",
    "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.7,en;q=0.6",
  };
  if (referer) h["Referer"] = referer;
  return h;
}

async function _anGet(S, url, referer) {
  if (S.req >= S.limit) throw new Error("요청 한도 초과");
  if (Date.now() > S.deadline) throw new Error("시간 초과");
  if (!_publicHttpUrl(url)) throw new Error("허용되지 않는 주소");
  S.req++;
  const res = await S.ext.client.get(url, _anHeaders(S.ext, referer));
  if (!res || res.statusCode < 200 || res.statusCode >= 300) {
    throw new Error("HTTP " + (res ? res.statusCode : "?") + " (" + _urlHost(url) + ")");
  }
  return res;
}

function _header(res, name) {
  const h = res && res.headers;
  if (!h) return "";
  for (const k in h) if (String(k).toLowerCase() === name) return String(h[k]);
  return "";
}

function _responseFilename(res, url) {
  const cd = _header(res, "content-disposition");
  let name = "";
  if (cd) {
    const enc = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(cd);
    const reg = /filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/i.exec(cd);
    name = enc ? _safeDecodeURI(enc[1]) : reg ? _safeDecodeURI(String(reg[1] || reg[2] || "").trim()) : "";
    // 헤더가 latin1 바이트로 들어온 UTF-8 파일명 복구
    if (!enc && name && _isByteString(name)) {
      const u = _utf8Strict(_strToBytes(name), 0);
      if (u) name = u;
    }
  }
  if (!name) name = _safeDecodeURI(String(url).replace(/[?#].*$/, "").split("/").pop() || "");
  return name;
}

async function _anJson(S, path) {

  const res = await _anGet(S, ANISSIA_API + path, "");
  const v = JSON.parse(_decodeText(res.body).text);
  if (v && v.code && v.code !== "ok") throw new Error("애니시아 API 오류: " + v.code);
  return v ? v.data : null;
}

async function _anissiaCreators(S, anime, ep) {
  const data = await _anJson(S, "/anime/caption/animeNo/" + anime.animeNo);
  if (!Array.isArray(data)) return [];
  const out = [], seen = {};
  data.forEach(function (it) {
    if (!it || typeof it.name !== "string" || !it.name.trim()) return;
    let site = typeof it.website === "string" ? it.website.trim() : "";
    if (site && !/^https?:\/\//i.test(site) && /^[\w-]+(?:\.[\w-]+)+(?:[\/?#]|$)/.test(site)) site = "https://" + site;
    if (!_publicHttpUrl(site)) return;
    const key = _titleKey(it.name);
    if (seen[key]) return;
    seen[key] = true;
    const latest = String(it.episode == null ? "" : it.episode).trim();
    out.push({ name: it.name.trim(), website: site, latest: latest, isCurrent: Number(latest) === ep, upd: String(it.updDt || "") });
  });
  out.sort(function (a, b) {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return a.upd < b.upd ? 1 : a.upd > b.upd ? -1 : 0;
  });
  return out.slice(0, ANISSIA_MAX_CREATORS);
}


function _ksSim(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const short = a.length <= b.length ? a : b, long = a.length <= b.length ? b : a;
  if (short.length >= 3 && long.indexOf(short) >= 0 && short.length / long.length >= 0.6) return 0.9;
  if (a.length < 2 || b.length < 2) return 0;
  const grams = function (s) { const m = {}; let n = 0; for (let i = 0; i < s.length - 1; i++) { m[s.substr(i, 2)] = (m[s.substr(i, 2)] || 0) + 1; n++; } return { m: m, n: n }; };
  const x = grams(a), y = grams(b);
  let hit = 0;
  Object.keys(x.m).forEach(function (k) { if (y.m[k]) hit += Math.min(x.m[k], y.m[k]); });
  return (2 * hit) / (x.n + y.n);
}


// ── 한국어 검색어 → 영어/로마자 제목 (Miruro 검색은 한국어 제목을 모름) ──────────────
// 애니시아(한국어 제목 ↔ 일본어 원제) → AniList(일본어 원제 → 영어/로마자).
var _koAliasCache = {};

async function _koAliases(ext, query) {
  const ck = _titleKey(query);
  const hit = _koAliasCache[ck];
  if (hit && Date.now() - hit.ts < 60 * 60 * 1000) return hit.list;
  const S = { ext: ext, req: 0, limit: 16, deadline: Date.now() + 9000, log: function () {} };
  const jp = [];
  const addJp = function (n) { n = String(n || "").trim(); if (n && jp.indexOf(n) < 0 && jp.length < 5) jp.push(n); };
  const tasks = [];
  tasks.push((async function () {
    const data = await _anJson(S, "/anime/list/0?q=" + encodeURIComponent(query));
    _anRecords(data && data.content).slice(0, 3).forEach(function (it) { addJp(it.originalSubject); });
  })().catch(function () {}));
  await Promise.all(tasks);
  const out = [];
  const add = function (n) { n = String(n || "").trim(); if (n && out.indexOf(n) < 0) out.push(n); };
  for (let i = 0; i < jp.length && i < 4; i++) {
    try {
      const res = await ext.client.post(ANILIST_API, { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": ext.ua },
        { query: "query($s:String){Page(perPage:3){media(search:$s,type:ANIME,sort:SEARCH_MATCH){id title{romaji english native}}}}", variables: { s: jp[i] } });
      if (!res || res.statusCode < 200 || res.statusCode >= 300) continue;
      const media = JSON.parse(_decodeText(res.body).text).data.Page.media || [];
      media.forEach(function (m) {
        const t = m.title || {};
        // 일본어 원제가 거의 같은 작품만 채택 (엉뚱한 검색 결과 방지)
        if (t.native && _ksSim(_titleKey(t.native), _titleKey(jp[i])) >= 0.85) { add(t.english); add(t.romaji); }
      });
    } catch (e) { /* 다음 후보 */ }
  }
  _koAliasCache[ck] = { ts: Date.now(), list: out };
  return out;
}

// ── 제작자 블로그 글/링크/파일 매칭 (LilacAnime의 실사용 규칙을 QuickJS용으로 이식) ──────────

var _COMM_FONT = /폰트|font/i;
var _COMM_FINAL = /完|終|끝|완결|전체|통합|\b(?:end|fin|complete)\b/i;
var _COMM_CUMULATIVE = /포함|누적|전체|통합/;
var _COMM_EXTRA = /non-?telop|textless|(?:^|[^a-z0-9])(?:NC(?:OP|ED)|PV|CM)(?=$|[^a-z0-9])|tokuten|preview|trailer|논텔롭|예고편|특전/i;
var _SUB_EXT_RX = /\.(?:ass|ssa|srt|vtt|smi)$/i;

function _basename(p) { return String(p).replace(/\\/g, "/").split("/").pop() || ""; }
function _extname(n) { const m = /\.([a-z0-9]+)$/i.exec(n); return m ? m[1].toLowerCase() : ""; }

// "5화", "1~3화", "1, 5화", "EP 5" 등에서 회차 목록/범위 추출 (화·회·편)
function _commEpisodes(text) {
  const value = _nfkc(text == null ? "" : text), list = [], ranges = [];
  const N = "\\d+(?:\\.\\d+)?";
  const rangeRx = new RegExp("(^|[^\\d.])(" + N + ")\\s*(?:화|회|편)?\\s*[~∼〜～–—-]\\s*(" + N + ")\\s*(?:화|회|편)", "g");
  const remaining = value.replace(rangeRx, function (m, pre, a, z) {
    if (Number(a) <= Number(z)) ranges.push([Number(a), Number(z)]);
    return pre + " ";
  });
  const listRx = new RegExp("(^|[^\\d.])((?:" + N + "\\s*[,、&/+·・]\\s*)*" + N + ")\\s*(?:화|회|편)", "g");
  let m;
  while ((m = listRx.exec(remaining)) !== null) {
    m[2].split(/[,、&/+·・]/).forEach(function (x) { list.push(Number(x)); });
  }
  const epRx = new RegExp("\\bep(?:isode)?\\s*\\.?\\s*(" + N + ")(?![\\d.])", "gi");
  while ((m = epRx.exec(value)) !== null) list.push(Number(m[1]));
  const uniq = [];
  list.forEach(function (x) { if (uniq.indexOf(x) < 0) uniq.push(x); });
  return {
    list: uniq, ranges: ranges,
    has: function (e) { e = Number(e); return uniq.indexOf(e) >= 0 || ranges.some(function (r) { return e >= r[0] && e <= r[1]; }); },
    any: uniq.length + ranges.length > 0,
  };
}

// 파일명에서 회차(와 시즌) 추출. 제목 숫자/연도/화질/CRC는 회차로 보지 않음
function _fileEpisode(file) {
  const name = _nfkc(_basename(file)).replace(/\.[a-z0-9]+$/i, "")
    .replace(/\[[0-9a-f]{8}\]/gi, " ")
    .replace(/(^|[^a-z0-9])(?:\d{3,4}[pi]|[xh]\.?26[45]|(?:19|20)\d{2})(?![a-z0-9])/gi, "$1 ")
    .replace(/\d+\s*기/g, " ").replace(/[ ._-]+$/g, "").trim();
  let m = /(?:^|[^a-z0-9])s(\d{1,2})(?:[ ._-]*e|\s+-\s*)(\d+(?:\.\d+)?)/i.exec(name);
  if (m) return { episode: Number(m[2]), season: Number(m[1]) };
  m = /(?:^|[^a-z])(?:episode|ep|e)[ ._-]*(\d+(?:\.\d+)?)(?![\d.])/i.exec(name);
  if (m) return { episode: Number(m[1]), season: null };
  const korean = _commEpisodes(name);
  if (korean.list.length === 1) return { episode: korean.list[0], season: null };
  const tail = name.replace(/\((?:끝|완|完|end|fin)\)/gi, "")
    .replace(/\[[^\]]*\]|\([^)]*\)/g, function (tag) { return /^[[(]\s*\d+(?:\.\d+)?(?:v\d+)?\s*[\])]$/i.test(tag) ? tag : " "; })
    .replace(/\s+/g, " ").trim();
  if (/\b(?:no|vol|volume|part|cour|season|movie|level|lv)[\s.]*\d+$/i.test(tail)) return { episode: null, season: null };
  m = /(?:^|[\s_.\-[\](])(\d+(?:\.\d+)?)(?:v\d+)?[\s\])]*$/i.exec(tail);
  if (m) return { episode: Number(m[1]), season: null };
  m = /(?:^|[\s_.-])(\d+(?:\.\d+)?)(?:v\d+)?_?[A-Z][A-Za-z0-9-]*$/.exec(tail);
  if (m) return { episode: Number(m[1]), season: null };
  m = /[가-힣](\d{2,3})$/.exec(tail);
  return { episode: m ? Number(m[1]) : null, season: null };
}

// 링크 문구가 가리키는 회차 ("3화", "1-12 SubsPlease", "sekamajo 01~02.zip 6.3MB")
function _linkEpisodes(label) {
  const text = _nfkc(label == null ? "" : label).replace(/\d+(?:\.\d+)?\s*[KMG]B\b/gi, " ").trim()
    .replace(/\.(?:zip|7z|rar|ass|ssa|srt|vtt|smi)$/i, "");
  const marked = _commEpisodes(text);
  if (marked.any) return marked;
  const range = /(^|[^\d.a-z])(\d{1,3})\s*[~∼〜～–—-]\s*(\d{1,3})(?![\d.])/i.exec(text);
  if (range && Number(range[2]) < Number(range[3])) return _commEpisodes(Number(range[2]) + "~" + Number(range[3]) + "화");
  const f = _fileEpisode(text).episode;
  return f == null ? _commEpisodes("") : _commEpisodes(f + "화");
}

function _linkSeason(label) {
  const f = /(\d+)\s*기(?![가-힣])|(?:^|[^a-z0-9])s(\d{1,2})(?![\d.])(?!\s*[~∼〜～–—-]\s*\d)|season\s*(\d+)/i.exec(_nfkc(label == null ? "" : label));
  return f ? Number(f[1] || f[2] || f[3]) : null;
}

function _declaredSize(label) {
  const s = /(\d+(?:\.\d+)?)\s*([KMG])B\b/i.exec(String(label));
  return s ? Number(s[1]) * { K: 1e3, M: 1e6, G: 1e9 }[s[2].toUpperCase()] : 0;
}

// 글의 다운로드 링크를 회차 기준 단계(tier)별로 정리: 0=해당 회차 단독, 1=범위 포함, 2=회차 표기 없음
function _planLinks(title, titleEpisodes, anchors, episode, season) {
  if (season) {
    const own = anchors.filter(function (a) { return _linkSeason(a.label) === season; });
    if (own.length && own.length < anchors.length) {
      const named = _planLinks(title, titleEpisodes, own, episode, null);
      if (season > 1) return named;
      const rest = _planLinks(title, titleEpisodes, anchors.filter(function (a) { return _linkSeason(a.label) == null; }), episode, null);
      return { tiers: named.tiers.concat(rest.tiers), fonts: named.fonts.concat(rest.fonts) };
    }
    anchors = anchors.filter(function (a) { const s = _linkSeason(a.label); return (s == null ? season : s) === season; });
  }
  const number = Number(episode), tiers = [[], [], []];
  const fonts = anchors.filter(function (a) { return _COMM_FONT.test(a.label); });
  const titleNames = titleEpisodes.any, titleHas = titleEpisodes.has(number);
  const titleOnly = titleHas && titleEpisodes.list.length === 1 && !titleEpisodes.ranges.length;
  const maxEp = Math.max.apply(null, titleEpisodes.list.concat(titleEpisodes.ranges.map(function (r) { return r[1]; })).concat([0]));
  const lastPost = titleNames && !titleHas && _COMM_FINAL.test(title) && number <= maxEp;
  const laterPost = titleNames && !titleHas && titleEpisodes.list.length === 1 && !titleEpisodes.ranges.length && number < titleEpisodes.list[0];
  const cumulative = function (a) { return laterPost && (_declaredSize(a.label) >= 90e3 || _COMM_CUMULATIVE.test(a.label)); };
  anchors.filter(function (a) { return fonts.indexOf(a) < 0; }).forEach(function (a) {
    const named = _linkEpisodes(a.label);
    if (named.any) {
      if (!named.has(number)) {
        if (titleOnly) tiers[1].push(Object.assign({}, a, { exact: named.list.length === 1 && !named.ranges.length }));
        else if (cumulative(a) && named.list.length === 1 && named.list[0] === titleEpisodes.list[0]) tiers[2].push(Object.assign({}, a, { exact: false }));
        return;
      }
      const alone = named.list.length === 1 && !named.ranges.length;
      tiers[alone ? 0 : 1].push(Object.assign({}, a, { exact: alone }));
    } else if (!titleNames || titleHas || lastPost) tiers[titleOnly ? 0 : 2].push(Object.assign({}, a, { exact: titleOnly }));
    else if (cumulative(a)) tiers[2].push(Object.assign({}, a, { exact: false }));
  });
  return { tiers: tiers.filter(function (t) { return t.length; }), fonts: fonts };
}

// 같은 형태 파일명("A 01 x.smi" … "A 09 x.smi")의 달라지는 숫자를 회차로 인정
function _seriesEpisodes(items) {
  const number = /\d+(?:\.\d+)?/g, groups = {}, found = [];
  items.forEach(function (item) {
    const base = _nfkc(item.name).replace(/\.[a-z0-9]+$/i, ""), key = base.replace(number, "#").toLowerCase();
    (groups[key] = groups[key] || []).push({ item: item, numbers: base.match(number) || [] });
  });
  Object.keys(groups).forEach(function (k) {
    const list = groups[k];
    if (list.length < 2) return;
    const varying = [];
    list[0].numbers.forEach(function (_, idx) {
      const set = {};
      list.forEach(function (e) { set[Number(e.numbers[idx])] = 1; });
      if (Object.keys(set).length > 1) varying.push(idx);
    });
    if (varying.length === 1) list.forEach(function (e) { found.push([e.item, Number(e.numbers[varying[0]])]); });
  });
  return found;
}

function _numberedPool(files, season) {
  const pool = files.filter(function (f) { return !_COMM_EXTRA.test(f.name); })
    .map(function (f) { return Object.assign({}, f, { parsed: _fileEpisode(f.name) }); })
    .filter(function (f) { return !season || !f.parsed.season || f.parsed.season === season; });
  _seriesEpisodes(pool.filter(function (f) { return f.parsed.episode == null; })).forEach(function (p) {
    p[0].parsed = { episode: p[1], season: p[0].parsed.season };
  });
  return pool;
}

function _selectFile(files, o) {
  const pool = _numberedPool(files, o.season || null);
  const quality = function (f) {
    const v = /(?:\d|[ _.-])v(\d+)(?=[ ._\]-]|$)/i.exec(f.name);
    return ({ ass: 50, ssa: 40, srt: 30, vtt: 20, smi: 10 }[_extname(f.name)] || 0) + Math.min(9, v ? Number(v[1]) : 0);
  };
  const marked = function (f) { return o.season ? Number(f.parsed.season === o.season) : -Number((f.parsed.season || 1) > 1); };
  const rank = function (list) {
    return list.slice().sort(function (a, b) { return marked(b) - marked(a) || quality(b) - quality(a) || (b.size || 0) - (a.size || 0); })[0];
  };
  const exact = pool.filter(function (f) { return f.parsed.episode === Number(o.episode); });
  if (exact.length) return rank(exact);
  const unnumbered = pool.filter(function (f) { return f.parsed.episode == null; });
  if (!o.strict || (!o.bundle && Number(o.episode) === 1 && unnumbered.length === pool.length)) return rank(unnumbered);
  return null;
}

function _pickFile(files, o) {
  const found = _selectFile(files, { episode: o.episode, strict: true, bundle: true, season: o.season });
  if (found) return found;
  if (o.exact) {
    const nums = {};
    _numberedPool(files, o.season).forEach(function (f) { nums[String(f.parsed.episode)] = f.parsed.episode; });
    const keys = Object.keys(nums);
    if (keys.length === 1) return _selectFile(files, { episode: nums[keys[0]] == null ? o.episode : nums[keys[0]], season: o.season });
  }
  return _selectFile(files, { episode: o.episode, strict: o.strict, bundle: o.bundle, season: o.season });
}

// ── 제목 비교 ────────────────────────────────────────────────────────────────

function _simpleTitle(v) {
  return _nfkc(String(v == null ? "" : v).toLowerCase()).replace(/\[[^\]]*]|\([^)]*\)/g, " ")
    .replace(/\b(?:subtitle|sub)\b|(?:한글|한국어)?\s*자막/gi, " ").replace(/[^a-z0-9가-힣]+/g, " ").trim();
}
function _hKey(v) {
  const clean = _simpleTitle(v), h = (clean.match(/[가-힣]+/g) || []).join("");
  return h.length >= 2 ? h : clean.replace(/\s+/g, "");
}
function _titleScore(target, candidate) {
  const A = _hKey(target), B = _hKey(candidate);
  if (!A || !B) return 0;
  if (A === B) return 1;
  if (A.indexOf(B) >= 0 || B.indexOf(A) >= 0) return Math.min(A.length, B.length) / Math.max(A.length, B.length);
  const a = [], b = [];
  _simpleTitle(target).split(" ").filter(Boolean).forEach(function (x) { if (a.indexOf(x) < 0) a.push(x); });
  _simpleTitle(candidate).split(" ").filter(Boolean).forEach(function (x) { if (b.indexOf(x) < 0) b.push(x); });
  if (!a.length || !b.length) return 0;
  const found = function (x, list) { return list.some(function (y) { return Math.min(x.length, y.length) >= 2 && (y.indexOf(x) >= 0 || x.indexOf(y) >= 0); }); };
  const missA = a.filter(function (x) { return x.length >= 2 && !found(x, b); });
  const missB = b.filter(function (y) { return y.length >= 2 && !found(y, a); });
  if (missA.length && missB.length) return 0;
  return Math.min((a.length - missA.length) / a.length, (b.length - missB.length) / b.length);
}
function _hangulEdit(first, second) {
  const clean = function (v) { return Array.from(_nfkc(String(v).toLowerCase()).replace(/[^가-힣a-z0-9\u3040-\u30ff\u4e00-\u9fff]/g, "")); };
  const a = clean(first), b = clean(second);
  if (!a.length || !b.length) return { similarity: 0, distance: Infinity };
  if (a.join("") === b.join("")) return { similarity: 1, distance: 0 };
  const jamo = function (c) { const code = c.charCodeAt(0) - 0xac00; return code >= 0 && code < 11172 ? [Math.floor(code / 588), Math.floor(code / 28) % 21, code % 28] : null; };
  const cost = function (x, y) {
    if (x === y) return 0;
    const p = jamo(x), q = jamo(y);
    return p && q ? (p[0] !== q[0] ? 0.4 : 0) + (p[1] !== q[1] ? 0.3 : 0) + (p[2] !== q[2] ? 0.3 : 0) : 1;
  };
  let prev = [];
  for (let i = 0; i <= b.length; i++) prev.push(i);
  for (let i = 0; i < a.length; i++) {
    const cur = [i + 1];
    for (let j = 0; j < b.length; j++) cur[j + 1] = Math.min(prev[j + 1] + 1, cur[j] + 1, prev[j] + cost(a[i], b[j]));
    prev = cur;
  }
  return { similarity: Math.max(0, 1 - prev[b.length] / Math.max(a.length, b.length)), distance: prev[b.length] };
}
function _commScore(target, candidate) {
  const bare = function (v) { return v.replace(/[~〜～][^~〜～]*[~〜～]/g, " ").replace(/\s+/g, " ").trim(); };
  const score = Math.max(_titleScore(target, candidate), _titleScore(bare(target), bare(candidate)));
  const a = _hKey(bare(target)), b = _hKey(bare(candidate));
  const short = a.length < b.length ? a : b, long = short === a ? b : a;
  let best = /^[가-힣]{4,}$/.test(short) && long.indexOf(short) === 0 ? Math.max(score, 0.6) : score;
  const variant = function (v) { return v.replace(/카구야/g, "가구야"); };
  const edit = _hangulEdit(variant(a), variant(b));
  if (edit.similarity >= 0.75 && edit.distance <= 1.5) best = Math.max(best, edit.similarity);
  return best;
}

function _commSeason(text) {
  const value = _nfkc(text == null ? "" : text);
  const m = /(?:season|시즌)\s*(\d+)|(\d+)\s*기(?![가-힣])|(?:^|[^a-z\d])(\d+)(?:st|nd|rd|th)(?:\s*season\b|(?=\s*(?:$|[~\-(:!])))|[가-힣](\d)(?=\s|$)/i.exec(value);
  if (m) return Number(m[1] || m[2] || m[3] || m[4]);
  const roman = /(?:^|\s)(II|III|IV|V|VI)\s*$/i.exec(value.trim()) || /(?:^|[\s가-힣])(II|III|IV|VI|V)(?=\s*[~\-(:])/.exec(value);
  return roman ? { II: 2, III: 3, IV: 4, V: 5, VI: 6 }[roman[1].toUpperCase()] : null;
}
function _commSeasons(text) {
  const listed = [];
  const rx = /(\d+)\s*기(?![가-힣])/g;
  let m;
  const t = _nfkc(text == null ? "" : text);
  while ((m = rx.exec(t)) !== null) if (listed.indexOf(Number(m[1])) < 0) listed.push(Number(m[1]));
  if (listed.length > 1) return listed;
  const s = _commSeason(text);
  return [s == null ? 1 : s];
}
function _commTitle(text) {
  return _nfkc(text == null ? "" : text)
    .replace(/\d+(?:\.\d+)?\s*(?:화|회|편)?\s*[~∼〜～–—\-,、&/+·・]\s*(?=\d)/g, "")
    .replace(/\d+(?:\.\d+)?\s*(?:화|회|편)|\bep(?:isode)?\s*\.?\s*\d+(?:\.\d+)?|\((?:끝|완|完)\)|작업\s*중|블루레이판|자막/gi, " ").trim();
}
// 구형 카이란식 제목 끝 번호("히로아카7 20", "... 12(완)")를 회차로 인정
function _trailingEpisode(title) {
  const t = _nfkc(title == null ? "" : title);
  const m = /\s+(\d{1,3}(?:\.\d+)?)\s*(?:\((?:끝|완|完)\))?\s*(?:자막)?\s*$/i.exec(t);
  if (!m) return null;
  if (/(?:season|시즌|part|파트|vol\.?|제)$/i.test(t.slice(0, m.index))) return null;
  return { text: t.slice(0, m.index) + " ", value: m[1] };
}
function _commPostEpisodes(title) {
  const e = _commEpisodes(title);
  if (e.any) return e;
  const tr = _trailingEpisode(title);
  return tr ? _commEpisodes(tr.value + "화") : e;
}
function _commPostTitle(title) {
  const tr = _trailingEpisode(title);
  return _commTitle(tr ? tr.text : _nfkc(title == null ? "" : title));
}

// ── 글에서 다운로드 링크 / 글 순위 ───────────────────────────────────────────

function _commAnchors(html, base) {
  const out = [], seen = {};
  const rx = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = rx.exec(html)) !== null) {
    const h = /href\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[1]);
    if (!h) continue;
    const href = _resolveUrl(h[1] != null ? h[1] : h[2], base), label = _stripTags(m[2]);
    if (!href || seen[href]) continue;
    const host = _urlHost(href);
    const ok = /drive\.google\.com|docs\.google\.com/i.test(href) || /\.(?:zip|ass|ssa|srt|vtt|smi)(?:$|\?)/i.test(_safeDecodeURI(href)) ||
      /\.(?:ass|ssa|srt|vtt|smi|zip|7z|rar)(?:\s*\(?\d+(?:\.\d+)?\s*[KMG]B\)?)?$/i.test(label) ||
      host === "download.blog.naver.com" || /(?:^|\.)blogfiles\.naver\.net$/.test(host);
    if (ok) { seen[href] = true; out.push({ href: href, label: label }); }
  }
  return out;
}

function _commLinks(post, episode, o) {
  const anchors = _commAnchors(post.html || "", post.url);
  const titleEpisodes = _commPostEpisodes(post.title);
  const plan = function (n) { return _planLinks(post.title, titleEpisodes, anchors, n, o.season); };
  const named = function (f) { return f.tiers.some(function (t) { return t.some(function (l) { return _linkEpisodes(l.label).any; }); }); };
  let number = episode, found = plan(episode);
  if (o.allowOffset && !titleEpisodes.any && !named(found)) {
    for (let i = 0; i < o.offsets.length; i++) {
      const next = episode + Number(o.offsets[i]);
      if (!isFinite(next) || next <= episode) continue;
      const other = plan(next);
      if (named(other)) { number = next; found = other; break; }
    }
  }
  if (!found.tiers.length) return { links: [], episode: number };
  const linkInfo = [];
  found.tiers.forEach(function (tier, index) { tier.forEach(function (l) { linkInfo.push(Object.assign({}, l, { tier: index })); }); });
  found.fonts.forEach(function (l) { linkInfo.push(Object.assign({}, l, { font: true })); });
  const bundle = titleEpisodes.ranges.length > 0 || titleEpisodes.list.length > 1 || found.tiers.some(function (t) {
    return t.some(function (l) { const e = _linkEpisodes(l.label); return e.ranges.length > 0 || e.list.length > 1; });
  });
  const first = found.tiers[0] && found.tiers[0][0];
  return { links: linkInfo.map(function (l) { return l.href; }), linkInfo: linkInfo, episode: number, strict: bundle || !(first && first.exact), bundle: bundle };
}

// 한 블로그의 글 목록을 제목/시즌/회차 기준으로 순위화 (가장 유력한 글이 앞)
function _rankPosts(posts, name, episode, season, offsets) {
  const wanted = _commTitle(name);
  const rank = function (list, nm, number) {
    return list.map(function (p) { return { post: p, score: _commScore(nm, _commPostTitle(p.title)) }; })
      .filter(function (x) { return x.score >= 0.52; })
      .map(function (x) { return Object.assign({ post: x.post, score: x.score, season: season }, _commLinks(x.post, number, { offsets: offsets, allowOffset: season > 1, season: season })); })
      .filter(function (x) { return x.links.length; })
      .sort(function (a, b) { return Math.round((b.score - a.score) * 20) || Number(Boolean(a.strict)) - Number(Boolean(b.strict)); });
  };
  const usable = posts.filter(function (p) { return !/작업\s*중|하차/.test(p.title); });
  const direct = rank(usable.filter(function (p) { return _commSeasons(_commPostTitle(p.title)).indexOf(season) >= 0; }), wanted, episode);
  if (direct.length || season < 2) return direct;
  // 후속 시즌을 1기에서 이어서 번호 매기고 제목에서 시즌을 뺀 제작자: 이전 시즌 회차를 더해 찾음
  const base = _commTitle(wanted.replace(/\s*(?:\d+\s*기(?![가-힣])|season\s*\d+|시즌\s*\d+|\d+(?:st|nd|rd|th)\s*season)/gi, " "));
  const unmarked = usable.filter(function (p) { return _commSeason(_commPostTitle(p.title)) == null; });
  for (let i = 0; i < offsets.length; i++) {
    const number = episode + offsets[i];
    const found = rank(unmarked, base, number).filter(function (x) { return x.episode === number && (_commPostEpisodes(x.post.title).has(number) || !x.strict); });
    if (found.length) return found;
  }
  return [];
}

// ── ZIP / Deflate (QuickJS에는 zlib이 없어 직접 구현) ────────────────────────

var _LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
var _LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
var _DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
var _DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
var _CLORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

function _huff(lengths, n) {
  const count = [], offs = [], symbol = [];
  for (let i = 0; i < 16; i++) count[i] = 0;
  for (let i = 0; i < n; i++) count[lengths[i]]++;
  count[0] = 0;
  offs[1] = 0;
  for (let i = 1; i < 15; i++) offs[i + 1] = offs[i] + count[i];
  for (let i = 0; i < n; i++) if (lengths[i]) symbol[offs[lengths[i]]++] = i;
  return { count: count, symbol: symbol };
}

// s: 바이트 문자열, pos: 압축 데이터 시작 위치. 결과: 바이트 값 배열
function _inflateRaw(s, pos, maxOut) {
  const out = [];
  let bitBuf = 0, bitCnt = 0;
  const bits = function (n) {
    while (bitCnt < n) {
      if (pos >= s.length) throw new Error("압축 데이터가 중간에 끝났습니다.");
      bitBuf |= s.charCodeAt(pos++) << bitCnt;
      bitCnt += 8;
    }
    const v = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCnt -= n;
    return v;
  };
  const decode = function (h) {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len <= 15; len++) {
      code |= bits(1);
      const c = h.count[len];
      if (code - c < first) return h.symbol[index + (code - first)];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    throw new Error("잘못된 허프만 코드");
  };
  const codes = function (lh, dh) {
    for (;;) {
      let sym = decode(lh);
      if (sym < 256) { out.push(sym); if (out.length > maxOut) throw new Error("압축 해제 크기 제한 초과"); continue; }
      if (sym === 256) return;
      sym -= 257;
      if (sym >= 29) throw new Error("잘못된 길이 코드");
      const len = _LBASE[sym] + bits(_LEXT[sym]);
      const ds = decode(dh);
      if (ds >= 30) throw new Error("잘못된 거리 코드");
      const dist = _DBASE[ds] + bits(_DEXT[ds]);
      if (dist > out.length) throw new Error("잘못된 거리");
      for (let i = 0; i < len; i++) out.push(out[out.length - dist]);
      if (out.length > maxOut) throw new Error("압축 해제 크기 제한 초과");
    }
  };
  let fixedL = null, fixedD = null;
  let last;
  do {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      bitBuf = 0; bitCnt = 0;
      const len = s.charCodeAt(pos) | (s.charCodeAt(pos + 1) << 8);
      pos += 4;
      if (pos + len > s.length) throw new Error("저장 블록이 잘렸습니다.");
      for (let i = 0; i < len; i++) out.push(s.charCodeAt(pos + i));
      pos += len;
      if (out.length > maxOut) throw new Error("압축 해제 크기 제한 초과");
    } else if (type === 1) {
      if (!fixedL) {
        const l = [];
        for (let i = 0; i < 144; i++) l[i] = 8;
        for (let i = 144; i < 256; i++) l[i] = 9;
        for (let i = 256; i < 280; i++) l[i] = 7;
        for (let i = 280; i < 288; i++) l[i] = 8;
        fixedL = _huff(l, 288);
        const d = [];
        for (let i = 0; i < 30; i++) d[i] = 5;
        fixedD = _huff(d, 30);
      }
      codes(fixedL, fixedD);
    } else if (type === 2) {
      const nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4;
      const lengths = [];
      for (let i = 0; i < 19; i++) lengths[i] = 0;
      for (let i = 0; i < ncode; i++) lengths[_CLORDER[i]] = bits(3);
      const lencode = _huff(lengths, 19);
      const ls = [];
      let idx = 0;
      while (idx < nlen + ndist) {
        const sym = decode(lencode);
        if (sym < 16) ls[idx++] = sym;
        else {
          let prev = 0, rep;
          if (sym === 16) { if (idx === 0) throw new Error("잘못된 길이 반복"); prev = ls[idx - 1]; rep = 3 + bits(2); }
          else if (sym === 17) rep = 3 + bits(3);
          else rep = 11 + bits(7);
          if (idx + rep > nlen + ndist) throw new Error("잘못된 길이 반복");
          while (rep--) ls[idx++] = prev;
        }
      }
      codes(_huff(ls.slice(0, nlen), nlen), _huff(ls.slice(nlen), ndist));
    } else throw new Error("잘못된 블록 형식");
  } while (!last);
  return out;
}

// ZIP 중앙 디렉터리를 읽어 항목 목록 반환 (이름: UTF-8 플래그가 없으면 UTF-8 → CP949 순서로 판별)
function _zipEntries(s) {
  const n = s.length;
  let eocd = -1;
  for (let i = n - 22; i >= Math.max(0, n - 65557); i--) {
    if (s.charCodeAt(i) === 0x50 && s.charCodeAt(i + 1) === 0x4b && s.charCodeAt(i + 2) === 5 && s.charCodeAt(i + 3) === 6) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("ZIP 구조를 읽지 못했습니다.");
  const u16 = function (p) { return s.charCodeAt(p) | (s.charCodeAt(p + 1) << 8); };
  const u32 = function (p) { return (u16(p) | (u16(p + 2) << 16)) >>> 0; };
  const count = u16(eocd + 10);
  let p = u32(eocd + 16);
  const entries = [];
  for (let k = 0; k < count && k < 2000; k++) {
    if (u32(p) !== 0x02014b50) break;
    const flags = u16(p + 8), method = u16(p + 10), csize = u32(p + 20), usize = u32(p + 24);
    const nl = u16(p + 28), el = u16(p + 30), cl = u16(p + 32), lho = u32(p + 42);
    const bytes = _strToBytes(s.substr(p + 46, nl));
    let name = _utf8Strict(bytes, 0);
    if (name === null) name = (flags & 0x800) ? _decodeCp949(bytes) : _decodeCp949(bytes);
    p += 46 + nl + el + cl;
    if (/\/$/.test(name) || (flags & 1)) continue;
    entries.push({ name: name, method: method, csize: csize, usize: usize, lho: lho });
  }
  const read = function (e) {
    if (e.usize > 3000000) throw new Error("ZIP 항목이 너무 큽니다.");
    if (u32(e.lho) !== 0x04034b50) throw new Error("ZIP 로컬 헤더 오류");
    const start = e.lho + 30 + u16(e.lho + 26) + u16(e.lho + 28);
    if (e.method === 0) return s.substr(start, e.csize);
    if (e.method === 8) return _unitsToStr(_inflateRaw(s, start, 3000000));
    throw new Error("지원하지 않는 ZIP 압축 방식 (" + e.method + ")");
  };
  return entries.map(function (e) { return { name: e.name, size: e.usize, read: function () { return read(e); } }; });
}

// ── 제작자 블로그별 글 목록 ──────────────────────────────────────────────────

var _anBlogCache = {};   // 블로그스팟 글 목록 캐시 (origin -> { ts, posts })

function _naverRef(url) {
  const m = /^https?:\/\/(?:m\.)?blog\.naver\.com(\/[^?#]*)?(?:\?([^#]*))?/i.exec(String(url));
  if (!m) return null;
  const parts = (m[1] || "").split("/").filter(Boolean), q = m[2] || "";
  const qid = (/(?:^|&)blogId=([^&]+)/.exec(q) || [])[1], qno = (/(?:^|&)logNo=(\d+)/.exec(q) || [])[1];
  const blogId = qid || (/\.naver$/i.test(parts[0] || "") ? "" : parts[0] || "");
  if (!blogId) return null;
  return { blogId: blogId, logNo: qno || (/^\d+$/.test(parts[1] || "") ? parts[1] : "") };
}

function _isSpecificPage(url) {
  const rest = String(url).replace(/^https?:\/\/[^\/?#]+/i, "");
  return rest.replace(/[#].*$/, "").length > 1;
}

function _bloggerEntries(json) {
  const out = [];
  ((json && json.feed && json.feed.entry) || []).forEach(function (en) {
    const alt = (en.link || []).filter(function (l) { return l.rel === "alternate"; })[0];
    if (en.title && alt && alt.href) {
      out.push({ title: (en.title.$t || ""), url: alt.href, html: (en.content && en.content.$t) || (en.summary && en.summary.$t) || "" });
    }
  });
  return out;
}

// 블로그스팟: 글 피드(JSON)는 본문 HTML(첨부 링크 포함)까지 담고 있어 글 페이지를 따로 열 필요가 없음
async function _anBloggerPosts(S, origin, subject, force) {
  const cached = _anBlogCache[origin];
  if (!force && cached && Date.now() - cached.ts < 20 * 60 * 1000) return cached.posts;
  const feed = function (qs) {
    return _anGet(S, origin + "/feeds/posts/default?alt=json&max-results=150" + qs, origin + "/", { Accept: "application/json" })
      .then(function (r) { return JSON.parse(_decodeText(r.body).text); });
  };
  const seen = {}, posts = [];
  const add = function (list) { list.forEach(function (p) { if (!seen[p.url]) { seen[p.url] = 1; posts.push(p); } }); };
  // 1) 제목 검색 피드(q) — 지원되지 않으면 최신 150개가 오므로 아래 전체 조회로 이어짐
  try {
    const first = await feed("&q=" + encodeURIComponent(subject));
    const list = _bloggerEntries(first);
    add(list);
    if (list.some(function (p) { return _commScore(subject, _commPostTitle(p.title)) >= 0.52; })) {
      _anBlogCache[origin] = { ts: Date.now(), posts: posts };
      return posts;
    }
  } catch (e) { S.log("블로그스팟 검색 피드 실패: " + _errMsg(e)); }
  // 2) 전체 피드를 최대 4쪽(600개)까지
  const base = await feed("");
  add(_bloggerEntries(base));
  const total = Number(base && base.feed && base.feed["openSearch$totalResults"] && base.feed["openSearch$totalResults"].$t) || 0;
  const starts = [];
  for (let st = 151; st <= total && starts.length < 3; st += 150) starts.push(st);
  const rest = await Promise.all(starts.map(function (st) {
    return feed("&start-index=" + st).then(_bloggerEntries).catch(function (e) { S.log("피드 " + st + "쪽 실패: " + _errMsg(e)); return []; });
  }));
  rest.forEach(add);
  _anBlogCache[origin] = { ts: Date.now(), posts: posts };
  return posts;
}

function _tistoryListed(html) {
  const found = [];
  const walk = function (v) {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      if (v["@type"] === "ListItem" && v.item) {
        const url = v.item["@id"] || v.item.url;
        if (url && v.item.name) found.push([String(url), String(v.item.name)]);
      }
      Object.keys(v).forEach(function (k) { walk(v[k]); });
    }
  };
  const rx = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = rx.exec(html)) !== null) { try { walk(JSON.parse(m[1])); } catch (e) { /* JSON이 아님 */ } }
  return found;
}

async function _anTistoryPosts(S, origin, subject, extra) {
  const posts = {}, order = [];
  const add = function (url, title) {
    url = _resolveUrl(url, origin + "/");
    title = String(title || "").replace(/\s+/g, " ").trim();
    if (url && title && !posts[url]) { posts[url] = { url: url, title: title }; order.push(url); }
  };
  try {
    // 티스토리는 HTML 전용 Accept에 406을 돌려주므로 RSS용 Accept를 사용
    const r = await _anGet(S, origin + "/rss", origin + "/", { Accept: "application/rss+xml,application/xml;q=0.9,*/*;q=0.8" });
    _parseFeedItems(_decodeText(r.body).text).forEach(function (it) { add(it.url, it.title); });
  } catch (e) { S.log("티스토리 RSS 실패: " + _errMsg(e)); }
  const series = subject.replace(/\s*(?:\d+\s*기(?![가-힣])|season\s*\d+|시즌\s*\d+)\s*$/i, "").trim();
  const queries = [];
  [subject, series].concat(extra || []).forEach(function (q) { if (q && queries.indexOf(q) < 0) queries.push(q); });
  const categories = {};
  const wanted = [subject, series];
  for (let qi = 0; qi < queries.length && qi < 3; qi++) {
    try {
      const html = _decodeText((await _anGet(S, origin + "/search/" + encodeURIComponent(queries[qi]), origin + "/")).body).text;
      const rx = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
      let m;
      while ((m = rx.exec(html)) !== null) {
        const h = /href\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[1]);
        if (!h) continue;
        const href = h[1] != null ? h[1] : h[2];
        if (/^(?:https?:\/\/[^\/]+)?\/(?:entry\/(?!post\b)[^\/?#]+|\d+)$/.test(href)) {
          // 결과 카드는 요약문까지 반복하므로 첫 회차 표기까지만 제목으로 사용
          const text = _stripTags(m[2]);
          const cut = /^.*?\d+\s*(?:화|회|편)(?:\s*\((?:끝|완|完)\)|\s*-끝-)?/.exec(text);
          add(href, cut ? cut[0] : text.slice(0, 80));
        } else if (/\/category\//.test(href)) {
          let name = "";
          try { name = decodeURIComponent(href.split("/category/")[1] || "").split("/").pop().split("?")[0]; } catch (e) { continue; }
          const score = Math.max.apply(null, wanted.map(function (t) { return _commScore(_commTitle(t), _commTitle(name)); }));
          if (score >= 0.52) { const abs = _resolveUrl(href.split("?")[0], origin + "/"); if (abs && (categories[abs] || 0) < score) categories[abs] = score; }
        }
      }
    } catch (e) { S.log("티스토리 검색 실패: " + _errMsg(e)); }
  }
  const cats = Object.keys(categories).sort(function (a, b) { return categories[b] - categories[a]; }).slice(0, 2);
  for (let ci = 0; ci < cats.length; ci++) {
    for (let pg = 1; pg <= 3; pg++) {
      try {
        const before = order.length;
        const html = _decodeText((await _anGet(S, pg > 1 ? cats[ci] + "?page=" + pg : cats[ci], origin + "/")).body).text;
        _tistoryListed(html).forEach(function (p) { add(p[0], p[1]); });
        if (order.length === before) break;
      } catch (e) { break; }
    }
  }
  return order.map(function (u) { return posts[u]; });
}

async function _anNaverPosts(S, blogId, subject, extra) {
  const posts = {}, order = [];
  const api = async function (p) {
    const r = await _anGet(S, "https://m.blog.naver.com/api/blogs/" + encodeURIComponent(blogId) + p, "https://m.blog.naver.com/" + blogId, { Accept: "application/json" });
    return JSON.parse(_decodeText(r.body).text);
  };
  const add = function (item) {
    const logNo = String((item && item.logNo) || "");
    const title = _stripTags(String((item && (item.title || item.titleWithInspectMessage)) || ""));
    if (logNo && title && !posts[logNo]) {
      posts[logNo] = { url: "https://blog.naver.com/PostView.naver?blogId=" + encodeURIComponent(blogId) + "&logNo=" + logNo, logNo: logNo, title: title };
      order.push(logNo);
    }
  };
  try {
    const r = await api("/post-list?categoryNo=0&itemCount=30&page=1");
    ((r && r.result && r.result.items) || []).forEach(add);
  } catch (e) { S.log("네이버 글 목록 실패: " + _errMsg(e)); }
  const series = subject.replace(/\s*(?:\d+\s*기(?![가-힣])|season\s*\d+|시즌\s*\d+)\s*$/i, "").trim();
  const queries = [];
  [subject, series].concat(extra || []).forEach(function (q) { if (q && queries.indexOf(q) < 0) queries.push(q); });
  for (let qi = 0; qi < queries.length && qi < 3; qi++) {
    for (let page = 1; page <= 3; page++) {
      try {
        const r = await api("/search/post?query=" + encodeURIComponent(queries[qi]) + "&page=" + page);
        const result = r && r.result, list = (result && result.list) || [];
        list.forEach(add);
        if (!list.length || page * list.length >= Number((result && result.totalCount) || 0)) break;
      } catch (e) { S.log("네이버 검색 실패: " + _errMsg(e)); break; }
    }
  }
  return order.map(function (k) { return posts[k]; });
}

// 네이버 글: 첨부파일은 본문 스크립트의 aPostFiles에 있음 → 링크 HTML로 바꿔 다른 글과 같은 방식으로 처리
async function _anNaverPost(S, blogId, logNo) {
  const url = "https://blog.naver.com/PostView.naver?blogId=" + encodeURIComponent(blogId) + "&logNo=" + encodeURIComponent(logNo);
  const page = _decodeText((await _anGet(S, url, "https://blog.naver.com/" + blogId)).body).text;
  const esc = function (v) { return String(v || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  const files = [];
  const rx = /aPostFiles\[\d+\] = JSON\.parse\('(.*?)'\.replace/g;
  let m;
  while ((m = rx.exec(page)) !== null) {
    const raw = m[1].replace(/\\'/g, "");
    let list = null;
    try { list = JSON.parse(raw); }
    catch (e) { try { list = JSON.parse(raw.replace(/\\"/g, '"').replace(/\\\\/g, "\\")); } catch (e2) { list = null; } }   // 스크립트 문자열 이스케이프 형태도 허용
    if (Array.isArray(list)) list.forEach(function (f) { files.push(f); });
  }
  const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(page);
  const pageTitle = t ? _stripTags(t[1]).replace(/\s*:\s*네이버\s*블로그\s*$/, "").trim() : "";
  const html = files.filter(function (f) { return f && f.encodedAttachFileUrl; })
    .map(function (f) { return '<a href="' + esc(f.encodedAttachFileUrl) + '">' + esc(f.encodedAttachFileName) + "</a>"; }).join("");
  return { url: url, pageTitle: pageTitle, html: html };
}

// 제작자 닉네임: 링크된 글 제목이 공식 제목과 다르면(예: "츠레카노 12") 그 이름도 검색/매칭에 사용
function _anNickname(pageTitle, subject) {
  const title = String(pageTitle || "");
  const head = /^(.*?\S)\s*\d+\s*(?:화|회|편)/.exec(title);
  const name = (head ? head[1] : title).replace(/\d+\s*(?:화|회|편)?|\((?:끝|완|完)\)|完|자막|-끝-/g, " ").replace(/\s+/g, " ").trim();
  return name.length >= 2 && _commScore(_commTitle(subject), name) < 0.52 ? name : "";
}

// ── 구글 드라이브 폴더 (공개 폴더의 embeddedfolderview 목록 사용) ───────────────

function _driveFolderId(u) {
  const m = /^https?:\/\/drive\.google\.com\/(?:drive\/(?:u\/\d+\/)?folders\/|embeddedfolderview\?id=|drive\/folders\/|open\?id=)([\w-]{10,200})/i.exec(String(u));
  if (m && !/\/file\//.test(u)) return m[1];
  return /^https?:\/\/drive\.google\.com\/.*[?&]id=([\w-]{10,200})/i.test(u) && /folderview/.test(u) ? /[?&]id=([\w-]+)/.exec(u)[1] : "";
}

async function _anDriveEntries(S, id) {
  const html = _decodeText((await _anGet(S, "https://drive.google.com/embeddedfolderview?id=" + encodeURIComponent(id), "https://drive.google.com/")).body).text;
  const out = [];
  const rx = /<div[^>]*class="flip-entry"[^>]*id="entry-([\w-]+)"[^>]*>([\s\S]*?)(?=<div[^>]*class="flip-entry"|<\/body>|$)/g;
  let m;
  while ((m = rx.exec(html)) !== null) {
    const title = /class="flip-entry-title"[^>]*>([\s\S]*?)<\/div>/.exec(m[2]);
    const href = /<a[^>]*href="([^"]*)"/.exec(m[2]);
    const name = title ? _stripTags(title[1]).trim() : "";
    if (name) out.push({ id: m[1], name: name, folder: !!(href && /\/folders\//.test(href[1])) });
  }
  return out;
}

// 작품 이름이 붙은 하위 폴더를 따라 내려가며(최대 약 16회 목록 조회) 자막 파일이 있는 폴더를 찾음
async function _anDriveFolderFiles(S, rootId, title) {
  const wanted = _commTitle(title);
  const named = function (e) { return _commScore(wanted, _commTitle(e.name)) >= 0.52; };
  let queue = [{ id: rootId, depth: 0, match: false, path: [] }];
  const seen = {};
  for (let listings = 0; queue.length && listings < 16;) {
    queue.sort(function (a, b) {
      for (let i = 0; i < Math.max(a.path.length, b.path.length); i++) { const x = a.path[i] == null ? -1 : a.path[i], y = b.path[i] == null ? -1 : b.path[i]; if (x !== y) return y - x; }
      return a.depth - b.depth;
    });
    const batch = queue.splice(0, 4).filter(function (it) { return !seen[it.id]; });
    batch.forEach(function (it) { seen[it.id] = 1; });
    listings += batch.length;
    const listed = await Promise.all(batch.map(function (it) { return _anDriveEntries(S, it.id).catch(function () { return []; }); }));
    let own = null;
    for (let i = 0; i < batch.length; i++) {
      const it = batch[i], entries = listed[i];
      const files = entries.filter(function (e) { return !e.folder; }), folders = entries.filter(function (e) { return e.folder; });
      if (files.some(function (e) { return /\.(?:ass|ssa|srt|vtt|smi|zip|7z|rar)$/i.test(e.name); }) && (it.depth === 0 || it.match)) return files;
      const titled = folders.filter(named);
      if (titled.length && !own) own = titled.map(function (e) { return { id: e.id, depth: it.depth + 1, match: true, path: it.path }; });
      if (it.depth < 5) folders.filter(function (e) { return titled.indexOf(e) < 0; }).forEach(function (e) {
        queue.push({ id: e.id, depth: it.depth + 1, match: it.match, path: it.path.concat([Number((/\d+/.exec(e.name) || [])[0]) || 0]) });
      });
    }
    if (own) queue = own;
  }
  return [];
}

async function _anDriveFolder(S, folderId) {
  const A = S.A;
  const entries = await _anDriveFolderFiles(S, folderId, A.subject);
  if (!entries.length) return [];
  const picked = _pickFile(entries, { episode: A.ep, exact: false, strict: true, bundle: false, season: A.fileSeason });
  const targets = picked ? [picked] : entries.filter(function (e) { return /\.(?:zip|7z|rar)$/i.test(e.name) && _fileEpisode(e.name).episode == null; }).slice(0, 2);
  const files = [];
  for (let i = 0; i < targets.length; i++) {
    try { files.push.apply(files, await _anDownload(S, { href: "https://drive.google.com/file/d/" + targets[i].id + "/view", label: targets[i].name }, "")); }
    catch (e) { S.log("드라이브 파일 실패: " + _errMsg(e)); }
  }
  // 드라이브 파일은 주소에 이름이 없으므로 목록의 파일 이름을 사용
  files.forEach(function (f, i) { if (files.length === 1 && targets.length === 1 && !_SUB_EXT_RX.test(f.name)) f.name = targets[0].name; });
  return files;
}

// ── 다운로드 / 압축 해제 / 변환 ──────────────────────────────────────────────

async function _anDownload(S, link, referer) {
  const folderId = _driveFolderId(link.href);
  if (folderId && S.A) return _anDriveFolder(S, folderId);
  const drive = _driveDownloadUrl(link.href);
  let res;
  try { res = await _anGet(S, drive || link.href, drive ? "" : referer); }
  catch (e) {
    if (!drive) throw e;
    res = await _anGet(S, "https://docs.google.com/uc?export=download&id=" + /id=([\w-]+)/.exec(drive)[1] + "&confirm=t", "");
  }
  let raw = String(res.body == null ? "" : res.body);
  // 큰 파일은 "바이러스 검사 경고" 페이지가 오며, 그 안의 폼이 실제 다운로드 주소
  if (raw.charAt(0) === "<" && /virus scan warning|download-form/i.test(raw.slice(0, 4096))) {
    const form = /<form[^>]*id=["']download-form["'][^>]*action=["']([^"']+)["']/i.exec(raw);
    if (form) {
      let next = _resolveUrl(form[1], "https://drive.usercontent.google.com/");
      const rx = /<input[^>]*name=["']([^"']+)["'][^>]*value=["']([^"']*)["']/gi;
      let m, qs = [];
      while ((m = rx.exec(raw)) !== null) qs.push(encodeURIComponent(m[1]) + "=" + encodeURIComponent(_decodeEntities(m[2])));
      if (next) { next += (next.indexOf("?") >= 0 ? "&" : "?") + qs.join("&"); res = await _anGet(S, next, ""); raw = String(res.body == null ? "" : res.body); }
    }
  }
  if (raw.length < 16) return [];
  if (raw.length > 12000000) throw new Error("파일이 너무 큽니다.");
  if (/^PK/.test(raw)) {
    return _zipEntries(raw).filter(function (e) { return _SUB_EXT_RX.test(_basename(e.name)); })
      .map(function (e) { return { name: _basename(e.name), size: e.size, read: e.read }; });
  }
  if (/^Rar!/.test(raw) || raw.indexOf("7z¼¯'\u001c") === 0) {
    S.log("7z/RAR 압축 파일은 지원하지 않아 건너뜀: " + (link.label || "").slice(0, 40));
    return [];
  }
  // 단일 파일: 서버가 알려준 이름 → 주소 → 링크 문구 순으로 파일 이름 결정 (티스토리는 주소가 tfile.smi)
  let name = _responseFilename(res, link.href);
  const label = String(link.label || "").replace(/\s*\d+(?:\.\d+)?\s*[KMG]B\s*$/i, "").trim();
  if (!_SUB_EXT_RX.test(name) || /^t?file\./i.test(name)) { if (_SUB_EXT_RX.test(label)) name = label; }
  if (!name) name = label || "subtitle";
  return [{ name: name, size: raw.length, read: function () { return raw; } }];
}

function _anConvertFile(S, file) {
  const dec = _decodeText(file.read());
  if (dec.lossy) throw new Error("자막 인코딩이 손상되어 읽을 수 없음 (" + file.name + ")");
  if (!/[가-힣]/.test(dec.text)) throw new Error("한국어 본문이 아님 (" + file.name + ")");
  const conv = _subtitleToVtt(S.ext, dec.text);
  return { vtt: conv.vtt, filename: file.name, format: conv.format, encoding: dec.enc, raw: conv.format === "ass" ? _assClean(dec.text) : "" };
}

// 순위가 매겨진 글 하나의 링크를 단계별로 내려받아 해당 회차 파일을 고름
async function _anDownloadMatch(S, match, fileSeason) {
  const info = match.linkInfo || match.links.map(function (h) { return { href: h, label: "", tier: 0 }; });
  const tiers = [];
  info.filter(function (l) { return !l.font; }).forEach(function (l) { if (tiers.indexOf(l.tier) < 0) tiers.push(l.tier); });
  tiers.sort(function (a, b) { return a - b; });
  for (let ti = 0; ti < tiers.length; ti++) {
    const links = info.filter(function (l) { return !l.font && l.tier === tiers[ti]; });
    const files = [];
    for (let li = 0; li < links.length; li++) {
      if (Date.now() > S.deadline) throw new Error("시간 초과");
      try { files.push.apply(files, await _anDownload(S, links[li], match.post.url)); }
      catch (e) { S.log("다운로드 실패: " + _errMsg(e)); }
    }
    const exact = links.every(function (l) { return l.exact; });
    const picked = _pickFile(files, {
      episode: match.episode, exact: exact,
      strict: (exact || !match.linkInfo) ? match.strict : true,
      bundle: match.bundle, season: fileSeason,
    });
    if (picked) {
      const r = _anConvertFile(S, picked);
      r.sourceUrl = match.post.url;
      r.postTitle = match.post.title;
      return r;
    }
  }
  return null;
}

// ── 제작자 1명의 블로그에서 해당 작품·시즌·회차 자막 찾기 ─────────────────────

async function _anCollect(S, creator, A) {
  const site = creator.website, host = _urlHost(site), origin = _urlOrigin(site);
  const subject = A.subject, ep = A.ep;
  const naver = _naverRef(site);
  const rankAll = function (posts, name) { return _rankPosts(posts, name, ep, A.season, A.offsets); };
  const tryMatches = async function (matches, label) {
    for (let i = 0; i < matches.length && i < 5; i++) {
      if (Date.now() > S.deadline) break;
      try {
        const r = await _anDownloadMatch(S, matches[i], A.fileSeason);
        if (r) return r;
      } catch (e) { S.log(creator.name + " (" + label + ") 실패: " + _errMsg(e)); }
    }
    return null;
  };

  S.A = A;
  if (_driveFolderId(site)) {
    try {
      const files = await _anDownload(S, { href: site, label: "" }, site);
      const picked = _pickFile(files, { episode: ep, exact: false, strict: true, bundle: false, season: A.fileSeason });
      if (picked) { const r = _anConvertFile(S, picked); r.sourceUrl = site; return r; }
      S.log(creator.name + ": 드라이브 폴더에서 " + ep + "화 파일을 찾지 못함");
    } catch (e) { S.log(creator.name + " 드라이브 폴더 실패: " + _errMsg(e)); }
    return null;
  }
  // 직접 파일 주소가 등록된 경우
  if (_driveDownloadUrl(site) || /\.(?:ass|ssa|srt|smi|vtt|zip)(?:[?#]|$)/i.test(_safeDecodeURI(site))) {
    try {
      const files = await _anDownload(S, { href: site, label: "" }, site);
      const picked = _pickFile(files, { episode: ep, exact: creator.isCurrent, strict: !creator.isCurrent, bundle: false, season: A.fileSeason });
      if (picked) { const r = _anConvertFile(S, picked); r.sourceUrl = site; return r; }
    } catch (e) { S.log(creator.name + " 직접 파일 실패: " + _errMsg(e)); }
  }

  // 애니시아가 연결한 글: 제작자가 제목을 다르게 써도 이 작품의 글이므로 공식 제목으로 순위화
  let linked = null;
  try {
    if (naver) {
      if (naver.logNo) {
        const p = await _anNaverPost(S, naver.blogId, naver.logNo);
        linked = { url: p.url, pageTitle: p.pageTitle, html: p.html, title: (subject + " " + p.pageTitle).trim() };
      }
    } else if (_isSpecificPage(site)) {
      const html = _decodeText((await _anGet(S, site, origin + "/")).body).text;
      const pageTitle = _metaTitle(html).replace(/\s*[-|:]\s*[^-|:]*$/, "").trim();
      linked = { url: site, pageTitle: pageTitle, html: _bodyRegion(html), title: (subject + " " + pageTitle).trim() };
    }
  } catch (e) { S.log(creator.name + " 연결된 글 실패: " + _errMsg(e)); }
  if (linked) {
    const lt = _commPostTitle(linked.pageTitle);
    const ls = _commSeason(lt);
    if (ls != null && _commSeasons(lt).indexOf(A.season) < 0) linked = null;
  }

  // 1) 블로그스팟
  if (/\.blogspot\.com$/.test(host)) {
    for (let round = 0; round < 2; round++) {
      let posts;
      try { posts = await _anBloggerPosts(S, origin, subject, round === 1); }
      catch (e) { S.log(creator.name + " 피드 실패: " + _errMsg(e)); break; }
      const all = posts.concat(linked ? [linked] : []);
      const matches = rankAll(all, subject);
      const r = await tryMatches(matches, "블로그스팟");
      if (r) return r;
      if (round === 0 && _anBlogCache[origin] && Date.now() - _anBlogCache[origin].ts > 60 * 1000) continue;
      break;
    }
    S.log(creator.name + ": 블로그스팟에서 일치하는 회차 글/첨부 없음");
    return null;
  }

  // 2) 티스토리 / 네이버: 목록(제목만)에서 후보를 좁힌 뒤 글을 열어 첨부 확인
  if (/\.tistory\.com$/.test(host) || naver) {
    const nickname = _anNickname(linked ? linked.pageTitle : "", subject);
    const nicknames = nickname ? [nickname, nickname.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim()].filter(Boolean) : [];
    let listed = [];
    try { listed = naver ? await _anNaverPosts(S, naver.blogId, subject, nicknames) : await _anTistoryPosts(S, origin, subject, nicknames); }
    catch (e) { S.log(creator.name + " 글 목록 실패: " + _errMsg(e)); }
    const nickEp = function (title) {
      const at = title.indexOf(nickname);
      const num = at < 0 ? null : (/^\s*(\d{1,3})(?!\d)/.exec(title.slice(at + nickname.length)) || [])[1];
      return num ? subject + " " + Number(num) + "화" : null;
    };
    listed = listed.map(function (p) {
      const renamed = nickname && p.title.indexOf(nickname) >= 0 && _commScore(_commTitle(subject), _commPostTitle(p.title)) < 0.52 ? nickEp(p.title) : null;
      return renamed ? Object.assign({}, p, { title: renamed }) : p;
    });
    const base = function (v) { return _commTitle(v).replace(/\s*(?:\d+\s*기|season\s*\d+|시즌\s*\d+)\s*$/i, ""); };
    const numbered = function (p) {
      const t = _commPostTitle(p.title), eps = _commPostEpisodes(p.title), ps = _commSeason(t);
      return (_commSeasons(t).indexOf(A.season) >= 0 && eps.has(ep)) || (A.season > 1 && ps == null && A.offsets.some(function (o) { return eps.has(ep + o); }));
    };
    const likely = listed.filter(function (p) { return numbered(p) && _commScore(base(subject), _commPostTitle(p.title)) >= 0.52; }).slice(0, 4);
    await Promise.all(likely.map(async function (p) {
      try {
        if (naver) p.html = (await _anNaverPost(S, naver.blogId, p.logNo)).html;
        else p.html = _bodyRegion(_decodeText((await _anGet(S, p.url, origin + "/")).body).text);
      } catch (e) { p.html = ""; }
    }));
    const posts = likely.filter(function (p) { return p.html; }).concat(linked && !likely.some(function (p) { return p.url === linked.url; }) ? [linked] : []);
    const r = await tryMatches(rankAll(posts, subject), naver ? "네이버" : "티스토리");
    if (r) return r;
    if (/\.tistory\.com$/.test(host)) S.log(creator.name + ": 다운로드 링크 없음 (이미지에 자막을 담는 WinPNG 방식이면 지원하지 않음)");
    else S.log(creator.name + ": 일치하는 회차 글/첨부 없음");
    return null;
  }

  // 3) 그 밖의 사이트: 애니시아가 연결한 글만 확인
  if (linked) {
    const r = await tryMatches(rankAll([linked], subject), "연결 글");
    if (r) return r;
  }
  S.log(creator.name + ": 지원하지 않는 사이트이거나 일치하는 글 없음 (" + host + ")");
  return null;
}

// AniList 선행작 체인에서 이전 시즌 회차 수 (후속 시즌을 이어서 번호 매기는 제작자 대응)
var _prequelCache = {};
async function _prequelOffsets(ext, anilistId) {
  if (_prequelCache[anilistId]) return _prequelCache[anilistId];
  const counts = [], seen = {};
  let current = Number(anilistId);
  for (let depth = 0; depth < 8 && current; depth++) {
    if (seen[current]) break;
    seen[current] = 1;
    const res = await ext.client.post(ANILIST_API,
      { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": ext.ua },
      { query: "query($id:Int){Media(id:$id,type:ANIME){relations{edges{relationType node{id format episodes}}}}}", variables: { id: current } });
    if (!res || res.statusCode < 200 || res.statusCode >= 300) throw new Error("AniList HTTP " + (res ? res.statusCode : "?"));
    const edges = JSON.parse(_decodeText(res.body).text).data.Media.relations.edges || [];
    const pre = edges.filter(function (e) { return e.relationType === "PREQUEL" && ["TV", "TV_SHORT", "ONA"].indexOf(e.node && e.node.format) >= 0 && e.node.episodes; })[0];
    if (!pre || seen[Number(pre.node.id)]) break;
    const c = Number(pre.node.episodes);
    if (!isFinite(c) || c <= 0) break;
    counts.push(c);
    current = Number(pre.node.id);
  }
  const sum = counts.reduce(function (a, b) { return a + b; }, 0);
  const out = [];
  [counts[0], sum].forEach(function (v) { if (v > 0 && out.indexOf(v) < 0) out.push(v); });
  _prequelCache[anilistId] = out;
  return out;
}

// ── AniList / 애니시아 작품 조회 ─────────────────────────────────────────────

async function _anilistInfo(ext, id) {
  if (_anilistInfoCache[id]) return _anilistInfoCache[id];
  const res = await ext.client.post(
    ANILIST_API,
    { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": ext.ua },
    {
      query: "query($id:Int){Media(id:$id,type:ANIME){id format title{romaji english native} synonyms startDate{year month day} seasonYear episodes}}",
      variables: { id: Number(id) },
    }
  );
  if (!res || res.statusCode < 200 || res.statusCode >= 300) throw new Error("AniList HTTP " + (res ? res.statusCode : "?"));
  const media = JSON.parse(_decodeText(res.body).text).data.Media;
  if (!media) return null;
  _anilistInfoCache[id] = media;
  return media;
}

function _anRecords(v) {
  if (!Array.isArray(v)) return [];
  return v.filter(function (x) { return x && typeof x.animeNo === "number" && Math.floor(x.animeNo) === x.animeNo && typeof x.subject === "string" && x.subject; })
    .map(function (x) {
      return { animeNo: x.animeNo, subject: x.subject, originalSubject: typeof x.originalSubject === "string" ? x.originalSubject : "",
        startDate: typeof x.startDate === "string" ? x.startDate : "", genres: typeof x.genres === "string" ? x.genres : "" };
    });
}

function _anStartMs(info) {
  const d = info && info.startDate;
  return d && d.year ? Date.UTC(d.year, (d.month || 1) - 1, d.day || 1) : NaN;
}

// 1) 시즌까지 일치하고 후보가 1개뿐인 엄격 매칭  2) 제목 유사도(≥0.52) 최고점, 동점이면 방영일이 가장 가까운 작품
async function _anissiaFindAnime(S, info, log) {
  const t = info.title || {};
  const titles = [t.native, t.english, t.romaji].filter(function (x) { return x && String(x).trim(); });
  const names = titles.concat((info.synonyms || []).filter(function (x) { return typeof x === "string" && x.trim(); }));
  let season;
  titles.forEach(function (x) { if (season === undefined) season = _parseSeason(x); });
  season = season || 1;
  const baseKeys = names.map(function (n) { return _titleKey(_normalizeTitle(n).base); });
  const fullKeys = names.map(_titleKey);
  const identity = function (raw) {
    const clean = /(?:\d+\s*기|第\s*\d+\s*期)/.test(raw) ? raw.replace(/\s*「[^」]*」\s*$/, "") : raw;
    return _normalizeTitle(clean);
  };
  const startMs = _anStartMs(info);
  const strict = function (items) {
    const bySeason = items.filter(function (it) {
      if (identity(it.subject).season !== season) return false;
      return [it.subject, it.originalSubject].filter(Boolean).some(function (n) { return baseKeys.indexOf(_titleKey(identity(n).base)) >= 0; });
    });
    if (bySeason.length === 1) return bySeason[0];
    const exact = items.filter(function (it) { return it.originalSubject && fullKeys.indexOf(_titleKey(it.originalSubject)) >= 0; });
    return exact.length === 1 ? exact[0] : undefined;
  };
  const itemSeason = function (it) {
    const s = _commSeason(it.subject);
    if (s != null) return s;
    const m = /[가-힣]\s+([2-9])$/.exec(it.subject);
    return m ? Number(m[1]) : 1;
  };
  const wanted = names.map(_commTitle).filter(Boolean);
  const loose = function (items) {
    const scored = items.filter(function (it) { return itemSeason(it) === season && !/극장판|movie|OVA|특별편/i.test(it.subject) || (itemSeason(it) === season && /OVA|극장판/.test(it.subject) && /MOVIE/.test(info.format || "")); })
      .map(function (it) {
        const cands = [it.subject, it.originalSubject].filter(Boolean).map(_commTitle);
        let best = 0;
        wanted.forEach(function (w) { cands.forEach(function (c) { best = Math.max(best, _commScore(w, c)); }); });
        return { it: it, score: best };
      }).filter(function (x) { return x.score >= 0.52; });
    if (!scored.length) return undefined;
    const top = Math.max.apply(null, scored.map(function (x) { return x.score; }));
    const near = scored.filter(function (x) { return top - x.score < 0.03; });
    if (near.length === 1) return near[0].it;
    if (isFinite(startMs)) {
      const withDate = near.map(function (x) { return { it: x.it, d: Math.abs(Date.parse(String(x.it.startDate).slice(0, 10)) - startMs) }; })
        .filter(function (x) { return isFinite(x.d) && x.d < 35 * 86400000; }).sort(function (a, b) { return a.d - b.d; });
      if (withDate.length) return withDate[0].it;
    }
    return undefined;
  };
  const queries = [];
  const addQ = function (raw) {
    const q = _nfkc(raw).replace(_NOT_LN_RX_SPACE, " ").replace(/\s+/g, " ").trim();
    if (q.length >= 2 && queries.indexOf(q) < 0) queries.push(q);
  };
  names.forEach(function (n) { addQ(_normalizeTitle(n).base); });
  names.forEach(function (n) { const b = _nfkc(_normalizeTitle(n).base).replace(_NOT_LN_RX_SPACE, " ").replace(/\s+/g, " ").trim(); if (/[가-힣]/.test(b) && b.indexOf(" ") > 0) addQ(b.split(" ").slice(0, 2).join(" ")); });
  const seen = {}, pool = [];
  let answered = false;
  for (let qi = 0; qi < queries.length && qi < 6; qi++) {
    for (let page = 0; page < 3; page++) {
      let data;
      try { data = await _anJson(S, "/anime/list/" + page + "?q=" + encodeURIComponent(queries[qi])); answered = true; }
      catch (e) { log("애니시아 검색 실패: " + _errMsg(e)); break; }
      const items = _anRecords(data && data.content);
      items.forEach(function (it) { if (!seen[it.animeNo]) { seen[it.animeNo] = 1; pool.push(it); } });
      const found = strict(items);
      if (found) return { anime: found, season: season, names: names, how: "엄격" };
      if (!data || data.last !== false) break;
    }
  }
  if (!answered) throw new Error("애니시아 검색 응답 없음");
  const fb = strict(pool) || loose(pool);
  return { anime: fb || null, season: season, names: names, how: fb ? "유사도" : "" };
}
var _NOT_LN_RX_SPACE = new RegExp("[^" + _LN + "\\s]", "g");

// 전체 흐름: AniList → 애니시아 작품 → 제작자 → 블로그 글 → 자막 파일 → WebVTT
async function _anissiaRun(ext, anilistId, ep, logs) {
  const log = function (m) { logs.push(String(m)); };
  const deadline = Date.now() + ANISSIA_BUDGET_MS - 500;
  const meta = { ext: ext, req: 0, limit: 30, deadline: deadline, log: log };

  let info;
  try { info = await _anilistInfo(ext, anilistId); }
  catch (e) { log("AniList 조회 실패: " + _errMsg(e)); return { track: null, definitive: false }; }
  if (!info) { log("AniList 작품 정보 없음 (ID " + anilistId + ")"); return { track: null, definitive: true }; }

  let found;
  try { found = await _anissiaFindAnime(meta, info, log); }
  catch (e) { log("애니시아 작품 검색 실패: " + _errMsg(e)); return { track: null, definitive: false }; }
  if (!found.anime) {
    log("애니시아에서 작품을 확정하지 못함 (시즌 " + found.season + ", 제목 불일치 또는 후보 여러 개)");
    return { track: null, definitive: true };
  }
  const anime = found.anime;
  log("작품 매칭(" + found.how + "): " + anime.subject + " (animeNo " + anime.animeNo + ", " + found.season + "기, " + ep + "화)");

  // 후속 시즌: 이전 시즌 회차 수를 병렬로 조회 (이어서 번호를 매기는 제작자 대응). 실패해도 무시.
  const offsetsTask = found.season > 1
    ? _prequelOffsets(ext, anilistId).catch(function (e) { log("선행작 조회 실패: " + _errMsg(e)); return []; })
    : Promise.resolve([]);
  // 먼저 찾는 쪽이 이긴다: 애니시아 제작자 조회와, 애니시아를 거치지 않는 직접 확인(Kairan, Csora)을 동시에 시작한다.
  // 직접 확인은 애니시아에 제작자가 등록되지 않았거나 목록 뒤쪽에 있어도 바로 블로그에서 찾는다.
  const extraList = ANISSIA_EXTRA_BLOGS.map(function (x) {
    return { name: x.name, website: x.website, latest: "", isCurrent: false, upd: "", extra: true };
  });
  const extraHosts = extraList.map(function (x) { return _urlHost(x.website); });

  const state = { hit: null, failed: false };
  let resolveHit = function () {};
  const hitPromise = new Promise(function (resolve) { resolveHit = resolve; });
  const setHit = function (h) { if (!state.hit) { state.hit = h; resolveHit(); } };

  const directTask = (async function () {
    if (!extraList.length) return;
    let offsets = [];
    try { offsets = await offsetsTask; } catch (e) { offsets = []; }
    const A = { subject: anime.subject, ep: ep, season: found.season, fileSeason: found.season, offsets: offsets };
    await Promise.all(extraList.map(async function (c) {
      if (state.hit || Date.now() >= deadline) return;
      const S = { ext: ext, req: 0, limit: ANISSIA_REQ_LIMIT, deadline: deadline, log: log };
      try {
        const r = await _anCollect(S, c, A);
        if (r) setHit({ r: r, creator: c });
      } catch (e) { state.failed = true; log(c.name + " 직접 조회 실패: " + _errMsg(e)); }
    }));
  })().catch(function (e) { state.failed = true; log("직접 조회 오류: " + _errMsg(e)); });

  const viaAnissia = (async function () {
    let creators;
    try { creators = await _anissiaCreators(meta, anime, ep); }
    catch (e) { log("제작자 조회 실패: " + _errMsg(e)); state.failed = true; return; }
    if (!creators.length) { log("등록된 자막 제작자 없음"); return; }
    // 블로그 홈 주소로 등록된 Kairan/Csora 는 직접 확인과 겹치므로 건너뛴다.
    // (특정 글 주소로 연결된 경우는 그 글 정보를 쓸 수 있으므로 그대로 둔다.)
    creators = creators.filter(function (c) {
      return !(extraHosts.indexOf(_urlHost(c.website)) >= 0 && !_isSpecificPage(c.website));
    });
    if (!creators.length) return;
    let offsets = [];
    try { offsets = await offsetsTask; } catch (e) { offsets = []; }
    const A = { subject: anime.subject, ep: ep, season: found.season, fileSeason: found.season, offsets: offsets };

    let idx = 0;
    const worker = async function () {
      while (!state.hit && idx < creators.length && Date.now() < deadline) {
        const c = creators[idx++];
        const S = { ext: ext, req: 0, limit: ANISSIA_REQ_LIMIT, deadline: deadline, log: log };
        try {
          const r = await _anCollect(S, c, A);
          if (r) setHit({ r: r, creator: c });
        } catch (e) { state.failed = true; log(c.name + " 실패: " + _errMsg(e)); }
      }
    };
    const workers = [];
    for (let k = 0; k < Math.min(ANISSIA_CONCURRENCY, creators.length); k++) workers.push(worker());
    await Promise.all(workers);
  })().catch(function (e) { state.failed = true; log("애니시아 조회 오류: " + _errMsg(e)); });

  // 어느 쪽이든 자막을 찾으면 다른 쪽을 기다리지 않고 바로 돌아간다.
  await Promise.race([hitPromise, Promise.all([directTask, viaAnissia])]);

  const hit = state.hit;
  if (!hit) return { track: null, definitive: !state.failed && Date.now() < deadline };
  log("자막 사용: " + hit.creator.name + (hit.creator.extra ? " (직접)" : "") + " / " + hit.r.filename + " (" + hit.r.format + ", " + hit.r.encoding + ")");
  const label = hit.creator.extra ? "한국어 (" + hit.creator.name + ")" : "한국어 (애니시아 · " + hit.creator.name + ")";
  const result = { track: { file: hit.r.vtt, label: label }, definitive: true };
  if (hit.r.raw) result.assTrack = { file: hit.r.raw, label: label + " [ASS]" };   // ASS 원본 트랙 (설정에서 켰을 때만 사용)
  return result;
}

// ── 공통 보조 (설정 키 접두어, 자막 해시) ─────────────────────────────────────────
// 번역 결과는 앱 안에 영구 저장하지 않는다. 같은 실행 중에는 메모리에만 보관하고, 오래 보관하려면 아래 자막 서버를 쓴다.
var TC_PFX = "reanime";
var _subRejected = {};            // 자막 주소 -> { n: 거부된 문장 수, reason }

// 원문 자막 내용의 해시: 자막 주소가 바뀌어도 같은 자막이면 같은 키가 되어 서버 번역과 번역 작업을 공유한다.
function _tcHash(str) {
  str = String(str || "");
  var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (var i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + "x" + str.length.toString(36);
}

// ── 자막 서버 (선택): 번역 결과를 내 서버에 올리고, 같은 자막을 열 때 서버에서 먼저 받아 온다 ─────────────
// 주소를 비워 두면 사용하지 않는다. 서버에는 자막 내용의 해시와 번역된 문장만 오가며, API 키는 보내지 않는다.
//   GET  {서버}/translations/{해시}  → 200 { "v":1, "n":고유문장수, "tr":[번역...] } 또는 404
//   POST {서버}/translations/{해시}  ← { "v":1, "n":..., "name":"제목 N화", "tr":[...] }  (빈 칸은 "" 로 두며 서버가 합쳐서 보관)
var _srvAsked = {};   // 해시 -> 마지막으로 서버에 물어본 시각
var _srvSent = {};    // 해시 -> 서버에 올린(또는 서버에 있던) 번역 문장 수
var _srvHit = {};     // 자막 주소 -> 서버에서 받은 번역으로 완성했는지

function _srvConf(ext) {
  try {
    var u = String(ext.getPreference(TC_PFX + "_sub_server") || "").trim().replace(/\/+$/, "");
    if (!/^https?:\/\/[^\s\/]+/i.test(u)) return null;
    return { url: u, token: String(ext.getPreference(TC_PFX + "_sub_server_token") || "").trim() };
  } catch (e) { return null; }
}

// 번역을 서버에 올릴지 (설정, 기본 켬). 끄면 서버에서 받아 오기만 한다.
function _srvSaveOn(ext) {
  return _prefBool(ext, TC_PFX + "_sub_server_save", true);
}
function _srvHeaders(conf) {
  var h = { "Content-Type": "application/json", "Accept": "application/json" };
  if (conf.token) h["Authorization"] = "Bearer " + conf.token;
  return h;
}

async function _srvLoad(ext, conf, hash, n, waitMs) {
  try {
    var res = await Promise.race([ext.client.get(conf.url + "/translations/" + hash, _srvHeaders(conf)), _sleep(waitMs || 4000).then(function () { return null; })]);
    if (!res || res.statusCode !== 200) return null;
    var d = JSON.parse(res.body || "{}");
    if (!d || d.v !== 1 || d.n !== n || !Array.isArray(d.tr) || d.tr.length !== n) return null;
    for (var i = 0; i < n; i++) if (typeof d.tr[i] !== "string") return null;
    return d.tr;
  } catch (e) { return null; }
}

function _srvSave(ext, conf, hash, name, n, arr) {
  try {
    Promise.race([ext.client.post(conf.url + "/translations/" + hash, _srvHeaders(conf), { v: 1, n: n, name: String(name || "").slice(0, 80), tr: arr }), _sleep(20000)])
      .catch(function () { /* 서버 저장 실패는 번역과 재생에 영향을 주지 않는다 */ });
  } catch (e) { /* 무시 */ }
}

// ── Jimaku (일본어 자막, jimaku.cc) ───────────────────────────────────────────
// 한국어 자막이 없을 때, 사이트의 영어 자막 대신 Jimaku 의 일본어 자막을 Gemini 로 번역한다.
// API 키 없이 쓰는 공개 페이지만 사용한다: 메인 페이지에 작품 목록(AniList ID 포함)이 있고, 작품 페이지에 파일 목록이 있다.
// 사이트 영어 자막과 시간대를 비교해 같은 영상용인지 확인하고, 시간이 어긋나 있으면 맞춘다 (맞지 않으면 쓰지 않는다).
var JIMAKU_WEB = "https://jimaku.cc";
var JIMAKU_EXT = { ass: 100, ssa: 96, srt: 90, vtt: 86 };      // 선호 형식 (높을수록 우선)
var _JA_RX = /[぀-ヿ㐀-鿿]/;
var _jimakuIndex = { time: 0, map: {} };                       // AniList ID -> Jimaku 작품 번호 (메인 페이지, 6시간 보관)
var _jimakuIndexJob = null;
var _jimakuCand = {};                                          // "id|화" -> { at, p }  후보 파일 목록
var _jimakuRes = {};                                           // "id|화|영어자막" -> { at, p, ok }  확인이 끝난 일본어 자막

function _jimakuOn(ext) {
  return _prefBool(ext, TC_PFX + "_jimaku", true);
}
function _jimakuHeaders(ext, ref) {
  return { "User-Agent": ext.ua, "Referer": ref || (JIMAKU_WEB + "/"), "Accept": "text/html,application/xhtml+xml,*/*" };
}

// class="entry" 이고 data-extra 속성이 있는 div 를 모두 찾는다 (속성 순서와 따옴표 종류에 상관없이)
function _jimakuTags(html) {
  const out = [];
  const rx = /<div\b[^>]*>/gi;
  let m;
  while ((m = rx.exec(html)) !== null) {
    const tag = m[0];
    if (tag.indexOf("data-extra") < 0 || !/class\s*=\s*["'][^"']*\bentry\b/i.test(tag)) continue;
    const a = /data-extra\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (!a) continue;
    let extra = null;
    try { extra = JSON.parse(_decodeEntities(a[1] != null ? a[1] : a[2])); } catch (e) { extra = null; }
    out.push({ index: m.index, end: m.index + tag.length, extra: extra });
  }
  return out;
}

function _jimakuParseIndex(html) {
  const map = {};
  const tags = _jimakuTags(html);
  for (let i = 0; i < tags.length; i++) {
    const ex = tags[i].extra;
    const id = Number(ex && ex.anilist_id);
    if (!id || map[id]) continue;
    const limit = Math.min(tags[i + 1] ? tags[i + 1].index : tags[i].end + 4000, tags[i].end + 4000);
    const em = /\/entry\/(\d+)/.exec(html.slice(tags[i].end, limit));
    if (em) map[id] = em[1];
  }
  return map;
}

async function _jimakuGetHtml(ext, url, ref) {
  const res = await ext.client.get(url, _jimakuHeaders(ext, ref));
  if (!res || res.statusCode < 200 || res.statusCode >= 300) throw new Error("Jimaku HTTP " + (res ? res.statusCode : "?"));
  return String(res.body == null ? "" : res.body);
}

async function _jimakuEntryId(ext, anilistId) {
  const age = Date.now() - _jimakuIndex.time;
  if (!_jimakuIndex.time || age > 6 * 3600 * 1000 || (!_jimakuIndex.map[anilistId] && age > 10 * 60 * 1000)) {
    if (!_jimakuIndexJob) {
      _jimakuIndexJob = (async function () {
        const map = _jimakuParseIndex(await _jimakuGetHtml(ext, JIMAKU_WEB + "/"));
        if (Object.keys(map).length) _jimakuIndex = { time: Date.now(), map: map };
      })().then(function () { _jimakuIndexJob = null; }, function (e) { _jimakuIndexJob = null; throw e; });
    }
    try { await _withTimeout(_jimakuIndexJob, 25000); } catch (e) { if (!_jimakuIndex.time) throw e; }
  }
  return _jimakuIndex.map[anilistId] || null;
}

async function _jimakuFiles(ext, entry) {
  const pageUrl = JIMAKU_WEB + "/entry/" + entry;
  const html = await _jimakuGetHtml(ext, pageUrl, JIMAKU_WEB + "/");
  const files = [], seen = {};
  const add = function (name, href, size) {
    href = String(href || "").trim();
    if (!href) return;
    name = String(name || "").trim();
    if (!name) { try { name = decodeURIComponent(href.split("?")[0].split("/").pop()); } catch (e) { name = ""; } }
    const e = name.split(".").pop().toLowerCase();
    if (!name || !JIMAKU_EXT[e] || seen[name]) return;
    seen[name] = 1;
    files.push({ name: name, url: _resolveUrl(href, pageUrl), size: Number(size) || 0, entry: String(entry) });
  };
  _jimakuTags(html).forEach(function (t) { const ex = t.extra || {}; add(ex.name, ex.url, ex.size); });
  if (!files.length) {
    const rx = /href\s*=\s*["']([^"']*\/entry\/\d+\/download\/[^"']+)["']/gi;
    let m;
    while ((m = rx.exec(html)) !== null) add("", _decodeEntities(m[1]), 0);
  }
  return files;
}

// 파일 이름이 이 회차의 것인지 점수로 판단 (0: 아님). S01E05 > E05/EP05 > 5화/第5話 > 숫자만. 범위("01-12")는 낮은 점수.
function _jimakuEpScore(name, ep) {
  const lower = String(name || "").toLowerCase(), n = String(Number(ep));
  const range = /(?:^|[^a-z0-9])(?:s\d{1,2})?e?p?0*(\d{1,3})\s*[-~〜–—]\s*(?:s\d{1,2})?e?p?0*(\d{1,3})(?:[^0-9]|$)/.exec(lower);
  if (range && Number(range[1]) < Number(range[2]) && Number(range[2]) <= 300) {
    return Number(ep) >= Number(range[1]) && Number(ep) <= Number(range[2]) ? 45 : 0;
  }
  const sxe = /(?:^|[^a-z0-9])s\d{1,2}e0*(\d{1,3})(?:[^0-9]|$)/.exec(lower);
  if (sxe) return Number(sxe[1]) === Number(ep) ? 65 : 0;
  if (new RegExp("(?:^|[^a-z0-9])(?:ep|episode|e)0*" + n + "(?:[^0-9]|$)").test(lower)) return 58;
  if (new RegExp("(?:^|[^a-z0-9])0*" + n + "\\s*(?:화|회|편|話|話)").test(lower) || new RegExp("第\\s*0*" + n + "\\s*話").test(lower)) return 55;
  return new RegExp("(?:^|[^a-z0-9])0*" + n + "(?:[^a-z0-9]|$)").test(lower) ? 50 : 0;
}
function _jimakuPick(files, ep) {
  const usable = files.filter(function (f) { return !/\.(?:en|eng|english)\.[a-z]+$/i.test(f.name); });
  // 영화·단편처럼 회차 표시가 전혀 없는 작품은 1화로 취급
  const movieLike = Number(ep) === 1 && !usable.some(function (f) { return _jimakuEpScore(f.name, 1) > 0 || _jimakuEpScore(f.name, 2) > 0; });
  const q = function (f) {
    const lower = f.name.toLowerCase();
    return JIMAKU_EXT[lower.split(".").pop()] + (/\.ja\b|\bjp\b|japanese/.test(lower) ? 4 : 0) - (lower.indexOf("furigana") >= 0 ? 10 : 0);
  };
  return usable.map(function (f) { return { f: f, s: movieLike ? 1 : _jimakuEpScore(f.name, ep) }; })
    .filter(function (x) { return x.s > 0; })
    .sort(function (a, b) { return (b.s + q(b.f)) - (a.s + q(a.f)) || (b.f.size - a.f.size); })
    .slice(0, 4).map(function (x) { return x.f; });
}

// 1단계: 이 작품·회차의 후보 파일 목록 (오류는 저장하지 않고, "없음"은 10분 저장)
function _jimakuCandidates(ext, anilistId, ep) {
  const key = anilistId + "|" + ep;
  const hit = _jimakuCand[key];
  if (hit && Date.now() - hit.at < (hit.p.__ok ? 1800000 : 600000)) return hit.p;
  const p = (async function () {
    const entry = await _jimakuEntryId(ext, anilistId);
    if (!entry) return [];
    return _jimakuPick(await _jimakuFiles(ext, entry), ep);
  })();
  p.__ok = false;
  p.then(function (list) { p.__ok = list.length > 0; }, function () { if (_jimakuCand[key] && _jimakuCand[key].p === p) delete _jimakuCand[key]; });
  _jimakuCand[key] = { at: Date.now(), p: p };
  const keys = Object.keys(_jimakuCand);
  if (keys.length > 30) delete _jimakuCand[keys[0]];
  return p;
}

function _tmSec(ts) {
  const m = /(\d+):(\d{2}):(\d{2})[.,](\d{1,3})/.exec(String(ts || ""));
  return m ? (+m[1] * 3600 + +m[2] * 60 + +m[3] + +String(m[4]).padEnd(3, "0") / 1000) : null;
}
function _fmtSec(sec) {
  let ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000); ms -= h * 3600000;
  const mi = Math.floor(ms / 60000); ms -= mi * 60000;
  const s = Math.floor(ms / 1000); ms -= s * 1000;
  return String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0") + ":" + String(s).padStart(2, "0") + "." + String(ms).padStart(3, "0");
}
function _cueStarts(cues) {
  const out = [];
  cues.forEach(function (c) { const t = _tmSec(String(c.timing || "").split("-->")[0]); if (t != null) out.push(t); });
  return out.sort(function (a, b) { return a - b; });
}
function _median(a) { const b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[Math.floor(b.length / 2)] : 0; }

// 일본어 자막(jp)을 영어 자막(en) 시간대에 맞춘다. 같은 영상용이면 이동할 초(0 가능)를, 맞지 않으면 null 을 돌려준다.
// 일본어 각 줄의 시작 시각과 ±20초 안의 영어 줄 시작 시각의 차이를 모두 세어, 가장 많이 겹치는 차이를 어긋남으로 본다.
function _jimakuAlign(jpCues, enCues) {
  const en = _cueStarts(enCues), jp = _cueStarts(jpCues);
  if (en.length < 10 || jp.length < 10) return 0;                 // 비교할 수 없으면 확인하지 않고 그대로 사용
  const step = Math.max(1, Math.floor(jp.length / 400));
  const sample = [];
  for (let i = 0; i < jp.length; i += step) sample.push(jp[i]);
  const total = sample.length, BIN = 0.2, RANGE = 20;
  const lowerBound = function (x) { let lo = 0, hi = en.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (en[mid] < x) lo = mid + 1; else hi = mid; } return lo; };
  const peakOf = function (list) {
    const votes = {};
    list.forEach(function (s) {
      for (let k = lowerBound(s - RANGE); k < en.length && en[k] <= s + RANGE; k++) {
        const b = Math.round((en[k] - s) / BIN);
        votes[b] = (votes[b] || 0) + 1;
      }
    });
    let bestB = null, bestV = -1;
    Object.keys(votes).forEach(function (key) {
      const b = +key, v = (votes[b - 1] || 0) + votes[b] + (votes[b + 1] || 0);
      if (v > bestV || (v === bestV && Math.abs(b) < Math.abs(bestB))) { bestV = v; bestB = b; }
    });
    return bestB === null ? null : bestB * BIN;
  };
  const guess0 = peakOf(sample);
  if (guess0 === null) return null;
  const bestB = guess0 / BIN;
  const guess = bestB * BIN, near = [];
  sample.forEach(function (s, idx) {
    const k = lowerBound(s + guess);
    let best = en[Math.min(k, en.length - 1)];
    if (k > 0 && Math.abs(en[k - 1] - (s + guess)) < Math.abs(best - (s + guess))) best = en[k - 1];
    const d = best - s;
    if (Math.abs(d - guess) <= 0.8) near.push({ at: idx, d: d });
  });
  if (near.length < total * 0.4) return null;                      // 같은 영상의 자막으로 보기 어려움
  const m = _median(near.map(function (x) { return x.d; }));
  // 앞·중간·뒤 구간이 각각 같은 어긋남을 가리키는지 확인한다 (다른 컷/재생 속도면 어긋남이 점점 커진다)
  const third = Math.floor(total / 3);
  if (third >= 8) {
    for (let k = 0; k < 3; k++) {
      const p = peakOf(sample.slice(k * third, k === 2 ? total : (k + 1) * third));
      if (p === null || Math.abs(p - m) > 1.0) return null;
    }
  }
  return Math.abs(m) >= 0.15 ? m : 0;
}

// 2단계: 후보 파일을 내려받아 일본어 본문·시간대를 확인하고, 맞으면 시간을 보정한 WebVTT 를 돌려준다 (없으면 null)
async function _jimakuResolveRun(ext, anilistId, ep, enUrl, enHeaders) {
  const cands = await _jimakuCandidates(ext, anilistId, ep);
  if (!cands.length) return null;
  let enCues = null;
  if (enUrl) {
    try {
      const r = await ext.client.get(enUrl, enHeaders || ext.cdnHeaders);
      if (r && r.statusCode >= 200 && r.statusCode < 300) enCues = ext.parseVtt(String(r.body || "").replace(/^﻿/, ""));
    } catch (e) { enCues = null; }
  }
  for (let i = 0; i < cands.length; i++) {
    const f = cands[i];
    try {
      const res = await ext.client.get(f.url, _jimakuHeaders(ext, JIMAKU_WEB + "/entry/" + f.entry));
      if (!res || res.statusCode < 200 || res.statusCode >= 300) continue;
      const raw = String(res.body == null ? "" : res.body);
      if (raw.length < 200 || raw.length > 3000000 || /^PK/.test(raw)) continue;
      const dec = _decodeText(raw);
      if (dec.lossy || !_JA_RX.test(dec.text)) continue;          // 일본어가 아니거나 인코딩이 맞지 않음
      let cues = ext.parseVtt(_subtitleToVtt(ext, dec.text).vtt);
      if (cues.length < 20) continue;
      const ja = cues.filter(function (c) { return _JA_RX.test(c.text); }).length;
      if (ja < cues.length * 0.5) continue;
      const off = enCues ? _jimakuAlign(cues, enCues) : 0;
      if (off === null) continue;                                  // 이 영상과 시간대가 맞지 않음
      if (off !== 0) {
        cues = cues.map(function (c) {
          const p = String(c.timing).split("-->");
          const a = _tmSec(p[0]), b = _tmSec(p[1]);
          return a == null || b == null ? c : { timing: _fmtSec(a + off) + " --> " + _fmtSec(b + off), text: c.text };
        });
      }
      return { key: "jimaku:" + f.url, name: f.name, vtt: _renderVtt(cues), offset: off, verified: !!(enCues && enCues.length >= 10) };
    } catch (e) { /* 다음 후보 */ }
  }
  return null;
}

// 일본어 자막용 설명 줄 제거: ♪ 줄, 줄 전체가 짧은 괄호 라벨인 경우（ため息）【SE】, 줄 앞의 짧은 괄호 라벨
function _dropCaptionLinesJa(text) {
  const out = [];
  const lines = String(text).split("\n");
  for (let li = 0; li < lines.length; li++) {
    let v = lines[li].trim();
    if (!v) continue;
    if (/[♪♫♬♩]/.test(v)) continue;
    if (/^[（(【［\[〈《≪<]([^）)】］\]〉》≫>。、！？!?…]{1,14})[）)】］\]〉》≫>]$/.test(v)) continue;
    v = v.replace(/^[（(【［\[]([^）)】］\]\n。、！？!?…]{1,10})[）)】］\]]\s*/, "").trim();
    if (!_JA_RX.test(v) && !/[A-Za-z0-9]/.test(v)) continue;
    out.push(v);
  }
  return out.join("\n");
}

// ── 한국어 자막 싱크 보정 ─────────────────────────────────────────────────────
// 애니시아 자막이 다른 영상(릴리스) 기준이라 일정하게 밀려 있으면, 사이트 영어 자막과 대사 시작 시각을 비교해 맞춘다.
// 영어 자막과 비교할 수 없거나(대사 수 부족 등) 시간이 일정하게 밀린 게 아니면 그대로 둔다.
var _syncCache = {};   // "id|화" -> 보정 초 (null: 보정 안 함)
function _shiftVtt(ext, vtt, off) {
  const cues = ext.parseVtt(vtt).map(function (c) {
    const p = String(c.timing).split("-->");
    const a = _tmSec(p[0]), b = _tmSec(p[1]);
    return a == null || b == null ? c : { timing: _fmtSec(a + off) + " --> " + _fmtSec(b + off), text: c.text };
  });
  return _renderVtt(cues);
}
function _assSec(t) { const m = /^(\d+):(\d{2}):(\d{2})[.](\d{1,2})$/.exec(String(t).trim()); return m ? (+m[1] * 3600 + +m[2] * 60 + +m[3] + +String(m[4]).padEnd(2, "0") / 100) : null; }
function _assFmt(sec) {
  let cs = Math.max(0, Math.round(sec * 100));
  const h = Math.floor(cs / 360000); cs -= h * 360000;
  const m = Math.floor(cs / 6000); cs -= m * 6000;
  const x = Math.floor(cs / 100); cs -= x * 100;
  return h + ":" + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0") + "." + String(cs).padStart(2, "0");
}
function _shiftAss(text, off) {
  return String(text).replace(/^(\s*Dialogue\s*:\s*[^,]*,)([^,]+),([^,]+),/gm, function (all, head, a, b) {
    const x = _assSec(a), y = _assSec(b);
    return x == null || y == null ? all : head + _assFmt(x + off) + "," + _assFmt(y + off) + ",";
  });
}

class DefaultExtension extends MProvider {
  constructor() {
    super();
    this.client = new Client();
  }

  getPreference(key) {
    return new SharedPreferences().get(key);
  }

  get supportsLatest() {
    return true;
  }

  get ua() {
    // Kept in step with the sec-ch-ua version advertised in cdnHeaders.
    return "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36";
  }

  getBaseUrl() {
    return (this.getPreference("reanime_base_url") || this.source.baseUrl).replace(/\/$/, "");
  }

  get apiUrl() {
    // The API used to live on api.reanime.to; it is now same-origin with the
    // site, so this normally just tracks the base URL.
    return (this.source.apiUrl || this.getBaseUrl()).replace(/\/$/, "");
  }

  // Headers for the reanime.cz /api/v1 routes (no Cloudflare challenge, no auth).
  get apiHeaders() {
    return {
      "User-Agent": this.ua,
      "Accept": "application/json",
      "Origin": this.getBaseUrl(),
      "Referer": this.getBaseUrl() + "/",
    };
  }

  // Headers for the flixcloud.cc embed page + token endpoint (validates the
  // referring site domain).
  get embedHeaders() {
    return {
      "User-Agent": this.ua,
      "Referer": this.getBaseUrl() + "/",
    };
  }

  // Headers for the CDN hosts.  These are fronted by Cloudflare bot management
  // and hotlink-check against the *player's* origin (flixcloud.cc), not the
  // site.  The segment hosts in particular reject anything that does not look
  // like a browser XHR: the full client-hint + Sec-Fetch + Accept-Encoding set
  // is required, and dropping any of those groups turns a 200 into a 403.
  // (TLS fingerprint is not a factor — a stock client with these headers is
  // accepted; see memory/reanime-extension.md.)
  get cdnHeaders() {
    return {
      "User-Agent": this.ua,
      "Accept": "*/*",
      "Accept-Language": "en-US,en;q=0.9",
      // Must be present — omitting it is an instant 403 — but ask for no
      // compression: the CDN will otherwise gzip some .ts segments, and a
      // player whose HTTP stack does not transparently inflate would be handed
      // a gzip stream instead of MPEG-TS.  "identity" passes the WAF too.
      "Accept-Encoding": "identity",
      "Origin": EMBED_HOST,
      "Referer": EMBED_HOST + "/",
      "Sec-Fetch-Site": "cross-site",
      "Sec-Fetch-Mode": "cors",
      "Sec-Fetch-Dest": "empty",
      "sec-ch-ua": '"Chromium";v="135", "Not-A.Brand";v="8"',
      "sec-ch-ua-mobile": "?0",
      "sec-ch-ua-platform": '"Windows"',
    };
  }

  async getJSON(url, headers) {
    const res = await this.client.get(url, headers || this.apiHeaders);
    if (res.statusCode !== 200 || !res.body) throw new Error("HTTP " + res.statusCode + " for " + url);
    return JSON.parse(res.body);
  }

  // ── Listing helpers ──────────────────────────────────────────────────────

  titleByPref(title) {
    if (!title) return "";
    const pref = this.getPreference("reanime_title_lang") || "english";
    if (pref === "romaji") return title.romaji || title.english || title.user_preferred || title.native || "";
    if (pref === "native") return title.native || title.romaji || title.english || "";
    return title.english || title.romaji || title.user_preferred || title.native || "";
  }

  posterOf(item) {
    const c = item.cover_image || {};
    return c.large || c.extra_large || c.medium || "";
  }

  mapResults(list) {
    const self = this;
    const out = [];
    (list || []).forEach(function (m) {
      if (!m || !m.anime_id) return;
      const name = self.titleByPref(m.title);
      if (!name) return;
      out.push({ name: name, link: m.anime_id, imageUrl: self.posterOf(m) });
    });
    return out;
  }

  async searchAPI(extraQuery, page) {
    const offset = (page - 1) * PAGE_SIZE;
    const url = this.apiUrl + "/api/v1/search?q=&limit=" + PAGE_SIZE + "&offset=" + offset + extraQuery;
    const data = await this.getJSON(url);
    const list = this.mapResults(data.results);
    const total = data.total || 0;
    return { list: list, hasNextPage: offset + PAGE_SIZE < total };
  }

  async getPopular(page) {
    // Empty query is ordered by popularity by default.
    return await this.searchAPI("", page);
  }

  async fetchLatestAired(cursor) {
    const url = this.apiUrl + "/api/v1/home/latest-aired?limit=" + PAGE_SIZE +
      (cursor ? "&cursor=" + encodeURIComponent(cursor) : "");
    return await this.getJSON(url);
  }

  async getLatestUpdates(page) {
    page = page || 1;
    // Resolve the cursor for this page.  Normally page N's cursor was cached when
    // page N-1 was fetched; for a cold deep-page request we walk forward from the
    // deepest page we already know.
    if (page > 1 && _latestAiredCursors[page] === undefined) {
      let p = 1;
      while (_latestAiredCursors[p + 1] !== undefined) p++;
      for (; p < page; p++) {
        const prev = await this.fetchLatestAired(p === 1 ? null : _latestAiredCursors[p]);
        _latestAiredCursors[p + 1] = prev.has_more ? (prev.next_cursor || null) : null;
        if (!prev.has_more) break;
      }
    }
    if (page > 1 && !_latestAiredCursors[page]) return { list: [], hasNextPage: false };

    const data = await this.fetchLatestAired(page === 1 ? null : _latestAiredCursors[page]);
    _latestAiredCursors[page + 1] = data.has_more ? (data.next_cursor || null) : null;
    return { list: this.mapResults(data.data), hasNextPage: !!data.has_more };
  }

  async search(query, page, filters) {
    try {
      if (query && query.length > 0) {
        const offset = (page - 1) * PAGE_SIZE;
        const url = this.apiUrl + "/api/v1/search?q=" + encodeURIComponent(query) +
          "&limit=" + PAGE_SIZE + "&offset=" + offset;
        const data = await this.getJSON(url);
        return { list: this.mapResults(data.results), hasNextPage: offset + PAGE_SIZE < (data.total || 0) };
      }
      return await this.searchAPI(this.buildFilterQuery(filters), page);
    } catch (e) {
      return { list: [], hasNextPage: false };
    }
  }

  buildFilterQuery(filters) {
    let q = "";
    if (!filters) return q;
    try {
      // 0: genres (group), 1: format, 2: status, 3: season, 4: year
      const genres = [];
      if (filters[0] && filters[0].state) {
        for (const g of filters[0].state) if (g.state === true) genres.push(g.value);
      }
      if (genres.length) q += "&genre=" + genres.map(encodeURIComponent).join(",");

      const sel = (f) => (f && f.values && f.values[f.state] ? f.values[f.state].value : "");
      const fmt = sel(filters[1]); if (fmt) q += "&format=" + encodeURIComponent(fmt);
      const st = sel(filters[2]); if (st) q += "&status=" + encodeURIComponent(st);
      const se = sel(filters[3]); if (se) q += "&season=" + encodeURIComponent(se);
      const yr = sel(filters[4]); if (/^\d{4}$/.test(yr)) q += "&year=" + yr;
    } catch (e) { /* ignore malformed filter state */ }
    return q;
  }

  // ── Detail ───────────────────────────────────────────────────────────────

  statusCode(s) {
    switch ((s || "").toUpperCase()) {
      case "RELEASING": return 0;
      case "FINISHED": return 1;
      case "NOT YET RELEASED": return 4;
      case "CANCELLED": return 5;
      default: return 5;
    }
  }

  async getDetail(url) {
    const animeId = url.replace(/^.*\/anime\//, "").replace(/^\//, "");
    const info = await this.getJSON(this.apiUrl + "/api/v1/anime/" + animeId);

    const name = this.titleByPref(info.title);
    const cover = info.cover_image || {};
    const imageUrl = cover.extra_large || cover.large || cover.medium || "";
    const description = (info.description || "").replace(/<[^>]*>/g, "").replace(/\n{3,}/g, "\n\n").trim();
    const genre = (info.genres || []).map((g) => GENRE_KO[g] || g);
    const status = this.statusCode(info.status);
    const anilistId = info.anilist_id;
    const isMovie = (info.format || "").toUpperCase() === "MOVIE";
    // reanime has no per-episode thumbnails for ongoing/recent anime; fall back
    // to the show's banner (then cover) so episodes aren't blank.
    const thumbFallback = info.banner_image || imageUrl || cover.large || "";

    const chapters = [];
    if (anilistId) {
      const episodes = await this.fetchAllEpisodes(animeId);
      episodes.forEach((ep) => {
        const num = ep.episode_number;
        let title = ep.title || "";
        if (!title || /^episode\s*\d+$/i.test(title)) title = "";
        const chName = isMovie ? (title || name) : ("E" + num + (title ? " — " + title : ""));
        const aired = ep.aired ? Date.parse(ep.aired) : NaN;
        chapters.push({
          name: chName,
          // "<anilistId>|<epNumber>" — getVideoList resolves the stream from these.
          url: anilistId + "|" + num,
          dateUpload: isNaN(aired) ? null : "" + aired,
          thumbnailUrl: ep.thumbnail || thumbFallback || null,
          scanlator: this.episodeBadge(ep),
          description: this.episodeDescription(ep),
        });
      });
      chapters.reverse(); // newest first
    }

    return {
      name: name,
      imageUrl: imageUrl,
      description: description,
      genre: genre,
      status: status,
      link: this.getBaseUrl() + "/anime/" + animeId,
      chapters: chapters,
    };
  }

  async fetchAllEpisodes(animeId) {
    const all = [];
    let offset = 0;
    // The API hands back the whole list in one request (1,179 One Piece
    // episodes in 0.27 s, against twelve sequential pages of 100); the loop
    // still pages if it is ever capped.
    const limit = 1000;
    for (let guard = 0; guard < 100; guard++) {
      const data = await this.getJSON(
        this.apiUrl + "/api/v1/anime/" + animeId + "/episodes?limit=" + limit + "&offset=" + offset
      );
      const batch = data.data || [];
      batch.forEach((e) => all.push(e));
      const total = data.total || all.length;
      offset += limit;
      if (offset >= total || batch.length === 0) break;
    }
    return all;
  }

  // The line under an episode's title in the list: which audio it has, plus
  // filler/recap.  The API flags each episode with subbed/dubbed, and they match
  // what the streams offer (a sub-only episode lists only "sub" servers).  An
  // episode carrying neither flag gets no audio label rather than a guess.
  episodeBadge(ep) {
    const hasSub = ep.subbed === true;
    const hasDub = ep.dubbed === true;
    let badge = hasSub && hasDub ? "자막 | 더빙" : hasDub ? "더빙" : hasSub ? "자막" : "";
    if (ep.is_filler) badge += (badge ? " • " : "") + "필러";
    if (ep.is_recap) badge += (badge ? " • " : "") + "총집편";
    return badge || null;
  }

  // reanime usually leaves episode synopses empty, so compose a useful info
  // line from the metadata it does return (runtime, filler/recap). The
  // Japanese/romaji alternate titles are intentionally left out.
  episodeDescription(ep) {
    const base = (ep.description || "").replace(/<[^>]*>/g, "").trim();
    const parts = [];

    const dur = ep.duration;
    if (typeof dur === "number" && dur > 0) {
      // reanime is inconsistent: usually minutes (23) but sometimes seconds
      // (1438). Anything over ~3h is really seconds — normalise to minutes.
      const mins = dur > 180 ? Math.round(dur / 60) : dur;
      parts.push(mins + "분");
    } else if (typeof dur === "string" && dur.trim()) {
      parts.push(dur.trim());
    }

    if (ep.is_filler) parts.push("필러");
    if (ep.is_recap) parts.push("총집편");

    const meta = parts.join("  ·  ");
    if (base && meta) return base + "\n\n" + meta;
    return base || meta || null;
  }

  // ── Video list ─────────────────────────────────────────────────────────────

  async getVideoListBase(url) {
    const parts = url.split("|");
    const anilistId = parts[0];
    const epNum = parts[1];
    if (!anilistId || !epNum) return [];

    const audioPref = this.getPreference("reanime_audio_pref") || "sub_dub";
    const serverKey = this.enabledServerIds().join(",");
    const cacheKey = url + "|" + audioPref + "|" + serverKey;
    const now = Date.now();
    if (_vlCache[cacheKey] && now - (_vlCacheTs[cacheKey] || 0) < VL_CACHE_TTL_MS) {
      return _vlCache[cacheKey];
    }

    // The flix route is on the site host and is no longer behind a Cloudflare
    // challenge — a plain request with a Referer is served normally.
    const flixUrl = this.getBaseUrl() + "/api/flix/" + anilistId + "/" + epNum;
    let flix;
    try {
      const res = await this.client.get(flixUrl, this.apiHeaders);
      if (res.statusCode !== 200 || !res.body) return [];
      flix = JSON.parse(res.body);
    } catch (e) {
      return [];
    }

    // The site lists each server (HD-1, HD-2) twice — once tagged dataType
    // "sub", once "dub" — but both rows carry the identical embed link, since
    // one embed always carries both audio tracks; dedupe by link.  Keep only
    // the servers the viewer ticked (see enabledServerIds), unless none of
    // them are present on this episode, in which case fall back to whatever
    // the site did offer rather than showing nothing.
    const embeds = this.embedsFromFlix(flix);
    if (embeds.length === 0) return [];

    // How many following episodes to keep prepared. Every episode opened asks for the next one's
    // file (a probe starts the host's build; one already built just answers), so after the first
    // episode of a sitting the next is always ready by the time it is opened.
    const ahead = parseInt(this.getPreference("reanime_prefetch"), 10);
    const prefetchCount = isNaN(ahead) ? 1 : ahead;
    this._whileBuilding = prefetchCount > 0 ? async () => this.prefetchNext(anilistId, epNum, prefetchCount) : null;

    let streams;
    try { streams = await this.getVideoListDirect(embeds, audioPref); } finally { this._whileBuilding = null; }
    if (streams.length === 0) return [];

    _vlCache[cacheKey] = streams;
    _vlCacheTs[cacheKey] = Date.now();
    return streams;
  }

  // 다음 화의 자막 목록만 가져온다 (영상 주소 복호화·파일 생성 없이 embed 페이지만 읽음)
  async getSubtitleSources(anilistId, num) {
    const res = await this.client.get(this.getBaseUrl() + "/api/flix/" + anilistId + "/" + num, this.apiHeaders);
    if (res.statusCode !== 200 || !res.body) return [];
    const embeds = this.embedsFromFlix(JSON.parse(res.body));
    if (!embeds.length) return [];
    const page = await this.client.get(embeds[0].link, this.embedHeaders);
    if (page.statusCode !== 200 || !page.body) return [];
    return [{ subtitles: this.parseSubtitles(page.body), headers: this.cdnHeaders }];
  }

  // 애니시아 자막을 사이트 영어 자막 시간에 맞춘다 (일정하게 밀린 경우만). 결과는 화마다 기억한다.
  async syncKorean(akey, track, ass, streams) {
    const same = { track: track, ass: ass };
    let off = _syncCache[akey];
    if (off === undefined) {
      off = null;
      try {
        let eng = null, hdr = null;
        for (const st of streams) { eng = this.pickEnglishSubtitle(st.subtitles || []); if (eng) { hdr = st.headers; break; } }
        if (eng) {
          const r = await this.client.get(eng.file, hdr || this.cdnHeaders);
          if (r && r.statusCode >= 200 && r.statusCode < 300) {
            const en = this.parseVtt(String(r.body || "").replace(/^\uFEFF/, ""));
            off = _jimakuAlign(this.parseVtt(track.file), en);   // null: 같은 영상으로 확인 못 함, 0: 이미 맞음
          }
        }
      } catch (e) { off = null; }
      _syncCache[akey] = off;
      const keys = Object.keys(_syncCache);
      if (keys.length > 40) delete _syncCache[keys[0]];
    }
    if (!off) return same;
    const tag = " · 싱크 " + (off > 0 ? "+" : "") + off.toFixed(1) + "초";
    return {
      track: { file: _shiftVtt(this, track.file, off), label: track.label + tag },
      ass: ass ? { file: _shiftAss(ass.file, off), label: ass.label + tag } : ass,
    };
  }

  // 자막을 기다리는 최대 시간. 못 기다린 작업은 뒤에서 계속되어 다시 열면 완성본(또는 더 많이 번역된 자막)을 쓴다.
  waitSetting() {
    let v = "fast";
    try { v = this.getPreference("reanime_sub_wait") || "fast"; } catch (e) { v = "fast"; }
    if (v === "full") return { anissia: 10000, jimaku: 12000, gemini: GEMINI_BUDGET_MS };
    if (v === "normal") return { anissia: 6000, jimaku: 6000, gemini: 12000 };
    return { anissia: 4000, jimaku: 3000, gemini: 5000 };
  }

  // 영상 목록에 한국어 자막을 붙인다. 우선순위: 애니시아 > 사이트 한국어 > Gemini 번역(Jimaku 일본어 또는 영어)
  async getVideoList(url) {
    const mode = this.anissiaMode();
    const akey = /^\d+\|\d+$/.test(String(url)) ? String(url) : "";   // "AniList ID|회차"
    this._tcKey = akey;
    const t0 = Date.now();
    // ReAnime 는 영상 준비에 오래 걸릴 수 있어, 애니시아 검색을 동시에 시작한다.
    const anTask = mode === "off" || !akey ? null : this.getAnissiaResult(akey).catch(function () { return null; });
    const streams = await this.getVideoListBase(url);
    if (!streams || streams.length === 0) return streams;
    // Jimaku 후보를 미리 찾아 둔다
    try { if (this.geminiEnabled() && this.getGeminiApiKey() && streams.some((st) => this.koreanSubtitles(st.subtitles || []).length === 0)) this.jimakuWarm(akey); } catch (e) { /* 무시 */ }

    // Mangayomi는 40초 안에 응답이 없으면 재생 실패로 처리하므로 남은 시간만큼만(최대 10초) 기다린다.
    let found = null;
    if (anTask) {
      const waitMs = Math.max(300, Math.min(this.waitSetting().anissia, 28000 - (Date.now() - t0)));
      try { found = await Promise.race([anTask, _sleep(waitMs).then(function () { return null; })]); } catch (e) { found = null; }
    }
    let anissiaTrack = found && found.track ? found.track : null;
    let assTrack = found && found.assTrack ? found.assTrack : null;   // ASS 원본 트랙
    if (anissiaTrack) {
      try {
        const fixed = await _withTimeout(this.syncKorean(akey, anissiaTrack, assTrack, streams), Math.max(1500, Math.min(6000, 32000 - (Date.now() - t0))));
        anissiaTrack = fixed.track; assTrack = fixed.ass;
      } catch (e) { /* 보정 실패는 원본 자막 그대로 */ }
    }
    const debugTracks = mode === "on" && found && !anissiaTrack ? [this.anissiaDebugTrack(found.log)] : [];
    const apiKey = this.geminiEnabled() ? this.getGeminiApiKey() : "";
    // 앱 제한시간(약 40초) 안에 끝나도록, 지금까지 쓴 시간을 뺀 나머지를 번역 시간으로 사용
    const geminiBudget = Math.max(3000, Math.min(this.waitSetting().gemini, 35000 - (Date.now() - t0)));

    const byUrl = {};
    const out = [];
    // Jimaku 확인은 한 번만 기다리고(서버가 여러 개여도 같은 회차), 번역 트랙은 모두 시작한 뒤 한꺼번에 기다린다.
    // 서버마다 차례로 기다리면 40초를 넘을 수 있다.
    let jimDone = false, jimVal = null;
    const pending = [];
    for (const st of streams) {
      const subs = st.subtitles || [];
      const ko = this.koreanSubtitles(subs);
      const rest = subs.filter((s) => ko.indexOf(s) < 0);

      // 1순위: 애니시아 한국어 (이 경우 Gemini 번역은 실행하지 않음)
      if (anissiaTrack) {
        out.push(Object.assign({}, st, { subtitles: this.orderSubs(assTrack ? [assTrack, anissiaTrack] : [anissiaTrack], ko, rest) }));
        continue;
      }
      // 2순위: Miruro 스트림이 제공하는 한국어 (Gemini 번역 불필요)
      if (ko.length > 0) {
        out.push(Object.assign({}, st, { subtitles: ko.concat(rest, debugTracks) }));
        continue;
      }
      // 3~4순위: 외국어 자막만 있으면 기존 Gemini 번역 트랙을 맨 앞에 추가
      const eng = apiKey ? this.pickEnglishSubtitle(subs) : null;
      if (eng) (this._subHdr = this._subHdr || {})[eng.file] = st.headers;
      let jim = null;
      if (apiKey) {
        if (!jimDone) {
          jimDone = true;
          try { jimVal = await _withTimeout(this.jimakuFor(akey, eng ? eng.file : ""), Math.max(1500, Math.min(this.waitSetting().jimaku, 30000 - (Date.now() - t0)))); } catch (e) { jimVal = null; }
        }
        jim = jimVal;
      }
      if (!eng && !jim) {
        out.push(debugTracks.length ? Object.assign({}, st, { subtitles: subs.concat(debugTracks) }) : st);
        continue;
      }
      const srcKey = jim ? jim.key : eng.file;
      if (!byUrl[srcKey]) byUrl[srcKey] = this.buildKoreanTrack(srcKey, apiKey, Math.max(3000, Math.min(this.waitSetting().gemini, 35000 - (Date.now() - t0))), jim);
      pending.push({ idx: out.length, srcKey: srcKey, st: st, subs: subs });
      out.push(null);
    }
    for (const p of pending) {
      const track = await byUrl[p.srcKey];
      const st = p.st, subs = p.subs;
      out[p.idx] = Object.assign({}, st, { subtitles: this.orderSubs([track], subs, debugTracks) });
    }
    // 다음 회차의 애니시아 자막을 뒤에서 미리 찾아 캐시에 둔다 (Gemini 번역은 하지 않음)
    try { this.prefetchNextAnissia(akey, mode); } catch (e) { /* 미리 찾기 실패는 무시 */ }
    return out;
  }

  // 다음 회차(현재 + 1)의 애니시아 검색만 미리 실행한다. 기다리지 않고, 오류는 모두 무시한다.
  // 현재 회차 검색이 진행 중이면 끝난 뒤에 시작한다.
  prefetchNextAnissia(akey, mode) {
    const anOff = mode === "off";   // 한국어 자막 검색을 끈 경우에도 Gemini 미리 번역은 따로 동작
    const parts = String(akey || "").split("|");
    const ep = Number(parts[1]);
    if (!parts[0] || !isFinite(ep)) return;
    const nextKey = parts[0] + "|" + (ep + 1);
    const self = this;
    (async function () {
      if (!anOff) {
        try { await self.getAnissiaResult(akey); } catch (e) { /* 무시 */ }
        try { await _sleep(1500); } catch (e) { /* 무시 */ }
      }
      let nextRes = anOff ? { track: null } : null;
      if (!anOff) { try { nextRes = await self.getAnissiaResult(nextKey); } catch (e) { /* 무시 */ } }
      try { await self.prefetchNextGemini(nextKey, nextRes); } catch (e) { /* 무시 */ }
    })().catch(function () { /* 무시 */ });
  }

  // 다음 회차의 영어 자막을 뒤에서 Gemini로 미리 번역한다 (기다리지 않음, 오류는 모두 무시).
  //  - 다음 화에서 애니시아/Kairan/Csora 한국어 자막을 찾았거나, 스트림에 한국어 자막이 있으면 하지 않는다.
  //  - 현재 화 번역이 아직 돌고 있으면 끝난 뒤에 시작하고, 429 쉬는 중이면 하지 않는다.
  //  - 번역은 기존 방식대로 뒤에서 이어지고, 저장(앱/서버)되어 다음 화를 열 때 바로 쓰인다.
  async prefetchNextGemini(nextKey, nextRes) {
    if (!_prefBool(this, TC_PFX + "_gemini_prefetch", true) || !this.geminiEnabled()) return;
    if (!nextRes || nextRes.track) return;                      // 검색 실패(불확실)거나 한국어 자막이 있으면 번역하지 않음
    const apiKey = this.getGeminiApiKey();
    if (!apiKey) return;
    const parts = String(nextKey || "").split("|");
    const id = Number(parts[0]), num = Number(parts[1]);
    if (!id || !num) return;
    const done = (this._pfDone = this._pfDone || {});
    if (done[nextKey]) return;
    done[nextKey] = true;
    try {
      for (let i = 0; i < 150 && Object.keys(_subTransJobs).length; i++) await _sleep(2000);
      if (Date.now() < _geminiCoolUntil) { delete done[nextKey]; return; }
      const streams = await this.getSubtitleSources(id, num);    // 영상은 풀지 않고 자막 목록만
      if (!streams.length) return;                              // 다음 화 없음
      let eng = null;
      for (const st of streams) {
        const subs = st.subtitles || [];
        if (this.koreanSubtitles(subs).length > 0) return;     // 스트림이 한국어를 제공함
        if (!eng) {
          eng = this.pickEnglishSubtitle(subs);
          if (eng) (this._subHdr = this._subHdr || {})[eng.file] = st.headers;
        }
      }
      const jim = await this.jimakuFor(nextKey, eng ? eng.file : "");   // Jimaku 일본어 자막이 있으면 그것을 번역
      if (!eng && !jim) return;
      await this.translateSubtitleToVtt(jim ? jim.key : eng.file, apiKey, 3000, this.tcLabel(nextKey), jim ? { original: jim.vtt, lang: "ja" } : undefined);
    } catch (e) {
      delete done[nextKey];
    }
  }

  // ── 한국어 자막 (애니시아 · Jimaku · Gemini · 자막 서버) ─────────────────────

  // 첫 번째 트랙을 기본 자막으로 지정하고 나머지의 기본 표시는 해제 (복사본 사용, 원본 불변)
  orderSubs(first, a, b) {
    const out = [];
    first.forEach((s, i) => out.push(Object.assign({}, s, { default: i === 0 })));
    (a || []).concat(b || []).forEach((s) => out.push(Object.assign({}, s, { default: false })));
    return out;
  }

  getGeminiApiKey() {
    try {
      return String(this.getPreference(GEMINI_PREF_KEY) || "").trim();
    } catch (e) {
      return "";
    }
  }

  anissiaMode() {
    return _prefBool(this, "reanime_anissia_mode", true) ? "on" : "off";
  }

  async getAnissiaResult(url) {
    const empty = { track: null, log: [] };
    try {
      const parts = String(url || "").split("|");
      const anilistId = parts[0];
      const ep = Number(parts[1]);
      if (!anilistId || !isFinite(ep)) return empty;
      if (this.anissiaMode() === "off") return empty;
      const key = anilistId + "|" + ep;
      const hit = _anissiaCache[key];
      if (hit && Date.now() - hit.ts < (hit.result.track ? ANISSIA_OK_TTL : ANISSIA_MISS_TTL)) return hit.result;
      if (_anissiaPending[key]) return await _anissiaPending[key];

      const log = [];
      const task = (async () => {
        let out = { track: null, definitive: false };
        try {
          out = await _withTimeout(_anissiaRun(this, anilistId, ep, log), ANISSIA_BUDGET_MS);
        } catch (e) {
          log.push("애니시아 검색 중단: " + _errMsg(e));
        }
        const result = { track: out.track || null, assTrack: out.assTrack || null, log: log };
        if (result.track || out.definitive) _anissiaCache[key] = { ts: Date.now(), result: result };
        return result;
      })();
      _anissiaPending[key] = task;
      try { return await task; } finally { delete _anissiaPending[key]; }
    } catch (e) {
      return empty;
    }
  }

  anissiaDebugTrack(log) {
    const lines = (log || []).slice(-6).map((l) => String(l).replace(/[\r\n]+/g, " ").replace(/-->/g, "→").slice(0, 110));
    if (lines.length === 0) lines.push("검색 기록 없음");
    return {
      file: "WEBVTT\n\n00:00:01.000 --> 00:00:10.000\n[애니시아 진단] 자막을 찾지 못했습니다\n" + lines.join("\n") + "\n",
      label: "애니시아 진단",
    };
  }

  geminiEnabled() {
    return _prefBool(this, "reanime_gemini_mode", true);
  }

  koreanSubtitles(subs) {
    return (subs || []).filter((s) => /korean|한국어|한글|hangul|^ko\b|\(ko\)/i.test(String(s.label || "")));
  }

  // Jimaku 일본어 자막 찾기: 결과를 저장해 두고 같은 요청은 합친다. 실패/없음이면 null (영어 자막으로 진행)
  jimakuFor(akey, engFile) {
    try {
      if (!_jimakuOn(this)) return Promise.resolve(null);
      const parts = String(akey || "").split("|");
      const id = Number(parts[0]), ep = Number(parts[1]);
      if (!id || !isFinite(ep)) return Promise.resolve(null);
      const key = id + "|" + ep + "|" + (engFile || "");
      const hit = _jimakuRes[key];
      if (hit && Date.now() - hit.at < (hit.ok ? 1800000 : 600000)) return hit.p;
      const entry = { at: Date.now(), p: null, ok: false };
      const hdr = engFile ? ((this._subHdr && this._subHdr[engFile]) || this.cdnHeaders) : null;
      entry.p = _jimakuResolveRun(this, id, ep, engFile, hdr).then(
        function (r) { entry.ok = !!r; return r; },
        function (e) { if (_jimakuRes[key] === entry) delete _jimakuRes[key]; return null; });
      _jimakuRes[key] = entry;
      const keys = Object.keys(_jimakuRes);
      if (keys.length > 8) delete _jimakuRes[keys[0]];
      return entry.p;
    } catch (e) { return Promise.resolve(null); }
  }
  jimakuWarm(akey) {
    try {
      if (!_jimakuOn(this)) return;
      const parts = String(akey || "").split("|");
      const id = Number(parts[0]), ep = Number(parts[1]);
      if (id && isFinite(ep)) _jimakuCandidates(this, id, ep).catch(function () { /* 무시 */ });
    } catch (e) { /* 무시 */ }
  }

  pickEnglishSubtitle(subs) {
    const eng = (subs || []).filter((s) => /^english\b/i.test(String(s.label || "")));
    if (eng.length === 0) return null;
    const full = eng.filter((s) => !/\bsigns?\b/i.test(s.label) && !/episode\s*name/i.test(s.label));
    return (full[0] || eng[0]);
  }

  tcLabel(key) {
    try {
      const p = String(key || this._tcKey || "").split("|");
      const inf = _anilistInfoCache[p[0]];
      const nm = inf && inf.title ? (inf.title.english || inf.title.romaji || inf.title.native || "") : "";
      return (nm || ("AniList #" + p[0])) + (p[1] ? " " + p[1] + "화" : "");
    } catch (e) { return ""; }
  }

  async buildKoreanTrack(subUrl, apiKey, budgetMs, jim) {
    try {
      const vtt = await this.translateSubtitleToVtt(subUrl, apiKey, budgetMs, undefined, jim ? { original: jim.vtt, lang: "ja" } : undefined);
      return { file: vtt, label: "한국어 (Gemini 번역" + (jim ? " · Jimaku" : "") + (_srvHit[subUrl] ? " · 서버본" : "") + ")" };
    } catch (error) {
      const message = String(error && error.message ? error.message : error)
        .replace(/[\r\n]/g, " ")
        .slice(0, 250);
      return {
        file: "WEBVTT\n\n00:00:01.000 --> 00:00:08.000\n[Gemini 번역 오류]\n" + message + "\n",
        label: "한국어 번역 오류",
      };
    }
  }

  normalizeTiming(timing) {
    const m = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/.exec(String(timing || ""));
    if (!m) return String(timing || "");
    const f = (h, mi, sec, ms) =>
      String(h || 0).padStart(2, "0") + ":" + String(mi).padStart(2, "0") + ":" + sec + "." + String(ms).padEnd(3, "0");
    return f(m[1], m[2], m[3], m[4]) + " --> " + f(m[5], m[6], m[7], m[8]);
  }

  parseAss(source) {
    const lines = source.split("\n");
    let order = ["layer", "start", "end", "style", "name", "marginl", "marginr", "marginv", "effect", "text"];
    const fmt = lines.find((l) => /^\s*Format\s*:\s*Layer/i.test(l) || /^\s*Format\s*:\s*Marked/i.test(l));
    if (fmt) order = fmt.replace(/^\s*Format\s*:\s*/i, "").split(",").map((x) => x.trim().toLowerCase());
    const iStart = order.indexOf("start"), iEnd = order.indexOf("end"), iText = order.indexOf("text");
    if (iStart < 0 || iEnd < 0 || iText < 0) return [];
    const iStyle = order.indexOf("style"), iEffect = order.indexOf("effect");

    const toVtt = (t) => {
      const m = /(\d+):(\d{2}):(\d{2})[.,](\d{1,3})/.exec(String(t || ""));
      if (!m) return null;
      const frac = m[4].length === 3 ? m[4] : String(Number(m[4]) * 10).padStart(3, "0");
      return String(m[1]).padStart(2, "0") + ":" + m[2] + ":" + m[3] + "." + frac;
    };

    const cues = [];
    for (const line of lines) {
      const mm = /^\s*Dialogue\s*:\s*(.*)$/.exec(line);
      if (!mm) continue;
      const fields = mm[1].split(",");
      if (fields.length <= iText) continue;
      const start = toVtt(fields[iStart]), end = toVtt(fields[iEnd]);
      if (!start || !end) continue;
      let text = fields.slice(iText).join(",");
      if (/\\p[1-9]/.test(text)) continue; // 벡터 그리기 줄 제외
      // 간판·노래 가사·크레딧처럼 대사가 아닌 줄 제외 (스타일 이름/효과 필드로 판단)
      const style = iStyle >= 0 ? String(fields[iStyle] || "").trim() : "";
      const effect = iEffect >= 0 ? String(fields[iEffect] || "").trim() : "";
      if ((style && _SIGN_STYLE_RX.test(style)) || /^(?:banner|scroll)/i.test(effect)) continue;
      text = text
        .replace(/\{[^}]*\}/g, "")
        .replace(/\\N/g, "\n")
        .replace(/\\n/g, " ")
        .replace(/\\h/g, " ")
        .trim();
      if (!text) continue;
      cues.push({ timing: start + " --> " + end, text: text, _t: start });
    }
    cues.sort((a, b) => (a._t < b._t ? -1 : a._t > b._t ? 1 : 0));
    return cues.map((c) => ({ timing: c.timing, text: c.text }));
  }

  parseVtt(vtt) {
    const source = String(vtt || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    if (!source.includes("-->") && /^\s*Dialogue\s*:/m.test(source)) return this.parseAss(source);
    const cues = [];
    for (const block of source.split(/\n{2,}/)) {
      const lines = block.split("\n");
      const timeIndex = lines.findIndex((line) => line.includes("-->"));
      if (timeIndex < 0) continue;
      const content = lines.slice(timeIndex + 1).join("\n").replace(/<[^>]+>/g, "").trim();
      if (!content) continue;
      cues.push({ timing: this.normalizeTiming(lines[timeIndex].trim()), text: content });
    }
    return cues;
  }

    // 묶음이 실패하면(줄 수 불일치, 번역 거부 등) 반으로 나눠 다시 요청해 정상인 줄은 살리고, 끝까지 실패하는 한 줄만 영어로 남긴다.
  // 429(한도)와 키 오류는 나누지 않고 그대로 올려 보낸다. 나눠서 보내는 추가 요청은 한 번 열 때 st.extra 회까지만 쓴다.
  async translateWithSplit(batch, start, apiKey, cache, st, depth, url) {
    try {
      const out = await this.translateBatch(batch, apiKey, depth === 0 ? 3 : (batch.length === 1 ? 2 : 1));
      for (let j = 0; j < batch.length; j++) {
        const tr = String(out[j] || "").trim();
        if (tr) cache[start + j] = tr;
      }
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (!e || !e.content || e.fatal || /HTTP 429|quota|rate.?limit/i.test(msg)) throw e;
      st.lastError = e;
      if (batch.length === 1) {
        cache[start] = batch[0];   // 거부된 줄은 영어 그대로 두고 다시 요청하지 않는다
        const r = _subRejected[url] || (_subRejected[url] = { n: 0, reason: "" });
        r.n++;
        r.reason = msg.replace(/^Gemini 번역 결과가 비어 있습니다: /, "").slice(0, 40);
        return;
      }
      const mid = Math.ceil(batch.length / 2);
      const halves = [[batch.slice(0, mid), start], [batch.slice(mid), start + mid]];
      for (let h = 0; h < halves.length; h++) {
        if (st.extra <= 0) return;
        st.extra--;
        await this.translateWithSplit(halves[h][0], halves[h][1], apiKey, cache, st, depth + 1, url);
      }
    }
  }

  // Gemini 응답에서 줄 번호(i)가 붙은 번역을 순서대로 꺼낸다. 빠진 줄은 빈 문자열로 둔다.
  parseIndexedTranslations(responseText, n) {
    const raw = String(responseText || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      const match = raw.match(/\[[\s\S]*\]/);
      if (!match) throw new Error("Gemini 번역 응답을 JSON으로 해석하지 못했습니다.");
      parsed = JSON.parse(match[0]);
    }
    if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.translations)) parsed = parsed.translations;
    if (!Array.isArray(parsed)) throw new Error("Gemini 응답에 번역 배열이 없습니다.");
    const out = new Array(n).fill("");
    if (parsed.length && parsed.every(function (v) { return typeof v === "string"; })) {
      // 형식을 지키지 않고 문자열 배열만 보낸 경우: 개수가 같을 때만 순서대로 사용
      if (parsed.length === n) for (let k = 0; k < n; k++) out[k] = parsed[k];
      return out;
    }
    for (const item of parsed) {
      const i = Number(item && item.i);
      const t = item && (item.t !== undefined ? item.t : item.text);
      if (Number.isInteger(i) && i >= 0 && i < n && typeof t === "string" && !out[i]) out[i] = t;
    }
    return out;
  }

  // 429 응답에서 하루 사용량 소진 여부와 재시도 대기 시간(초)을 읽는다.
  gemini429Info(body) {
    const info = { daily: false, retryAfter: 0 };
    try {
      const details = (JSON.parse(body || "{}").error || {}).details || [];
      for (const d of details) {
        if (d && d.retryDelay) info.retryAfter = Number(String(d.retryDelay).replace(/s$/, "")) || info.retryAfter;
        for (const v of (d && d.violations) || []) {
          if (/PerDay/i.test(String((v && v.quotaId) || ""))) info.daily = true;
        }
      }
    } catch (e) { /* 해석 실패는 기본 동작 */ }
    return info;
  }

  async translateBatch(texts, apiKey, attempts) {
    const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent";
    const input = JSON.stringify(texts.map(function (t, i) { return { i: i, t: t }; }));
    const schema = {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { i: { type: "INTEGER" }, t: { type: "STRING" } }, required: ["i", "t"] },
    };
    const thinking = /^gemini-2\.5/.test(GEMINI_MODEL) ? { thinkingBudget: 0 } : { thinkingLevel: "low" };
    // 모델이 거부(HTTP 400)하면 더 단순한 설정으로 넘어가고, 받아 준 설정은 기억한다.
    const configs = [
      { responseMimeType: "application/json", responseSchema: schema, temperature: 0.3, thinkingConfig: thinking },
      { responseMimeType: "application/json", responseSchema: schema, temperature: 0.3 },
      { responseMimeType: "application/json", temperature: 0.3 },
    ];
    const headers = {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "x-goog-api-key": apiKey,
    };

    let lastError = new Error("Gemini 번역 실패");
    let cfg = Math.min(_geminiCfgOk, configs.length - 1);
    for (let attempt = 0; attempt < (attempts || 3); attempt++) {
      if (attempt > 0) await _sleep(1500 * attempt);
      try {
        // 주의: Mangayomi가 객체 body를 직접 JSON으로 인코딩하므로 문자열로 바꾸지 않는다.
        const body = {
          systemInstruction: { parts: [{ text: GEMINI_SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: input }] }],
          generationConfig: configs[cfg],
        };
        const response = await this.client.post(endpoint, headers, body);
        const status = response.statusCode;
        if (status < 200 || status >= 300) {
          let message = "";
          try {
            message = JSON.parse(response.body || "{}").error.message || "";
          } catch (e) {}
          const err = new Error(("Gemini API 오류 (HTTP " + status + ") " + message).trim());
          // 키가 잘못된 경우가 아니면, 모델이 설정을 거부한 것으로 보고 더 단순한 설정으로 다시 시도
          if (status === 400 && !/api key/i.test(message) && cfg < configs.length - 1) {
            cfg++;
            attempt--;
            lastError = err;
            continue;
          }
          if (status === 429) {
            const info = this.gemini429Info(response.body);
            err.daily = info.daily;
            err.retryAfter = info.retryAfter;
            if (info.daily) {
              err.message = "Gemini API 오류 (HTTP 429) 오늘 무료 사용량을 다 썼습니다. " + message;
              err.stopNow = true;
              throw err;
            }
            if (info.retryAfter > 25) {   // 오래 기다려야 하면 지금 재시도해도 소용없다
              err.stopNow = true;
              throw err;
            }
            lastError = err;
            if (info.retryAfter && attempt + 1 < (attempts || 3)) await _sleep((info.retryAfter + 1) * 1000);
            continue;
          }
          if (status >= 500) {
            lastError = err;
            continue;
          }
          err.fatal = true;
          throw err;
        }

        let data;
        try {
          data = JSON.parse(response.body || "{}");
        } catch (e) {
          throw new Error("Gemini API 응답 JSON을 읽지 못했습니다.");
        }
        const cand = data && data.candidates && data.candidates[0];
        const parts = (cand && cand.content && cand.content.parts) || [];
        const resultText = parts.filter(function (p) { return !p.thought; }).map(function (p) { return String(p.text || ""); }).join("\n");
        if (!resultText) {
          const reason = (data && data.promptFeedback && data.promptFeedback.blockReason) ||
            (cand && cand.finishReason) || "응답 내용 없음";
          const ce = new Error("Gemini 번역 결과가 비어 있습니다: " + reason);
          ce.content = true;
          throw ce;
        }

        const translations = this.parseIndexedTranslations(resultText, texts.length);
        const got = translations.filter(function (x) { return !!x; }).length;
        // 빠진 줄이 있으면 자막이 비므로 재시도 (번역 거부 등으로 계속 실패하면 쪼개기가 처리)
        if (got !== texts.length) {
          lastError = new Error("번역 줄 수 불일치 (" + got + "/" + texts.length + ")");
          lastError.content = true;
          continue;
        }
        _geminiCfgOk = cfg;
        return translations;
      } catch (e) {
        if (e && (e.fatal || e.stopNow)) throw e;
        lastError = e;
      }
    }
    throw lastError;
  }

  async translateSubtitleToVtt(subtitleUrl, apiKey, budgetMs, nameOverride, opts) {
    const pre = opts && opts.original ? String(opts.original) : null;      // Jimaku 처럼 이미 받아 둔 원문 (다운로드 생략)
    const lang = opts && opts.lang === "ja" ? "ja" : "en";
    const srcRx = lang === "ja" ? _JA_RX : /[A-Za-z]/;
    let response = pre !== null ? { statusCode: 200, body: pre } : await this.client.get(subtitleUrl, (this._subHdr && this._subHdr[subtitleUrl]) || this.cdnHeaders);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      response = await this.client.get(subtitleUrl, { "User-Agent": this.ua, "Referer": EMBED_HOST + "/" });
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new Error("영어 자막 다운로드 실패 (HTTP " + response.statusCode + ")");
    }

    const original = String(response.body || "").replace(/^\uFEFF/, "");
    if (!original.trim()) throw new Error("영어 자막 파일이 비어 있습니다.");

    const cues = this.parseVtt(original);
    if (!cues.length) {
      const head = original.slice(0, 90).replace(/\s+/g, " ");
      throw new Error("자막 구간을 찾지 못했습니다. 받은 내용: " + head);
    }

    // 같은 문장이 반복되는 자막(가라오케/타이포 효과 줄 등)은 한 번만 번역하고, 영문자가 없는 줄(♪ 등)은 번역하지 않음
    const units = [], unitOf = {}, cueUnit = [], eff = [];
    for (let i = 0; i < cues.length; i++) {
      const tx = lang === "ja" ? _dropCaptionLinesJa(cues[i].text) : _dropCaptionLines(cues[i].text);
      eff.push(tx);
      if (!tx) { cueUnit.push(-2); continue; }                       // 통째로 제거되는 줄
      if (!srcRx.test(tx)) { cueUnit.push(-1); continue; }
      if (unitOf[tx] === undefined) { unitOf[tx] = units.length; units.push(tx); }
      cueUnit.push(unitOf[tx]);
    }
    if (!units.length) throw new Error("번역할 영어 대사가 없습니다.");
    const tcHash = _tcHash(original + "\n#drop1");
    const cache = _subTransCache[tcHash] || (_subTransCache[tcHash] = {});
    const tcName = nameOverride || this.tcLabel();
    let tcFull = false;
    const srv = _srvConf(this);
    const srvSave = !!srv && _srvSaveOn(this);   // 서버 주소가 있고 '번역을 서버에 저장'이 켜져 있을 때만 올린다
    let srvT0 = 0;
    const tcPersist = () => {
      if (!srvSave) return;
      const arr = units.map(function (_, i) { return cache[i] || ""; });
      const d = arr.filter(function (x) { return !!x; }).length;
      if (d && d > (_srvSent[tcHash] || 0)) { _srvSent[tcHash] = d; _srvSave(this, srv, tcHash, tcName, units.length, arr); }
    };
    // 서버에 같은 자막의 번역이 있으면 먼저 받아 온다 (이 앱에 없는 문장만 채움). 1분에 한 번만 물어본다.
    if (srv && !_subTransJobs[tcHash] && !tcFull && Date.now() - (_srvAsked[tcHash] || 0) > 60000) {
      _srvAsked[tcHash] = Date.now();
      // 서버가 느려도 40초 제한을 넘지 않도록, 기다리는 시간을 제한하고 번역 시간 예산에서 뺀다.
      srvT0 = Date.now();
      const remote = await _srvLoad(this, srv, tcHash, units.length, Math.min(4000, Math.max(1500, Math.floor((Number(budgetMs) || GEMINI_BUDGET_MS) * 0.4))));
      if (remote) {
        let got = 0;
        for (let i = 0; i < remote.length; i++) if (remote[i]) { got++; if (!cache[i]) cache[i] = remote[i]; }
        _srvSent[tcHash] = Math.max(_srvSent[tcHash] || 0, got);
        tcFull = units.every(function (_, i) { return !!cache[i]; });
      }
    }
    const budget = Math.max(3000, (Number(budgetMs) || GEMINI_BUDGET_MS) - (srvT0 ? Date.now() - srvT0 : 0));

    let job = _subTransJobs[tcHash];
    if (!job) {
      const pending = [];
      for (let i = 0; i < units.length; i += GEMINI_BATCH) {
        let complete = true;
        for (let j = i; j < Math.min(i + GEMINI_BATCH, units.length); j++) {
          if (!cache[j]) { complete = false; break; }
        }
        if (!complete) pending.push(i);
      }
      if (pending.length && Date.now() < _geminiCoolUntil && !Object.keys(cache).length) {
        throw new Error(_geminiCoolDaily ? "Gemini 무료 사용량을 오늘 다 쓴 것 같습니다(429). 한 시간 뒤나 내일 다시 열어 주세요." : "Gemini 요청 한도(429)에 걸려 잠시 쉬는 중입니다. 1~2분 뒤 다시 열어 주세요.");
      }
      if (pending.length && Date.now() >= _geminiCoolUntil) {
        const bgDeadline = Date.now() + GEMINI_BG_MS;
        job = { state: { next: 0, lastError: null, fatalError: null, extra: 24 } };
        const st = job.state;
        const worker = async () => {
          while (st.next < pending.length && Date.now() < bgDeadline && !st.fatalError && !st.stop) {
            const start = pending[st.next++];
            const batch = units.slice(start, start + GEMINI_BATCH);
            try {
              await this.translateWithSplit(batch, start, apiKey, cache, st, 0, tcHash);
            } catch (e) {
              st.lastError = e;
              if (e && e.fatal) st.fatalError = e;
              // 요청 한도(429)에 걸리면 이 번역을 멈추고 잠시 쉼 (계속 두드리면 한도만 더 소진됨)
              if (/HTTP 429|quota|rate.?limit/i.test(String(e && e.message))) {
                st.stop = true;
                _geminiCoolUntil = Date.now() + (e.daily ? 3600000 : (e.retryAfter ? Math.min(Math.max(e.retryAfter + 2, 10), 300) * 1000 : 90000));
                _geminiCoolDaily = !!e.daily;
              }
            }
          }
        };
        const workers = [];
        for (let k = 0; k < Math.min(GEMINI_CONCURRENCY, pending.length); k++) workers.push(worker());
        st.running = true;
        job.promise = Promise.all(workers).then(() => { st.running = false; delete _subTransJobs[tcHash]; tcPersist(); });
        _subTransJobs[tcHash] = job;
      }
    }
    // 앱 제한시간 안에서는 budget 만큼만 기다리고, 남은 번역은 뒤에서 계속 진행 (다시 열면 완성본 사용)
    let fatalError = null, lastError = null;
    if (job) {
      await Promise.race([job.promise, _sleep(budget)]);
      fatalError = job.state.fatalError;
      lastError = job.state.lastError;
    }

    if (fatalError) throw fatalError;

    let done = 0;
    for (let i = 0; i < units.length; i++) if (cache[i]) done++;
    tcPersist();
    _srvHit[subtitleUrl] = tcFull;
    if (done === 0) throw lastError || new Error("번역된 자막이 없습니다. 잠시 후 다시 시도하세요.");

    let vtt = "WEBVTT\n\n";
    if (done < units.length) {
      vtt += "00:00:00.500 --> 00:00:04.000\n";
      vtt += "[Gemini 번역 " + done + "/" + units.length + "문장 - 나머지는 영어, 뒤에서 계속 번역 중이니 잠시 후 다시 열면 완성]\n\n";
    } else if (_subRejected[tcHash] && _subRejected[tcHash].n > 0) {
      vtt += "00:00:00.500 --> 00:00:04.000\n";
      vtt += "[Gemini가 번역을 거부한 " + _subRejected[tcHash].n + "문장은 영어로 표시됩니다 (" + _subRejected[tcHash].reason + ")]\n\n";
    }
    for (let i = 0; i < cues.length; i++) {
      const u = cueUnit[i];
      if (u === -2) continue;
      vtt += cues[i].timing + "\n" + ((u >= 0 && cache[u]) || eff[i]) + "\n\n";
    }
    return vtt.trim() + "\n";
  }

  // The embeds to resolve for an episode, from the site's /api/flix answer.
  embedsFromFlix(flix) {
    const servers = (flix && flix.servers) || [];
    const wanted = this.enabledServerIds();
    const dedupe = (filterToWanted) => {
      const seen = {};
      const out = [];
      servers.forEach((s) => {
        const link = s.dataLink || "";
        const id = (s.serverName || "").toLowerCase().replace(/[^a-z0-9]/g, "");
        if (!link || seen[link] || !/\/e\//.test(link)) return;
        if (filterToWanted && wanted.indexOf(id) < 0) return;
        seen[link] = true;
        out.push({ link: link, label: s.serverName || "HD" });
      });
      return out;
    };
    let embeds = dedupe(true);
    if (embeds.length === 0) embeds = dedupe(false);
    return embeds;
  }

  // Decrypt and build the stream client-side.  Ticked servers are resolved
  // side by side (only HD-1 by default, so this is normally just one chain);
  // each becomes its own quality entry labelled the way the site itself
  // labels it ("HD-1", "HD-2").
  async getVideoListDirect(embeds, audioPref) {
    this._segKey = null;
    const streams = [];
    for (const emb of embeds) {
      let r = null;
      try { r = await this.resolveEmbed(emb.link, audioPref); } catch (e) { r = null; }
      if (!r || !r.variants || r.variants.length === 0) continue;
      r.variants.forEach((vrt) => {
        streams.push({
          url: vrt.url,
          originalUrl: vrt.originalUrl || vrt.url,
          quality: emb.label,
          headers: vrt.headers || this.cdnHeaders,
          subtitles: r.subtitles,
          audios: vrt.audios || [],
        });
      });
      break;   // 같은 영상의 다른 경로이므로 하나가 되면 나머지는 풀지 않는다 (실패할 때만 다음 서버)
    }
    return streams;
  }

  // Resolve a flixcloud embed into one or more directly playable streams
  // (edl:// URLs plus separate audio tracks) and subtitles.
  // See memory/reanime-extension.md.
  async resolveEmbed(embedUrl, audioPref) {
    const pageRes = await this.client.get(embedUrl, this.embedHeaders);
    if (pageRes.statusCode !== 200 || !pageRes.body) return null;
    const html = pageRes.body;

    const dec = await this.decryptEmbed(html);
    if (!dec) return null;
    const masterUrl = dec.masterUrl;
    const pk = dec.pk;

    // Fastest route: play straight from the CDN. Its playlists are obfuscated, so the player is
    // given a plain copy served by the playlist helper (see cdnVariants); the video and key come
    // from the CDN itself and start in about a second. Needs the helper to be reachable, which
    // is checked first; without it, or if anything on this route fails, the routes below run.
    const host = await this.playlistHost();
    if (host) {
      try {
        const fast = await this.cdnVariants(host, masterUrl, pk, audioPref);
        if (fast.length > 0) return { variants: fast, subtitles: this.parseSubtitles(html) };
      } catch (e0) { /* fall through to the file */ }
    }

    // Ask for the direct file at once, in step with the slower playlist check below: it is what
    // plays when the CDN's segments cannot be played, and its build (see kickBuild) is the
    // longest part of opening an episode, so the clock should start as early as possible.
    const kick = this.kickBuild(html, masterUrl);
    let variants = [];
    if (Date.now() >= _edlSkipUntil) {
      try { variants = await this.buildVariants(masterUrl, pk, audioPref); } catch (e3) { variants = []; }
      if (variants.length === 0) _edlSkipUntil = Date.now() + 30 * 60 * 1000;
    }
    // The CDN moved its segments to a host that serves them only AES-encrypted (no raw .ts),
    // which an EDL cannot play (see rawSegmentServed). The direct file needs no segments.
    if (variants.length === 0) variants = await this.directVariants(await kick);
    if (variants.length === 0) return null;
    return { variants: variants, subtitles: this.parseSubtitles(html) };
  }

  // Embed page -> the decrypted playlist URL and the key that unlocks its playlists: key
  // derivation from the page, the single-use token request, the WASM key schedule and the
  // AES layer. null when the page does not have the expected fields.
  async decryptEmbed(html) {
    const seed = this.matchOne(html, /obfuscation_seed:"([0-9a-f]+)"/);
    const wPayload = this.matchOne(html, /w_payload:"([A-Za-z0-9+/=]+)"/);
    const frag1B64 = this.matchOne(html, /kf_[0-9a-f]+:"([^"]+)"/);
    const ivB64 = this.matchOne(html, /ivf_[0-9a-f]+:"([^"]+)"/);
    if (!seed || !wPayload || !frag1B64 || !ivB64) return null;

    // Field-name map derived from the seed (6 chained SHA-256 rounds).
    let e = seed;
    for (let i = 0; i < 3; i++) e = sha256Hex(e + i);
    let s = e;
    for (let i = 0; i < 3; i++) s = sha256Hex(s + i);
    const keyFrag2Field = s.slice(0, 16) + "_" + s.slice(16, 24);
    const tokenField = e.slice(48, 64) + "_" + e.slice(56, 64);

    const keyFrag2B64 = this.matchOne(html, this.fieldRx(keyFrag2Field));
    const token = this.matchOne(html, this.fieldRx(tokenField));
    if (!keyFrag2B64 || !token) return null;

    // The encrypted manifest + a key fragment arrive via a single-use, IP-bound
    // token endpoint.
    const tk = await this.getJSON(EMBED_HOST + "/api/m3u8/" + token, this.embedHeaders);
    const vKey = sha256Hex(token + "vid").slice(0, 10);
    const tKey = sha256Hex(token + "key").slice(0, 10);
    const cipherB64 = tk[vKey];
    const fragTB64 = tk[tKey];
    if (!cipherB64 || !fragTB64) return null;

    // WASM module: _r derives the manifest-URL key (E); _c derives the 32-byte
    // key that XOR-decrypts the playlists themselves.
    const wasm = wasmModule(b64ToBytes(wPayload));
    const frag1 = b64ToBytes(frag1B64);
    const keyFrag2 = b64ToBytes(keyFrag2B64);
    const fragT = b64ToBytes(fragTB64);
    const k = frag1.length;
    const pA = 1000, pB = pA + k, pC = pB + k, pOut = pC + k;
    wasm.memory.set(frag1, pA);
    wasm.memory.set(keyFrag2, pB);
    wasm.memory.set(fragT, pC);
    wasm.call("_s", [parseInt(seed.slice(0, 8), 16) >>> 0]);
    wasm.call("_r", [pA, pB, pC, pOut, k]);
    const E = wasm.memory.slice(pOut, pOut + k);
    const pkPtr = wasm.call("_c", []);
    const pk = wasm.memory.slice(pkPtr, pkPtr + 32);

    // PBKDF2 + seed-xor + SHA-256 → AES-256 key → decrypt the manifest URL.
    const dk = pbkdf2(E, utf8(seed), 1000, 32);
    for (let i = 0; i < 32; i++) dk[i] ^= seed.charCodeAt(i % seed.length);
    const aesKey = sha256(dk);
    const masterUrl = utf8Decode(aesCbcDecrypt(aesKey, b64ToBytes(ivB64), b64ToBytes(cipherB64))).trim();
    if (!/^https?:\/\//.test(masterUrl)) return null;
    return { masterUrl: masterUrl, pk: pk };
  }

  // The playlist helper's address when it is switched on and answers its health check, else "".
  // The check also proves it is the helper and not something else on that port. The result is
  // kept for a minute so opening several episodes costs one request.
  async playlistHost() {
    let on = true;
    try { on = this.getPreference("reanime_cdn_stream") !== false; } catch (e) { on = true; }
    if (!on) return "";
    let raw = "";
    try { raw = String(this.getPreference("reanime_playlist_host") || "").trim(); } catch (e) { raw = ""; }
    if (!raw) raw = DEFAULT_PLAYLIST_HOST;
    if (!/^https?:\/\/[^/\s]+/.test(raw)) return "";
    const base = raw.replace(/\/+$/, "");
    const now = Date.now();
    if (_playlistHost && _playlistHost.base === base && now - _playlistHost.ts < 60000) return _playlistHost.ok ? base : "";
    let ok = false;
    try {
      const res = await new Client().get(base + "/health", {});
      ok = res.statusCode === 200 && /reanime-hls ok/.test(res.body || "");
    } catch (e) { ok = false; }
    _playlistHost = { base: base, ok: ok, ts: now };
    return ok ? base : "";
  }

  // The stream played from the CDN itself: the video's playlist and each audio track's, every
  // one an address on the playlist helper that carries a compact description of the decrypted
  // playlist (see proxy/reanime-hls.js), and the audio tracks handed over as `audios` the same
  // way the EDL route always did, in the viewer's preferred order. Throws when anything does
  // not look right (a segment the CDN refuses, a playlist that is not the expected shape) so
  // the caller falls back to the direct file.
  async cdnVariants(host, masterUrl, pk, audioPref) {
    const masterBase = this.baseOf(masterUrl);
    const master = await this.fetchPlaylist(masterUrl, pk);
    const parsed = this.parseMaster(master);

    let jobs;
    if (!parsed) {
      jobs = [{ text: master, base: masterBase, video: true }]; // already one flat playlist
    } else {
      jobs = [{ uri: parsed.videoUri, video: true }].concat(this.pickAudios(parsed.audios, audioPref).map((a) => ({ uri: a.uri, video: false, meta: a })));
    }
    const done = await Promise.all(jobs.map(async (j) => {
      try {
        let text = j.text, base = j.base;
        if (!text) {
          const u = this.absUrl(j.uri, masterBase);
          base = this.baseOf(u);
          text = await this.fetchPlaylist(u, pk);
        }
        const track = this.describeTrack(text, base);
        if (!track) throw new Error("playlist not describable");
        return { job: j, track: track };
      } catch (e) {
        if (j.video) throw e;
        return null;
      }
    }));
    const video = done[0];
    if (!video) return [];
    if (!(await this.cdnServes(video.track))) throw new Error("the CDN does not serve the segments");

    const headers = { "Referer": EMBED_HOST + "/" };
    // No ".m3u8" alias on the end (unlike the direct file's ".mkv"): that alias is what makes the
    // app's downloader accept an entry, and this stream cannot be downloaded properly - its
    // audio is separate, so the file would have no sound, and it needs the helper running.
    const addr = (t) => host + "/reanime/media.m3u8?d=" + this.b64url(JSON.stringify(t));
    const tracks = done.slice(1).filter((t) => t).map((t) => ({
      track: t.track,
      d: this.b64url(JSON.stringify(t.track)),   // 소리 조각은 도우미가 Referer 를 붙여 대신 받는다 (master.m3u8 안에서 a=1 로 연결)
      label: t.job.meta.name || t.job.meta.lang || "오디오",
      lang: t.job.meta.lang || "",
      dub: this.isDubTrack(t.job.meta),
    }));
    // 소리 트랙이 따로 있는데 하나도 쓸 수 없으면 소리 없는 영상이 되므로, 직접 파일로 넘어가게 한다.
    if (parsed && parsed.audios.length > 0 && tracks.length === 0) throw new Error("audio playlists not describable");
    const wantDub = audioPref === "dub" || audioPref === "dub_sub";
    const ordered = tracks.filter((t) => t.dub === wantDub).concat(tracks.filter((t) => t.dub !== wantDub));
    // 영상과 소리를 하나의 master 재생목록으로 묶어 넘긴다. 소리를 audios 로 따로 붙이면 플레이어가
    // 영상을 열고 1초쯤 뒤에 소리를 붙이면서 재생이 처음부터 다시 시작된다.
    // 소리가 따로 없는 영상(평평한 재생목록)은 예전처럼 영상 재생목록 하나만 넘긴다.
    const u = ordered.length === 0
      ? addr(video.track)
      : host + "/reanime/master.m3u8?v=" + this.b64url(JSON.stringify(video.track)) +
        ordered.map((t) => "&a=" + t.d + "&n=" + encodeURIComponent(t.label) + "&l=" + encodeURIComponent(t.lang)).join("");
    // 플레이어는 4096자가 넘는 주소를 잘라 버리고, 앱의 프록시는 이 주소를 통째로 base64 로 감싸므로
    // master 주소는 약 3000자 아래여야 한다. 넘으면 master 로 묶지 못하고 예전 방식(소리를 따로 붙임)으로 넘긴다.
    if (ordered.length > 0 && u.length > 2800) {
      const vu = addr(video.track);
      return [{ url: vu, originalUrl: vu, headers: headers, audios: ordered.map((t) => ({ file: addr(t.track) + "&a=1", label: t.label })) }];
    }
    return [{ url: u, originalUrl: u, headers: headers, audios: [] }];
  }

  // One request for the first segment (a single byte of it): the CDN answers from here, with
  // just the Referer the player will send, before the player is pointed at it.
  async cdnServes(track) {
    try {
      const url = track.p + "0" + (track.m || "") + "." + this.EXT_BY_LETTER[track.e.charAt(0)];
      const res = await this.client.get(url, { "Referer": EMBED_HOST + "/", "Range": "bytes=0-0" });
      return res.statusCode === 200 || res.statusCode === 206;
    } catch (e) { return false; }
  }

  get EXT_BY_LETTER() { return { w: "webp", p: "png", t: "ts", j: "jpg", g: "jpeg", i: "image", m: "m4s", a: "aac" }; }

  b64url(text) {
    return bytesToB64(utf8(text)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  // A decrypted media playlist as the compact description the playlist helper expands again
  // (format in proxy/reanime-hls.js), or null when it is not the plain shape that description
  // can carry: segments named <prefix>seg-<n><same text>.<ext> in order, at most one AES-128
  // key, no byte ranges, discontinuities or init segment.
  describeTrack(text, base) {
    if (/#EXT-X-(MAP|BYTERANGE|DISCONTINUITY)/.test(text)) return null;
    const keys = text.match(/#EXT-X-KEY:[^\n]*/g) || [];
    if (keys.length > 1) return null;
    let k = "", iv = "";
    if (keys.length === 1 && !/METHOD=NONE/.test(keys[0])) {
      const uri = /URI="([^"]+)"/.exec(keys[0]);
      if (!/METHOD=AES-128/.test(keys[0]) || !uri) return null;
      k = this.absUrl(uri[1], base);
      // "../" in the key's address: normalise it the way the player would.
      while (/\/[^/]+\/\.\.\//.test(k)) k = k.replace(/\/[^/]+\/\.\.\//, "/");
      const m = /IV=0x([0-9a-fA-F]+)/.exec(keys[0]);
      iv = m ? m[1] : "";
    }
    const letters = {};
    const table = this.EXT_BY_LETTER;
    Object.keys(table).forEach((l) => { letters[table[l]] = l; });
    let prefix = null, mid = null, e = "", runs = [], all = [], last = null, dur = 0, n = 0;
    const lines = text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.indexOf("#EXTINF:") === 0) { dur = parseFloat(line.slice(8)) || 0; continue; }
      if (!line || line.charAt(0) === "#") continue;
      const m = /^(.*\/seg-)(\d+)([^/]*?)\.([A-Za-z0-9]+)$/.exec(this.absUrl(line, base));
      if (!m || !letters[m[4]] || parseInt(m[2], 10) !== n || !(dur > 0)) return null;
      if (prefix === null) { prefix = m[1]; mid = m[3]; }
      else if (m[1] !== prefix || m[3] !== mid) return null;
      e += letters[m[4]];
      const us = Math.round(dur * 1e6);
      all.push(us);
      if (last && last.us === us) { last.n++; } else { last = { us: us, n: 1 }; runs.push(last); }
      dur = 0;
      n++;
    }
    if (n === 0 || !/^https:\/\//.test(prefix)) return null;
    // 주소에 실려 가는 값이라 최대한 짧게 쓴다 (플레이어가 4096자 넘는 주소를 잘라 버린다):
    // 확장자 글자(e)와 길이 번호(x)는 같은 글자가 이어지면 "글자+개수" 로 줄이고,
    // 길이는 서로 다른 값만 표(u)에 한 번씩 적고 조각마다 번호만 적는다. 값이 52가지를 넘으면 예전 방식(d).
    const rle = (str) => str.replace(/(.)\1+/g, (mm, c) => c + mm.length);
    const out = { p: prefix, e: rle(e) };
    if (k) out.k = k;
    if (mid) out.m = mid;
    if (iv) out.i = iv;
    const uniq = [], index = {};
    all.forEach((v) => { if (!(v in index)) { index[v] = uniq.length; uniq.push(v); } });
    if (uniq.length <= 52) {
      const letter = (i) => String.fromCharCode(i < 26 ? 97 + i : 65 + i - 26);
      out.u = uniq.map((v) => v.toString(36)).join(",");
      out.x = rle(all.map((v) => letter(index[v])).join(""));
    } else {
      out.d = runs.map((r) => r.us.toString(36) + (r.n > 1 ? "*" + r.n : "")).join(",");
    }
    return JSON.stringify(out).length > 7000 ? null : out;
  }

  // The audio renditions to fetch for a preference: "sub only"/"dub only" drop the other one,
  // and if that leaves nothing (no dub on this episode, say) every rendition is kept rather
  // than handing back a silent video.
  pickAudios(audios, audioPref) {
    let wanted = audios;
    if (audioPref === "sub") wanted = audios.filter((a) => !this.isDubTrack(a));
    else if (audioPref === "dub") wanted = audios.filter((a) => this.isDubTrack(a));
    return wanted.length === 0 ? audios : wanted;
  }

  // A master playlist's audio renditions and its video variant (the tallest, ties by bandwidth),
  // or null when it is not a master at all (a flat media playlist).
  parseMaster(master) {
    if (master.indexOf("#EXT-X-STREAM-INF") < 0) return null;
    const lines = master.split("\n");
    const audios = []; // { uri, lang, name }
    let videoUri = null, streamInf = "", bestH = -1, bestBw = -1;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].trim();
      if (l.indexOf("#EXT-X-MEDIA:") === 0 && l.indexOf("TYPE=AUDIO") >= 0) {
        const uri = (l.match(/URI="([^"]+)"/) || [])[1];
        if (uri) audios.push({
          uri: uri,
          lang: (l.match(/LANGUAGE="([^"]+)"/) || [])[1] || "",
          name: (l.match(/NAME="([^"]+)"/) || [])[1] || "",
        });
      } else if (l.indexOf("#EXT-X-STREAM-INF") === 0) {
        const next = (lines[i + 1] || "").trim();
        if (next && next.charAt(0) !== "#") {
          // Some shows list several renditions (1080p, 720p, 640x360) — keep
          // the tallest, falling back to the highest BANDWIDTH.  Taking the
          // last one listed played a 640x360 rendition on A Returner's Magic
          // Should Be Special S2.
          const h = parseInt((l.match(/RESOLUTION=\d+x(\d+)/) || [])[1] || "0", 10);
          const bw = parseInt((l.match(/BANDWIDTH=(\d+)/) || [])[1] || "0", 10);
          if (!videoUri || h > bestH || (h === bestH && bw > bestBw)) {
            videoUri = next; streamInf = l; bestH = h; bestBw = bw;
          }
        }
      }
    }
    return { audios: audios, videoUri: videoUri, streamInf: streamInf };
  }

  // Whether the segment a stream's EDL would start with is really served as raw MPEG-TS. The
  // EDL route needs that: each part is opened as a file of its own, so there is nowhere to
  // decrypt the HLS AES-128 form. Since 2026-12 the CDN (lostdreamland.cc) answers only the
  // encrypted .webp/.png names and 404s ".ts", so every segment of every EDL failed, the
  // timeline raced to the end and the player skipped through the episode.
  async rawSegmentServed(segUrl) {
    try {
      const res = await this.client.get(segUrl, Object.assign({}, this.cdnHeaders, { Range: "bytes=0-187" }));
      return (res.statusCode === 200 || res.statusCode === 206) && !!res.body && res.body.charCodeAt(0) === 0x47;
    } catch (e) { return false; }
  }

  // Start the direct file's build and report whether it is still going. The file is built on
  // request (about 60x real time, so ~25 s for a 24 minute episode, and the host serves none of
  // it before it is whole) and until then its link answers "202 building" with a little JSON,
  // which the player cannot open: Windows sat buffering, iOS skipped to the next episode.
  // Never rejects; null = no direct file for this embed.
  async kickBuild(html, masterUrl) {
    try {
      const headers = { "Referer": EMBED_HOST + "/" };
      const dl = this.downloadUrl(html, masterUrl);
      const building = await this.isBuilding(dl, headers);
      // The episodes after this one are prepared alongside (see prefetchNext) and their builds
      // started once this one is done. While this episode itself builds that is idle time; when
      // it was already built the preparation overlaps the rest of opening it.
      // 이번 화를 기다리는 중이면 그 틈에 바로 시작하고, 이미 준비된 화면 영상을 연 뒤에 뒤에서 한다.
      let prefetch = null, later = null;
      if (this._whileBuilding) {
        const run = this._whileBuilding;
        this._whileBuilding = null;
        const go = async () => { try { return await run(); } catch (e) { return []; } };
        if (building) prefetch = go(); else later = go;
      }
      return { dl: dl, headers: headers, building: building, prefetch: prefetch, later: later };
    } catch (e) { return null; }
  }

  // One probe of the link, without following the redirect a ready file answers with. The
  // request itself is what starts a build.
  async isBuilding(dl, headers) {
    try {
      const c = new Client({ "useDartHttpClient": true, "followRedirects": false });
      const res = await c.get(dl, Object.assign({}, headers, { "Range": "bytes=0-0" }));
      return res.statusCode === 202;
    } catch (e) { return false; }
  }

  // The direct download of the same video: one MKV with the picture, the Japanese and English
  // audio and the embedded subtitles. Plays and seeks from a single file; the English track
  // is picked in the player's audio menu (the segment route could preselect it).
  async directVariants(kick) {
    if (!kick) return [];
    // Hand the player a file that is ready, never one still being built.
    await this.waitUntilBuilt(kick);
    // Now that this build is out of the way, start the next episodes' (prepared while waiting).
    // Held back until here so the host is not building them at the same time as this one,
    // which slowed this one by ~5 s when tried.
    // 기다리지 않고 뒤에서 처리한다 (영상 열기가 먼저).
    const pf = kick.prefetch ? (() => kick.prefetch) : kick.later;
    if (pf) {
      (async () => {
        try {
          const queued = (await pf()) || [];
          await Promise.all(queued.map((q) => this.isBuilding(q.dl, q.headers)));
        } catch (e) { /* 미리 준비 실패는 재생에 영향 없음 */ }
      })();
    }
    // originalUrl is what the app plays first and what the downloader checks for a file
    // extension. It must open, so it is the same link; the extra query parameter (ignored by
    // the gateway, checked on fetch9 and fetch10) only gives it a ".mkv" ending. The
    // signed *.spacedl.top file the link redirects to was tried here and is not reliable
    // to open directly (429 Too Many Requests). url stays the link as given.
    return [{ url: kick.dl, originalUrl: kick.dl + "&x=.mkv", headers: kick.headers }];
  }

  // The video's direct download link: a progressive MKV holding the video, every audio track
  // and the embedded subtitles. It needs none of the CDN's segments, which is why it still
  // plays when the segment hosts change. Built from the embed page and the decrypted
  // playlist URL; the token is the playlist URL's own.
  downloadUrl(html, master) {
    const videoId = this.matchOne(html, /video_id:"([0-9a-f-]{36})"/) || this.matchOne(master, /\/_v7\/([0-9a-f-]{36})\//);
    const jwt = this.matchOne(master, /[?&]token=([^&]+)/);
    const origin = master.split("/_v7/")[0];
    if (!videoId || !jwt) throw new Error("no video id in the playlist URL");
    return origin + "/download/" + videoId + "?token=" + jwt;
  }

  // Block until the gateway has finished building the download. "<link>/progress" is a
  // server-sent-events stream that stays open and ends once the status is "ready", so reading
  // it is a wait with no timer needed (the app's JavaScript has none). Each round re-asks the
  // link itself, and it gives up after a few rounds or ~30 s so a very long file cannot
  // outlast the app's own 40 s limit for an extension call: the build carries on server
  // side, so the next try finds it done. The prefetch started in kickBuild runs alongside.
  async waitUntilBuilt(kick) {
    const started = Date.now();
    const progressUrl = kick.dl.replace(/(\/download\/[0-9a-f-]+)\?/, "$1/progress?");
    let building = kick.building;
    for (let round = 0; round < 3 && building; round++) {
      if (Date.now() - started > 30000) return;
      await Promise.all([
        (async () => { try { await this.client.get(progressUrl, kick.headers); } catch (e) {} })(),
        round === 0 ? kick.prefetch : null,
      ]);
      building = await this.isBuilding(kick.dl, kick.headers);
    }
  }

  // Prepare the episodes after this one so their files can be built ahead of being opened:
  // returns their download links, which directVariants probes (a probe is what starts a
  // build; a file that is already built just answers) once the current episode's own build is
  // done. It costs the site's page, the embed and its token per episode; the host does the
  // building. An episode asked for in the last PREFETCH_MEMO_MS is skipped. Failures just end
  // the list - this is a courtesy, not part of playing.
  async prefetchNext(anilistId, epNum, count) {
    const out = [];
    const n = parseInt(epNum, 10);
    if (isNaN(n) || !(count > 0)) return out;
    const now = Date.now();
    for (let k = 1; k <= count; k++) {
      const memo = anilistId + "|" + (n + k);
      if (_prefetchedAt[memo] && now - _prefetchedAt[memo] < PREFETCH_MEMO_MS) continue;
      try {
        const res = await this.client.get(this.getBaseUrl() + "/api/flix/" + anilistId + "/" + (n + k), this.apiHeaders);
        if (res.statusCode !== 200 || !res.body) break; // no such episode
        const embeds = this.embedsFromFlix(JSON.parse(res.body));
        if (embeds.length === 0) break;
        const page = await this.client.get(embeds[0].link, this.embedHeaders);
        if (page.statusCode !== 200 || !page.body) break;
        const dec = await this.decryptEmbed(page.body);
        if (!dec) break;
        out.push({ dl: this.downloadUrl(page.body, dec.masterUrl), headers: { "Referer": EMBED_HOST + "/" } });
        _prefetchedAt[memo] = now;
      } catch (e) { break; }
    }
    return out;
  }

  // ── HLS playlist decryption / rewrite ──────────────────────────────────────

  baseOf(u) { return u.slice(0, u.lastIndexOf("/") + 1); }
  absUrl(uri, base) { return /^https?:\/\//.test(uri) ? uri : base + uri; }

  // Turn a segment list into an mpv "edl://" URL — a playlist carried in the
  // URL itself, so the player needs neither a playlist file nor a proxy.
  //
  // Why not hand the player an HLS playlist: the CDN's own playlists are
  // randomly XOR-encrypted and name segments with fake extensions, so they have
  // to be rewritten, and a rewritten playlist has nowhere to live.  A data: URI
  // does not work — mpv only treats "scheme://" as a URL, so it tries to open
  // "data:application/…" as a file path, and even when forced through ffmpeg
  // it is not recognised as HLS.  An EDL is native to mpv (libmpv is what
  // Mangayomi embeds) and chains the segments into one continuous timeline.
  //
  // Each entry is "%<byte length>%<url>,start=<pts>,length=<seconds>"; the
  // length prefix makes the URL safe whatever characters it holds.
  //
  // Without "!delay_open" mpv opens every segment up front to learn its real
  // start time — measured at ~2.6 segments/s, so ~100 s of frozen spinner for
  // 260 segments, per track.  With it, segments open as playback reaches them,
  // but mpv can no longer discover where each one starts and assumes 0.  These
  // segments do not start at 0: each carries the running MPEG-TS timestamp
  // (video 1.483 s, then 7.489 s, 13.495 s…), so every segment after the first
  // reads as out of range, mpv skips it instantly, and the player sees the
  // stream "end" after the first ~6 s — Mangayomi then marks the episode done
  // and jumps to the next one.  So in lazy mode each part must carry its own
  // start=.  The first timestamp comes from the stream (firstPts) and each
  // following segment starts exactly one #EXTINF later (checked: 1.483 →
  // 7.489 = +6.006 for video, 1.414 → 7.4275 = +6.0135 for audio).
  //
  // The seek to start= is aimed EDL_PTS_LEAD s early on purpose.  Aimed at the
  // exact first-frame timestamp, ffmpeg's TS seek lands on the *next* keyframe
  // and each segment loses its first ~4.5 s; aimed a hair early it lands on the
  // segment's own start.  The cost is one frame trimmed per segment.
  toEdl(segs, mediaType, codec, pts0) {
    const parts = [];
    const lazy = !!codec;
    if (lazy) parts.push("!delay_open,media_type=" + mediaType + ",codec=" + codec);
    let at = (typeof pts0 === "number" ? pts0 : EDL_PTS_FALLBACK) - EDL_PTS_LEAD;
    segs.forEach((s) => {
      parts.push("%" + s.url.length + "%" + s.url + (lazy ? ",start=" + at.toFixed(4) : "") + ",length=" + s.dur);
      at += s.dur;
    });
    return "edl://" + parts.join(";");
  }

  // The AES-128 key a playlist advertises (#EXT-X-KEY … URI="key.bin",IV=0x…),
  // or null.  It never touches playback — segments requested as ".ts" are not
  // encrypted — but on the rundowncdn mirror it is the key for the disguised
  // ".png"/".webp" form, which firstPts reads.  The HD-2 playlists leave the tag
  // out although the CDN serves the very same encrypted form, so a playlist
  // without one reuses the key already seen for this video (this._segKey,
  // cleared per getVideoList).
  async segmentKey(text, base) {
    try {
      const tag = /#EXT-X-KEY:([^\n]*)/.exec(text);
      const uri = tag && /URI="([^"]+)"/.exec(tag[1]);
      const iv = tag && /IV=0x([0-9a-fA-F]{32})/.exec(tag[1]);
      if (!uri || !iv) return this._segKey || null;
      const res = await this.client.get(this.absUrl(uri[1], base), this.cdnHeaders);
      // application/octet-stream carries no charset: one character per byte.
      if (res.statusCode !== 200 || !res.body || res.body.length !== 16) return this._segKey || null;
      const key = new Uint8Array(16), ivb = new Uint8Array(16);
      for (let i = 0; i < 16; i++) {
        const c = res.body.charCodeAt(i);
        if (c > 255) return this._segKey || null;
        key[i] = c;
        ivb[i] = parseInt(iv[1].substr(2 * i, 2), 16);
      }
      this._segKey = { key: key, iv: ivb };
      return this._segKey;
    } catch (e) { return this._segKey || null; }
  }

  // The first presentation timestamp (seconds) in a rendition's first segment,
  // or null if it cannot be read — the caller then falls back to
  // EDL_PTS_FALLBACK, which is close enough to keep playing.
  //
  // The extension only sees response bodies as text, and ".ts" is served as
  // "text/…; charset=utf-8", which would mangle every byte above 0x7f.  The
  // ".png" form of the same segment is "image/png" with no charset, so it
  // arrives one character per byte.  What it holds depends on the mirror:
  //   atomic4cdn:   an 8-byte PNG signature, then the MPEG-TS XORed with
  //                 SEGMENT_WRAP_KEY;
  //   rundowncdn:   the MPEG-TS AES-128-CBC encrypted with the playlist's
  //                 #EXT-X-KEY (keyInfo).
  // A PES packet header carries the PTS in five bytes (33 bits, 90 kHz).  The
  // first one sits in the fourth packet, so 1 KB is plenty.  Everything is
  // sanity-checked, so a client that decodes differently just yields null.
  async firstPts(segUrl, keyInfo) {
    try {
      const q = segUrl.indexOf("?");
      const base = q < 0 ? segUrl : segUrl.slice(0, q);
      const url = base.replace(/\.ts$/, ".png");
      if (url === base) return null;
      const res = await this.client.get(url, Object.assign({}, this.cdnHeaders, { Range: "bytes=0-1023" }));
      if ((res.statusCode !== 206 && res.statusCode !== 200) || !res.body) return null;
      const s = res.body;
      if (s.length < 1024) return null;
      const raw = new Uint8Array(1024);
      for (let i = 0; i < 1024; i++) {
        const c = s.charCodeAt(i);
        if (c > 255) return null;
        raw[i] = c;
      }
      let ts;
      if (raw[0] === 0x89 && raw[1] === 0x50 && raw[2] === 0x4e && raw[3] === 0x47) {
        ts = new Uint8Array(1016);
        for (let i = 0; i < 1016; i++) ts[i] = raw[i + 8] ^ SEGMENT_WRAP_KEY[i & 15];
      } else if (keyInfo) {
        ts = aesCbcDecrypt(keyInfo.key, keyInfo.iv, raw, true);
      } else {
        return null;
      }
      const n = ts.length;
      if (ts[0] !== 0x47 || ts[188] !== 0x47) return null;
      for (let p = 0; p + 188 <= n; p += 188) {
        if (ts[p] !== 0x47) return null;
        const afc = (ts[p + 3] >> 4) & 3;
        if (!(ts[p + 1] & 0x40) || afc === 0 || afc === 2) continue; // no payload start here
        const o = p + 4 + (afc === 3 ? ts[p + 4] + 1 : 0);
        if (ts[o] !== 0 || ts[o + 1] !== 0 || ts[o + 2] !== 1) continue; // not a PES header
        if ((ts[o + 7] >> 6) < 2) continue; // carries no PTS
        const pts = ((ts[o + 9] >> 1) & 7) * 1073741824 + ts[o + 10] * 4194304 +
          (ts[o + 11] >> 1) * 32768 + ts[o + 12] * 128 + (ts[o + 13] >> 1);
        const sec = pts / 90000;
        return sec >= 0 && sec < 60 ? sec : null;
      }
    } catch (e) { /* fall through */ }
    return null;
  }

  // Codec names as mpv's !delay_open wants them, from the master's CODECS list.
  edlCodec(codecs, kind) {
    const c = codecs || "";
    if (kind === "video") return /avc1|h264/i.test(c) ? "h264" : /hvc1|hev1/i.test(c) ? "hevc" : "";
    return /mp4a/i.test(c) ? "aac" : "";
  }

  // A playlist is served either plain (#EXTM3U…) or base64(plaintext XOR pk).
  decryptPlaylist(body, pk) {
    const t = (body || "").trim();
    if (t.indexOf("#EXTM3U") === 0) return t;
    const raw = b64ToBytes(t);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw[i] ^ pk[i % pk.length];
    return utf8Decode(out);
  }

  async fetchPlaylist(u, pk) {
    const res = await this.client.get(u, this.cdnHeaders);
    if (res.statusCode !== 200 || !res.body) throw new Error("playlist HTTP " + res.statusCode);
    return this.decryptPlaylist(res.body, pk);
  }

  // The server ids ("hd1"/"hd2") the viewer has ticked.  HD-1 alone by
  // default, and if nothing valid is ticked.
  enabledServerIds() {
    let picked = null;
    try { picked = this.getPreference("reanime_servers"); } catch (e) { picked = null; }
    return picked && picked.length ? picked : ["hd1"];
  }

  // Rewrite every segment/URI line to an absolute URL, and ask the CDN for the
  // ".ts" form of each segment.
  //
  // Segments are disguised as static assets: the playlists address them with a
  // rotating fake extension — .png, .webp, .otf, .woff2, .ttf, .woff, .eot —
  // and for the image ones the CDN also wraps the payload in a matching fake
  // header (8-byte PNG / 12-byte RIFF-WEBP) and XOR-encrypts the rest with a
  // fixed 16-byte key, which the site's patched hls.js undoes in a custom
  // loader.  No ordinary player can do that.
  //
  // The disguise is chosen purely from the *requested* extension, though:
  // re-request the very same path as ".ts" and the CDN serves raw, unwrapped,
  // unencrypted MPEG-TS.  So normalise whatever extension the playlist used —
  // matching only the image ones is not enough, because roughly a fifth of the
  // segments carry a font extension, and ffmpeg's HLS allowed_extensions list
  // rejects .otf/.woff/.woff2/.ttf/.eot outright, which stalls playback into a
  // permanent buffer (see memory/hls-extension-picky).
  segmentUrl(uri, base) {
    const abs = this.absUrl(uri, base);
    const q = abs.indexOf("?");
    let path = q < 0 ? abs : abs.slice(0, q);
    const query = q < 0 ? "" : abs.slice(q);

    const slash = path.lastIndexOf("/");
    const file = path.slice(slash + 1);
    const dot = file.lastIndexOf(".");
    path = path.slice(0, slash + 1) + (dot > 0 ? file.slice(0, dot) : file) + ".ts";

    let out = path + query;
    return out.replace(/^(https?:\/\/)([^/]+)/i, (_, scheme, host) => scheme + segmentHost(host));
  }

  // The segments of a media playlist as {url, dur}, in order.
  //
  // The playlist also carries `#EXT-X-KEY:METHOD=AES-128,URI="key.bin"`, which
  // is deliberately ignored.  Segments requested as ".ts" arrive as plain
  // MPEG-TS (verified: sync byte 0x47 at every 188-byte boundary) — the key
  // belongs to the disguised .png/.webp form that the site's own player
  // decrypts, so honouring it would run a cipher over clear data.  An fMP4
  // playlist (EXT-X-MAP) cannot be expressed as an EDL, so it is refused.
  parseSegments(text, base) {
    if (text.indexOf("#EXT-X-MAP:") >= 0) return [];
    const segs = [];
    let dur = 0;
    text.split("\n").forEach((line) => {
      const t = line.trim();
      if (t.indexOf("#EXTINF:") === 0) {
        dur = parseFloat(t.slice(8)) || 0;
      } else if (t && t.charAt(0) !== "#") {
        segs.push({ url: this.segmentUrl(t, base), dur: dur });
        dur = 0;
      }
    });
    return segs;
  }

  // Fetches the master playlist and, if it references separate audio/video
  // renditions, the video playlist and each audio playlist — exactly once
  // each (skipping the audio rendition the "sub only"/"dub only" preference
  // rules out).  The video becomes one edl:// URL and every fetched audio
  // rendition another, handed to the player as external audio tracks with the
  // preferred one first.
  async buildVariants(masterUrl, pk, audioPref) {
    const masterBase = this.baseOf(masterUrl);
    const master = await this.fetchPlaylist(masterUrl, pk);

    // No variants → already a flat, muxed media playlist.
    if (master.indexOf("#EXT-X-STREAM-INF") < 0) {
      const flat = this.parseSegments(master, masterBase);
      if (flat.length === 0) return [];
      if (!(await this.rawSegmentServed(flat[0].url))) throw new Error("segments are not served as raw MPEG-TS");
      return [{ url: this.toEdl(flat, "video", "") }];
    }

    const parsed = this.parseMaster(master);
    const audios = parsed.audios, videoUri = parsed.videoUri, streamInf = parsed.streamInf;
    if (!videoUri) return [];

    const codecs = (streamInf.match(/CODECS="([^"]+)"/) || [])[1] || "";
    const vCodec = this.edlCodec(codecs, "video");
    const aCodec = this.edlCodec(codecs, "audio");

    // "Sub only"/"dub only" drop the other rendition before it is ever
    // fetched — three fewer requests (playlist, key, PTS probe) and a faster
    // start.  If that leaves nothing (the episode has no dub, say, and the
    // viewer asked for dub only), fetch every rendition instead of handing
    // back a silent video — the video itself carries no audio, HLS splits it
    // into these separate renditions.
    const wanted = this.pickAudios(audios, audioPref);

    // Each track is its own little chain — playlist, then its key, then the
    // first timestamp — and the chains do not depend on one another, so they run
    // side by side: the episode starts after the slowest chain, not after all of
    // them one by one (about 2.6 s of waiting for three tracks, measured).  A
    // failed audio track is just left out; a failed video track fails the lot.
    const jobs = [{ uri: videoUri, video: true }].concat(wanted.map((a) => ({ uri: a.uri, video: false, meta: a })));
    const done = await Promise.all(jobs.map(async (j) => {
      try {
        const u = this.absUrl(j.uri, masterBase);
        const base = this.baseOf(u);
        const text = await this.fetchPlaylist(u, pk);
        const segs = this.parseSegments(text, base);
        if (segs.length === 0) {
          if (j.video) throw new Error("empty video playlist");
          return null;
        }
        if (j.video && !(await this.rawSegmentServed(segs[0].url))) throw new Error("segments are not served as raw MPEG-TS");
        const codec = j.video ? vCodec : aCodec;
        // Only the lazy form needs it (see toEdl); one small ranged request.
        const pts = codec ? await this.firstPts(segs[0].url, await this.segmentKey(text, base)) : null;
        return { job: j, segs: segs, pts: pts };
      } catch (e) {
        if (j.video) throw e;
        return null;
      }
    }));
    const video = done[0];
    if (!video) return [];

    // Put the preferred audio first; the player can still switch to the rest.
    const wantDub = audioPref === "dub" || audioPref === "dub_sub";
    const tracks = done.slice(1).filter((t) => t).map((t) => ({
      segs: t.segs,
      pts: t.pts,
      label: t.job.meta.name || t.job.meta.lang || "오디오",
      dub: this.isDubTrack(t.job.meta),
    }));
    const ordered = tracks.filter((t) => t.dub === wantDub).concat(tracks.filter((t) => t.dub !== wantDub));

    return [{
      url: this.toEdl(video.segs, "video", vCodec, video.pts),
      audios: ordered.map((t) => ({ file: this.toEdl(t.segs, "audio", aCodec, t.pts), label: t.label })),
    }];
  }

  // English = "dub" here: reanime's only alternate audio rendition is the
  // English dub, everything else (invariably the Japanese original) is "sub".
  isDubTrack(a) {
    return /eng/i.test(a.lang) || /english|dub/i.test(a.name);
  }

  matchOne(str, rx) {
    const m = str.match(rx);
    return m ? m[1] : null;
  }

  // Build a regex for a (possibly quoted) object key → its string value.
  fieldRx(field) {
    const esc = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp('"?' + esc + '"?\\s*:\\s*"([^"]+)"');
  }

  // Mangayomi auto-selects a subtitle only on the first stream, matching
  // `subtitles.firstWhere(sub => sub.label == <app's default subtitle
  // language>, orElse: subtitles.first)` — so whatever is index 0 plays
  // automatically unless a label happens to equal the app's own language
  // setting exactly.  reanime's labels are descriptive ("English (Full
  // Subtitles [9volt])"), so that match essentially never hits and index 0
  // always wins.  Put the best full-English-dialogue track first.
  //
  // The site flags its own recommended track with `default:true`, and that
  // is usually the right call — but not always: anilist 21 ep15 flags
  // "Episode Name (Restyled By Simmsy)" as default, which is only the
  // title-card text, while a real "Full Subtitles (Restyled By Simmsy)" sits
  // right next to it unflagged. So `default:true` is trusted UNLESS it points
  // at something identifiably not full dialogue (signs-only, a title card),
  // in which case a label containing "full" wins instead, then any other
  // plain English track, then the AI-generated "Dubtitle" (timed to the dub,
  // lower quality but still full dialogue), then signs-only/title-card/other
  // languages last.  Verified against 14 episodes across 6 shows + a movie.
  parseSubtitles(html) {
    const block = this.matchOne(html, /subtitles:\[(.*?)\](?:,[a-zA-Z0-9_"])/);
    if (!block) return [];
    const objs = block.match(/\{[^}]*\}/g) || [];
    const subs = [];
    objs.forEach((o) => {
      const url = this.matchOne(o, /url:"([^"]+)"/);
      const lang = this.matchOne(o, /language:"([^"]+)"/);
      if (!url || !lang) return;
      subs.push({ file: url, label: lang, def: /default:true/.test(o) });
    });
    subs.sort((a, b) => {
      const ra = this.subtitleRank(a.label, a.def), rb = this.subtitleRank(b.label, b.def);
      if (ra !== rb) return ra - rb;
      return (b.def ? 1 : 0) - (a.def ? 1 : 0);
    });
    return subs.map((s) => ({ file: s.file, label: s.label }));
  }

  // Lower is more preferred — see parseSubtitles.
  subtitleRank(label, isDefault) {
    const l = (label || "").toLowerCase();
    const english = /^english\b/.test(l);
    const titleCardOrSignsOnly = /\bsigns?\b/.test(l) || /episode\s*name/.test(l);
    const aiDubtitle = /dubtitle/.test(l) || /\(ai\)/.test(l);
    if (english && /\bfull\b/.test(l)) return 0;
    if (english && isDefault && !titleCardOrSignsOnly) return 1;
    if (english && !titleCardOrSignsOnly && !aiDubtitle) return 2;
    if (english && aiDubtitle) return 3;
    return 4;
  }

  // ── Filters & preferences ──────────────────────────────────────────────────

  selectValues(arr) {
    const out = [{ type_name: "SelectOption", name: "전체", value: "" }];
    arr.forEach((x) => out.push({ type_name: "SelectOption", name: x.name, value: x.value }));
    return out;
  }

  getFilterList() {
    const genres = [
      "Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Horror",
      "Mahou Shoujo", "Mecha", "Music", "Mystery", "Psychological", "Romance",
      "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Suspense", "Thriller",
    ].map((g) => ({ type_name: "CheckBox", name: GENRE_KO[g] || g, value: g }));

    return [
      { type_name: "GroupFilter", name: "장르", state: genres },
      {
        type_name: "SelectFilter", name: "형식", state: 0,
        values: this.selectValues([
          { name: "TV", value: "TV" }, { name: "영화", value: "MOVIE" },
          { name: "ONA", value: "ONA" }, { name: "OVA", value: "OVA" },
          { name: "스페셜", value: "SPECIAL" }, { name: "단편 TV", value: "TV_SHORT" },
          { name: "뮤직", value: "MUSIC" },
        ]),
      },
      {
        type_name: "SelectFilter", name: "상태", state: 0,
        values: this.selectValues([
          { name: "방영 중", value: "Releasing" }, { name: "완결", value: "Finished" },
          { name: "방영 예정", value: "Not Yet Released" }, { name: "취소", value: "Cancelled" },
        ]),
      },
      {
        type_name: "SelectFilter", name: "분기", state: 0,
        values: this.selectValues([
          { name: "1분기 (겨울)", value: "WINTER" }, { name: "2분기 (봄)", value: "SPRING" },
          { name: "3분기 (여름)", value: "SUMMER" }, { name: "4분기 (가을)", value: "FALL" },
        ]),
      },
      {
        type_name: "SelectFilter", name: "연도", state: 0,
        values: this.selectValues(this.yearOptions()),
      },
    ];
  }

  yearOptions() {
    const current = new Date().getFullYear() + 1;
    const out = [];
    for (let y = current; y >= 1960; y--) out.push({ name: "" + y, value: "" + y });
    return out;
  }

  getSourcePreferences() {
    return [
      {
        key: "reanime_base_url",
        editTextPreference: {
          title: "사이트 주소 변경",
          summary: "사이트 도메인이 바뀌면 여기에서 변경합니다.",
          value: "https://reanime.cz",
          dialogTitle: "사이트 주소 변경",
          dialogMessage: "",
        },
      },
      {
        key: "reanime_title_lang",
        listPreference: {
          title: "제목 표기 언어",
          summary: "작품 제목을 표시할 기본 언어를 선택합니다.",
          valueIndex: 1,
          entries: ["로마자 (Romaji)", "영어 (English)", "원어 (Native)"],
          entryValues: ["romaji", "english", "native"],
        },
      },
      {
        key: "reanime_servers",
        multiSelectListPreference: {
          title: "스트리밍 서버 선택",
          summary: "기본은 HD-1입니다. HD-2는 같은 영상을 다른 경로로 받는 예비 서버이며 화질 차이는 없습니다. HD-1이 멈추거나 실패할 때 함께 선택하세요.",
          values: ["hd1"],
          entries: ["HD-1 (기본)", "HD-2"],
          entryValues: ["hd1", "hd2"],
        },
      },
      {
        key: "reanime_cdn_stream",
        checkBoxPreference: {
          title: "CDN에서 바로 재생 (빠른 시작)",
          summary: "영상 서버에서 바로 재생해 약 1초 만에 시작합니다(파일 생성은 약 25초). 아래의 재생목록 도우미(이 PC의 proxy/proxy.js 또는 배포한 워커)가 필요하며, 연결할 수 없으면 직접 파일을 사용합니다. 에피소드를 다운로드하려면 끄세요.",
          value: true,
        },
      },
      {
        key: "reanime_playlist_host",
        editTextPreference: {
          title: "재생목록 도우미 주소",
          summary: "proxy/proxy.js가 실행되는 주소(기본: 이 PC) 또는 배포한 워커의 https 주소입니다.",
          value: DEFAULT_PLAYLIST_HOST,
          dialogTitle: "재생목록 도우미 주소",
          dialogMessage: "ReAnime는 재생목록을 숨기고 있어 작은 도우미가 만든 사본을 플레이어에 전달합니다. 이 PC에서 \"node proxy/proxy.js\"를 실행하거나(기본 주소), proxy/worker.js를 Cloudflare Worker로 배포해 https 주소를 입력하세요(iOS는 필수). 도우미는 영상을 받지 않습니다.",
        },
      },
      {
        key: "reanime_prefetch",
        listPreference: {
          title: "다음 화 미리 준비",
          summary: "영상 파일은 처음 요청할 때 만드는 데 약 25초가 걸립니다. 에피소드를 열면 다음 화의 생성도 함께 요청합니다.",
          valueIndex: 1,
          entries: ["끄기", "다음 1화", "다음 2화"],
          entryValues: ["0", "1", "2"],
        },
      },
      {
        key: "reanime_audio_pref",
        listPreference: {
          title: "오디오 선택",
          summary: "재생 순서를 고릅니다. 둘 다 선택하면 첫 번째가 자동 재생되고 두 번째는 플레이어에서 바꿀 수 있습니다. '만'을 고르면 다른 음성은 받지 않아 더 빨리 시작합니다.",
          valueIndex: 0,
          entries: ["원어 우선 (더빙은 예비)", "더빙 우선 (원어는 예비)", "원어만", "더빙만"],
          entryValues: ["sub_dub", "dub_sub", "sub", "dub"],
        },
      },
      {
        key: "reanime_anissia_mode",
        checkBoxPreference: {
          title: "애니시아·Kairan·Csora 자막",
          summary: "애니시아와 Kairan·Csora를 동시에 찾아 먼저 찾은 자막을 사용합니다. 못 찾으면 애니시아 진단을 표시합니다.",
          value: true,
        },
      },
      {
        key: TC_PFX + "_jimaku",
        checkBoxPreference: {
          title: "Jimaku 자막",
          summary: "Jimaku에서 자막을 가져옵니다. 영어 자막을 번역하는 것보다 품질이 좋은 경우가 많습니다.",
          value: true,
        },
      },
      {
        key: "reanime_gemini_api_key",
        editTextPreference: {
          title: "Gemini API Key",
          summary: "Google AI Studio에서 발급한 Gemini API Key를 입력하세요.",
          value: "",
          dialogTitle: "Gemini API Key",
          dialogMessage: "Gemini API Key를 입력하세요.",
        },
      },
      {
        key: "reanime_sub_wait",
        listPreference: {
          title: "자막 기다리는 시간",
          summary: "영상을 열 때 자막 검색·번역을 기다리는 최대 시간입니다. 짧게 하면 영상이 빨리 열리고, 못 기다린 자막은 뒤에서 계속 진행되어 다시 열면 반영됩니다. (번역이 덜 끝났으면 일부만 한국어로 나옵니다)",
          valueIndex: 0,
          entries: ["빠르게 (영상 우선)", "보통", "충분히 (자막 우선, 느림)"],
          entryValues: ["fast", "normal", "full"],
        },
      },
      {
        key: "reanime_gemini_mode",
        checkBoxPreference: {
          title: "Gemini 한국어 번역",
          summary: "자막을 한국어로 번역합니다.",
          value: true,
        },
      },
      {
        key: TC_PFX + "_gemini_prefetch",
        checkBoxPreference: {
          title: "다음 화 미리 번역",
          summary: "다음 화를 미리 번역합니다.",
          value: true,
        },
      },
      {
        key: TC_PFX + "_sub_server",
        editTextPreference: {
          title: "자막 서버 주소",
          summary: "자막 저장할 서버 주소입니다.",
          value: "",
          dialogTitle: "자막 서버 주소",
          dialogMessage: "http:// 또는 https:// 로 시작하는 서버 주소를 입력하세요",
        },
      },
      {
        key: TC_PFX + "_sub_server_token",
        editTextPreference: {
          title: "자막 서버 토큰 (선택)",
          summary: "서버가 인증을 요구할 때만 입력합니다.",
          value: "",
          dialogTitle: "자막 서버 토큰",
          dialogMessage: "서버에 설정한 토큰을 입력하세요.",
        },
      },
      {
        key: TC_PFX + "_sub_server_save",
        checkBoxPreference: {
          title: "자막을 서버에 저장",
          summary: "번역한 자막을 서버에 저장하고, 서버에서 가져 옵니다.",
          value: true,
        },
      },
    ];
  }
}
