const mangayomiSources = [
  {
    name: "AniKoto (KR)",
    id: 1356478903,
    lang: "ko",
    baseUrl: "https://anikototv.to",
    iconUrl: "https://www.google.com/s2/favicons?sz=256&domain=https://anikototv.to",
    typeSource: "single",
    itemType: 1,
    version: "0.4.30-ko",
    pkgPath: "anime/src/ko/anikoto.js",
    isManga: false,
    isNsfw: false,
    hasCloudflare: false,
    isFullData: false,
    appMinVerReq: "0.5.0",
    sourceCodeUrl: "https://raw.githubusercontent.com/sosoies/2/main/src/ko/anikoto.min.js",
    dateFormat: "",
    dateFormatLocale: "",
    additionalParams: "",
    sourceCodeLanguage: 1,
    notes: "한국어 UI 번역 및 정리 버전",
  },
  {
    name: "Anichi (KR)",
    id: 878498227,
    lang: "ko",
    baseUrl: "https://anichi.to",
    iconUrl: "https://www.google.com/s2/favicons?sz=256&domain=https://anichi.to",
    typeSource: "single",
    itemType: 1,
    version: "0.1.2-ko",
    pkgPath: "anime/src/ko/anikoto.js",
    isManga: false,
    isNsfw: false,
    hasCloudflare: false,
    isFullData: false,
    appMinVerReq: "0.5.0",
    sourceCodeUrl: "https://raw.githubusercontent.com/sosoies/2/main/src/ko/anikoto.min.js",
    dateFormat: "",
    dateFormatLocale: "",
    additionalParams: "",
    sourceCodeLanguage: 1,
    notes: "한국어 UI 번역 및 정리 버전",
  },
  {
    name: "AnimeKai (KR)",
    id: 232158531,
    lang: "ko",
    baseUrl: "https://animekaitv.to",
    iconUrl: "https://www.google.com/s2/favicons?sz=256&domain=https://animekaitv.to",
    typeSource: "single",
    itemType: 1,
    version: "0.1.2-ko",
    pkgPath: "anime/src/ko/anikoto.js",
    isManga: false,
    isNsfw: false,
    hasCloudflare: false,
    isFullData: false,
    appMinVerReq: "0.5.0",
    sourceCodeUrl: "https://raw.githubusercontent.com/sosoies/2/main/src/ko/anikoto.min.js",
    dateFormat: "",
    dateFormatLocale: "",
    additionalParams: "",
    sourceCodeLanguage: 1,
    notes: "한국어 UI 번역 및 정리 버전",
  },
];

var DEFAULT_PROXY = "http://localhost:8765";

var MEGAPLAY_ENC_KEY = "i?LMTAx0Q6,:}50U";
var MEGAPLAY_ENC_IV = "W0;27ToaUpl_P%'c";
var MEGAPLAY_CDN_SECRET = "MpCdnT0k3n!9f2K#xQ7vL5mR8wN1pY4s";
var MEGAPLAY_TOKEN_TTL = 21600;

class DefaultExtension extends MProvider {
  constructor() {
    super();
    this.client = new Client();
  }

  get ua() {
    return "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36";
  }

  get headers() {
    return {
      "User-Agent": this.ua,
      "Referer": this.source.baseUrl + "/",
    };
  }

  async fetchDoc(path) {
    var url = path.startsWith("http") ? path : this.source.baseUrl + path;
    var res = await this.client.get(url, this.headers);
    return new Document(res.body || "");
  }

  parseList(doc) {
    var list = [];
    var items = doc.select("#list-items .item");
    if (items.length === 0) items = doc.select(".item");
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var nameEl = item.selectFirst(".name");
      if (!nameEl) continue;
      var href = nameEl.attr("href") || "";
      if (!href) {
        var pa = item.selectFirst(".ani a, .poster a");
        if (pa) href = pa.attr("href") || "";
      }
      if (!href) href = item.attr("href") || "";
      if (!href) continue;
      var link = href.startsWith("http") ? href : this.source.baseUrl + href;
      var name = (nameEl.text || nameEl.attr("data-jp") || "").trim();
      if (!name) continue;
      var img = item.selectFirst("img");
      var imageUrl = img ? (img.attr("src") || img.attr("data-src") || "") : "";
      list.push({ name: name, imageUrl: imageUrl, link: link });
    }
    return list;
  }

  hasNextPage(doc) {
    var pagi = doc.selectFirst(".pagination");
    if (!pagi) return false;
    var t = pagi.text || "";
    return t.indexOf("›") >= 0 || t.indexOf("»") >= 0;
  }

  get supportsLatest() {
    return true;
  }

  async getPopular(page) {
    var doc = await this.fetchDoc("/most-viewed?page=" + page);
    return { list: this.parseList(doc), hasNextPage: this.hasNextPage(doc) };
  }

  async getLatestUpdates(page) {
    var doc = await this.fetchDoc("/filter?sort=recently_updated&page=" + page);
    return { list: this.parseList(doc), hasNextPage: this.hasNextPage(doc) };
  }

  async search(query, page, filters) {
    try {
      var doc = await this.fetchDoc("/filter?keyword=" + encodeURIComponent(query) + "&page=" + page);
      return { list: this.parseList(doc), hasNextPage: this.hasNextPage(doc) };
    } catch (e) {
      return { list: [], hasNextPage: false };
    }
  }

  extractSlug(url) {
    var path = url.replace(/^https?:\/\/[^\/]+/, "");
    var m = path.match(/\/(?:watch|anime)\/([^\/\?#]+)/);
    return m ? m[1] : "";
  }

  statusCode(text) {
    var t = (text || "").toLowerCase();
    if (t.includes("finished") || t.includes("completed")) return 1;
    if (t.includes("not yet") || t.includes("upcoming")) return 4;
    if (t.includes("airing") || t.includes("ongoing") || t.includes("releasing")) return 0;
    return 5;
  }

  async getDetail(url) {
    var slug = this.extractSlug(url);
    if (!slug) throw new Error("URL에서 슬러그를 추출할 수 없습니다: " + url);

    var watchUrl = this.source.baseUrl + "/watch/" + slug;
    var res = await this.client.get(watchUrl, this.headers);
    var html = res.body || "";
    var doc = new Document(html);

    var name = "";
    var h1 = doc.selectFirst("h1");
    if (h1) name = h1.text.trim();
    if (!name) {
      var ogTitle = doc.selectFirst("meta[property='og:title']");
      if (ogTitle) {
        name = (ogTitle.attr("content") || "")
          .replace(/^Watch\s+/i, "")
          .replace(/\s+Episode.*$/i, "")
          .trim();
      }
    }

    var imageUrl = "";
    var imgs = doc.select("img");
    for (var i = 0; i < imgs.length; i++) {
      var src = imgs[i].attr("src") || "";
      if (src.indexOf("anipixcdn") >= 0 || src.indexOf("chiaki.site") >= 0) {
        imageUrl = src;
        break;
      }
    }
    if (!imageUrl) {
      var ogImg = doc.selectFirst("meta[property='og:image']");
      if (ogImg) imageUrl = ogImg.attr("content") || "";
    }

    var description = "";
    var synEl = doc.selectFirst(".synopsis, .synopsis-full, .series-blurb__full");
    if (synEl) description = synEl.text.trim();
    if (!description) {
      var descMeta = doc.selectFirst("meta[name='description']");
      if (descMeta) description = descMeta.attr("content") || "";
    }

    var genre = [];
    var status = 5;
    var author = "";
    var metaSpans = doc.select(".info span");
    for (var i = 0; i < metaSpans.length; i++) {
      var t = (metaSpans[i].text || "").trim();
      if (!t) continue;
      if (status === 5) {
        var code = this.statusCode(t);
        if (code !== 5) status = code;
      }
      if (t.indexOf(",") >= 0 && genre.length === 0) {
        var gParts = t.split(",");
        var cleaned = [];
        for (var p = 0; p < gParts.length; p++) {
          var g = gParts[p].trim();
          if (g && g.length > 1 && g.length < 40) cleaned.push(g);
        }
        if (cleaned.length > 1) genre = cleaned;
      }
    }

    var metaRows = doc.select(".media-meta-grid .meta-row");
    for (var r = 0; r < metaRows.length; r++) {
      var labelEl = metaRows[r].selectFirst(".meta-label");
      var valueEl = metaRows[r].selectFirst(".meta-value");
      if (!labelEl || !valueEl) continue;
      var label = (labelEl.text || "").replace(":", "").trim().toLowerCase();
      var value = (valueEl.text || "").trim();
      if (label === "status") status = this.statusCode(value);
      if (label === "studios") author = value;
      if (label === "genre" && value) {
        genre = value.split(",").map(function (part) { return part.trim(); }).filter(Boolean);
      }
    }

    var animeId = "";
    var watchMain = doc.selectFirst("#watch-main");
    if (watchMain) animeId = watchMain.attr("data-id") || "";
    if (!animeId) {
      var idMatch = html.match(/id="watch-main"[^>]*data-id="(\d+)"/);
      if (!idMatch) idMatch = html.match(/data-id="(\d+)"[^>]*id="watch-main"/);
      if (idMatch) animeId = idMatch[1];
    }

    var chapters = [];
    if (animeId) {
      var epRes;
      try {
        epRes = await this.client.get(
          this.source.baseUrl + "/ajax/episode/list/" + animeId + "?vrf=",
          {
            "User-Agent": this.ua,
            "Referer": watchUrl + "/",
            "X-Requested-With": "XMLHttpRequest",
            "Accept": "application/json, text/javascript, */*; q=0.01",
          }
        );
      } catch (e) {}

      if (epRes && epRes.body) {
        var epData;
        try { epData = JSON.parse(epRes.body); } catch (e) {}

        if (epData && epData.status === 200 && epData.result) {
          var epDoc = new Document(epData.result);
          var epEls = epDoc.select("a[data-num][data-mal][data-timestamp]");
          var animeMALId = epEls.length > 0 ? (epEls[0].attr("data-mal") || "") : "";

          var showThumbs = false;
          try { showThumbs = new SharedPreferences().get("anikoto_pref_ep_thumbnails"); } catch (e) {}
          var thumbMap = {};
          if (showThumbs && animeMALId) {
            try {
              var azRes = await this.client.get(
                "https://api.ani.zip/mappings?mal_id=" + animeMALId,
                { "User-Agent": this.ua, "Accept": "application/json" }
              );
              if (azRes.statusCode === 200 && azRes.body) {
                var azJson = JSON.parse(azRes.body);
                if (azJson.episodes) {
                  var epKeys = Object.keys(azJson.episodes);
                  for (var ek = 0; ek < epKeys.length; ek++) {
                    var epImg = azJson.episodes[epKeys[ek]].image;
                    if (epImg) thumbMap[epKeys[ek]] = epImg;
                  }
                }
              }
            } catch (e) {}
          }

          var seenEpNums = {};
          for (var j = 0; j < epEls.length; j++) {
            var ep = epEls[j];
            var epNum = ep.attr("data-num") || "";
            var malId = ep.attr("data-mal") || "";
            var timestamp = ep.attr("data-timestamp") || "";
            var ids = ep.attr("data-ids") || "";
            if (!epNum || !malId || !timestamp) continue;
            if (seenEpNums[epNum]) continue;
            seenEpNums[epNum] = true;

            var rawText = (ep.text || "").trim().replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ");
            var titlePart = rawText.replace(new RegExp("^" + epNum + "\\s*"), "").trim();
            var label = epNum + "화";
            if (titlePart) label += ": " + titlePart;

            var hasSub = ep.attr("data-sub") === "1";
            var hasDub = ep.attr("data-dub") === "1";
            var badge = hasSub && hasDub ? "자막 · 더빙" : hasSub ? "자막" : hasDub ? "더빙" : "";

            chapters.push({
              name: label,
              url: slug + "||" + epNum + "||" + malId + "||" + timestamp + "||" + ids,
              thumbnailUrl: thumbMap[epNum] || "",
              scanlator: badge,
            });
          }
          chapters.reverse();
        }
      }
    }

    return {
      name: name,
      imageUrl: imageUrl,
      description: description,
      author: author,
      genre: genre,
      status: status,
      link: this.source.baseUrl + "/watch/" + slug,
      chapters: chapters,
    };
  }

  _b64dec(s) {
    var t = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    s = s.replace(/[^A-Za-z0-9+/]/g, "");
    var out = "", i = 0;
    while (i < s.length) {
      var a = t.indexOf(s[i++]), b = t.indexOf(s[i++]);
      var c = t.indexOf(s[i++]), d = t.indexOf(s[i++]);
      if (a < 0 || b < 0) break;
      out += String.fromCharCode((a << 2) | (b >> 4));
      if (c >= 0) out += String.fromCharCode(((b & 15) << 4) | (c >> 2));
      if (d >= 0) out += String.fromCharCode(((c & 3) << 6) | d);
    }
    return out;
  }

  _bytesOf(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
    return out;
  }

  _sha256(bytes) {
    var K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
      0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
      0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
      0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
      0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
      0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
      0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
      0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
      0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    var H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    var msg = bytes.slice();
    var bitLen = msg.length * 8;
    msg.push(0x80);
    while (msg.length % 64 !== 56) msg.push(0);
    msg.push(0, 0, 0, 0);
    msg.push((bitLen >>> 24) & 0xff, (bitLen >>> 16) & 0xff, (bitLen >>> 8) & 0xff, bitLen & 0xff);

    var rotr = function (x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; };
    var w = new Array(64);
    for (var off = 0; off < msg.length; off += 64) {
      for (var t = 0; t < 16; t++) {
        w[t] = ((msg[off + t * 4] << 24) | (msg[off + t * 4 + 1] << 16) |
                (msg[off + t * 4 + 2] << 8) | msg[off + t * 4 + 3]) >>> 0;
      }
      for (t = 16; t < 64; t++) {
        var s0 = (rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3)) >>> 0;
        var s1 = (rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10)) >>> 0;
        w[t] = (((w[t - 16] + s0) >>> 0) + ((w[t - 7] + s1) >>> 0)) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3];
      var e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        var ch = ((e & f) ^ (~e & g)) >>> 0;
        var temp1 = (((((h + S1) >>> 0) + ch) >>> 0) + ((K[t] + w[t]) >>> 0)) >>> 0;
        var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e;
        e = (d + temp1) >>> 0;
        d = c; c = b; b = a;
        a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = [];
    for (var i = 0; i < 8; i++) {
      out.push((H[i] >>> 24) & 0xff, (H[i] >>> 16) & 0xff, (H[i] >>> 8) & 0xff, H[i] & 0xff);
    }
    return out;
  }

  _hmacSha256(keyStr, msgStr) {
    var key = this._bytesOf(keyStr);
    if (key.length > 64) key = this._sha256(key);
    while (key.length < 64) key.push(0);
    var ipad = [], opad = [];
    for (var i = 0; i < 64; i++) { ipad.push(key[i] ^ 0x36); opad.push(key[i] ^ 0x5c); }
    var inner = this._sha256(ipad.concat(this._bytesOf(msgStr)));
    return this._sha256(opad.concat(inner));
  }

  _aesTables() {
    if (this._aesT) return this._aesT;
    var sbox = new Array(256);
    var inv = new Array(256);
    var p = 1, q = 1;
    do {
      p = (p ^ (p << 1) ^ (p & 0x80 ? 0x1b : 0)) & 0xff;
      q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xff;
      if (q & 0x80) q ^= 0x09;
      var x = (q ^ ((q << 1) | (q >>> 7)) ^ ((q << 2) | (q >>> 6)) ^
        ((q << 3) | (q >>> 5)) ^ ((q << 4) | (q >>> 4))) & 0xff;
      sbox[p] = x ^ 0x63;
    } while (p !== 1);
    sbox[0] = 0x63;
    for (var i = 0; i < 256; i++) inv[sbox[i]] = i;
    this._aesT = { sbox: sbox, inv: inv };
    return this._aesT;
  }

  _gmul(a, b) {
    var r = 0;
    for (var i = 0; i < 8; i++) {
      if (b & 1) r ^= a;
      var hi = a & 0x80;
      a = (a << 1) & 0xff;
      if (hi) a ^= 0x1b;
      b >>= 1;
    }
    return r & 0xff;
  }

  _expandKey(key) {
    var T = this._aesTables();
    var rcon = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];
    var nk = key.length / 4;
    var rounds = nk + 6;
    var w = [];
    for (var i = 0; i < nk; i++) {
      w.push([key[4 * i], key[4 * i + 1], key[4 * i + 2], key[4 * i + 3]]);
    }
    for (i = nk; i < 4 * (rounds + 1); i++) {
      var t = w[i - 1].slice();
      if (i % nk === 0) {
        t.push(t.shift());
        t = t.map(function (b) { return T.sbox[b]; });
        t[0] ^= rcon[i / nk - 1];
      } else if (nk > 6 && i % nk === 4) {
        t = t.map(function (b) { return T.sbox[b]; });
      }
      var prev = w[i - nk];
      w.push(t.map(function (b, j) { return b ^ prev[j]; }));
    }
    return { w: w, rounds: rounds };
  }

  _invShiftRows(s) {
    for (var r = 1; r < 4; r++) {
      var row = [s[r], s[4 + r], s[8 + r], s[12 + r]];
      for (var c = 0; c < 4; c++) s[c * 4 + r] = row[(c - r + 4) % 4];
    }
  }

  _invMixColumns(s) {
    for (var c = 0; c < 4; c++) {
      var a0 = s[c * 4], a1 = s[c * 4 + 1], a2 = s[c * 4 + 2], a3 = s[c * 4 + 3];
      s[c * 4] = this._gmul(a0, 14) ^ this._gmul(a1, 11) ^ this._gmul(a2, 13) ^ this._gmul(a3, 9);
      s[c * 4 + 1] = this._gmul(a0, 9) ^ this._gmul(a1, 14) ^ this._gmul(a2, 11) ^ this._gmul(a3, 13);
      s[c * 4 + 2] = this._gmul(a0, 13) ^ this._gmul(a1, 9) ^ this._gmul(a2, 14) ^ this._gmul(a3, 11);
      s[c * 4 + 3] = this._gmul(a0, 11) ^ this._gmul(a1, 13) ^ this._gmul(a2, 9) ^ this._gmul(a3, 14);
    }
  }

  _decryptBlock(block, sched) {
    var T = this._aesTables();
    var w = sched.w;
    var s = block.slice();
    var addRound = function (round) {
      for (var c = 0; c < 4; c++) {
        for (var r = 0; r < 4; r++) s[c * 4 + r] ^= w[round * 4 + c][r];
      }
    };
    addRound(sched.rounds);
    for (var round = sched.rounds - 1; round >= 1; round--) {
      this._invShiftRows(s);
      for (var i = 0; i < 16; i++) s[i] = T.inv[s[i]];
      addRound(round);
      this._invMixColumns(s);
    }
    this._invShiftRows(s);
    for (var j = 0; j < 16; j++) s[j] = T.inv[s[j]];
    addRound(0);
    return s;
  }

  _aesCbcDecrypt(cipher, key, iv) {
    var sched = this._expandKey(key);
    var out = [];
    var prev = iv.slice();
    for (var off = 0; off + 16 <= cipher.length; off += 16) {
      var block = cipher.slice(off, off + 16);
      var plain = this._decryptBlock(block, sched);
      for (var i = 0; i < 16; i++) out.push(plain[i] ^ prev[i]);
      prev = block;
    }
    var pad = out[out.length - 1];
    if (pad >= 1 && pad <= 16 && out.length >= pad) {
      var ok = true;
      for (var k = out.length - pad; k < out.length; k++) if (out[k] !== pad) ok = false;
      if (ok) out = out.slice(0, out.length - pad);
    }
    return out;
  }

  _b64urlEncode(bytes) {
    var t = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    var out = "", i = 0, n = bytes.length;
    while (i < n) {
      var a = bytes[i++];
      out += t[a >> 2];
      if (i === n) { out += t[(a & 3) << 4]; break; }
      var b = bytes[i++];
      out += t[((a & 3) << 4) | (b >> 4)];
      if (i === n) { out += t[(b & 15) << 2]; break; }
      var c = bytes[i++];
      out += t[((b & 15) << 2) | (c >> 6)];
      out += t[c & 63];
    }
    return out;
  }

  _b64urlDecodeBytes(str) {
    return this._bytesOf(this._b64dec(String(str).replace(/-/g, "+").replace(/_/g, "/")));
  }

  _decodeEncSources(enc) {
    try {
      var key = this._bytesOf(MEGAPLAY_ENC_KEY);
      while (key.length < 32) key.push(0);
      var iv = this._bytesOf(MEGAPLAY_ENC_IV);
      while (iv.length < 16) iv.push(0);
      var plain = this._aesCbcDecrypt(this._b64urlDecodeBytes(enc), key.slice(0, 32), iv.slice(0, 16));
      var text = "";
      for (var i = 0; i < plain.length; i++) text += String.fromCharCode(plain[i]);
      var data = JSON.parse(text);
      if (typeof data === "string") return data;
      if (data && data.file) return data.file;
      if (Array.isArray(data) && data.length) return data[0].file || data[0].url || "";
      if (data && data.sources) {
        if (typeof data.sources === "string") return data.sources;
        if (data.sources.file) return data.sources.file;
        if (Array.isArray(data.sources) && data.sources.length) return data.sources[0].file || "";
      }
    } catch (e) {}
    return "";
  }

  _signCdnUrl(url) {
    if (!url || /[?&]token=/.test(url)) return url;
    var m = String(url).match(/\/([a-f0-9]{32})\/([a-f0-9]{32})\//i);
    if (!m) return url;
    var path = m[1].toLowerCase() + "/" + m[2].toLowerCase();
    var msg = (Math.floor(Date.now() / 1000) + MEGAPLAY_TOKEN_TTL) + "|" + path;
    var token = this._b64urlEncode(this._bytesOf(msg)) + "." +
                this._b64urlEncode(this._hmacSha256(MEGAPLAY_CDN_SECRET, msg));
    return url + (url.indexOf("?") >= 0 ? "&" : "?") + "token=" + token;
  }

  proxyBase() {
    var on = false;
    try { on = new SharedPreferences().get("anikoto_pref_proxy_enabled"); } catch (e) {}
    if (on !== true) return "";
    var raw = "";
    try { raw = String(new SharedPreferences().get("anikoto_pref_proxy_url") || "").trim(); } catch (e) {}
    if (!raw) raw = DEFAULT_PROXY;
    if (!/^https?:\/\/[^/\s]+/.test(raw)) return "";
    return raw.replace(/\/+$/, "");
  }

  _applyDownloadAlias(streams) {
    var good = function (st) {
      var ref = st.headers && st.headers.Referer ? String(st.headers.Referer) : "";
      return /vidplay/i.test(String(st.quality || "")) || ref.indexOf("vidtube") >= 0;
    };
    var any = false;
    for (var i = 0; i < streams.length; i++) if (good(streams[i])) { any = true; break; }
    for (var j = 0; j < streams.length; j++) {
      var u = streams[j].originalUrl;
      if (!u || (any && !good(streams[j]))) continue;
      if (/\.(m3u8|m3u)$/i.test(u)) continue;
      streams[j].originalUrl = u + (u.indexOf("?") >= 0 ? "&" : "?") + "x=.m3u8";
    }
    return streams;
  }

  _emitStreams(streams, playlists, m3u8, audioLabel, hdrs, subtitles, proxyReferer) {
    var proxy = playlists.wrapped ? this.proxyBase() : "";
    for (var p = 0; proxy && p < playlists.length; p++) {
      var pl = playlists[p];
      var proxyUrl = proxy + "/m3u8?url=" + encodeURIComponent(pl.url) +
                     "&referer=" + encodeURIComponent(proxyReferer);
      streams.push({
        url: proxyUrl,
        originalUrl: proxyUrl,
        quality: (pl.label ? pl.label + " - " : "") + audioLabel + " ⟨고정됨⟩",
        headers: { "User-Agent": this.ua },
        subtitles: subtitles,
      });
    }
    for (var v = 0; v < playlists.length; v++) {
      streams.push({
        url: playlists[v].url,
        originalUrl: playlists[v].originalUrl || m3u8,
        quality: (playlists[v].label ? playlists[v].label + " - " : "") + audioLabel,
        headers: hdrs,
        subtitles: subtitles,
      });
    }
  }

  _markWrapped(list) {
    list.wrapped = true;
    return list;
  }

  _isWrappedCdnUrl(url) {
    var hosts = ["nekostream.site", "norami.top", "kotocdn.site", "ibyteimg.com", "byteimg.com", "ipstatp.com"];
    for (var i = 0; i < hosts.length; i++) {
      if ((url || "").indexOf(hosts[i]) >= 0) return true;
    }
    return false;
  }

  _vttTsToSrt(ts) {
    var dotIdx = ts.lastIndexOf(".");
    var ms = ts.substring(dotIdx + 1);
    var parts = ts.substring(0, dotIdx).split(":");
    while (parts.length < 3) parts.unshift("00");
    return parts.join(":") + "," + ms;
  }

  _vttToSrt(vtt) {
    var lines = vtt.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    var srt = "", cueNum = 1, i = 0;
    while (i < lines.length && lines[i].trim() !== "") i++;
    while (i < lines.length) {
      while (i < lines.length && lines[i].trim() === "") i++;
      if (i >= lines.length) break;
      var line = lines[i];
      if (/^(NOTE|STYLE|REGION)\b/.test(line)) {
        while (i < lines.length && lines[i].trim() !== "") i++;
        continue;
      }
      if (line.indexOf("-->") < 0) { i++; if (i >= lines.length) break; line = lines[i]; }
      if (line.indexOf("-->") < 0) { i++; continue; }
      var m = line.match(/([\d:]+\.\d{3})\s*-->\s*([\d:]+\.\d{3})/);
      if (!m) { i++; continue; }
      var start = this._vttTsToSrt(m[1]), end = this._vttTsToSrt(m[2]);
      i++;
      var textLines = [];
      while (i < lines.length && lines[i].trim() !== "") {
        textLines.push(lines[i].replace(/<[\d:]+\.\d{3}>/g, ""));
        i++;
      }
      if (textLines.length > 0) {
        srt += cueNum + "\n" + start + " --> " + end + "\n" + textLines.join("\n") + "\n\n";
        cueNum++;
      }
    }
    return srt || vtt;
  }

  async _inlineSubtitles(tracks, referer) {
    if (!Array.isArray(tracks)) return [];
    var subtitles = [];
    for (var t = 0; t < tracks.length; t++) {
      var track = tracks[t];
      if (!track || !track.file || track.kind === "thumbnails") continue;
      try {
        var res = await this.client.get(track.file, { "User-Agent": this.ua, "Referer": referer });
        var body = (res.body || "").replace(/^\s+/, "");
        if (body.indexOf("WEBVTT") !== 0) continue;
        subtitles.push({ file: this._vttToSrt(body), label: track.label || "알 수 없음" });
      } catch (e) {}
    }
    return subtitles;
  }

  async _trackSubtitles(tracks, referer) {
    if (this._trackSubs && this._trackSubs.length) return this._trackSubs;
    var subtitles = await this._inlineSubtitles(tracks, referer);
    if (subtitles.length) this._trackSubs = subtitles;
    return subtitles;
  }

  async _resolveStreams(linkId, audioLabel, isExtra) {
    var embedUrl = "";
    try {
      var serverRes = await this.client.get(
        this.source.baseUrl + "/ajax/server?get=" + encodeURIComponent(linkId),
        { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/", "X-Requested-With": "XMLHttpRequest", "Accept": "application/json, text/javascript, */*; q=0.01" }
      );
      var serverData;
      try { serverData = JSON.parse(serverRes.body); } catch (e) { return []; }
      if (!serverData || !serverData.result) return [];
      if (typeof serverData.result === "string") embedUrl = serverData.result;
      else if (serverData.result.url) embedUrl = serverData.result.url;
      else if (serverData.result.link) embedUrl = serverData.result.link;
    } catch (e) { return []; }
    if (!embedUrl) return [];

    var gsM = embedUrl.match(/\/stream\/s-\d+\/(\d+)\/(sub|dub)/);
    if (gsM) {
      return await this._extractGetSourcesStreams(embedUrl, gsM[1], audioLabel, isExtra);
    }
    if (embedUrl.indexOf("vidtube.site/stream/") >= 0) {
      return await this._extractVidtubeStreams(embedUrl, audioLabel, isExtra);
    }
    if (embedUrl.includes(".m3u8") || embedUrl.includes(".mp4")) {
      return [{ url: embedUrl, originalUrl: embedUrl, quality: audioLabel, headers: { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/" }, subtitles: [] }];
    }
    var hi = embedUrl.indexOf("#");
    if (hi >= 0) {
      var dec = this._b64dec(embedUrl.substring(hi + 1));
      if (dec && (dec.includes(".m3u8") || dec.includes(".mp4"))) {
        var om = embedUrl.match(/^(https?:\/\/[^/]+)/);
        return [{ url: dec, originalUrl: dec, quality: audioLabel, headers: { "User-Agent": this.ua, "Referer": om ? om[1] + "/" : this.source.baseUrl + "/" }, subtitles: [] }];
      }
    }
    return [];
  }

  async _extractGetSourcesStreams(embedUrl, streamId, audioLabel, isExtra) {
    var streams = [];
    try {
      var hostM = embedUrl.match(/^(https?:\/\/[^/]+)/);
      if (!hostM) return streams;
      var apiHost = hostM[1];

      var getSrcId = streamId;
      try {
        var pageRes = await this.client.get(embedUrl, { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/" });
        var pageBody = pageRes.body || "";
        var pageIdM = pageBody.match(/data-id="(\d+)"/) || pageBody.match(/<title>File (\d+)/i);
        if (pageIdM) getSrcId = pageIdM[1];
      } catch (e) {}

      var srcRes = await this.client.get(
        apiHost + "/stream/getSources?id=" + getSrcId,
        { "User-Agent": this.ua, "Referer": apiHost + "/", "X-Requested-With": "XMLHttpRequest", "Accept": "application/json" }
      );
      var srcData;
      try { srcData = JSON.parse(srcRes.body); } catch (e) { return streams; }
      var m3u8 = "";
      if (srcData.sources) {
        if (typeof srcData.sources === "string") m3u8 = srcData.sources;
        else if (srcData.sources.file) m3u8 = srcData.sources.file;
        else if (Array.isArray(srcData.sources) && srcData.sources.length) m3u8 = srcData.sources[0].file || srcData.sources[0].url || "";
      }
      if (!m3u8 && srcData.enc) m3u8 = this._decodeEncSources(srcData.enc);
      if (!m3u8) return streams;
      if (this._alreadyResolved(m3u8)) return streams;
      m3u8 = this._signCdnUrl(m3u8);
      var hdrs = { "User-Agent": this.ua, "Referer": apiHost + "/" };
      var subtitles = await this._trackSubtitles(srcData.tracks, apiHost + "/");
      var variants = await this._resolveHlsVariants(m3u8, hdrs, isExtra);
      if (variants === null) return streams;
      var playlists = variants;
      if (!playlists.length) {
        playlists = [{ url: m3u8, label: "" }];
        playlists.wrapped = variants.wrapped;
      }
      this._emitStreams(streams, playlists, m3u8, audioLabel, hdrs, subtitles, apiHost + "/");
    } catch (e) {}
    return streams;
  }

  async _extractVidtubeStreams(embedUrl, audioLabel, isExtra) {
    var streams = [];
    try {
      var res = await this.client.get(embedUrl, { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/" });
      var html = res.body || "";
      var idM = html.match(/getSourcesNew\?id=(\d+)/) || html.match(/<title>File (\d+)/i);
      if (!idM) return streams;
      var fileId = idM[1];
      var typeM = embedUrl.match(/\/(sub|dub)(?:[?#]|$)/);
      var type = typeM ? typeM[1] : "sub";

      var srcRes = await this.client.get(
        "https://vidtube.site/stream/getSourcesNew?id=" + fileId + "&type=" + type,
        { "User-Agent": this.ua, "Referer": "https://vidtube.site/", "X-Requested-With": "XMLHttpRequest", "Accept": "application/json, text/javascript, */*; q=0.01" }
      );
      var srcData;
      try { srcData = JSON.parse(srcRes.body); } catch (e) { return streams; }

      var m3u8 = "";
      if (srcData.sources) {
        if (typeof srcData.sources === "string") m3u8 = srcData.sources;
        else if (srcData.sources.file) m3u8 = srcData.sources.file;
        else if (Array.isArray(srcData.sources) && srcData.sources.length) m3u8 = srcData.sources[0].file || srcData.sources[0].url || "";
      }
      if (!m3u8 && srcData.enc) m3u8 = this._decodeEncSources(srcData.enc);
      if (!m3u8) return streams;
      if (this._alreadyResolved(m3u8)) return streams;
      m3u8 = this._signCdnUrl(m3u8);
      var subtitles = await this._trackSubtitles(srcData.tracks, "https://vidtube.site/");
      var hdrs = { "User-Agent": this.ua, "Referer": "https://vidtube.site/" };
      var variants = await this._resolveHlsVariants(m3u8, hdrs, isExtra);
      if (variants === null) return streams;
      var playlists = variants;
      if (!playlists.length) {
        playlists = [{ url: m3u8, label: "" }];
        playlists.wrapped = variants.wrapped;
      }
      this._emitStreams(streams, playlists, m3u8, audioLabel, hdrs, subtitles, "https://vidtube.site/");
    } catch (e) {}
    return streams;
  }

  get AD_SEGMENT_HOSTS() {
    return ["ibyteimg.com", "byteimg.com", "doubleclick.net", "googlesyndication.com"];
  }

  _isAdHost(domain) {
    var adHosts = this.AD_SEGMENT_HOSTS;
    for (var i = 0; i < adHosts.length; i++) if (domain === adHosts[i]) return true;
    return false;
  }

  _rootDomain(host) {
    var parts = (host || "").toLowerCase().split(".");
    return parts.length >= 2 ? parts.slice(-2).join(".") : (host || "").toLowerCase();
  }

  _playlistIsPoisoned(body, playlistUrl) {
    var hostM = (playlistUrl || "").match(/^https?:\/\/([^/]+)/);
    if (!hostM) return false;
    var ownRoot = this._rootDomain(hostM[1]);
    var lines = String(body).split("\n");
    var segs = [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line.indexOf("#EXTINF:") !== 0) continue;
      var dur = parseFloat(line.slice(8)) || 0;
      var uri = "";
      for (var j = i + 1; j < lines.length; j++) {
        var cand = lines[j].trim();
        if (!cand || cand.charAt(0) === "#") continue;
        uri = cand;
        break;
      }
      if (!uri) continue;
      var dom = ownRoot;
      if (uri.indexOf("http") === 0) {
        var segHostM = uri.match(/^https?:\/\/([^/]+)/);
        if (segHostM) dom = this._rootDomain(segHostM[1]);
      }
      segs.push({ dur: dur, dom: dom });
    }
    if (segs.length === 0) return false;

    var byDom = {};
    for (var k = 0; k < segs.length; k++) {
      if (!byDom[segs[k].dom]) byDom[segs[k].dom] = 0;
      byDom[segs[k].dom] += segs[k].dur;
    }
    var contentDom = null;
    if (byDom[ownRoot]) {
      contentDom = ownRoot;
    } else if (!this._isAdHost(segs[0].dom)) {
      contentDom = segs[0].dom;
    } else {
      var best = -1;
      for (var d in byDom) {
        if (!this._isAdHost(d) && byDom[d] > best) { best = byDom[d]; contentDom = d; }
      }
    }
    if (contentDom === null) return true;

    var realSec = 0, foreignSec = 0;
    for (var k2 = 0; k2 < segs.length; k2++) {
      var foreign = segs[k2].dom !== contentDom || this._isAdHost(segs[k2].dom);
      if (foreign) foreignSec += segs[k2].dur; else realSec += segs[k2].dur;
    }

    var total = realSec + foreignSec;
    if (total <= 0) return false;
    if (realSec >= 300) return false;
    return (foreignSec / total) > 0.5;
  }

  _playlistNeedsFix(body, url, checkPoison) {
    return !!(checkPoison && this._playlistIsPoisoned(body, url));
  }

  async _preparePlaylists(variants, headers, isExtra) {
    var out = [];
    var anyFix = false;
    for (var i = 0; i < variants.length; i++) {
      var body = "";
      try { body = (await this.client.get(variants[i].url, headers)).body || ""; } catch (e) {}
      if (body.indexOf("#EXTM3U") < 0) { out.push(variants[i]); continue; }
      if (this._playlistNeedsFix(body, variants[i].url, i === 0 && !isExtra)) anyFix = true;
      out.push(variants[i]);
    }
    if (anyFix) this._markWrapped(out);
    return out;
  }

  async _resolveHlsVariants(masterUrl, headers, isExtra) {
    var isNeko = this._isWrappedCdnUrl(masterUrl);
    try {
      var res = await this.client.get(masterUrl, headers);
      var body = res.body || "";
      if (body.indexOf("#EXTM3U") < 0) return null;
      if (body.indexOf("#EXT-X-STREAM-INF") < 0) {
        if (isNeko) {
          return this._markWrapped([{ url: masterUrl, label: "자동" }]);
        }
        return this._playlistNeedsFix(body, masterUrl, !isExtra) ? this._markWrapped([]) : [];
      }
      var lastSlash = masterUrl.lastIndexOf("/");
      var baseDir = lastSlash > 0 ? masterUrl.substring(0, lastSlash + 1) : masterUrl;
      var lines = body.split("\n");
      var variants = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (line.indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
        var resM = line.match(/RESOLUTION=\d+x(\d+)/);
        var bwM  = line.match(/BANDWIDTH=(\d+)/);
        var label = resM ? resM[1] + "p" : (bwM ? Math.round(parseInt(bwM[1]) / 1000) + "kbps" : "자동");
        for (var j = i + 1; j < lines.length; j++) {
          var u = lines[j].trim();
          if (!u || u.charAt(0) === "#") continue;
          variants.push({ url: u.indexOf("http") === 0 ? u : baseDir + u, label: label });
          break;
        }
      }
      variants.sort(function(a, b) { return (parseInt(b.label) || 0) - (parseInt(a.label) || 0); });

      if (isNeko) {
        return this._markWrapped(variants);
      }

      return await this._preparePlaylists(variants, headers, isExtra);
    } catch (e) {}
    return null;
  }

  async _fetchEpMeta(slug, epNum) {
    try {
      var res = await this.client.get(this.source.baseUrl + "/watch/" + slug, this.headers);
      var html = res.body || "";
      var doc = new Document(html);
      var animeId = "";
      var watchMain = doc.selectFirst("#watch-main");
      if (watchMain) animeId = watchMain.attr("data-id") || "";
      if (!animeId) {
        var m = html.match(/data-id="(\d+)"/);
        if (m) animeId = m[1];
      }
      if (!animeId) return null;

      var epRes = await this.client.get(
        this.source.baseUrl + "/ajax/episode/list/" + animeId + "?vrf=",
        { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/watch/" + slug + "/", "X-Requested-With": "XMLHttpRequest", "Accept": "application/json, text/javascript, */*; q=0.01" }
      );
      var epData;
      try { epData = JSON.parse(epRes.body); } catch (e) { return null; }
      if (!epData || !epData.result) return null;

      var epDoc = new Document(epData.result);
      var epEls = epDoc.select("a[data-num]");
      for (var i = 0; i < epEls.length; i++) {
        if (epEls[i].attr("data-num") === epNum) {
          return {
            malId: epEls[i].attr("data-mal") || "",
            timestamp: epEls[i].attr("data-timestamp") || "",
            ids: epEls[i].attr("data-ids") || "",
          };
        }
      }
    } catch (e) {}
    return null;
  }

  get ENOUGH_HOSTS() { return 2; }
  get ENOUGH_RESOLUTIONS() { return 2; }
  get MAX_RESOLVED_PER_TYPE() { return 3; }
  get MAX_SERVERS_PER_TYPE() { return 6; }
  get EXTRA_WALK_BUDGET_MS() { return 4000; }

  _alreadyResolved(m3u8) {
    if (!this._seenSources) return false;
    if (this._seenSources[m3u8]) return true;
    this._seenSources[m3u8] = true;
    return false;
  }

  _streamHeight(stream) {
    var m = String(stream && stream.quality || "").match(/^(\d+)p/);
    return m ? parseInt(m[1]) : 0;
  }

  _mergeStreams(existing, incoming) {
    var seen = {};
    for (var i = 0; i < existing.length; i++) seen[existing[i].url] = true;
    for (var j = 0; j < incoming.length; j++) {
      if (seen[incoming[j].url]) continue;
      seen[incoming[j].url] = true;
      existing.push(incoming[j]);
    }
    return existing;
  }

  _distinctHosts(streams) {
    var seen = {}, n = 0;
    for (var i = 0; i < streams.length; i++) {
      var m = String(streams[i].url || "").match(/^https?:\/\/([^/]+)/);
      var host = m ? m[1] : "";
      if (seen[host]) continue;
      seen[host] = true;
      n++;
    }
    return n;
  }

  _ladderIsComplete(streams, enabled) {
    var wantHosts = (enabled && enabled.length > 1) ? this.ENOUGH_HOSTS : 1;
    return this._distinctHosts(streams) >= wantHosts &&
           this._distinctResolutions(streams) >= this.ENOUGH_RESOLUTIONS;
  }

  _distinctResolutions(streams) {
    var seen = {}, n = 0;
    for (var i = 0; i < streams.length; i++) {
      var h = this._streamHeight(streams[i]);
      if (seen[h]) continue;
      seen[h] = true;
      n++;
    }
    return n;
  }

  _serverName(stream) {
    var q = String(stream && stream.quality || "");
    var body = q.indexOf(" - ") >= 0 ? q.slice(q.indexOf(" - ") + 3) : q;
    var b = body.indexOf(" [");
    return (b >= 0 ? body.slice(0, b) : body).trim().toLowerCase();
  }

  _applyPlaybackPrefs(streams, serverPref, qualityPref) {
    var wantH  = parseInt(qualityPref) || 0;
    var wantSv = (serverPref && serverPref !== "auto") ? serverPref : "";
    if ((!wantH && !wantSv) || streams.length < 2) return streams;
    var both = [], svOnly = [], qOnly = [], rest = [];
    for (var i = 0; i < streams.length; i++) {
      var svOk = wantSv ? this._serverName(streams[i]).indexOf(wantSv) === 0 : false;
      var qOk  = wantH ? this._streamHeight(streams[i]) === wantH : false;
      if (svOk && qOk)      both.push(streams[i]);
      else if (svOk)        svOnly.push(streams[i]);
      else if (qOk)         qOnly.push(streams[i]);
      else                  rest.push(streams[i]);
    }
    return both.concat(svOnly, qOnly, rest);
  }

  get KNOWN_SERVERS() { return ["vidplay", "hd", "vidstream", "vidcloud"]; }

  _serverGroup(name) {
    var n = String(name || "").trim().toLowerCase();
    var known = this.KNOWN_SERVERS;
    for (var i = 0; i < known.length; i++) if (n.indexOf(known[i]) === 0) return known[i];
    return "";
  }

  _enabledServers() {
    var enabled;
    try { enabled = new SharedPreferences().get("anikoto_pref_servers"); } catch (e) {}
    if (!enabled || !enabled.length) enabled = ["vidplay"];
    var picked = [];
    var known = this.KNOWN_SERVERS;
    for (var i = 0; i < known.length; i++) {
      if (enabled.indexOf(known[i]) >= 0) picked.push(known[i]);
    }
    return picked.length ? picked : ["vidplay"];
  }

  _tierServers(serverEls, enabled) {
    var chosen = [], rest = [], seenSvIds = {};
    for (var i = 0; i < serverEls.length; i++) {
      var el = serverEls[i];
      var svId = el.attr("data-sv-id") || ("srv_" + i);
      if (seenSvIds[svId]) continue;
      seenSvIds[svId] = true;
      var linkId = el.attr("data-link-id") || "";
      if (!linkId) continue;
      var name = (el.text || "").trim().slice(0, 20) || "서버" + (i + 1);
      var entry = { linkId: linkId, name: name, group: this._serverGroup(name) };
      if (entry.group && enabled.indexOf(entry.group) >= 0) chosen.push(entry);
      else rest.push(entry);
    }
    chosen.sort(function (a, b) {
      return enabled.indexOf(a.group) - enabled.indexOf(b.group);
    });
    return [chosen, rest];
  }

  async _walkServers(entries, audioLabel, collected, enabled) {
    var resolvedCount = 0, walked = 0;
    var walkStart = Date.now();
    for (var i = 0; i < entries.length; i++) {
      var before = collected.length;
      var label = entries[i].name + (audioLabel ? " [" + audioLabel + "]" : "");
      var resolved = await this._resolveStreams(entries[i].linkId, label, before > 0);
      collected = this._mergeStreams(collected, resolved);
      walked++;
      if (collected.length > before) resolvedCount++;
      if (collected.length === 0) continue;
      if (this._ladderIsComplete(collected, enabled)) break;
      if (resolvedCount >= this.MAX_RESOLVED_PER_TYPE) break;
      if (walked >= this.MAX_SERVERS_PER_TYPE) break;
      if (Date.now() - walkStart > this.EXTRA_WALK_BUDGET_MS) break;
    }
    return collected;
  }

  async _fetchServerListStreams(ids, resolveTypes) {
    var empty = { sub: [], dub: [] };
    if (!ids) return empty;
    var wantSub = !resolveTypes || resolveTypes.sub !== false;
    var wantDub = !resolveTypes || resolveTypes.dub !== false;
    var enabled = this._enabledServers();
    try {
      var res = await this.client.get(
        this.source.baseUrl + "/ajax/server/list?servers=" + ids,
        { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/", "X-Requested-With": "XMLHttpRequest", "Accept": "application/json, text/javascript, */*; q=0.01" }
      );
      var html = res.body || "";
      try { var parsed = JSON.parse(html); if (parsed && typeof parsed.result === "string") html = parsed.result; } catch (e) {}

      var doc = new Document(html);
      var subStreams = [], dubStreams = [];

      var typeEls = doc.select(".type[data-type]");
      if (typeEls.length > 0) {
        for (var t = 0; t < typeEls.length; t++) {
          var typeEl = typeEls[t];
          var dataType = typeEl.attr("data-type") || "";
          var isDub = dataType === "dub";
          if (!isDub && (!wantSub || subStreams.length > 0)) continue;
          if (isDub && (!wantDub || dubStreams.length > 0)) continue;
          var audioLabel = isDub ? "더빙" : "자막";
          var tiers = this._tierServers(typeEl.select("li[data-link-id]"), enabled);
          var collected = [];
          this._seenSources = {};
          this._trackSubs = null;
          collected = await this._walkServers(tiers[0], audioLabel, collected, enabled);
          if (collected.length === 0) {
            collected = await this._walkServers(tiers[1], audioLabel, collected, enabled);
          }
          if (isDub) dubStreams = dubStreams.concat(collected);
          else       subStreams = subStreams.concat(collected);
        }
        return { sub: subStreams, dub: dubStreams };
      }

      var flatTiers = this._tierServers(doc.select("li[data-link-id]"), enabled);
      this._seenSources = {};
      this._trackSubs = null;
      subStreams = await this._walkServers(flatTiers[0], "", subStreams, enabled);
      if (subStreams.length === 0) {
        subStreams = await this._walkServers(flatTiers[1], "", subStreams, enabled);
      }
      return { sub: subStreams, dub: [] };
    } catch (e) {}
    return empty;
  }

  async getVideoList(url) {
    var parts = url.split("||");
    var slug = parts[0] || "";
    var epNum = parts[1] || "1";
    var malId = parts[2] || "";
    var timestamp = parts[3] || "";
    var ids = parts[4] || "";

    if (!malId || !timestamp) {
      var meta = await this._fetchEpMeta(slug, epNum);
      if (meta) {
        malId = meta.malId || malId;
        timestamp = meta.timestamp || timestamp;
        ids = meta.ids || ids;
      }
      if (!malId || !timestamp) return [];
    }

    var serverPref = "megaplay";
    try { serverPref = new SharedPreferences().get("anikoto_pref_server") || "megaplay"; } catch (e) {}
    var audioPref = "sub_dub";
    try { audioPref = new SharedPreferences().get("anikoto_pref_audio") || "sub_dub"; } catch (e) {}
    var qualityPref = "auto";
    try { qualityPref = new SharedPreferences().get("anikoto_pref_quality") || "auto"; } catch (e) {}
    var serverOrder = this._enabledServers()[0];

    this._seenSources = {};
    var subStreams = [], dubStreams = [];

    if (serverPref !== "mapper") {
      var m2 = await this._fetchEpMeta(slug, epNum);
      if (m2 && m2.ids) ids = m2.ids;
      if (!ids) return [];
      var resolveTypes = { sub: audioPref !== "dub", dub: audioPref !== "sub" };
      var listResult = await this._fetchServerListStreams(ids, resolveTypes);
      subStreams = subStreams.concat(listResult.sub);
      dubStreams = dubStreams.concat(listResult.dub);
    }

    if (serverPref === "mapper") {
      var mapRes;
      try {
        mapRes = await this.client.get(
          "https://mapper.nekostream.site/api/mal/" + malId + "/" + epNum + "/" + timestamp,
          { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/", "Accept": "application/json" }
        );
      } catch (e) {}
      if (mapRes) {
        var mapData;
        try { mapData = JSON.parse(mapRes.body); } catch (e) {}
        if (mapData) {
          var kiwi = mapData["Kiwi-Stream-"] || {};
          var subLinkId = kiwi.sub && kiwi.sub.url ? kiwi.sub.url : "";
          var dubLinkId = kiwi.dub && kiwi.dub.url ? kiwi.dub.url : "";
          if (subLinkId) { this._seenSources = {}; this._trackSubs = null; var ks = await this._resolveStreams(subLinkId, "자막 [Kiwi-Stream]"); subStreams = subStreams.concat(ks); }
          if (dubLinkId) { this._seenSources = {}; this._trackSubs = null; var kd = await this._resolveStreams(dubLinkId, "더빙 [Kiwi-Stream]"); dubStreams = dubStreams.concat(kd); }
        }
      }
    }

    subStreams = this._applyPlaybackPrefs(subStreams, serverOrder, qualityPref);
    dubStreams = this._applyPlaybackPrefs(dubStreams, serverOrder, qualityPref);

    var ordered;
    if (audioPref === "dub_sub") ordered = dubStreams.concat(subStreams);
    else if (audioPref === "sub") ordered = subStreams;
    else if (audioPref === "dub") ordered = dubStreams;
    else ordered = subStreams.concat(dubStreams);
    return this._applyDownloadAlias(ordered);
  }

  getFilterList() {
    return [];
  }

  getSourcePreferences() {
    return [
      {
        key: "anikoto_pref_server",
        listPreference: {
          title: "스트리밍 소스",
          summary: "서버 목록은 AniKoto 서버(VidPlay / MegaPlay HD / Vidstream / VidCloud)를 순회하며 스트림을 병합하여 화질과 CDN 선택지를 넓혀줍니다. 버퍼링이 심한 경우 다른 서버를 선택해 보세요. Kiwi-Stream은 구버전 방식이며 작동하지 않을 수 있습니다.",
          valueIndex: 0,
          entries: [
            "서버 목록 (MegaPlay / VidPlay)",
            "Kiwi-Stream (매퍼) [구버전]",
          ],
          entryValues: ["list", "mapper"],
        },
      },
      {
        key: "anikoto_pref_ep_thumbnails",
        switchPreferenceCompat: {
          title: "에피소드 썸네일 표시",
          summary: "ani.zip에서 에피소드별 썸네일을 불러옵니다. 애니메이션 상세 정보를 열 때 네트워크 요청이 1회 추가됩니다.",
          value: false,
        },
      },
      {
        key: "anikoto_pref_servers",
        multiSelectListPreference: {
          title: "서버 선택",
          summary: "기본값은 VidPlay 전용입니다. VidPlay의 CDN은 재생 속도가 매우 빠른 반면, MegaPlay 등은 느릴 수 있습니다. 체크를 늘리면 화질 선택지가 넓어지지만 시작 로딩이 다소 느려질 수 있습니다.",
          values:      ["vidplay"],
          entries:     ["VidPlay (빠른 CDN 권장)", "MegaPlay HD (자주 끊김)", "Vidstream (자주 끊김)", "VidCloud"],
          entryValues: ["vidplay", "hd", "vidstream", "vidcloud"],
        },
      },
      {
        key: "anikoto_pref_proxy_enabled",
        checkBoxPreference: {
          title: "윈도우/안드로이드 재생 오류 수정",
          summary: "영상이 무한 로딩되거나 재생되지 않을 때 켭니다. 일반적인 경우에는 필요 없으며, 세그먼트를 PNG 이미지로 숨기거나 광고가 포함된 스트림을 교정할 때 사용합니다. iOS에서는 필요하지 않습니다.",
          value: false,
        },
      },
      {
        key: "anikoto_pref_proxy_url",
        editTextPreference: {
          title: "프록시 주소 (고급 설정)",
          summary: "기본값이 입력되어 있습니다. 로컬 PC가 아닌 다른 곳에서 프록시를 구동하는 경우에만 변경하세요.",
          value: DEFAULT_PROXY,
          dialogTitle: "프록시 주소",
          dialogMessage: "AniKoto 서버 중 일부는 비디오 세그먼트를 PNG 이미지로 위장하여 전송하므로 윈도우/안드로이드에서 바로 재생되지 않을 수 있습니다(iOS는 정상 재생). 기본값은 이 PC에서 실행 중인 프록시를 가리킵니다.",
        },
      },
      {
        key: "anikoto_pref_quality",
        listPreference: {
          title: "선호 화질",
          summary: "해당 화질이 존재할 경우 우선적으로 재생합니다. 모든 화질 선택지는 목록에 유지되며, '자동'은 서버 기본 순서(고화질 우선)를 따릅니다.",
          valueIndex: 0,
          entries: [
            "자동 (사용 가능한 최고 화질)",
            "1080p",
            "720p",
            "480p",
            "360p",
          ],
          entryValues: ["auto", "1080", "720", "480", "360"],
        },
      },
      {
        key: "anikoto_pref_audio",
        listPreference: {
          title: "선호 오디오",
          summary: "재생 순서를 선택합니다. 둘 다 선택된 경우 첫 번째 트랙이 자동 재생되며, 두 번째 트랙은 플레이어에서 백업으로 전환할 수 있습니다.",
          valueIndex: 0,
          entries: [
            "자막 우선 (자막 재생, 더빙 백업)",
            "더빙 우선 (더빙 재생, 자막 백업)",
            "자막 전용",
            "더빙 전용",
          ],
          entryValues: ["sub_dub", "dub_sub", "sub", "dub"],
        },
      },
    ];
  }
}
