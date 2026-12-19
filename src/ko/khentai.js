const mangayomiSources = [
  {
    name: "K-Hentai",
    baseUrl: "https://k-hentai.org",
    version: "1.0.0",
  },
];

const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36";
const THUMBS = "https://khentai-t.siam-cdn.net";
const PAGE_SIZE = 50;
const MAX_OFFSET = 1000000;
// 필터로 걸러지는 항목이 많아도 목록이 끊기지 않도록, 앱 1페이지당 사이트 페이지를 여러 장 가져온다.
const RAW_PAGES_PER_PAGE = 2; // 기본 언어 필터가 켜진 목록 탭에서만 사용 (그 외 1장)
const REQUEST_GAP_MS = 400;
const RETRY_DELAYS_MS = [1500, 3500, 7000];

const BLOCKED_CATEGORIES = ["4", "5", "7", "8", "9", "10", "11"];
const BLOCKED_TAGS = [
  "male:amputee", "male:anal", "male:autofellatio", "male:dickgirl_on_male", "female:farting", "male:furry", "male:guro", "male:goblin", "male:males only", "male:necrophilia", "male:pegging", "male:snuff", "male:scat", "male:vomit", "male:yaoi",
  "female:amputee", "female:autofellatio", "female:bbw", "female:coprophagi", "female:dickgirl_on_dickgirl", "female:furry", "female:goblin", "female:guro", "female:insect_girl", "female:insect", "female:necrophilia", "female:robot",
  "female:snuff", "female:scat", "female:shemale", "female:weight_gain", "mixed:animal_on_animal", "mixed:frottage", "other:3d", "other:3d_imageset", "other:3d_non-h", "other:ai_non-h", "other:anaglyph"
];

const CATEGORIES = [
  ["1", "동인지"],
  ["2", "만화"],
  ["3", "아티스트 CG"],
  ["6", "이미지셋"],
  ["10", "기타"],
];

const LANGUAGES = [
  ["korean", "한국어"],
  ["japanese", "일본어"],
  ["english", "영어"],
];

// [필터 키, 라벨, 접두사] - 비어 두면 입력값 그대로 사용
const TAG_INPUT_FIELDS = [
  ["artist", "작가", "artist"],
  ["group", "그룹", "group"],
  ["series", "시리즈", "parody"],
  ["character", "캐릭터", "character"],
  ["male", "남성 태그", "male"],
  ["female", "여성 태그", "female"],
  ["tag", "태그", ""],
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

const hasBlockedTag = (tags) =>
  Array.isArray(tags) &&
  tags.some((t) => isBlockedTag(Array.isArray(t?.tag) ? t.tag.join(":") : String(t)));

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

const textFilter = (type, name, state = "") => ({
  type_name: "TextFilter",
  type,
  name,
  state,
});

const triStateGroupFilter = (type, name, entries) => ({
  type_name: "GroupFilter",
  type,
  name,
  state: entries.map(([value, label]) => ({
    type_name: "TriState",
    name: label,
    value,
    state: 0,
  })),
});

const flattenFilters = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "object") return Object.values(raw);
  return [];
};

const findFilterItem = (filters, type) =>
  flattenFilters(filters).find((item) => item && (item.type === type || item.name === type));

const getSelectedFilterValue = (filters, type) => {
  const found = findFilterItem(filters, type);
  if (!found) return "";

  const vals = Array.isArray(found.values) ? found.values : [];
  const rawState = found.state !== undefined && found.state !== null ? found.state : found.value;

  if (rawState && typeof rawState === "object" && !Array.isArray(rawState)) {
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

const getTextFilterValue = (filters, type) => {
  const found = findFilterItem(filters, type);
  if (!found) return "";
  const rawState = found.state !== undefined && found.state !== null ? found.state : found.value;
  return typeof rawState === "string" || typeof rawState === "number" ? String(rawState).trim() : "";
};

const getTriStateValues = (filters, type, targetState) => {
  const found = findFilterItem(filters, type);
  const rawState = found?.state;
  if (!Array.isArray(rawState)) return [];
  return rawState
    .filter((entry) => entry && typeof entry === "object" && Number(entry.state) === targetState)
    .map((entry) => String(entry.value ?? entry.name ?? "").trim())
    .filter(Boolean);
};

const parseCsvIds = (raw) =>
  [
    ...new Set(
      String(raw || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    ),
  ];

const getCategoryLabel = (categoryValue, excludedValue = "") => {
  const inc = parseCsvIds(categoryValue);
  const exc = parseCsvIds(excludedValue);
  const parts = [];
  if (inc.length) {
    parts.push(
      inc.map((id) => CATEGORIES.find(([catId]) => String(catId) === String(id))?.[1] || id).join(", ")
    );
  }
  if (exc.length) {
    parts.push(
      exc
        .map((id) => `-${CATEGORIES.find(([catId]) => String(catId) === String(id))?.[1] || id}`)
        .join(", ")
    );
  }
  return parts.length ? parts.join(", ") : "전체";
};

const getLanguageLabel = (langValue, excludedLangValue = "") => {
  const inc = parseCsvIds(langValue);
  const exc = parseCsvIds(excludedLangValue);
  const parts = [];
  if (inc.length) {
    parts.push(
      inc.map((code) => LANGUAGES.find(([val]) => String(val) === String(code))?.[1] || code).join(", ")
    );
  }
  if (exc.length) {
    parts.push(
      exc
        .map((code) => `-${LANGUAGES.find(([val]) => String(val) === String(code))?.[1] || code}`)
        .join(", ")
    );
  }
  return parts.length ? parts.join(", ") : "전체";
};

const normalizeSearchQuery = (raw) => {
  const text = String(raw || "").trim();
  if (!text) return "";
  return text.replace(
    /(-?[a-z]+:)\s*([^:\s]+(?:\s+[^:\s]+)*)(?=\s+-?[a-z]+:|$)/gi,
    (_match, namespace, value) => `${namespace}${value.trim().replace(/\s+/g, "_")}`
  );
};

const buildFieldTokens = (rawText, prefix) => {
  if (!String(rawText || "").trim()) return [];
  const tokens = [];
  for (const part of String(rawText).split(",")) {
    const trimmed = part.trim().toLowerCase();
    if (!trimmed || trimmed === "-") continue;
    const isNegated = trimmed.startsWith("-");
    const body = (isNegated ? trimmed.slice(1) : trimmed).trim().replace(/\s+/g, "_");
    if (!body) continue;
    if (/^-?[a-z]+:/.test(body)) {
      tokens.push(isNegated && !body.startsWith("-") ? `-${body}` : body);
    } else if (prefix) {
      tokens.push(`${isNegated ? "-" : ""}${prefix}:${body}`);
    } else {
      tokens.push(`${isNegated ? "-" : ""}${body}`);
    }
  }
  return tokens;
};

const mergeSearchTokens = (...chunks) => {
  const seen = new Set();
  const result = [];
  for (const chunk of chunks) {
    for (const token of String(chunk || "").trim().split(/\s+/).filter(Boolean)) {
      const key = token.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(token);
      }
    }
  }
  return result.join(" ");
};

// 같은 제목의 서로 다른 작품을 앱이 같은 작품으로 합치지 않도록,
// 제목 뒤에 보이지 않는 문자(ZWSP=0, ZWNJ=1)로 갤러리 ID를 이진수로 붙인다.
const uniqueName = (title, id) => {
  const num = Number(id);
  if (!Number.isSafeInteger(num) || num < 0) return String(title);
  const bits = num
    .toString(2)
    .split("")
    .map((b) => (b === "1" ? "\u200c" : "\u200b"))
    .join("");
  return `${title}${bits}`;
};

// 언어가 아닌 표식용 language 태그 (언어 없음으로 취급)
const NON_LANGUAGE_TAGS = new Set(["translated", "rewrite", "speechless", "text cleaned"]);

const getItemLanguages = (item) => {
  const langs = new Set();
  const tags = Array.isArray(item?.tags) ? item.tags : [];
  for (const t of tags) {
    const pair = Array.isArray(t?.tag) ? t.tag : [];
    if (pair[0] === "language") {
      const v = normalizeTagText(pair[1]);
      if (v && !NON_LANGUAGE_TAGS.has(v)) langs.add(v);
    }
  }
  const direct = normalizeTagText(item?.language ?? item?.lang ?? "");
  if (direct && !NON_LANGUAGE_TAGS.has(direct)) langs.add(direct);
  return langs;
};

// 한국어가 있으면 표시, 언어 정보가 아예 없으면 표시, 다른 언어만 있으면 숨김
const passesKoreanDefault = (item) => {
  const langs = getItemLanguages(item);
  return langs.size === 0 || langs.has("korean");
};

const is429Error = (err) => {
  if (!err) return false;
  const code = Number(err.statusCode ?? err.status ?? err.code ?? 0);
  if (code === 429) return true;
  return /\b429\b|too many requests/i.test(String(err.message || err));
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
      excludedCategory: this._decodeSavedValue(this.getPref(`latestExcludedCategory_${this.sourceKey}`), ""),
      popularCategory: this._decodeSavedValue(this.getPref(`popularCategory_${this.sourceKey}`), ""),
      popularExcludedCategory: this._decodeSavedValue(
        this.getPref(`popularExcludedCategory_${this.sourceKey}`),
        ""
      ),
      language: this._decodeSavedValue(this.getPref(`latestLanguage_${this.sourceKey}`), ""),
      excludedLanguage: this._decodeSavedValue(this.getPref(`latestExcludedLanguage_${this.sourceKey}`), ""),
      popularLanguage: this._decodeSavedValue(this.getPref(`popularLanguage_${this.sourceKey}`), ""),
      popularExcludedLanguage: this._decodeSavedValue(
        this.getPref(`popularExcludedLanguage_${this.sourceKey}`),
        ""
      ),
      sort: this._decodeSavedValue(this.getPref(`latestSort_${this.sourceKey}`), "id_desc") || "id_desc",
      popularSort: this._decodeSavedValue(this.getPref(`popularSort_${this.sourceKey}`), "popular") || "popular",
      search: this._decodeSavedValue(this.getPref(`latestSearch_${this.sourceKey}`), ""),
      popularSearch: this._decodeSavedValue(this.getPref(`popularSearch_${this.sourceKey}`), ""),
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
      const errHttp = new Error(`K-Hentai 요청에 실패했습니다 (HTTP ${status}).`);
      errHttp.statusCode = status;
      throw errHttp;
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

  _itemMatchesExcludedLanguage(item, blockedLangs) {
    if (!blockedLangs.size) return false;
    const langStr = String(item?.language ?? item?.lang ?? "").toLowerCase();
    if (langStr && blockedLangs.has(langStr)) return true;
    const tags = Array.isArray(item?.tags) ? item.tags : [];
    return tags.some((t) => {
      const pair = Array.isArray(t?.tag) ? t.tag : [];
      return pair[0] === "language" && blockedLangs.has(String(pair[1] || "").toLowerCase());
    });
  }

  async listing(
    page,
    params,
    notice = "",
    excludedCategories = [],
    excludedLanguages = [],
    koreanDefault = false
  ) {
    if (!Number.isSafeInteger(page) || page < 1) {
      throw new Error("올바른 페이지 번호가 아닙니다.");
    }

    const blockedCats = new Set([
      ...BLOCKED_CATEGORIES.map(String),
      ...parseCsvIds(excludedCategories),
    ]);
    const blockedLangs = new Set(parseCsvIds(excludedLanguages).map((l) => l.toLowerCase()));

    const fetchRaw = async (offset) => {
      const queryString = Object.entries({ ...params, offset: offset || "" })
        .filter(([, value]) => value !== "" && value != null)
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join("&");
      let data;
      try {
        data = JSON.parse(await this.fetch(`/ajax/search?${queryString}`, "application/json"));
      } catch (err) {
        throw err instanceof SyntaxError
          ? new Error("목록 형식이 올바르지 않습니다. 한국 밖에서는 열리지 않는 사이트입니다.")
          : err;
      }
      if (!Array.isArray(data)) {
        throw new Error("목록 형식이 올바르지 않습니다.");
      }
      return data;
    };

    const rawPages = koreanDefault ? RAW_PAGES_PER_PAGE : 1;
    const baseOffset = PAGE_SIZE * rawPages * (page - 1);
    if (baseOffset > MAX_OFFSET) {
      return { list: [], hasNextPage: false };
    }

    const fetchRawRetry = async (offset) => {
      for (let attempt = 0; ; attempt++) {
        try {
          return await fetchRaw(offset);
        } catch (err) {
          if (!is429Error(err) || attempt >= RETRY_DELAYS_MS.length) throw err;
          await sleep(RETRY_DELAYS_MS[attempt]);
        }
      }
    };

    // 요청은 하나씩 순서대로 보낸다 (동시 요청은 429 원인).
    const batches = [];
    const offsets = [];
    for (let i = 0; i < rawPages; i++) {
      const off = baseOffset + PAGE_SIZE * i;
      if (off > MAX_OFFSET) break;
      if (i > 0) await sleep(REQUEST_GAP_MS);
      offsets.push(off);
      batches.push(await fetchRawRetry(off));
    }
    const items = batches.flat();
    const lastBatch = batches[batches.length - 1];
    const lastOffset = offsets[offsets.length - 1];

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
      if (/^\d+$/.test(id) && rawTitle) {
        GLOBAL_TITLE_CACHE.set(id, rawTitle);
      }

      if (blockedCats.has(String(item?.category ?? ""))) {
        continue;
      }

      if (this._itemMatchesExcludedLanguage(item, blockedLangs)) {
        continue;
      }

      if (hasBlockedTag(item?.tags)) {
        continue;
      }

      if (koreanDefault && !passesKoreanDefault(item)) {
        continue;
      }

      const displayName = rawTitle || (id ? `갤러리 ${id}` : "");
      if (/^\d+$/.test(id) && !seenIds.has(id) && !map.has(`/r/${id}`)) {
        seenIds.add(id);
        map.set(`/r/${id}`, {
          name: uniqueName(displayName, id),
          link: `/r/${id}`,
          imageUrl: this.thumbnail(item),
        });
      }
    }

    return {
      list: [...map.values()],
      hasNextPage:
        Array.isArray(lastBatch) && lastBatch.length > 0 && lastOffset + PAGE_SIZE <= MAX_OFFSET,
    };
  }

  getPopular(page) {
    const tp = this.tabParams;
    const langTokens = [];
    const incLangs = parseCsvIds(tp.popularLanguage);
    const excLangs = parseCsvIds(tp.popularExcludedLanguage);
    if (incLangs.length) langTokens.push(`language:${incLangs[0]}`);
    for (const l of excLangs) langTokens.push(`-language:${l}`);

    return this.listing(
      page,
      {
        search: mergeSearchTokens(tp.popularSearch, langTokens.join(" ")),
        categories: tp.popularCategory,
        sort: tp.popularSort || "popular",
      },
      "",
      tp.popularExcludedCategory,
      tp.popularExcludedLanguage,
      !incLangs.length && !excLangs.length
    );
  }

  getLatestUpdates(page) {
    const tp = this.tabParams;
    const langTokens = [];
    const incLangs = parseCsvIds(tp.language);
    const excLangs = parseCsvIds(tp.excludedLanguage);
    if (incLangs.length) langTokens.push(`language:${incLangs[0]}`);
    for (const l of excLangs) langTokens.push(`-language:${l}`);

    return this.listing(
      page,
      {
        search: mergeSearchTokens(tp.search, langTokens.join(" ")),
        categories: tp.category,
        sort: tp.sort || "id_desc",
      },
      "",
      tp.excludedCategory,
      tp.excludedLanguage,
      !incLangs.length && !excLangs.length
    );
  }

  search(query, page, filters) {
    const normalizedQuery = normalizeSearchQuery(query);
    const includedCategories = getTriStateValues(filters, "category", 1).filter(
      (id) => !BLOCKED_CATEGORIES.includes(id)
    );
    const excludedCategories = getTriStateValues(filters, "category", 2).filter(
      (id) => !BLOCKED_CATEGORIES.includes(id)
    );
    const includedLanguages = getTriStateValues(filters, "language", 1).map((l) => l.toLowerCase());
    const excludedLanguages = getTriStateValues(filters, "language", 2).map((l) => l.toLowerCase());
    const effectiveSort = getSelectedFilterValue(filters, "sort") || "id_desc";
    const action = getSelectedFilterValue(filters, "tabSave") || "0";

    const mergedCategories = [...new Set(includedCategories)].join(",");
    const mergedExcludedCategories = [...new Set(excludedCategories)].join(",");
    const mergedLangs = [...new Set(includedLanguages)];
    const mergedExcludedLangs = [...new Set(excludedLanguages)];

    const extraTokens = [];
    for (const [key, _label, prefix] of TAG_INPUT_FIELDS) {
      const val = getTextFilterValue(filters, key);
      if (val) {
        extraTokens.push(...buildFieldTokens(val, prefix));
      }
    }

    const savedSearch = mergeSearchTokens(normalizedQuery, extraTokens.join(" "));

    let notice = "";
    if (page === 1 && filters) {
      const catLabel = getCategoryLabel(mergedCategories, mergedExcludedCategories);
      const langLabel = getLanguageLabel(mergedLangs.join(","), mergedExcludedLangs.join(","));
      const tagSummary = savedSearch ? ` · ${savedSearch}` : "";
      const summary = `${catLabel} · ${langLabel} · ${effectiveSort}${tagSummary}`;

      if (action === "1") {
        this.setPref(`popularCategory_${this.sourceKey}`, this._encodeSavedValue(mergedCategories));
        this.setPref(
          `popularExcludedCategory_${this.sourceKey}`,
          this._encodeSavedValue(mergedExcludedCategories)
        );
        this.setPref(`popularLanguage_${this.sourceKey}`, this._encodeSavedValue(mergedLangs[0] || ""));
        this.setPref(
          `popularExcludedLanguage_${this.sourceKey}`,
          this._encodeSavedValue(mergedExcludedLangs.join(","))
        );
        this.setPref(`popularSort_${this.sourceKey}`, this._encodeSavedValue(effectiveSort));
        this.setPref(`popularSearch_${this.sourceKey}`, this._encodeSavedValue(savedSearch));
        notice = `[인기 탭 저장] ${summary}`;
      } else if (action === "2") {
        this.setPref(`latestCategory_${this.sourceKey}`, this._encodeSavedValue(mergedCategories));
        this.setPref(
          `latestExcludedCategory_${this.sourceKey}`,
          this._encodeSavedValue(mergedExcludedCategories)
        );
        this.setPref(`latestLanguage_${this.sourceKey}`, this._encodeSavedValue(mergedLangs[0] || ""));
        this.setPref(
          `latestExcludedLanguage_${this.sourceKey}`,
          this._encodeSavedValue(mergedExcludedLangs.join(","))
        );
        this.setPref(`latestSort_${this.sourceKey}`, this._encodeSavedValue(effectiveSort));
        this.setPref(`latestSearch_${this.sourceKey}`, this._encodeSavedValue(savedSearch));
        notice = `[최신 탭 저장] ${summary}`;
      } else if (action === "3") {
        this.setPref(`popularCategory_${this.sourceKey}`, "");
        this.setPref(`popularExcludedCategory_${this.sourceKey}`, "");
        this.setPref(`popularLanguage_${this.sourceKey}`, "");
        this.setPref(`popularExcludedLanguage_${this.sourceKey}`, "");
        this.setPref(`popularSort_${this.sourceKey}`, "");
        this.setPref(`popularSearch_${this.sourceKey}`, "");
        notice = "[인기 탭 기본값 복원]";
      } else if (action === "4") {
        this.setPref(`latestCategory_${this.sourceKey}`, "");
        this.setPref(`latestExcludedCategory_${this.sourceKey}`, "");
        this.setPref(`latestLanguage_${this.sourceKey}`, "");
        this.setPref(`latestExcludedLanguage_${this.sourceKey}`, "");
        this.setPref(`latestSort_${this.sourceKey}`, "");
        this.setPref(`latestSearch_${this.sourceKey}`, "");
        notice = "[최신 탭 기본값 복원]";
      } else if (action === "5") {
        this.setPref(`popularCategory_${this.sourceKey}`, "");
        this.setPref(`popularExcludedCategory_${this.sourceKey}`, "");
        this.setPref(`popularLanguage_${this.sourceKey}`, "");
        this.setPref(`popularExcludedLanguage_${this.sourceKey}`, "");
        this.setPref(`popularSort_${this.sourceKey}`, "");
        this.setPref(`popularSearch_${this.sourceKey}`, "");
        this.setPref(`latestCategory_${this.sourceKey}`, "");
        this.setPref(`latestExcludedCategory_${this.sourceKey}`, "");
        this.setPref(`latestLanguage_${this.sourceKey}`, "");
        this.setPref(`latestExcludedLanguage_${this.sourceKey}`, "");
        this.setPref(`latestSort_${this.sourceKey}`, "");
        this.setPref(`latestSearch_${this.sourceKey}`, "");
        notice = "[두 탭 모두 기본값 복원]";
      }
    }

    const parts = [savedSearch].filter(Boolean);
    const joined = parts.join(" ");
    const primaryLang = mergedLangs[0] || "";
    if (primaryLang && !/(?:^|\s)-?language:/i.test(joined)) {
      parts.push(`language:${primaryLang}`);
    }
    for (const lang of mergedExcludedLangs) {
      if (!new RegExp(`(?:^|\\s)-language:${lang}(?:\\s|$)`, "i").test(parts.join(" "))) {
        parts.push(`-language:${lang}`);
      }
    }

    return this.listing(
      page,
      {
        search: parts.join(" ").trim(),
        categories: mergedCategories,
        sort: effectiveSort,
      },
      notice,
      mergedExcludedCategories,
      mergedExcludedLangs
    );
  }

  getFilterList() {
    return [
      selectFilter("sort", "정렬", SORTS),
      triStateGroupFilter("language", "언어", LANGUAGES),
      triStateGroupFilter("category", "종류", CATEGORIES),
      ...TAG_INPUT_FIELDS.map(([key, label]) => textFilter(key, label)),
      selectFilter("tabSave", "인기/최신 탭 저장", TAB_ACTIONS),
    ];
  }

  assertAllowed(tags) {
    if (hasBlockedTag(tags)) {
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

    if (hasBlockedTag(rawGenres)) {
      throw new Error("차단 필터에 의해 숨겨진 항목입니다.");
    }

    const postedMs = 1000 * Number(data.posted);
    const catLabel = getCategoryLabel(data.category);

    return {
      name: uniqueName(String(data.title || data.title_jpn || `갤러리 ${id}`), id),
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
