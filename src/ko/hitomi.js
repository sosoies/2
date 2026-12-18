const mangayomiSources = [
  {
    name: "Hitomi",
    baseUrl: "https://hitomi.la",
    version: "1.0.1",
  }
];

const HITOMI_UA = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36";
const HITOMI_CDN = "gold-usergeneratedcontent.net";
const HITOMI_LTN = `https://ltn.${HITOMI_CDN}`;
const HITOMI_PAGE = 25;
const HITOMI_DEFAULT_SORT_INDEX = 0;

const STORE_TAG_LINKS = "hitomi_custom_exclude_tags";
const STORE_TAG_ADD_N = "hitomi_tag_add_n";
const STORE_TAG_REM_N = "hitomi_tag_rem_n";

// 코드에 고정해 둘 기본 제외 태그 목록
const HITOMI_DEFAULT_EXCLUDES = [
  "male:amputee", "male:furry","male:guro", "male:goblin", "male:males only", "male:necrophilia", "male:pegging", "male:scat", "male:snuff", "male:yaoi",
  "female:amputee", "female:bbw", "female:furry", "female:goblin", "female:guro", "female:insect_girl", "female:insect", "female:necrophilia", "female:robot", 
  "female:scat", "female:shemale","female:snuff"
];

// 영문 소문자 태그 -> 한국어 태그명 매핑
const HITOMI_TAG_KO = {};

const HITOMI_LANGS = [
  ["all", "전체"], ["korean", "한국어"], ["japanese", "일본어"], ["english", "영어"]
];

const HITOMI_SORTS = {
  index: [null, "index"],
  published: ["date", "published"],
  today: ["popular", "today"],
  week: ["popular", "week"],
  month: ["popular", "month"],
  year: ["popular", "year"],
  random: ["popular", "year"]
};

const HITOMI_SORT_NAMES = [
  ["index", "추가순"],
  ["published", "발행순"],
  ["today", "인기: 오늘"],
  ["week", "인기: 주간"],
  ["month", "인기: 월간"],
  ["year", "인기: 연간"],
];

const HITOMI_TYPES = [
  ["doujinshi", "동인지"],
  ["manga", "만화"],
  ["artistcg", "작가 CG"],
  ["imageset", "이미지 세트"]
];

const HITOMI_TEXT = [
  ["artist", "작가"],
  ["group", "그룹"],
  ["series", "시리즈"],
  ["character", "캐릭터"],
  ["male", "남성 태그"],
  ["female", "여성 태그"],
  ["tag", "태그"]
];

const TAB_ACTIONS = [
  ["0", "저장하지 않음"],
  ["1", "선택한 필터를 인기 탭에 저장"],
  ["2", "선택한 필터를 최신 탭에 저장"],
  ["3", "인기 탭 기본값 복원"],
  ["4", "최신 탭 기본값 복원"],
  ["5", "두 탭 모두 기본값 복원"],
];

const HITOMI_STATE = { gg: null, ggAt: 0, version: null, versionAt: 0, search: null, koToEn: null };

function getHitomiKoToEnMap() {
  if (HITOMI_STATE.koToEn) return HITOMI_STATE.koToEn;
  const map = new Map();
  for (const [en, ko] of Object.entries(HITOMI_TAG_KO)) {
    const cleanKo = String(ko || "").trim().toLowerCase();
    const cleanEn = String(en || "").trim().toLowerCase();
    if (cleanKo && cleanEn) {
      map.set(cleanKo, cleanEn);
      map.set(cleanKo.replace(/\s+/g, "_"), cleanEn);
    }
  }
  HITOMI_STATE.koToEn = map;
  return map;
}

function parseExcludeTagRules(rawList) {
  const koMap = getHitomiKoToEnMap();
  const rules = [];
  const seen = new Set();
  for (const rawItem of rawList) {
    let s = String(rawItem || "").trim().toLowerCase();
    if (!s) continue;
    let gender = null;
    if (/\s*♀$/.test(s)) {
      gender = "female";
      s = s.replace(/\s*♀$/, "").trim();
    } else if (/\s*♂$/.test(s)) {
      gender = "male";
      s = s.replace(/\s*♂$/, "").trim();
    }
    if (s.startsWith("female:")) {
      gender = "female";
      s = s.slice(7).trim();
    } else if (s.startsWith("male:")) {
      gender = "male";
      s = s.slice(5).trim();
    } else if (s.startsWith("tag:")) {
      s = s.slice(4).trim();
    }
    const mapped = koMap.get(s) || koMap.get(s.replace(/\s+/g, "_")) || s;
    const tagNorm = mapped.replace(/_/g, " ").replace(/\s+/g, " ").trim();
    if (!tagNorm) continue;
    const key = `${gender || "*"}:${tagNorm}`;
    if (!seen.has(key)) {
      seen.add(key);
      rules.push({ tag: tagNorm, gender });
    }
  }
  return rules;
}

class DefaultExtension extends MProvider {
  constructor() {
    super();
    this._memPref = {};
  }

  get supportsLatest() { return !0; }
  get baseUrl() { return "https://hitomi.la"; }
  get sourceKey() {
    return String(this.source?.id || "hitomi");
  }
  get language() {
    const e = String((new SharedPreferences).get("language") || "korean").trim().toLowerCase();
    return /^[a-z]+$/.test(e) ? e : "korean";
  }
  get koreanTagsEnabled() {
    return true;
  }
  get defaultExcludesEnabled() {
    return true;
  }

  getPref(key) {
    try {
      const sp = new SharedPreferences();
      let val;
      if (typeof sp.getString === "function") val = sp.getString(key, "");
      if ((val === null || val === undefined || val === "") && typeof sp.get === "function") {
        val = sp.get(key);
      }
      if (val !== null && val !== undefined && String(val).trim() !== "") {
        return String(val).trim();
      }
    } catch (_err) {}
    return Object.prototype.hasOwnProperty.call(this._memPref, key)
      ? String(this._memPref[key] ?? "").trim()
      : "";
  }

  setPref(key, val) {
    const str = String(val ?? "");
    this._memPref[key] = str;
    try {
      const sp = new SharedPreferences();
      if (typeof sp.setString === "function") sp.setString(key, str);
      if (typeof sp.set === "function") sp.set(key, str);
    } catch (_err) {}
  }

  _decodeSavedValue(raw, fallback = "") {
    if (raw === undefined || raw === null || raw === "") return fallback;
    if (raw === "__ALL__") return "";
    return raw;
  }

  _encodeSavedValue(val) {
    return val === "" ? "__ALL__" : String(val);
  }

  // 탭에 저장된 태그 입력(JSON) -> 객체
  _decodeSavedText(raw) {
    if (!raw) return {};
    try {
      let parsed = JSON.parse(raw);
      if (typeof parsed === "string") parsed = JSON.parse(parsed);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (_err) {
      return {};
    }
  }

  // 필터의 텍스트 입력 + 검색창 입력을 저장용 객체로 수집
  collectTextFilters(query, filters) {
    const obj = {};
    for (const [type] of HITOMI_TEXT) {
      const v = this.textOf(filters, type);
      if (v) obj[type] = v;
    }
    const raw = this.textOf(filters, "raw");
    if (raw) obj.raw = raw;
    const q = String(query || "").trim();
    if (q) obj.q = q;
    return obj;
  }

  // 저장된 텍스트 객체 -> 검색 조건 배열 (앞에 - 가 붙으면 제외 조건)
  savedTextTerms(obj) {
    const out = [];
    if (!obj || typeof obj !== "object") return out;
    for (const [type] of HITOMI_TEXT) {
      for (const a of String(obj[type] || "").split(",")) {
        const t = this.normalizeKoreanTags(a.trim().toLowerCase()).trim();
        if (t && t !== "-") {
          out.push((t.startsWith("-") ? "-" : "") + type + ":" + t.replace(/^-/, "").trim().replace(/\s+/g, "_"));
        }
      }
    }
    for (const k of ["raw", "q"]) {
      if (!obj[k]) continue;
      out.push(...this.normalizeGenderTags(String(obj[k])).toLowerCase().split(/\s+/).filter(Boolean));
    }
    return out;
  }

  _applyTerms(terms, positive, negative) {
    for (const term of terms) {
      if (term.startsWith("-")) {
        if (term.length > 1) negative.push(term.slice(1));
      } else {
        positive.push(term);
      }
    }
  }

  get tabParams() {
    return {
      language: this._decodeSavedValue(this.getPref(`latestLanguage_${this.sourceKey}`), ""),
      excludedLanguage: this._decodeSavedValue(this.getPref(`latestExcludedLanguage_${this.sourceKey}`), ""),
      popularLanguage: this._decodeSavedValue(this.getPref(`popularLanguage_${this.sourceKey}`), ""),
      popularExcludedLanguage: this._decodeSavedValue(this.getPref(`popularExcludedLanguage_${this.sourceKey}`), ""),
      sort: this._decodeSavedValue(this.getPref(`latestSort_${this.sourceKey}`), "index") || "index",
      popularSort: this._decodeSavedValue(this.getPref(`popularSort_${this.sourceKey}`), "year") || "year",
      types: this._decodeSavedValue(this.getPref(`latestTypes_${this.sourceKey}`), ""),
      popularTypes: this._decodeSavedValue(this.getPref(`popularTypes_${this.sourceKey}`), ""),
      text: this._decodeSavedText(this.getPref(`latestText_${this.sourceKey}`)),
      popularText: this._decodeSavedText(this.getPref(`popularText_${this.sourceKey}`)),
    };
  }

  readStore(key) {
    try { return String((new SharedPreferences).getString(key, "") || ""); } catch (e) { return ""; }
  }

  writeStore(key, value) {
    try { (new SharedPreferences).setString(key, value); } catch (e) {}
  }

  readJson(key, fallback) {
    try {
      const v = this.readStore(key);
      if (!v) return fallback;
      let parsed = JSON.parse(v);
      if (typeof parsed === "string") {
        try { parsed = JSON.parse(parsed); } catch (eInner) {}
      }
      return parsed != null ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  setting(key) {
    try { return (new SharedPreferences).get(key); } catch (e) { return null; }
  }

  tagAddKey() {
    return "hitomi_tag_add_" + (parseInt(this.readStore(STORE_TAG_ADD_N), 10) || 0);
  }

  tagRemoveKey(items) {
    let h = 0;
    const str = (items || []).map(t => `${t.id}=${t.label}`).join("|");
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return "hitomi_tag_remove_" + (parseInt(this.readStore(STORE_TAG_REM_N), 10) || 0) + "_" + (h >>> 0).toString(36);
  }

  parseTagInput(text) {
    const raw = String(text || "").trim();
    if (!raw) return [];
    const parts = raw.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    const out = [];
    for (const item of parts) {
      const id = item.toLowerCase().replace(/\s+/g, " ");
      out.push({ id, label: item });
    }
    return out;
  }

  customExcludedTags() {
    const memo = this._tagsMemo;
    if (memo && Date.now() - memo.at < 1500) return memo.list.slice();
    if (this._syncingTags) return this.readJson(STORE_TAG_LINKS, []);
    this._syncingTags = true;
    try { return this.syncExcludedTags(); } finally { this._syncingTags = false; }
  }

  syncExcludedTags() {
    let tags = this.readJson(STORE_TAG_LINKS, []);
    if (!Array.isArray(tags)) tags = [];
    let changed = false;

    const push = item => {
      if (!item || !item.id) return;
      for (let i = 0; i < tags.length; i++) {
        if (tags[i].id === item.id) {
          const old = tags.splice(i, 1)[0];
          item.label = item.label || old.label;
          break;
        }
      }
      tags.push(item);
      changed = true;
    };

    const marked = tags.length ? this.setting(this.tagRemoveKey(tags)) : null;
    if (marked && marked.length) {
      tags = tags.filter(t => marked.indexOf(t.id) === -1);
      changed = true;
      this.writeStore(STORE_TAG_REM_N, String((parseInt(this.readStore(STORE_TAG_REM_N), 10) || 0) + 1));
    }

    const added = this.parseTagInput(this.setting(this.tagAddKey()));
    if (added.length) {
      added.forEach(push);
      this.writeStore(STORE_TAG_ADD_N, String((parseInt(this.readStore(STORE_TAG_ADD_N), 10) || 0) + 1));
      changed = true;
    }

    if (changed) this.writeStore(STORE_TAG_LINKS, JSON.stringify(tags));
    this._tagsMemo = { at: Date.now(), list: tags };
    return tags.slice();
  }

  getExcludedTagRules() {
    const customList = this.customExcludedTags().map(t => t.id || t.label);
    return parseExcludeTagRules([...HITOMI_DEFAULT_EXCLUDES, ...customList]);
  }

  get imageFormat() {
    return "avif" === (new SharedPreferences).get("image_format") ? "avif" : "webp";
  }
  getHeaders() {
    return { "User-Agent": HITOMI_UA, Referer: "https://hitomi.la/", Origin: "https://hitomi.la" };
  }
  async request(e, t = {}) {
    let a;
    for (let n = 0; n < 3; n++) {
      n && await new Promise(e => setTimeout(e, 500 * n));
      try {
        const n = await (new Client).get(e, { ...this.getHeaders(), ...t });
        if (404 === n.statusCode || 416 === n.statusCode) {
          const e = new Error(`HTTP ${n.statusCode}`);
          throw e.status = n.statusCode, e;
        }
        if (n.statusCode >= 200 && n.statusCode < 300) return n;
        a = new Error(`Hitomi 요청 실패: HTTP ${n.statusCode}`);
      } catch (e) {
        if (404 === e.status || 416 === e.status) throw e;
        a = e;
      }
    }
    throw a;
  }
  bytes(e) {
    const t = new Uint8Array(e.length);
    for (let a = 0; a < e.length; a++) t[a] = 255 & e.charCodeAt(a);
    return t;
  }
  async ranged(e, t = null, a = null) {
    try {
      const n = await this.request(e, null == t ? {} : { Range: `bytes=${t}-${a}` }), s = this.bytes(n.body);
      return null != t && 200 === n.statusCode && s.length > a - t + 1 ? s.subarray(t, a + 1) : s;
    } catch (e) {
      if (416 === e.status) return new Uint8Array(0);
      throw e;
    }
  }
  ints(e, t = 0) {
    const a = new DataView(e.buffer, e.byteOffset + t, e.byteLength - t & -4), n = [];
    for (let e = 0; e < a.byteLength; e += 4) n.push(a.getInt32(e));
    return n;
  }
  async pool(e, t, a) {
    const n = new Array(e.length);
    let s = 0;
    return await Promise.all(Array.from({ length: Math.min(t, e.length) }, async () => {
      for (; s < e.length;) {
        const t = s++;
        n[t] = await a(e[t], t);
      }
    })), n;
  }
  encodePath(e) { return encodeURIComponent(e).replace(/%3A/gi, ":"); }
  nozomiUrl(e, t, a) {
    const n = this.encodePath(`${t}-${a}.nozomi`);
    return e ? `${HITOMI_LTN}/${this.encodePath(e)}/${n}` : `${HITOMI_LTN}/${n}`;
  }
  async nozomi(e, t, a, n = null) {
    const s = this.nozomiUrl(e, t, a);
    try {
      const e = n ? await this.ranged(s, 25 * (n - 1) * 4, 25 * n * 4 - 1) : await this.ranged(s);
      return this.ints(e);
    } catch (n) {
      if (404 !== n.status) throw n;
      const s = new Error(`알 수 없는 검색 조건: ${e ? e + ":" : ""}${t} (${a})`);
      throw s.status = 404, s;
    }
  }
  async indexVersion() {
    if (!HITOMI_STATE.version || Date.now() - HITOMI_STATE.versionAt > 6e5) {
      const e = await this.request(`${HITOMI_LTN}/galleriesindex/version?_=${Date.now()}`);
      HITOMI_STATE.version = e.body.trim(), HITOMI_STATE.versionAt = Date.now();
    }
    return HITOMI_STATE.version;
  }
  decodeNode(e) {
    const t = new DataView(e.buffer, e.byteOffset, e.byteLength);
    let a = 0;
    const n = () => { const e = t.getInt32(a); return a += 4, e; },
      s = () => { const e = 4294967296 * t.getUint32(a) + t.getUint32(a + 4); return a += 8, e; },
      r = [];
    for (let t = n(); t > 0; t--) {
      const t = n();
      if (t <= 0 || t > 32) throw new Error("검색 인덱스 형식이 바뀌었습니다 (key size).");
      r.push(e.subarray(a, a + t)), a += t;
    }
    const i = [];
    for (let e = n(); e > 0; e--) i.push({ offset: s(), length: n() });
    const o = [];
    for (let e = 0; e < 17; e++) o.push(s());
    return { keys: r, datas: i, subs: o };
  }
  async node(e) {
    const t = await this.indexVersion();
    return this.decodeNode(await this.ranged(`${HITOMI_LTN}/galleriesindex/galleries.${t}.index`, e, e + 463));
  }
  compare(e, t) {
    const a = Math.min(e.length, t.length);
    for (let n = 0; n < a; n++) if (e[n] !== t[n]) return e[n] < t[n] ? -1 : 1;
    return 0;
  }
  async bsearch(e, t) {
    for (;;) {
      if (!t.keys.length) return null;
      let a = t.keys.length, n = !1;
      for (let s = 0; s < t.keys.length; s++) {
        const r = this.compare(e, t.keys[s]);
        if (r <= 0) { n = 0 === r, a = s; break; }
      }
      if (n) return t.datas[a];
      if (!t.subs[a]) return null;
      t = await this.node(t.subs[a]);
    }
  }
  async idsFromData({ offset: e, length: t }) {
    if (t < 1 || t > 1e8) throw new Error(`검색 인덱스 길이가 비정상입니다 (${t}).`);
    const a = await this.indexVersion(),
      n = await this.ranged(`${HITOMI_LTN}/galleriesindex/galleries.${a}.data`, e, e + t - 1),
      s = new DataView(n.buffer, n.byteOffset, n.byteLength).getInt32(0);
    if (s < 1 || s > 1e7 || n.length !== 4 * s + 4) throw new Error(`검색 인덱스 응답이 비정상입니다 (${n.length}/${s}).`);
    return this.ints(n, 4);
  }
  hashTerm(e) { return hitomiSha256(hitomiUtf8Bytes(e)).subarray(0, 4); }
  normalizeKoreanTags(e) {
    const map = getHitomiKoToEnMap();
    if (!map.size) return String(e || "");
    return String(e || "").replace(/(?:^|\s)([가-힣0-9_]+(?:\s+[가-힣0-9_]+)*)(?=\s*(?:♀|♂|$|,))/g, (match, phrase) => {
      const key = phrase.trim().toLowerCase();
      const mapped = map.get(key) || map.get(key.replace(/\s+/g, "_"));
      if (!mapped) return match;
      const prefix = match.startsWith(" ") ? " " : "";
      return `${prefix}${mapped}`;
    });
  }
  normalizeGenderTags(e) {
    const koNormalized = this.normalizeKoreanTags(e);
    return String(koNormalized || "")
      .replace(/(?:^|\s)([^\s♀♂]+(?:\s+[^\s♀♂]+)*?)\s*♀(?=$|\s|,)/g, (_, t) => ` female:${t.trim().replace(/\s+/g, "_")}`)
      .replace(/(?:^|\s)([^\s♀♂]+(?:\s+[^\s♀♂]+)*?)\s*♂(?=$|\s|,)/g, (_, t) => ` male:${t.trim().replace(/\s+/g, "_")}`)
      .replace(/[♀♂]/g, " ");
  }
  async idsForQuery(e, t) {
    const a = (e = String(e || "").trim()).indexOf(":");
    if (a > -1) {
      const n = e.slice(0, a).toLowerCase();
      let s = e.slice(a + 1).replace(/_/g, " ").trim(), r = n, i = t;
      if ("female" === n || "male" === n) r = "tag", s = `${n}:${s}`;
      else if ("language" === n) r = null, i = s.replace(/\s+/g, "_"), s = "index";
      else if ("artist" === n) try {
        return await this.nozomi(r, s, i);
      } catch (e) {
        if (404 !== e.status) throw e;
        return this.nozomi("group", s, i).catch(() => Promise.reject(e));
      }
      return this.nozomi(r, s, i);
    }
    const clean = e.replace(/_/g, " ").trim();
    const n = await this.bsearch(this.hashTerm(clean), await this.node(0));
    return n ? this.idsFromData(n) : [];
  }
  selected(e, t) {
    const a = e.find(e => e.type === t);
    if (!a) return "";
    const vals = Array.isArray(a.values) ? a.values : [];
    const raw = a.state !== undefined && a.state !== null ? a.state : a.value;
    if (raw && typeof raw === "object" && "value" in raw) return String(raw.value ?? "");
    if (vals.length) {
      const idx = Number(raw);
      if (Number.isInteger(idx) && idx >= 0 && idx < vals.length) {
        return String(vals[idx]?.value ?? "");
      }
    }
    return raw !== undefined && raw !== null ? String(raw) : "";
  }
  textOf(e, t) { return String(e.find(e => e.type === t)?.state ?? "").trim(); }
  plan(e, t) {
    const a = HITOMI_SORTS[this.selected(t, "sort")] ? this.selected(t, "sort") : "index",
      [n, s] = HITOMI_SORTS[a],
      langGroup = t.find(e => "language" === e.type)?.state || [],
      incLangs = langGroup.filter(e => 1 === e.state || true === e.state).map(e => e.value),
      excLangs = langGroup.filter(e => 2 === e.state).map(e => e.value),
      o = incLangs.includes("all") ? ["all"] : [...new Set(incLangs)];
    o.length || o.push(this.language);
    const l = o.length > 1 ? "all" : o[0],
      h = this.normalizeGenderTags(e).trim().toLowerCase().split(/\s+/).filter(Boolean);
    for (const [e] of HITOMI_TEXT) for (const a of this.textOf(t, e).split(",")) {
      const normalizedItem = this.normalizeKoreanTags(a.trim().toLowerCase());
      const t = normalizedItem.trim();
      t && "-" !== t && h.push((t.startsWith("-") ? "-" : "") + e + ":" + t.replace(/^-/, "").trim().replace(/\s+/g, "_"));
    }
    const g = t.find(e => "type" === e.type)?.state || [],
      u = g.filter(e => 1 === e.state).map(e => e.value),
      c = g.filter(e => 2 === e.state).map(e => e.value);
    1 === u.length ? h.push(`type:${u[0]}`) : u.length > 1 && h.push(...HITOMI_TYPES.map(e => e[0]).filter(e => !u.includes(e)).map(e => `-type:${e}`)),
      h.push(...c.map(e => `-type:${e}`)),
      h.push(...[...new Set(excLangs)].filter(lang => lang && "all" !== lang).map(lang => `-language:${lang}`)),
      h.push(...this.normalizeGenderTags(this.textOf(t, "raw")).toLowerCase().split(/\s+/).filter(Boolean));
    const f = [], m = [];
    for (const e of new Set(h)) e.startsWith("-") ? e.length > 1 && m.push(e.slice(1)) : f.push(e);
    return "all" === l || n || "index" !== s || !f.length || f.some(e => e.startsWith("language:")) || f.unshift(`language:${l}`),
      { positive: f, negative: m, area: n, tag: s, language: l, languages: o, random: "random" === a };
  }
  async union(e) {
    const t = await this.pool(e.languages, 4, t => this.nozomi(e.area, e.tag, t)), a = [];
    for (let e = 0; t.some(t => e < t.length); e++) for (const n of t) e < n.length && a.push(n[e]);
    const n = [...new Set(a)];
    return "index" === e.tag ? n.sort((e, t) => t - e) : n;
  }
  async searchIds(e) {
    const t = t => this.idsForQuery(t, e.language),
      [a, n, s] = await Promise.all([
        this.pool(e.positive, 4, t),
        this.pool(e.negative, 4, t),
        e.languages.length > 1 ? this.union(e) : !e.positive.length || e.area || "index" !== e.tag ? this.nozomi(e.area, e.tag, e.language) : null
      ]);
    let r = s ? new Set(s) : null;
    for (const e of a) if (r) {
      const t = new Set(e);
      r = new Set([...r].filter(e => t.has(e)));
    } else r = new Set(e);
    for (const e of n) for (const t of e) r?.delete(t);
    const i = r ? [...r] : [];
    if (e.random) for (let e = i.length - 1; e > 0; e--) {
      const t = Math.floor(Math.random() * (e + 1));
      [i[e], i[t]] = [i[t], i[e]];
    }
    return i;
  }
  async getPopular(e) {
    const tp = this.tabParams;
    const lang = tp.popularLanguage || this.language;
    const sortKey = HITOMI_SORTS[tp.popularSort] ? tp.popularSort : "year";
    const [area, tag] = HITOMI_SORTS[sortKey];
    const positive = [];
    const negative = [];
    if (lang && lang !== "all") positive.push(`language:${lang}`);
    if (tp.popularTypes) {
      for (const ty of tp.popularTypes.split(",").map(s => s.trim()).filter(Boolean)) {
        positive.push(`type:${ty}`);
      }
    }
    if (tp.popularExcludedLanguage) {
      for (const exLang of tp.popularExcludedLanguage.split(",").map(s => s.trim()).filter(Boolean)) {
        if (exLang !== "all") negative.push(`language:${exLang}`);
      }
    }
    // 저장된 태그 입력 조합 반영
    this._applyTerms(this.savedTextTerms(tp.popularText), positive, negative);
    const hasFilter = positive.some(p => !p.startsWith("language:")) || negative.length > 0 || (area && area !== "popular");
    if (hasFilter) {
      const ids = await this.searchIds({
        positive,
        negative,
        area: area || "popular",
        tag: tag || "year",
        language: lang,
        languages: [lang],
        random: sortKey === "random",
      });
      return this.pages(ids.slice(25 * (e - 1), 25 * e), 25 * e < ids.length);
    }
    const t = await this.nozomi(area || "popular", tag || "year", lang, e);
    return this.pages(t, t.length >= 25);
  }
  async getLatestUpdates(e) {
    const tp = this.tabParams;
    const lang = tp.language || this.language;
    const sortKey = HITOMI_SORTS[tp.sort] ? tp.sort : "index";
    const [area, tag] = HITOMI_SORTS[sortKey];
    const positive = [];
    const negative = [];
    if (tp.types) {
      for (const ty of tp.types.split(",").map(s => s.trim()).filter(Boolean)) {
        positive.push(`type:${ty}`);
      }
    }
    if (tp.excludedLanguage) {
      for (const exLang of tp.excludedLanguage.split(",").map(s => s.trim()).filter(Boolean)) {
        if (exLang !== "all") negative.push(`language:${exLang}`);
      }
    }
    // 저장된 태그 입력 조합 반영
    this._applyTerms(this.savedTextTerms(tp.text), positive, negative);
    if (positive.length || negative.length || area) {
      // 추가순 정렬로 태그 검색 시 언어 조건이 빠지지 않도록 보정
      if (lang && lang !== "all" && !area && tag === "index" && positive.length && !positive.some(p => p.startsWith("language:"))) {
        positive.unshift(`language:${lang}`);
      }
      const ids = await this.searchIds({
        positive,
        negative,
        area,
        tag,
        language: lang,
        languages: [lang],
        random: sortKey === "random",
      });
      return this.pages(ids.slice(25 * (e - 1), 25 * e), 25 * e < ids.length);
    }
    const t = await this.nozomi(area, tag, lang, e);
    return this.pages(t, t.length >= 25);
  }
  async search(e, t, a) {
    const filters = a || [];
    const action = this.selected(filters, "tabSave") || "0";
    const langGroup = filters.find(f => "language" === f.type)?.state || [];
    const checkedLangs = langGroup.filter(f => 1 === f.state || true === f.state).map(f => f.value);
    const excludedLangs = [...new Set(langGroup.filter(f => 2 === f.state).map(f => f.value))];
    const sortKey = HITOMI_SORTS[this.selected(filters, "sort")] ? this.selected(filters, "sort") : "index";
    const typeGroup = filters.find(f => "type" === f.type)?.state || [];
    const includedTypes = typeGroup.filter(f => 1 === f.state).map(f => f.value);

    let notice = "";
    if (t === 1 && filters.length) {
      const langVal = checkedLangs.includes("all") ? "all" : (checkedLangs[0] || "");
      const excLangVal = excludedLangs.join(",");
      const typesVal = [...new Set(includedTypes)].join(",");
      const textObj = this.collectTextFilters(e, filters);
      const textVal = JSON.stringify(textObj);
      const textKeys = Object.keys(textObj);
      const textSummary = textKeys.length
        ? ` · ${textKeys.map(k => `${k}=${textObj[k]}`).join(" ")}`
        : "";
      const summary = `${langVal || "기본"}${excLangVal ? ` (-${excLangVal})` : ""} · ${sortKey}${typesVal ? ` · ${typesVal}` : ""}${textSummary}`;

      if (action === "1") {
        this.setPref(`popularLanguage_${this.sourceKey}`, this._encodeSavedValue(langVal));
        this.setPref(`popularExcludedLanguage_${this.sourceKey}`, this._encodeSavedValue(excLangVal));
        this.setPref(`popularSort_${this.sourceKey}`, this._encodeSavedValue(sortKey));
        this.setPref(`popularTypes_${this.sourceKey}`, this._encodeSavedValue(typesVal));
        this.setPref(`popularText_${this.sourceKey}`, textVal);
        notice = `[인기 탭 저장] ${summary}`;
      } else if (action === "2") {
        this.setPref(`latestLanguage_${this.sourceKey}`, this._encodeSavedValue(langVal));
        this.setPref(`latestExcludedLanguage_${this.sourceKey}`, this._encodeSavedValue(excLangVal));
        this.setPref(`latestSort_${this.sourceKey}`, this._encodeSavedValue(sortKey));
        this.setPref(`latestTypes_${this.sourceKey}`, this._encodeSavedValue(typesVal));
        this.setPref(`latestText_${this.sourceKey}`, textVal);
        notice = `[최신 탭 저장] ${summary}`;
      } else if (action === "3") {
        this.setPref(`popularLanguage_${this.sourceKey}`, "");
        this.setPref(`popularExcludedLanguage_${this.sourceKey}`, "");
        this.setPref(`popularSort_${this.sourceKey}`, "");
        this.setPref(`popularTypes_${this.sourceKey}`, "");
        this.setPref(`popularText_${this.sourceKey}`, "");
        notice = "[인기 탭 기본값 복원]";
      } else if (action === "4") {
        this.setPref(`latestLanguage_${this.sourceKey}`, "");
        this.setPref(`latestExcludedLanguage_${this.sourceKey}`, "");
        this.setPref(`latestSort_${this.sourceKey}`, "");
        this.setPref(`latestTypes_${this.sourceKey}`, "");
        this.setPref(`latestText_${this.sourceKey}`, "");
        notice = "[최신 탭 기본값 복원]";
      } else if (action === "5") {
        this.setPref(`popularLanguage_${this.sourceKey}`, "");
        this.setPref(`popularExcludedLanguage_${this.sourceKey}`, "");
        this.setPref(`popularSort_${this.sourceKey}`, "");
        this.setPref(`popularTypes_${this.sourceKey}`, "");
        this.setPref(`popularText_${this.sourceKey}`, "");
        this.setPref(`latestLanguage_${this.sourceKey}`, "");
        this.setPref(`latestExcludedLanguage_${this.sourceKey}`, "");
        this.setPref(`latestSort_${this.sourceKey}`, "");
        this.setPref(`latestTypes_${this.sourceKey}`, "");
        this.setPref(`latestText_${this.sourceKey}`, "");
        notice = "[두 탭 모두 기본값 복원]";
      }
    }

    const n = this.plan(e || "", filters);
    let result;
    if (!n.positive.length && !n.negative.length && !n.random && n.languages.length < 2) {
      const ids = await this.nozomi(n.area, n.tag, n.language, t);
      result = await this.pages(ids, ids.length >= 25);
    } else {
      const s = JSON.stringify(n);
      HITOMI_STATE.search && HITOMI_STATE.search.key === s && 1 !== t || (HITOMI_STATE.search = { key: s, ids: await this.searchIds(n) });
      const r = HITOMI_STATE.search.ids;
      result = await this.pages(r.slice(25 * (t - 1), 25 * t), 25 * t < r.length);
    }

    if (notice) {
      result.list = [
        {
          name: notice,
          link: "/galleries/0.html",
          imageUrl: "",
          author: "",
          artist: "",
          genre: [],
          description: "",
          status: 1,
        },
        ...result.list,
      ];
    }
    return result;
  }
  isGalleryExcluded(gallery) {
    if (!this.defaultExcludesEnabled) return false;
    const rules = this.getExcludedTagRules();
    if (!rules.length) return false;
    const tags = gallery?.tags || [];
    for (const t of tags) {
      const tagName = String(t.tag || "").replace(/_/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
      if (!tagName) continue;
      const isFemale = "1" === String(t.female);
      const isMale = "1" === String(t.male);
      for (const rule of rules) {
        if (rule.tag !== tagName) continue;
        if (!rule.gender) return true;
        if (rule.gender === "female" && isFemale) return true;
        if (rule.gender === "male" && isMale) return true;
      }
    }
    return false;
  }
  async pages(e, t) {
    const a = await this.gg();
    return {
      list: (await this.pool(e, 6, async e => {
        try {
          const g = await this.gallery(e);
          if (this.isGalleryExcluded(g)) return null;
          return this.manga(g, a);
        } catch (e) { if (404 === e.status) return null; throw e; }
      })).filter(Boolean),
      hasNextPage: t
    };
  }
  galleryId(e) {
    const t = /-(\d+)\.html/.exec(e) || /(\d+)(?:\.(?:html|js))?\/?$/.exec(String(e).split(/[?#]/)[0]);
    if (!t) throw new Error(`갤러리 주소가 아닙니다: ${e}`);
    return t[1];
  }
  async gallery(e) {
    const t = hitomiUtf8((await this.request(`${HITOMI_LTN}/galleries/${e}.js`)).body),
      a = t.indexOf("var galleryinfo = ");
    if (a < 0) throw new Error("갤러리 정보를 찾지 못했습니다.");
    const n = JSON.parse(t.slice(a + 18).trim().replace(/;$/, ""));
    if (!Array.isArray(n.files) || !n.files.length) throw new Error("갤러리에 이미지가 없습니다.");
    return n;
  }
  names(e, t) { return (e || []).map(e => hitomiTitleCase(e[t])).filter(Boolean); }
  manga(e, t) {
    const a = String(e.id || this.galleryId(e.galleryurl)),
      useKo = this.koreanTagsEnabled,
      n = (e.tags || []).map(tagObj => {
        const rawTag = String(tagObj.tag || "").toLowerCase().trim();
        const koLabel = useKo ? HITOMI_TAG_KO[rawTag] : "";
        const label = koLabel || hitomiTitleCase(rawTag);
        const gender = "1" === String(tagObj.female) ? " ♀" : "1" === String(tagObj.male) ? " ♂" : "";
        return label + gender;
      }),
      s = this.names(e.artists, "artist"),
      r = this.names(e.groups, "group"),
      i = [];
    return e.japanese_title && i.push(`일본어 제목: ${e.japanese_title}`),
      e.parodys?.length && i.push(`시리즈: ${this.names(e.parodys, "parody").join(", ")}`),
      e.characters?.length && i.push(`캐릭터: ${this.names(e.characters, "character").join(", ")}`),
      i.push(`종류: ${e.type || "-"}`, `쪽수: ${e.files.length}`),
      e.language && i.push(`언어: ${e.language}`),
      {
        name: e.title || `Gallery ${a}`,
        link: e.galleryurl || `/galleries/${a}.html`,
        imageUrl: this.thumbnail(t, e.files[0]),
        author: (r.length ? r : s).join(", "),
        artist: s.join(", "),
        genre: n,
        description: i.join("\n"),
        status: 1
      };
  }
  async getDetail(e) {
    const t = this.galleryId(e), [a, n] = await Promise.all([this.gallery(t), this.gg()]),
      s = this.manga(a, n),
      r = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})([+-]\d{2})?/.exec(a.date || "");
    return s.chapters = [{
      name: `${a.type || "gallery"} · ${a.files.length}쪽`,
      url: s.link,
      scanlator: a.type || "",
      dateUpload: r ? String(Date.parse(`${r[1]}T${r[2]}${r[3] ? r[3] + ":00" : "Z"}`)) : null
    }], s;
  }
  async gg() {
    if (!HITOMI_STATE.gg || Date.now() - HITOMI_STATE.ggAt > 6e4) {
      const e = (await this.request(`${HITOMI_LTN}/gg.js?_=${Date.now()}`)).body,
        t = /var o = (\d)/.exec(e),
        a = /o = (\d); break;/.exec(e),
        n = /b: '(.+?)'/.exec(e);
      if (!t || !a || !n) throw new Error("gg.js 형식이 바뀌었습니다.");
      const s = new Set;
      for (const t of e.matchAll(/case (\d+):/g)) s.add(Number(t[1]));
      HITOMI_STATE.gg = { defaultOffset: Number(t[1]), caseOffset: Number(a[1]), cases: s, prefix: n[1] },
        HITOMI_STATE.ggAt = Date.now();
    }
    return HITOMI_STATE.gg;
  }
  imageId(e) {
    const t = /(..)(.)$/.exec(e);
    if (!t) throw new Error(`이미지 해시가 비정상입니다: ${e}`);
    return parseInt(t[2] + t[1], 16);
  }
  offset(e, t) { return e.cases.has(t) ? e.caseOffset : e.defaultOffset; }
  imageUrl(e, t, a) {
    const n = "avif" !== a || /\.(?:gif|webp)$/i.test(t.name || "") ? "webp" : "avif",
      s = this.imageId(t.hash);
    return `https://${"webp" === n ? "w" : "a"}${this.offset(e, s) + 1}.${HITOMI_CDN}/${e.prefix}${s}/${t.hash}.${n}`;
  }
  thumbnail(e, t) {
    const a = t.hash;
    return `https://${String.fromCharCode(97 + this.offset(e, this.imageId(a)))}tn.${HITOMI_CDN}/webpbigtn/${a.slice(-1)}/${a.slice(-3, -1)}/${a}.webp`;
  }
  async getPageList(e) {
    const t = this.galleryId(e), [a, n] = await Promise.all([this.gallery(t), this.gg()]),
      s = { ...this.getHeaders(), Referer: `https://hitomi.la/reader/${t}.html`, Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8" },
      r = this.imageFormat;
    return a.files.map(e => ({ url: this.imageUrl(n, e, r), headers: s }));
  }
  getFilterList() {
    const e = (e, t) => ({ type_name: "TextFilter", type: e, name: t, state: "" }),
      t = e => ({ type_name: "HeaderFilter", name: e });
    return [
      {
        type_name: "SelectFilter",
        type: "sort",
        name: "정렬",
        state: HITOMI_DEFAULT_SORT_INDEX,
        values: HITOMI_SORT_NAMES.map(([e, t]) => ({ type_name: "SelectOption", name: t, value: e }))
      },
      {
        type_name: "GroupFilter",
        type: "language",
        name: `언어 (기본 ${this.language})`,
        state: HITOMI_LANGS.map(([e, t]) => ({ type_name: "TriState", name: t, value: e, state: 0 }))
      },
      {
        type_name: "GroupFilter",
        type: "type",
        name: "종류",
        state: HITOMI_TYPES.map(([e, t]) => ({ type_name: "TriState", name: t, value: e, state: 0 }))
      },
      t("쉼표로 구분하고, 앞에 - 를 붙이면 제외합니다."),
      ...HITOMI_TEXT.map(([t, a]) => e(t, a)),
      t("예: female:big_breasts -type:anime language:thai"),
      e("raw", "직접 입력"),
      {
        type_name: "SelectFilter",
        type: "tabSave",
        name: "인기/최신 탭 저장",
        state: 0,
        values: TAB_ACTIONS.map(([value, name]) => ({ type_name: "SelectOption", name, value }))
      }
    ];
  }
  getSourcePreferences() {
    if (!this._syncingTags) {
      this._tagsMemo = null;
      try { this.customExcludedTags(); } catch (e) {}
    }
    const customTags = this.readJson(STORE_TAG_LINKS, []);
    const view = customTags.slice().reverse();

    return [
      {
        key: "language",
        listPreference: {
          title: "기본 언어",
          summary: "인기/최신 탭과 언어 필터 '기본' 에 쓰는 언어입니다.",
          valueIndex: 1,
          entries: HITOMI_LANGS.map(e => e[1]),
          entryValues: HITOMI_LANGS.map(e => e[0])
        }
      },
      {
        key: "image_format",
        listPreference: {
          title: "이미지 형식",
          summary: "WebP 는 모든 기기에서 보입니다. AVIF 는 용량이 1/3 정도지만 기기에 따라 표시되지 않을 수 있습니다.",
          valueIndex: 0,
          entries: ["WebP (호환)", "AVIF (저용량)"],
          entryValues: ["webp", "avif"]
        }
      },
      {
        key: this.tagAddKey(),
        editTextPreference: {
          title: "➕ 제외 태그 추가",
          summary: "제외할 태그를 추가합니다.",
          dialogTitle: "제외 태그 추가",
          dialogMessage: "예: Anal, Anal ♀, female:Anal",
          text: "",
          value: ""
        }
      },
      {
        key: this.tagRemoveKey(customTags),
        multiSelectListPreference: {
          title: "➖ 제외 태그 제거",
          summary: "제외 태그를 선택하고 확인을 누르세요.",
          entries: view.map(t => t.label || t.id),
          entryValues: view.map(t => t.id),
          values: []
        }
      }
    ];
  }
}

function hitomiTitleCase(e) {
  return String(e || "").toLowerCase().replace(/(^|\s)(\S)/g, (e, t, a) => t + a.toUpperCase());
}
function hitomiUtf8(e) {
  if (!/[\x80-\xff]/.test(e) || /[\u0100-\uffff]/.test(e)) return e;
  let t = "";
  for (let a = 0; a < e.length;) {
    const n = e.charCodeAt(a++);
    if (n < 128) { t += String.fromCharCode(n); continue; }
    const s = n >= 240 ? 3 : n >= 224 ? 2 : n >= 192 ? 1 : -1;
    if (s < 0 || a + s > e.length) return e;
    let r = n & (1 === s ? 31 : 2 === s ? 15 : 7);
    for (let t = 0; t < s; t++) {
      const t = e.charCodeAt(a++);
      if (128 != (192 & t)) return e;
      r = r << 6 | 63 & t;
    }
    t += String.fromCodePoint(r);
  }
  return t;
}
function hitomiUtf8Bytes(e) {
  const t = [];
  for (const a of String(e)) {
    const e = a.codePointAt(0);
    e < 128 ? t.push(e) : e < 2048 ? t.push(192 | e >> 6, 128 | 63 & e) : e < 65536 ? t.push(224 | e >> 12, 128 | e >> 6 & 63, 128 | 63 & e) : t.push(240 | e >> 18, 128 | e >> 12 & 63, 128 | e >> 6 & 63, 128 | 63 & e);
  }
  return Uint8Array.from(t);
}

const HITOMI_SHA_K = [
  1116352408, 1899447441, 3049323471, 3921009573, 961987163, 1508970993, 2453635748, 2870763221,
  3624381080, 310598401, 607225278, 1426881987, 1925078388, 2162078206, 2614888103, 3248222580,
  3835390401, 4022224774, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986,
  2554220882, 2821834349, 2952996808, 3210313671, 3336571891, 3584528711, 113926993, 338241895,
  666307205, 773529912, 1294757372, 1396182291, 1695183700, 1986661051, 2177026350, 2456956037,
  2730485921, 2820302411, 3259730800, 3345764771, 3516065817, 3600352804, 4094571909, 275423344,
  430227734, 506948616, 659060556, 883997877, 958139571, 1322822218, 1537002063, 1747873779,
  1955562222, 2024104815, 2227730452, 2361852424, 2428436474, 2756734187, 3204031479, 3329325298
];

function hitomiSha256(e) {
  const t = (e, t) => e >>> t | e << 32 - t,
    a = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225],
    n = new Uint8Array(e.length + 9 + 63 >> 6 << 6);
  n.set(e), n[e.length] = 128;
  const s = new DataView(n.buffer);
  s.setUint32(n.length - 8, Math.floor(e.length / 536870912)), s.setUint32(n.length - 4, 8 * e.length >>> 0);
  const r = new Uint32Array(64);
  for (let e = 0; e < n.length; e += 64) {
    for (let t = 0; t < 16; t++) r[t] = s.getUint32(e + 4 * t);
    for (let e = 16; e < 64; e++) {
      const a = t(r[e - 15], 7) ^ t(r[e - 15], 18) ^ r[e - 15] >>> 3,
        n = t(r[e - 2], 17) ^ t(r[e - 2], 19) ^ r[e - 2] >>> 10;
      r[e] = r[e - 16] + a + r[e - 7] + n >>> 0;
    }
    let [n, i, o, l, h, g, u, c] = a;
    for (let e = 0; e < 64; e++) {
      const a = c + (t(h, 6) ^ t(h, 11) ^ t(h, 25)) + (h & g ^ ~h & u) + HITOMI_SHA_K[e] + r[e] >>> 0,
        s = (t(n, 2) ^ t(n, 13) ^ t(n, 22)) + (n & i ^ n & o ^ i & o) >>> 0;
      c = u, u = g, g = h, h = l + a >>> 0, l = o, o = i, i = n, n = a + s >>> 0;
    }
    a[0] = a[0] + n >>> 0, a[1] = a[1] + i >>> 0, a[2] = a[2] + o >>> 0, a[3] = a[3] + l >>> 0,
      a[4] = a[4] + h >>> 0, a[5] = a[5] + g >>> 0, a[6] = a[6] + u >>> 0, a[7] = a[7] + c >>> 0;
  }
  const i = new Uint8Array(32), o = new DataView(i.buffer);
  return a.forEach((e, t) => o.setUint32(4 * t, e)), i;
}
