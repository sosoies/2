const mangayomiSources = [
  {
    name: "K-Hentai",
    baseUrl: "https://k-hentai.org",
    version: "1.4.0",
  },
];

const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36";
const THUMBS = "https://khentai-t.siam-cdn.net";
const PAGE_SIZE = 50;
const MAX_OFFSET = 1000000;

// ==========================================
// [내장 차단 필터] 여기에 보고 추가하세요
// ==========================================
// 0. 분류 차단: 아래 번호의 분류는 목록에서 항상 뺍니다.
const BLOCKED_CATEGORIES = ["4", "5", "7", "8", "9"];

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
  "male:yaoi",
  "male:males only",
  "male:furry",
  "female:furry",
  "female:insect_girl",
  "female:insect",
  "male:amputee",
  "female:amputee",
  "male:guro",
  "female:guro",
  "male:snuff",
  "female:snuff",
  "male:scat",
  "female:scat",
  "male:necrophilia",
  "female:necrophilia",
  "female:robot",
  "female:goblin",
  "male:goblin",
  "female:shemale",
  "female:bbw",
  "male:pegging",
  // "other:ai generated",
];

// 4. 작가 / 그룹명 차단 (예: "작가명", "서클명")
const BLOCKED_AUTHORS = [
  // "차단할 작가명",
];
// ==========================================

const CATEGORIES = [
  ["", "전체"],
  ["1", "동인지"],
  ["2", "만화"],
  ["3", "아티스트 CG"],
  ["6", "이미지셋"],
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

const TAB_ACTIONS = [
  ["0", "저장하지 않음"],
  ["1", "선택한 필터를 인기 탭에 저장"],
  ["2", "선택한 필터를 최신 탭에 저장"],
  ["3", "인기 탭 기본값 복원"],
  ["4", "최신 탭 기본값 복원"],
  ["5", "두 탭 모두 기본값 복원"],
];

const normalizeTagText = (tag) =>
  String(tag || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const isBlockedId = (id) => {
  const targetId = String(id || "").trim();
  return Boolean(targetId) && BLOCKED_IDS.some((x) => String(x || "").trim() === targetId);
};

const isBlockedTitle = (...titles) => {
  const keywords = BLOCKED_TITLES.map((k) => String(k || "").trim().toLowerCase()).filter(Boolean);
  if (!keywords.length) return false;
  const combined = titles.map((t) => String(t || "").toLowerCase()).join(" ").trim();
  return Boolean(combined) && keywords.some((kw) => combined.includes(kw));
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
  return BLOCKED_AUTHORS
    .map((a) => String(a || "").trim().toLowerCase())
    .filter(Boolean)
    .some((ba) => target.includes(ba));
};

const isBlockedEntry = ({ id = "", title = "", titleJpn = "", author = "", tags = [] } = {}) =>
  isBlockedId(id) ||
  isBlockedTitle(title, titleJpn) ||
  isBlockedAuthor(author) ||
  (Array.isArray(tags) && tags.some(isBlockedTag));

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

// 접두사 없는 일반 검색어/태그를 male:<tag> 및 female:<tag> 모두 포함하도록 확장
const expandSearchQuery = (raw) => {
  const text = String(raw || "").trim();
  if (!text) return "";

  const tokens = text.match(/-?[a-z]+:\S+|"[^"]+"|\S+/gi) || [];
  return tokens
    .map((token) => {
      const trimmed = token.trim();
      if (!trimmed) return "";

      // 이미 네임스페이스(male:, female:, language: 등)가 붙은 경우 그대로 유지
      if (/^-?[a-z]+:/i.test(trimmed)) {
        return trimmed;
      }

      // 논리 연산자나 따옴표 표현식인 경우 그대로 유지
      if (/^(AND|OR|NOT)$/i.test(trimmed) || /^".*"$/.test(trimmed)) {
        return trimmed;
      }

      const tagVal = trimmed.replace(/_/g, " ").replace(/\s+/g, "_").trim();
      if (!tagVal) return trimmed;

      return `(male:${tagVal} OR female:${tagVal})`;
    })
    .filter(Boolean)
    .join(" ");
};

const is404Error = (err) => {
  if (!err) return false;
  const code = Number(err.statusCode ?? err.status ?? err.code ?? 0);
  if (code === 404) return true;
  return /\b404\b|not found/i.test(String(err.message || err));
};

const GLOBAL_TITLE_CACHE =
  (globalThis.__KH_TITLE_CACHE__ = globalThis.__KH_TITLE_CACHE__ || new Map());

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
    return this._client || (this._client = new Client({ timeout: 25, connectTimeout: 8 }));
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
    return {
      category: this._decodeSavedValue(this.getPref(`latestCategory_${this.sourceKey}`), ""),
      popularCategory: this._decodeSavedValue(this.getPref(`popularCategory_${this.sourceKey}`), ""),
      language: this._decodeSavedValue(this.getPref(`latestLanguage_${this.sourceKey}`), ""),
      popularLanguage: this._decodeSavedValue(this.getPref(`popularLanguage_${this.sourceKey}`), ""),
      sort: this._decodeSavedValue(this.getPref(`latestSort_${this.sourceKey}`), "id_desc") || "id_desc",
      popularSort: this._decodeSavedValue(this.getPref(`popularSort_${this.sourceKey}`), "popular") || "popular",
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
    return this.parseTarget(input).id;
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
      items = JSON.parse(await this.fetch(`/ajax/search?${queryString}`, "application/json"));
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

      if (BLOCKED_CATEGORIES.includes(String(item?.category ?? ""))) {
        continue;
      }

      const itemTags = (Array.isArray(item?.tags) ? item.tags : []).map((t) =>
        Array.isArray(t?.tag) ? t.tag.join(":") : String(t)
      );
      if (isBlockedEntry({ id, title: rawTitle, titleJpn: jpnTitle, tags: itemTags })) {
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

    return {
      list: [...map.values()],
      hasNextPage: items.length > 0 && offset + PAGE_SIZE <= MAX_OFFSET,
    };
  }

  getPopular(page) {
    const tp = this.tabParams;
    const query = tp.popularLanguage ? `language:${tp.popularLanguage}` : "";
    return this.listing(page, {
      search: query,
      categories: tp.popularCategory,
      sort: tp.popularSort || "popular",
    });
  }

  getLatestUpdates(page) {
    const tp = this.tabParams;
    const query = tp.language ? `language:${tp.language}` : "";
    return this.listing(page, {
      search: query,
      categories: tp.category,
      sort: tp.sort || "id_desc",
    });
  }

  search(query, page, filters) {
    const normalizedQuery = normalizeSearchQuery(query);
    const expandedQuery = expandSearchQuery(normalizedQuery);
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
      selectedLang && !/(?:^|\s)-?language:/i.test(expandedQuery)
        ? [expandedQuery, `language:${selectedLang}`].filter(Boolean).join(" ")
        : expandedQuery;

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
      selectFilter("tabSave", "인기/최신 탭 저장", TAB_ACTIONS),
    ];
  }

  assertAllowed(tags) {
    const names = (Array.isArray(tags) ? tags : []).map((t) =>
      Array.isArray(t?.tag) ? t.tag.join(":") : String(t)
    );
    if (names.some(isBlockedTag)) {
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
    const idStr = target.id;
    try {
      const html = await this.fetch(`/r/${idStr}`, "text/html,*/*;q=0.8");
      const startIdx = html.indexOf("const gallery = {");
      if (startIdx < 0) {
        throw new Error("갤러리 정보를 찾지 못했습니다. WebView에서 페이지를 확인해 주세요.");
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
        throw new Error("아직 K-Hentai에 올라오지 않은 작품입니다.");
      }
      throw err;
    }
  }

  async getDetail(input) {
    const id = this.parseTarget(input).id;
    const data = await this.gallery(input);

    const parsedTags = (Array.isArray(data.tags) ? data.tags : [])
      .map((item) => (Array.isArray(item?.tag) ? item.tag : []))
      .filter((pair) => pair.length === 2);

    const pickTagValues = (ns) =>
      parsedTags.filter(([key]) => key === ns).map(([, val]) => val.replace(/_/g, " "));

    const authorText = [...pickTagValues("artist"), ...pickTagValues("group")].join(", ");
    const rawGenres = [
      ...new Set(
        parsedTags
          .filter(([ns]) => !["artist", "group", "language", "parody", "character"].includes(ns))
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

    const postedMs = 1000 * Number(data.posted);
    const catLabel = getCategoryLabel(data.category);

    return {
      name: String(data.title || data.title_jpn || `갤러리 ${id}`),
      link: `/r/${id}`,
      imageUrl: this.thumbnail(data),
      author: authorText,
      description: [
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
      genre: rawGenres.filter((g) => !isBlockedTag(g)),
      status: 1,
      chapters: [
        {
          name: data.filecount ? `읽기 (${data.filecount}P)` : "읽기",
          url: `/r/${id}`,
          dateUpload: Number.isFinite(postedMs) && postedMs > 0 ? String(postedMs) : null,
        },
      ],
    };
  }

  async getPageList(input) {
    const data = await this.gallery(input);

    const files = (Array.isArray(data.files) ? data.files : [])
      .map((f) => String(f?.image?.url || ""))
      .filter((url) => /^https?:\/\//.test(url));

    if (!files.length) {
      throw new Error("갤러리에서 이미지를 찾지 못했습니다. WebView에서 페이지를 확인해 주세요.");
    }

    return files.map((url) => ({ url, headers: this.getHeaders() }));
  }
}
