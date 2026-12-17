const mangayomiSources = [
  {
    id: 1934160801,
    name: "K-Hentai",
    lang: "ko",
    baseUrl: "https://k-hentai.org",
    version: "1.1.2",
    isNsfw: true,
  },
];

const EH_BASE_URL = "https://e-hentai.org";
const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36";
const THUMBS = "https://khentai-t.siam-cdn.net";
const PAGE_SIZE = 50;
const MAX_OFFSET = 1000000;

// 0. 기본 차단 분류 ID (예: "5" = 웨스턴, "6" = 이미지셋, "8" = 코스프레, "9" = 아시아)
const BLOCKED_CATEGORIES = [
  "5",
];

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

const isBlockedCategory = (categoryId, allowExplicitCategory = "") => {
  const targetCat = String(categoryId ?? "").trim();
  if (!targetCat) return false;
  if (allowExplicitCategory && String(allowExplicitCategory).trim() === targetCat) {
    return false;
  }
  return BLOCKED_CATEGORIES.some((c) => String(c || "").trim() === targetCat);
};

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

const isBlockedEntry = ({
  id = "",
  categoryId = "",
  allowExplicitCategory = "",
  title = "",
  titleJpn = "",
  author = "",
  tags = [],
} = {}) => {
  if (isBlockedCategory(categoryId, allowExplicitCategory)) return true;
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
    .replace(/\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|【[^】]*】|「[^」]*」|『[^』]*』/g, " ")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const buildSearchQueries = (title, galleryId) => {
  const cleaned = cleanTitleForSearch(title);
  const raw = String(title || "").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const shortWords = words.length > 2 ? words.slice(0, 2).join(" ") : "";
  return [
    ...new Set(
      [cleaned, raw, shortWords, galleryId ? `gallery ${galleryId}` : ""].filter(Boolean)
    ),
  ];
};

const tokenizeForMatch = (str) =>
  cleanTitleForSearch(str)
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length >= 2);

const scoreTitleMatch = (sourceTitle, candidateTitle) => {
  const aClean = cleanTitleForSearch(sourceTitle).toLowerCase();
  const bClean = cleanTitleForSearch(candidateTitle).toLowerCase();
  if (!aClean || !bClean) return 0;
  if (aClean === bClean) return 100;
  if (bClean.includes(aClean) || aClean.includes(bClean)) return 80;

  const aTokens = new Set(tokenizeForMatch(sourceTitle));
  const bTokens = new Set(tokenizeForMatch(candidateTitle));
  if (!aTokens.size || !bTokens.size) return 0;

  let common = 0;
  for (const token of aTokens) {
    if (bTokens.has(token)) common++;
  }
  return Math.round((common / Math.max(aTokens.size, bTokens.size)) * 70);
};

const is404Error = (err) => {
  if (!err) return false;
  const code = Number(err.statusCode ?? err.status ?? err.code ?? 0);
  if (code === 404) return true;
  const message = String(err.message || err);
  return /\b404\b|not found/i.test(message);
};

const GLOBAL_TITLE_CACHE =
  (globalThis.__KH_TITLE_CACHE__ = globalThis.__KH_TITLE_CACHE__ || new Map());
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
      return { kind: "eh", gid: ehMatch[1], token: ehMatch[2], titleHint: "" };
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

  async listing(page, params, notice = "", allowExplicitCategory = "") {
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
      const categoryId = String(item?.category ?? "");
      const rawTitle = String(item?.title || item?.title_jpn || "").trim();
      const jpnTitle = String(item?.title_jpn || "").trim();
      if (/^\d+$/.test(id) && rawTitle) {
        GLOBAL_TITLE_CACHE.set(id, rawTitle);
      }

      if (
        isBlockedEntry({
          id,
          categoryId,
          allowExplicitCategory,
          title: rawTitle,
          titleJpn: jpnTitle,
        })
      ) {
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

    return this.listing(
      page,
      {
        search: query,
        categories: tp.popularCategory,
        sort: tp.popularSort || "popular",
      },
      "",
      tp.popularCategory
    );
  }

  getLatestUpdates(page) {
    const tp = this.tabParams;
    const rawQuery = normalizeSearchQuery("");
    const query =
      tp.language && !/(?:^|\s)-?language:/i.test(rawQuery)
        ? `language:${tp.language}`
        : rawQuery;

    return this.listing(
      page,
      {
        search: query,
        categories: tp.category,
        sort: tp.sort || "id_desc",
      },
      "",
      tp.category
    );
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
      notice,
      selectedCategory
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

  async findBestEHentaiMatch(kId, fallbackTitle) {
    const resolvedTitle = GLOBAL_TITLE_CACHE.get(kId) || fallbackTitle || "";
    const cacheKey = `${kId}:${resolvedTitle}`;
    if (GLOBAL_EH_CACHE.has(cacheKey)) {
      return GLOBAL_EH_CACHE.get(cacheKey);
    }

    const candidateQueries = buildSearchQueries(resolvedTitle, kId);
    let bestMatch = null;
    let bestScore = -1;
    let lastEhError = "";

    for (const q of candidateQueries) {
      let html = "";
      try {
        html = await this.fetch(
          `${EH_BASE_URL}/?f_search=${encodeURIComponent(q)}`,
          "text/html,*/*;q=0.8",
          EH_BASE_URL,
          `${EH_BASE_URL}/`
        );
      } catch (err) {
        lastEhError = String(err?.message || err);
        continue;
      }

      const linkRegex = /https:\/\/e-hentai\.org\/g\/(\d+)\/([a-z0-9]+)\//gi;
      const seenGids = new Set();
      let match;

      while ((match = linkRegex.exec(html)) !== null) {
        const gid = match[1];
        const token = match[2];
        if (seenGids.has(gid)) continue;
        seenGids.add(gid);

        const snippet = html.slice(
          Math.max(0, match.index - 200),
          Math.min(html.length, match.index + 800)
        );
        const titleTextMatch =
          /<div class="glink"[^>]*>([\s\S]*?)<\/div>/i.exec(snippet) ||
          />([^<]{3,160})<\/a>/i.exec(snippet);
        const candTitle = titleTextMatch
          ? titleTextMatch[1].replace(/<[^>]+>/g, "").trim()
          : "";

        if (isBlockedTitle(candTitle)) continue;

        const score = resolvedTitle ? scoreTitleMatch(resolvedTitle, candTitle) : 1;
        if (score > bestScore || !bestMatch) {
          bestScore = score;
          bestMatch = {
            gid,
            token,
            url: `${EH_BASE_URL}/g/${gid}/${token}/`,
            matchedTitle: candTitle,
            score,
          };
        }
      }

      if (bestMatch && (bestScore >= 70 || !resolvedTitle)) break;
    }

    if (bestMatch) {
      GLOBAL_EH_CACHE.set(cacheKey, bestMatch);
      return bestMatch;
    }

    throw new Error(
      `K-Hentai 404 발생 및 E-Hentai 검색 매치 실패 (제목: ${resolvedTitle || "없음"}, ID: ${kId}${lastEhError ? `, EH오류: ${lastEhError}` : ""})`
    );
  }

  async getEHentaiGalleryData(gid, token) {
    const galleryUrl = `${EH_BASE_URL}/g/${gid}/${token}/`;
    const html = await this.fetch(
      galleryUrl,
      "text/html,*/*;q=0.8",
      EH_BASE_URL,
      `${EH_BASE_URL}/`
    );

    const titleMatch = /<h1 id="gn">([\s\S]*?)<\/h1>/i.exec(html);
    const jpnMatch = /<h1 id="gj">([\s\S]*?)<\/h1>/i.exec(html);
    const thumbMatch = /background:transparent url\(([^)]+)\)/i.exec(html);
    const pageMatches = [
      ...html.matchAll(/href="(https:\/\/e-hentai\.org\/s\/[a-z0-9]+\/\d+-\d+)"/gi),
    ];
    const pageUrls = [...new Set(pageMatches.map((x) => x[1]))];
    const lengthMatch = /([\d,]+)\s*pages/i.exec(html);
    const totalPages = lengthMatch
      ? Number(lengthMatch[1].replace(/,/g, ""))
      : pageUrls.length || undefined;

    const tagMatches = [...html.matchAll(/id="td_([a-z0-9_]+):([^"]+)"/gi)];
    const tags = tagMatches.map((x) => ({
      tag: [x[1].replace(/_/g, " "), x[2].replace(/_/g, " ")],
    }));

    return {
      _source: "e-hentai",
      _galleryUrl: galleryUrl,
      _pageUrls: pageUrls,
      id: gid,
      title: titleMatch ? titleMatch[1].replace(/<[^>]+>/g, "").trim() : `E-Hentai ${gid}`,
      title_jpn: jpnMatch ? jpnMatch[1].replace(/<[^>]+>/g, "").trim() : "",
      thumb: thumbMatch ? thumbMatch[1].trim() : "",
      filecount: totalPages,
      tags,
    };
  }

  async gallery(input) {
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

        return this.findBestEHentaiMatch(idStr, hint).then((found) =>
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
        categoryId: data.category,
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
      link: data._galleryUrl || `/r/${id}`,
      imageUrl: this.thumbnail(data),
      author: authorText,
      description: [
        data._source === "e-hentai" && "출처: E-Hentai (자동 매치)",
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
      chapters: [
        {
          name: data.filecount ? `읽기 (${data.filecount}P)` : "읽기",
          url: data._galleryUrl || `/r/${id}`,
          dateUpload: Number.isFinite(postedMs) && postedMs > 0 ? String(postedMs) : null,
        },
      ],
    };
  }

  async getPageList(input) {
    const data = await this.gallery(input);

    if (data._source === "e-hentai" && Array.isArray(data._pageUrls) && data._pageUrls.length) {
      const images = [];
      for (const pageUrl of data._pageUrls) {
        const pageHtml = await this.fetch(
          pageUrl,
          "text/html,*/*;q=0.8",
          EH_BASE_URL,
          data._galleryUrl
        );
        const imgMatch = /<img[^>]+id="img"[^>]+src="([^"]+)"/i.exec(pageHtml);
        if (imgMatch && /^https?:\/\//i.test(imgMatch[1])) {
          images.push({
            url: imgMatch[1],
            headers: this.getHeaders(imgMatch[1], pageUrl),
          });
        }
      }
      if (!images.length) {
        throw new Error("E-Hentai 페이지에서 이미지를 찾지 못했습니다.");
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
