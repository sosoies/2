const mangayomiSources = [
  {
    id: 1934160801,
    name: "K-Hentai",
    lang: "ko",
    baseUrl: "https://k-hentai.org",
    version: "1.3.5",
    isNsfw: true,
  },
];

const EH_BASE_URL = "https://e-hentai.org";

// K-Hentai 작품 ID별 E-Hentai 직접 연결 주소
// 검색 결과에서 찾지 못하는 작품은 이곳에 정확한 갤러리 주소를 추가할 수 있습니다.
const EH_GALLERY_OVERRIDES = {
  "4410930": "https://e-hentai.org/g/4410930/f7271a0594/",
};
const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36";
const THUMBS = "https://khentai-t.siam-cdn.net";
const PAGE_SIZE = 50;
const MAX_OFFSET = 1000000;

// ==========================================
// [내장 차단 필터] 여기에 보고 추가하세요
// ==========================================
// 0. 분류 차단: 아래 번호의 분류는 목록에서 항상 뺍니다.
const BLOCKED_CATEGORIES = ["5"];

// 1. 갤러리 ID 차단 (예: "123456", "789012")
const BLOCKED_IDS = [
  // "123456",
];

// 2. 제목 / 원제 포함 단어 차단 (예: "NTR", "ai generated", "샘플")
const BLOCKED_TITLES = [
  // "차단할 제목 키워드",
];

// 3. 태그 차단 (예: "other:ai generated", "female:ntr", "scatology")
const BLOCKED_TAGS = [
  // "other:ai generated",
];

// 4. 작가 / 그룹명 차단 (예: "작가명", "서클명")
const BLOCKED_AUTHORS = [
  // "차단할 작가명",
];
// ==========================================

// 미성년자 성적 묘사 태그는 설정과 관계없이 항상 차단합니다.
const MINOR_TAGS = ["lolicon", "shotacon", "toddlercon"];
const hasMinorTag = (tags) =>
  tags.some((t) => MINOR_TAGS.includes(normalizeTagText(t).split(":").pop().trim()));

const CATEGORIES = [
  ["", "전체"],
  ["1", "동인지"],
  ["2", "만화"],
  ["3", "아티스트 CG"],
  ["4", "게임 CG"],
  ["6", "이미지셋"],
  ["7", "건전"],
  ["8", "코스프레"],
  ["9", "아시아"],
  ["10", "기타"],
  ["11", "비공개"],  
];

const LANGUAGES = [
  ["", "전체"],
  ["korean", "한국어"],
];

const SORTS = [
  ["id_desc", "최신순"],
  ["popular", "조회순"],
  ["id_asc", "오래된순"],
];

const normalizeTagText = (tag) =>
  String(tag || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const isBlockedId = (id) => {
  const targetId = String(id || "").trim();
  if (!targetId) return false;
  return BLOCKED_IDS.some((x) => String(x || "").trim() === targetId);
};

const isBlockedTitle = (...titles) => {
  const keywords = BLOCKED_TITLES.map((k) => String(k || "").trim().toLowerCase()).filter(Boolean);
  if (!keywords.length) return false;
  const combined = titles
    .map((t) => String(t || "").toLowerCase())
    .join(" ");
  if (!combined.trim()) return false;
  return keywords.some((kw) => combined.includes(kw));
};

const isBlockedTag = (tag) => {
  const normTag = normalizeTagText(tag);
  if (!normTag) return false;
  const blockedList = BLOCKED_TAGS.map(normalizeTagText).filter(Boolean);
  if (!blockedList.length) return false;

  const tagValueOnly = normTag.includes(":") ? normTag.split(":").slice(1).join(":").trim() : normTag;
  return blockedList.some((b) => {
    const bValueOnly = b.includes(":") ? b.split(":").slice(1).join(":").trim() : b;
    return normTag === b || tagValueOnly === b || normTag === bValueOnly || normTag.includes(b);
  });
};

const isBlockedAuthor = (authorText) => {
  const target = String(authorText || "").trim().toLowerCase();
  if (!target) return false;
  const blockedAuthors = BLOCKED_AUTHORS.map((a) => String(a || "").trim().toLowerCase()).filter(Boolean);
  return blockedAuthors.some((ba) => target.includes(ba));
};

const isBlockedEntry = ({ id = "", title = "", titleJpn = "", author = "", tags = [] } = {}) => {
  if (isBlockedId(id)) return true;
  if (isBlockedTitle(title, titleJpn)) return true;
  if (isBlockedAuthor(author)) return true;
  if (Array.isArray(tags) && tags.some((t) => isBlockedTag(t))) return true;
  return false;
};

const selectFilter = (type, name, values) => ({
  type_name: "SelectFilter",
  type,
  name,
  state: 0,
  values: values.map(([value, label]) => ({
    type_name: "SelectOption",
    name: label,
    value,
  })),
});

const flattenFilters = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "object") return Object.values(raw);
  return [];
};

const getSelectedFilterValue = (filters, type) => {
  const list = flattenFilters(filters);
  const found = list.find((item) => item && (item.type === type || item.name === type));
  if (!found) return "";

  const vals = Array.isArray(found.values) ? found.values : [];
  const rawState = found.state !== undefined && found.state !== null ? found.state : found.value;

  if (rawState && typeof rawState === "object") {
    if ("value" in rawState) return String(rawState.value ?? "");
    if ("name" in rawState && vals.length) {
      const foundByName = vals.find((v) => v && typeof v === "object" && v.name === rawState.name);
      if (foundByName && "value" in foundByName) return String(foundByName.value ?? "");
    }
  }

  if (vals.length) {
    const idx = Number(rawState);
    if (Number.isInteger(idx) && idx >= 0 && idx < vals.length) {
      const opt = vals[idx];
      if (opt && typeof opt === "object" && "value" in opt) return String(opt.value ?? "");
      return String(opt ?? "");
    }
    if (typeof rawState === "string" && rawState !== "") {
      const foundOpt = vals.find((v) =>
        v && typeof v === "object"
          ? String(v.value) === rawState || String(v.name) === rawState
          : String(v) === rawState
      );
      if (foundOpt) {
        return typeof foundOpt === "object" && "value" in foundOpt
          ? String(foundOpt.value ?? "")
          : String(foundOpt);
      }
    }
  }

  return rawState !== undefined && rawState !== null ? String(rawState) : "";
};

const getCategoryLabel = (categoryId) =>
  CATEGORIES.find(([id]) => String(id) === String(categoryId))?.[1] || (categoryId || "전체");

const getLanguageLabel = (langValue) =>
  LANGUAGES.find(([val]) => String(val) === String(langValue))?.[1] || (langValue || "전체");

const normalizeSearchQuery = (raw) => {
  const text = String(raw || "").trim();
  if (!text) return "";
  return text.replace(
    /(-?[a-z]+:)\s*([^:\s]+(?:\s+[^:\s]+)*)(?=\s+-?[a-z]+:|$)/gi,
    (_match, namespace, value) => `${namespace}${value.trim().replace(/\s+/g, "_")}`
  );
};

const cleanTitleForSearch = (title) =>
  String(title || "")
    .replace(/\[[^\]]*\]|\([^)]*\)|（[^）]*）|\{[^}]*\}|【[^】]*】|「[^」]*」|『[^』]*』/g, " ")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const decodeHtmlText = (value) =>
  String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/\s+/g, " ")
    .trim();

const is404Error = (err) => {
  if (!err) return false;
  const code = Number(err.statusCode ?? err.status ?? err.code ?? 0);
  if (code === 404) return true;
  const message = String(err.message || err);
  return /\b404\b|not found/i.test(message);
};

const GLOBAL_TITLE_CACHE =
  (globalThis.__KH_TITLE_CACHE__ = globalThis.__KH_TITLE_CACHE__ || new Map());
const GLOBAL_TOKEN_CACHE =
  (globalThis.__KH_TOKEN_CACHE__ = globalThis.__KH_TOKEN_CACHE__ || new Map());
const GLOBAL_EH_CACHE =
  (globalThis.__KH_EH_CACHE__ = globalThis.__KH_EH_CACHE__ || new Map());

class DefaultExtension extends MProvider {
  constructor() {
    super();
    this._memPref = {};
  }

  get supportsLatest() {
    return true;
  }

  get sourceKey() {
    return String(this.source?.id || "1934160801");
  }

  get client() {
    return (
      this._client ||
      (this._client = new Client({ timeout: 25, connectTimeout: 8 }))
    );
  }

  getPref(key) {
    try {
      const sp = new SharedPreferences();
      let val;
      if (typeof sp.getString === "function") {
        val = sp.getString(key, "");
      }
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
      if (typeof sp.setString === "function") {
        sp.setString(key, str);
      }
      if (typeof sp.set === "function") {
        sp.set(key, str);
      }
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

  get tabParams() {
    const category = this._decodeSavedValue(
      this.getPref(`latestCategory_${this.sourceKey}`),
      ""
    );
    const popularCategory = this._decodeSavedValue(
      this.getPref(`popularCategory_${this.sourceKey}`),
      ""
    );
    const language = this._decodeSavedValue(
      this.getPref(`latestLanguage_${this.sourceKey}`),
      ""
    );
    const popularLanguage = this._decodeSavedValue(
      this.getPref(`popularLanguage_${this.sourceKey}`),
      ""
    );
    const sort = this._decodeSavedValue(
      this.getPref(`latestSort_${this.sourceKey}`),
      "id_desc"
    ) || "id_desc";
    const popularSort = this._decodeSavedValue(
      this.getPref(`popularSort_${this.sourceKey}`),
      "popular"
    ) || "popular";

    return {
      category,
      popularCategory,
      language,
      popularLanguage,
      sort,
      popularSort,
    };
  }

  get baseUrl() {
    const customUrl = this.getPref("base_url").replace(/\/+$/, "");
    if (!customUrl) return this.source.baseUrl;
    if (!/^https?:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(customUrl)) {
      throw new Error("http:// 또는 https://로 시작하는 사이트 주소를 입력해 주세요.");
    }
    return customUrl;
  }

  getSourcePreferences() {
    return [
      {
        key: "base_url",
        editTextPreference: {
          title: "사이트 주소",
          summary: `비워 두면 ${this.source.baseUrl}`,
          value: "",
          dialogTitle: "사이트 주소",
          dialogMessage: "예: https://k-hentai.org",
        },
      },
    ];
  }

  getHeaders(_url, referer) {
    return {
      "User-Agent": USER_AGENT,
      Referer: referer || `${this.baseUrl}/`,
      Cookie: "nw=1",
    };
  }

  parseTarget(rawInput) {
    const str = String(rawInput || "").trim();
    const ehMatch = /^https?:\/\/e-hentai\.org\/g\/(\d+)\/([a-z0-9]+)\/?/i.exec(str);
    if (ehMatch) {
      const part = Number(/[?&]p=(\d+)/.exec(str)?.[1] || 0);
      return { kind: "eh", gid: ehMatch[1], token: ehMatch[2], part, titleHint: "" };
    }

    const qIdx = str.indexOf("?");
    const pathPart = qIdx >= 0 ? str.slice(0, qIdx) : str;
    const queryPart = qIdx >= 0 ? str.slice(qIdx + 1) : "";
    const match = /^(?:https?:\/\/[^/]+)?\/r\/(\d+)\/?$/i.exec(pathPart);
    if (!match) {
      throw new Error("K-Hentai 갤러리 주소가 아닙니다.");
    }

    let titleHint = "";
    if (queryPart) {
      const titleMatch = /(?:^|&)title=([^&]*)/.exec(queryPart);
      if (titleMatch) {
        try {
          titleHint = decodeURIComponent(titleMatch[1].replace(/\+/g, " "));
        } catch (_err) {
          titleHint = titleMatch[1];
        }
      }
    }

    const id = match[1];
    if (titleHint) {
      GLOBAL_TITLE_CACHE.set(id, titleHint);
    }

    return {
      kind: "kh",
      id,
      titleHint: titleHint || GLOBAL_TITLE_CACHE.get(id) || "",
    };
  }

  id(input) {
    const target = this.parseTarget(input);
    return target.kind === "eh" ? `eh:${target.gid}:${target.token}` : target.id;
  }

  async fetch(pathOrUrl, accept, customBase, referer) {
    const base = customBase || this.baseUrl;
    const url = /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : base + pathOrUrl;

    let response;
    try {
      response = await this.client.get(url, {
        ...this.getHeaders(url, referer),
        Accept: accept,
      });
    } catch (err) {
      if (is404Error(err)) {
        const e404 = new Error("NOT_FOUND_404");
        e404.statusCode = 404;
        e404.body = String(err?.body || "");
        throw e404;
      }
      throw err;
    }

    const status = Number(response?.statusCode ?? response?.status ?? response?.code ?? 0);
    if (status === 404) {
      const err404 = new Error("NOT_FOUND_404");
      err404.statusCode = 404;
      err404.body = String(response?.body ?? "");
      throw err404;
    }

    if (status && (status < 200 || status >= 300)) {
      throw new Error(`K-Hentai 요청에 실패했습니다 (HTTP ${status}).`);
    }

    return String(response?.body ?? "");
  }

  thumbnail(item) {
    const idNum = Number(item.id);
    const ext = /^[a-z0-9]+$/i.test(String(item.thumb_extension || ""))
      ? String(item.thumb_extension)
      : "";
    return Number.isSafeInteger(idNum) && ext
      ? `${THUMBS}/${Math.floor(idNum / 1000000)}/${Math.floor((idNum % 1000000) / 1000)}/${idNum % 1000}.${ext}`
      : String(item.thumb || "");
  }

  async listing(page, params, notice = "") {
    if (!Number.isSafeInteger(page) || page < 1) {
      throw new Error("올바른 페이지 번호가 아닙니다.");
    }

    const offset = PAGE_SIZE * (page - 1);
    if (offset > MAX_OFFSET) {
      return { list: [], hasNextPage: false };
    }

    const queryString = Object.entries({ ...params, offset: offset || "" })
      .filter(([, value]) => value !== "" && value != null)
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join("&");

    let items;
    try {
      items = JSON.parse(
        await this.fetch(`/ajax/search?${queryString}`, "application/json")
      );
    } catch (err) {
      throw err instanceof SyntaxError
        ? new Error("목록 형식이 올바르지 않습니다. 한국 밖에서는 열리지 않는 사이트입니다.")
        : err;
    }

    if (!Array.isArray(items)) {
      throw new Error("목록 형식이 올바르지 않습니다.");
    }

    const map = new Map();
    if (notice) {
      map.set("__notice__", {
        name: notice,
        link: "/r/0",
        imageUrl: "",
      });
    }

    const seenIds = new Set();
    for (const item of items) {
      const id = String(item?.id || "");
      const rawTitle = String(item?.title || item?.title_jpn || "").trim();
      const jpnTitle = String(item?.title_jpn || "").trim();
      if (/^\d+$/.test(id) && rawTitle) {
        GLOBAL_TITLE_CACHE.set(id, rawTitle);
      }

      // 목록에 E-Hentai 토큰이 있으면 저장해 두고 바로 연결에 씁니다.
      if (/^[a-f0-9]{10}$/i.test(String(item?.token || ""))) {
        GLOBAL_TOKEN_CACHE.set(id, String(item.token));
      }

      if (BLOCKED_CATEGORIES.includes(String(item?.category ?? ""))) {
        continue;
      }

      const itemTags = (Array.isArray(item?.tags) ? item.tags : []).map((t) =>
        Array.isArray(t?.tag) ? t.tag.join(":") : String(t)
      );
      if (hasMinorTag(itemTags) || isBlockedEntry({ id, title: rawTitle, titleJpn: jpnTitle, tags: itemTags })) {
        continue;
      }

      const displayName = rawTitle || (id ? `갤러리 ${id}` : "");
      if (/^\d+$/.test(id) && !seenIds.has(id) && !map.has(`/r/${id}`)) {
        seenIds.add(id);
        map.set(`/r/${id}`, {
          name: displayName,
          link: `/r/${id}`,
          imageUrl: this.thumbnail(item),
        });
      }
    }

    const list = [...map.values()];
    return {
      list,
      hasNextPage: items.length > 0 && offset + PAGE_SIZE <= MAX_OFFSET,
    };
  }

  getPopular(page) {
    const tp = this.tabParams;
    const rawQuery = normalizeSearchQuery("");
    const query =
      tp.popularLanguage && !/(?:^|\s)-?language:/i.test(rawQuery)
        ? `language:${tp.popularLanguage}`
        : rawQuery;

    return this.listing(page, {
      search: query,
      categories: tp.popularCategory,
      sort: tp.popularSort || "popular",
    });
  }

  getLatestUpdates(page) {
    const tp = this.tabParams;
    const rawQuery = normalizeSearchQuery("");
    const query =
      tp.language && !/(?:^|\s)-?language:/i.test(rawQuery)
        ? `language:${tp.language}`
        : rawQuery;

    return this.listing(page, {
      search: query,
      categories: tp.category,
      sort: tp.sort || "id_desc",
    });
  }

  search(query, page, filters) {
    const normalizedQuery = normalizeSearchQuery(query);
    const selectedCategory = getSelectedFilterValue(filters, "category");
    const selectedLang = getSelectedFilterValue(filters, "language");
    const effectiveSort = getSelectedFilterValue(filters, "sort") || "id_desc";
    const action = getSelectedFilterValue(filters, "tabSave") || "0";

    let notice = "";
    if (page === 1 && filters) {
      const catLabel = getCategoryLabel(selectedCategory);
      const langLabel = getLanguageLabel(selectedLang);
      const summary = `${catLabel} · ${langLabel} · ${effectiveSort}`;

      if (action === "1") {
        this.setPref(`popularCategory_${this.sourceKey}`, this._encodeSavedValue(selectedCategory));
        this.setPref(`popularLanguage_${this.sourceKey}`, this._encodeSavedValue(selectedLang));
        this.setPref(`popularSort_${this.sourceKey}`, this._encodeSavedValue(effectiveSort));
        notice = `[인기 탭 저장] ${summary}`;
      } else if (action === "2") {
        this.setPref(`latestCategory_${this.sourceKey}`, this._encodeSavedValue(selectedCategory));
        this.setPref(`latestLanguage_${this.sourceKey}`, this._encodeSavedValue(selectedLang));
        this.setPref(`latestSort_${this.sourceKey}`, this._encodeSavedValue(effectiveSort));
        notice = `[최신 탭 저장] ${summary}`;
      } else if (action === "3") {
        this.setPref(`popularCategory_${this.sourceKey}`, "");
        this.setPref(`popularLanguage_${this.sourceKey}`, "");
        this.setPref(`popularSort_${this.sourceKey}`, "");
        notice = "[인기 탭 기본값 복원]";
      } else if (action === "4") {
        this.setPref(`latestCategory_${this.sourceKey}`, "");
        this.setPref(`latestLanguage_${this.sourceKey}`, "");
        this.setPref(`latestSort_${this.sourceKey}`, "");
        notice = "[최신 탭 기본값 복원]";
      } else if (action === "5") {
        this.setPref(`popularCategory_${this.sourceKey}`, "");
        this.setPref(`popularLanguage_${this.sourceKey}`, "");
        this.setPref(`popularSort_${this.sourceKey}`, "");
        this.setPref(`latestCategory_${this.sourceKey}`, "");
        this.setPref(`latestLanguage_${this.sourceKey}`, "");
        this.setPref(`latestSort_${this.sourceKey}`, "");
        notice = "[두 탭 모두 기본값 복원]";
      }
    }

    const finalQuery =
      selectedLang && !/(?:^|\s)-?language:/i.test(normalizedQuery)
        ? [normalizedQuery, `language:${selectedLang}`].filter(Boolean).join(" ")
        : normalizedQuery;

    return this.listing(
      page,
      {
        search: finalQuery,
        categories: selectedCategory,
        sort: effectiveSort,
      },
      notice
    );
  }

  getFilterList() {
    return [
      selectFilter("sort", "정렬", SORTS),
      selectFilter("category", "분류", CATEGORIES),
      selectFilter("language", "언어", LANGUAGES),
      selectFilter("tabSave", "인기/최신 탭 저장", [
        ["0", "저장하지 않음"],
        ["1", "선택한 필터를 인기 탭에 저장"],
        ["2", "선택한 필터를 최신 탭에 저장"],
        ["3", "인기 탭 기본값 복원"],
        ["4", "최신 탭 기본값 복원"],
        ["5", "두 탭 모두 기본값 복원"],
      ]),
    ];
  }

  extractTitleFrom404Body(body) {
    if (!body) return "";
    const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(body);
    if (h1Match) {
      const text = h1Match[1].replace(/<[^>]+>/g, "").trim();
      if (text && !/404|not found/i.test(text)) return text;
    }
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(body);
    if (titleMatch) {
      const text = titleMatch[1].replace(/<[^>]+>/g, "").trim();
      if (text && !/404|not found/i.test(text)) return text;
    }
    return "";
  }

  // K-Hentai 작품 ID는 E-Hentai 갤러리 ID와 같으므로, 제목이 아니라 ID로 찾습니다.
  async findEHentaiGallery(kId, title, khBody = "") {
    if (GLOBAL_EH_CACHE.has(kId)) return GLOBAL_EH_CACHE.get(kId);

    const done = (token) => {
      const found = { gid: kId, token };
      GLOBAL_EH_CACHE.set(kId, found);
      return found;
    };

    const override = /\/g\/\d+\/([a-z0-9]+)/i.exec(
      (typeof EH_GALLERY_OVERRIDES !== "undefined" && EH_GALLERY_OVERRIDES[kId]) || ""
    );
    if (override) return done(override[1]);
    if (GLOBAL_TOKEN_CACHE.has(kId)) return done(GLOBAL_TOKEN_CACHE.get(kId));

    // K-Hentai 404 화면에 E-Hentai 링크가 있으면 그대로 씁니다. (최신작은 E-Hentai 검색에 늦게 반영됩니다)
    const linked = new RegExp(`\\\\?/g\\\\?/${kId}\\\\?/([a-f0-9]{10})`, "i").exec(khBody);
    if (linked) return done(linked[1]);

    // f_sh: 삭제 처리(expunged)된 갤러리 포함, f_sf*: 기본 필터 해제
    const options = "advsearch=1&f_sfl=on&f_sfu=on&f_sft=on";
    // 1순위: next=ID+1 목록의 첫 항목이 해당 ID입니다. 2순위: 원제 검색.
    const queries = [`next=${Number(kId) + 1}&${options}`];
    const core = String(title || "")
      .replace(/\[[^\]]*\]|\([^)]*\)|（[^）]*）|【[^】]*】/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (core) queries.push(`f_search=${encodeURIComponent(core)}&${options}`);

    const linkRegex = new RegExp(`/g/${kId}/([a-f0-9]{10})`, "i");
    let lastError = "";
    // 일반 갤러리를 먼저 찾고, 없으면 삭제 처리(expunged)된 갤러리를 찾습니다.
    for (const q of [...queries, ...queries.map((x) => `${x}&f_sh=on`)]) {
      try {
        const html = await this.fetch(
          `${EH_BASE_URL}/?${q}`,
          "text/html,*/*;q=0.8",
          EH_BASE_URL,
          `${EH_BASE_URL}/`
        );
        const match = linkRegex.exec(html);
        if (match) return done(match[1]);
      } catch (err) {
        lastError = String(err?.message || err);
      }
    }

    throw new Error(
      `E-Hentai에서 ID ${kId} 갤러리를 찾지 못했습니다. K-Hentai 화면에도 링크가 없습니다.${lastError ? ` (${lastError})` : ""}`
    );
  }

  async getEHentaiGalleryData(gid, token) {
    const galleryUrl = `${EH_BASE_URL}/g/${gid}/${token}/`;
    const firstHtml = await this.fetch(
      galleryUrl,
      "text/html,*/*;q=0.8",
      EH_BASE_URL,
      `${EH_BASE_URL}/`
    );

    const tagMatches = [...firstHtml.matchAll(/id=["']td_([^"']+)["']/gi)];
    const tags = tagMatches.map((m) => {
      const parts = m[1].split(":");
      const name = parts.pop().replace(/_/g, " ");
      return { tag: [parts.join(":") || "other", name] };
    });
    this.assertAllowed(tags);

    const extractPageUrls = (html) => {
      const matches = [
        ...String(html || "").matchAll(
          /href=["']((?:(?:https?:)?\/\/(?:www\.)?e-hentai\.org)?\/s\/[a-z0-9]+\/\d+-\d+)["']/gi
        ),
      ];
      return matches.map((m) =>
        /^https?:\/\//i.test(m[1]) ? m[1] : `${EH_BASE_URL}${m[1]}`
      );
    };

    const lengthMatch = /([\d,]+)\s*pages/i.exec(firstHtml);
    const totalPages = lengthMatch
      ? Number(lengthMatch[1].replace(/,/g, ""))
      : undefined;

    // 인덱스 한 쪽을 한 회차로 씁니다. 한 쪽의 장수는 E-Hentai 설정에 따라 다릅니다.
    const pageUrls = [...new Set(extractPageUrls(firstHtml))];
    const shown = /Showing\s+[\d,]+\s*-\s*([\d,]+)\s+of\s+([\d,]+)/i.exec(firstHtml);
    const perPart = shown ? Number(shown[1].replace(/,/g, "")) : pageUrls.length || 20;

    const titleMatch = /<h1\b[^>]*id=["']gn["'][^>]*>([\s\S]*?)<\/h1>/i.exec(firstHtml);
    const jpnMatch = /<h1\b[^>]*id=["']gj["'][^>]*>([\s\S]*?)<\/h1>/i.exec(firstHtml);
    const thumbMatch =
      /background(?:-image)?:\s*[^;]*url\(["']?([^)'"\s]+)/i.exec(firstHtml) ||
      /<img\b[^>]*id=["']gd1["'][^>]*src=["']([^"']+)/i.exec(firstHtml);

    return {
      _source: "e-hentai",
      _galleryUrl: galleryUrl,
      _pageUrls: pageUrls,
      _perPart: perPart,
      _extract: extractPageUrls,
      id: gid,
      title: titleMatch ? decodeHtmlText(titleMatch[1]) : `E-Hentai ${gid}`,
      title_jpn: jpnMatch ? decodeHtmlText(jpnMatch[1]) : "",
      thumb: thumbMatch ? thumbMatch[1].trim() : "",
      filecount: (shown ? Number(shown[2].replace(/,/g, "")) : totalPages) || pageUrls.length || undefined,
      tags,
    };
  }

  assertAllowed(tags) {
    const names = (Array.isArray(tags) ? tags : []).map((t) =>
      Array.isArray(t?.tag) ? t.tag.join(":") : String(t)
    );
    if (hasMinorTag(names) || names.some(isBlockedTag)) {
      throw new Error("차단 필터에 의해 숨겨진 항목입니다.");
    }
  }

  async gallery(input) {
    const data = await this.loadGallery(input);
    this.assertAllowed(data.tags);
    return data;
  }

  async loadGallery(input) {
    const target = this.parseTarget(input);
    if (target.kind === "eh") {
      return this.getEHentaiGalleryData(target.gid, target.token);
    }

    const idStr = target.id;
    try {
      const html = await this.fetch(`/r/${idStr}`, "text/html,*/*;q=0.8");
      const startIdx = html.indexOf("const gallery = {");
      if (startIdx < 0) {
        throw new Error(
          "갤러리 정보를 찾지 못했습니다. WebView에서 페이지를 확인해 주세요."
        );
      }

      let braceDepth = 0;
      let inString = false;
      for (let i = startIdx + 16; i < html.length; i++) {
        const ch = html[i];
        if (inString) {
          if ("\\" === ch) i++;
          else if ('"' === ch) inString = false;
        } else if ('"' === ch) {
          inString = true;
        } else if ("{" === ch) {
          braceDepth++;
        } else if ("}" === ch && 0 === --braceDepth) {
          try {
            return JSON.parse(html.slice(startIdx + 16, i + 1));
          } catch (_err) {
            break;
          }
        }
      }

      throw new Error("갤러리 정보 형식이 올바르지 않습니다.");
    } catch (err) {
      if (is404Error(err)) {
        const bodyTitle = this.extractTitleFrom404Body(err?.body);
        const hint =
          target.titleHint || GLOBAL_TITLE_CACHE.get(idStr) || bodyTitle || "";
        if (hint) GLOBAL_TITLE_CACHE.set(idStr, hint);

        return this.findEHentaiGallery(idStr, hint, err?.body).then((found) =>
          this.getEHentaiGalleryData(found.gid, found.token)
        );
      }
      throw err;
    }
  }

  async getDetail(input) {
    const target = this.parseTarget(input);
    const id = target.kind === "eh" ? `eh:${target.gid}:${target.token}` : target.id;
    const data = await this.gallery(input);

    const parsedTags = (Array.isArray(data.tags) ? data.tags : [])
      .map((item) => (Array.isArray(item?.tag) ? item.tag : []))
      .filter((pair) => pair.length === 2);

    const pickTagValues = (ns) =>
      parsedTags
        .filter(([key]) => key === ns)
        .map(([, val]) => val.replace(/_/g, " "));

    const authorText = [...pickTagValues("artist"), ...pickTagValues("group")].join(", ");
    const rawGenres = [
      ...new Set(
        parsedTags
          .filter(
            ([ns]) =>
              !["artist", "group", "language", "parody", "character"].includes(ns)
          )
          .map(([ns, val]) => `${ns}:${val.replace(/_/g, " ")}`)
      ),
    ];

    if (
      isBlockedEntry({
        id,
        title: data.title,
        titleJpn: data.title_jpn,
        author: authorText,
        tags: rawGenres,
      })
    ) {
      throw new Error("차단 필터에 의해 숨겨진 항목입니다.");
    }

    const filteredGenres = rawGenres.filter((g) => !isBlockedTag(g));
    const postedMs = 1000 * Number(data.posted);
    const catLabel = getCategoryLabel(data.category);

    return {
      name: String(data.title || data.title_jpn || `갤러리 ${id}`),
      // K-Hentai에서 연 작품은 주소를 유지해서, 새로고침할 때 K-Hentai를 다시 확인합니다.
      link: target.kind === "kh" ? `/r/${id}` : data._galleryUrl,
      imageUrl: this.thumbnail(data),
      author: authorText,
      description: [
        data._source === "e-hentai" && "출처: E-Hentai (ID 일치)",
        data.title_jpn && `원제: ${data.title_jpn}`,
        catLabel && `분류: ${catLabel}`,
        data.uploader && `업로더: ${data.uploader}`,
        data.filecount && `${data.filecount}장`,
        ...["language", "parody", "character"].map((ns) =>
          pickTagValues(ns).length ? `${ns}: ${pickTagValues(ns).join(", ")}` : ""
        ),
      ]
        .filter(Boolean)
        .join("\n"),
      genre: filteredGenres,
      status: 1,
      chapters: data._source === "e-hentai" ? this.ehChapters(data) : [
        {
          name: data.filecount ? `읽기 (${data.filecount}P)` : "읽기",
          url: data._galleryUrl || `/r/${id}`,
          dateUpload: Number.isFinite(postedMs) && postedMs > 0 ? String(postedMs) : null,
        },
      ],
    };
  }

  // 앱은 위쪽을 최신 회차로 보므로 뒤 묶음부터 반환합니다.
  ehChapters(data) {
    const total = Number(data.filecount) || data._pageUrls.length;
    const size = data._perPart;
    const count = Math.max(1, Math.ceil(total / size));
    return Array.from({ length: count }, (_v, i) => ({
      name: `${i + 1}화 (${i * size + 1}-${Math.min((i + 1) * size, total)}P)`,
      url: `${data._galleryUrl}?p=${i}`,
      dateUpload: null,
    })).reverse();
  }

  async ehImage(pageUrl, galleryUrl) {
    const html = await this.fetch(pageUrl, "text/html,*/*;q=0.8", EH_BASE_URL, galleryUrl);
    const tag = /<img\b[^>]*\bid=["']img["'][^>]*>/i.exec(html);
    const src = tag && /\bsrc=["']([^"']+)["']/i.exec(tag[0]);
    const url = src ? decodeHtmlText(src[1]) : "";
    if (/\/509s?\.gif/i.test(url)) {
      throw new Error("E-Hentai 이미지 조회 한도를 넘었습니다. 몇 시간 뒤에 다시 시도해 주세요.");
    }
    if (!/^https?:\/\//i.test(url)) {
      throw new Error("E-Hentai 이미지 주소를 읽지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }
    return { url, headers: this.getHeaders(url, pageUrl) };
  }

  async getPageList(input) {
    const data = await this.gallery(input);

    if (data._source === "e-hentai") {
      const part = this.parseTarget(input).part || 0;
      const pageUrls = part
        ? data._extract(
            await this.fetch(`${data._galleryUrl}?p=${part}`, "text/html,*/*;q=0.8", EH_BASE_URL, data._galleryUrl)
          )
        : data._pageUrls;
      const unique = [...new Set(pageUrls)];
      if (!unique.length) {
        throw new Error("E-Hentai에서 이 회차의 페이지를 찾지 못했습니다.");
      }
      // 3장씩 동시에 가져와서 순서대로 담습니다.
      const images = [];
      for (let i = 0; i < unique.length; i += 3) {
        images.push(
          ...(await Promise.all(
            unique.slice(i, i + 3).map((u) => this.ehImage(u, data._galleryUrl))
          ))
        );
      }
      return images;
    }

    const files = (Array.isArray(data.files) ? data.files : [])
      .map((f) => String(f?.image?.url || ""))
      .filter((url) => /^https?:\/\//.test(url));

    if (!files.length) {
      throw new Error(
        "갤러리에서 이미지를 찾지 못했습니다. WebView에서 페이지를 확인해 주세요."
      );
    }

    return files.map((url) => ({ url, headers: this.getHeaders() }));
  }
}
