const mangayomiSources = [
  {
    id: 1934160801,
    name: "K-Hentai",
    lang: "ko",
    baseUrl: "https://k-hentai.org",
    version: "1.3.4",
    isNsfw: true,
  },
];

const EH_BASE_URL = "https://e-hentai.org";
const THUMBS = "https://khentai-t.siam-cdn.net";
const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36";

const PAGE_SIZE = 50;
const MAX_OFFSET = 1000000;

// ==========================================
// [내장 차단 필터] 필요한 항목만 채워 넣으세요
// ==========================================
const BLOCKED_CATEGORIES = ["5"];
const BLOCKED_IDS = [];
const BLOCKED_TITLES = [];
const BLOCKED_TAGS = [];
const BLOCKED_AUTHORS = [];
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

const normalizeTag = (tag) =>
  String(tag || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const isBlockedId = (id) => {
  const target = String(id || "").trim();
  return Boolean(target) && BLOCKED_IDS.some((x) => String(x || "").trim() === target);
};

const isBlockedTitle = (...titles) => {
  const keywords = BLOCKED_TITLES.map((k) => String(k || "").trim().toLowerCase()).filter(Boolean);
  if (!keywords.length) return false;
  const combined = titles.map((t) => String(t || "").toLowerCase()).join(" ").trim();
  return Boolean(combined) && keywords.some((kw) => combined.includes(kw));
};

const isBlockedTag = (tag) => {
  const norm = normalizeTag(tag);
  if (!norm) return false;
  const list = BLOCKED_TAGS.map(normalizeTag).filter(Boolean);
  if (!list.length) return false;

  const valueOnly = norm.includes(":") ? norm.split(":").slice(1).join(":").trim() : norm;
  return list.some((b) => {
    const bValue = b.includes(":") ? b.split(":").slice(1).join(":").trim() : b;
    return norm === b || valueOnly === b || norm === bValue || norm.includes(b);
  });
};

const isBlockedAuthor = (author) => {
  const target = String(author || "").trim().toLowerCase();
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

const getFilterValue = (filters, type) => {
  const list = Array.isArray(filters)
    ? filters
    : filters && typeof filters === "object"
      ? Object.values(filters)
      : [];
  const found = list.find((item) => item && (item.type === type || item.name === type));
  if (!found) return "";

  const vals = Array.isArray(found.values) ? found.values : [];
  const state = found.state ?? found.value;
  if (state && typeof state === "object" && "value" in state) {
    return String(state.value ?? "");
  }
  const idx = Number(state);
  if (Number.isInteger(idx) && idx >= 0 && idx < vals.length) {
    const opt = vals[idx];
    return typeof opt === "object" && opt && "value" in opt ? String(opt.value ?? "") : String(opt ?? "");
  }
  return state != null ? String(state) : "";
};

const getCategoryLabel = (id) =>
  CATEGORIES.find(([catId]) => String(catId) === String(id))?.[1] || id || "전체";

const normalizeSearchQuery = (raw) =>
  String(raw || "")
    .trim()
    .replace(
      /(-?[a-z]+:)\s*([^:\s]+(?:\s+[^:\s]+)*)(?=\s+-?[a-z]+:|$)/gi,
      (_m, ns, val) => `${ns}${val.trim().replace(/\s+/g, "_")}`
    );

const decodeHtml = (value) =>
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
  return code === 404 || /\b404\b|not found/i.test(String(err.message || err));
};

const TITLE_CACHE = (globalThis.__KH_TITLE_CACHE__ = globalThis.__KH_TITLE_CACHE__ || new Map());
const TOKEN_CACHE = (globalThis.__KH_TOKEN_CACHE__ = globalThis.__KH_TOKEN_CACHE__ || new Map());
const EH_CACHE = (globalThis.__KH_EH_CACHE__ = globalThis.__KH_EH_CACHE__ || new Map());

class DefaultExtension extends MProvider {
  get supportsLatest() {
    return true;
  }

  get client() {
    return this._client || (this._client = new Client({ timeout: 25, connectTimeout: 8 }));
  }

  pref(key, fallback = "") {
    try {
      const val = new SharedPreferences().get(key);
      return val === undefined || val === null ? fallback : String(val).trim();
    } catch (_err) {
      return fallback;
    }
  }

  get baseUrl() {
    const customUrl = this.pref("base_url").replace(/\/+$/, "");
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
    const titleMatch = /(?:^|&)title=([^&]*)/.exec(queryPart);
    if (titleMatch) {
      try {
        titleHint = decodeURIComponent(titleMatch[1].replace(/\+/g, " "));
      } catch (_err) {
        titleHint = titleMatch[1];
      }
    }

    const id = match[1];
    if (titleHint) TITLE_CACHE.set(id, titleHint);

    return {
      kind: "kh",
      id,
      titleHint: titleHint || TITLE_CACHE.get(id) || "",
    };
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

  async listing(page, params) {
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

    const list = [];
    const seenIds = new Set();

    for (const item of items) {
      const id = String(item?.id || "");
      const rawTitle = String(item?.title || item?.title_jpn || "").trim();
      const jpnTitle = String(item?.title_jpn || "").trim();

      if (/^\d+$/.test(id) && rawTitle) TITLE_CACHE.set(id, rawTitle);
      if (/^[a-f0-9]{10}$/i.test(String(item?.token || ""))) TOKEN_CACHE.set(id, String(item.token));
      if (BLOCKED_CATEGORIES.includes(String(item?.category ?? ""))) continue;

      const itemTags = (Array.isArray(item?.tags) ? item.tags : []).map((t) =>
        Array.isArray(t?.tag) ? t.tag.join(":") : String(t)
      );
      if (isBlockedEntry({ id, title: rawTitle, titleJpn: jpnTitle, tags: itemTags })) continue;

      if (/^\d+$/.test(id) && !seenIds.has(id)) {
        seenIds.add(id);
        list.push({
          name: rawTitle || `갤러리 ${id}`,
          link: `/r/${id}`,
          imageUrl: this.thumbnail(item),
        });
      }
    }

    return {
      list,
      hasNextPage: items.length > 0 && offset + PAGE_SIZE <= MAX_OFFSET,
    };
  }

  getPopular(page) {
    return this.listing(page, { search: "", categories: "", sort: "popular" });
  }

  getLatestUpdates(page) {
    return this.listing(page, { search: "", categories: "", sort: "id_desc" });
  }

  search(query, page, filters) {
    const normalizedQuery = normalizeSearchQuery(query);
    const selectedCategory = getFilterValue(filters, "category");
    const selectedLang = getFilterValue(filters, "language");
    const effectiveSort = getFilterValue(filters, "sort") || "id_desc";

    const finalQuery =
      selectedLang && !/(?:^|\s)-?language:/i.test(normalizedQuery)
        ? [normalizedQuery, `language:${selectedLang}`].filter(Boolean).join(" ")
        : normalizedQuery;

    return this.listing(page, {
      search: finalQuery,
      categories: selectedCategory,
      sort: effectiveSort,
    });
  }

  getFilterList() {
    return [
      selectFilter("sort", "정렬", SORTS),
      selectFilter("category", "분류", CATEGORIES),
      selectFilter("language", "언어", LANGUAGES),
    ];
  }

  extractTitleFrom404Body(body) {
    if (!body) return "";
    const match = /<h1[^>]*>([\s\S]*?)<\/h1>|<title[^>]*>([\s\S]*?)<\/title>/i.exec(body);
    const text = decodeHtml(match?.[1] || match?.[2] || "");
    return text && !/404|not found/i.test(text) ? text : "";
  }

  async findEHentaiGallery(kId, title, khBody = "") {
    if (EH_CACHE.has(kId)) return EH_CACHE.get(kId);

    const done = (token) => {
      const found = { gid: kId, token };
      EH_CACHE.set(kId, found);
      return found;
    };

    if (TOKEN_CACHE.has(kId)) return done(TOKEN_CACHE.get(kId));

    const linked = new RegExp(`\\\\?/g\\\\?/${kId}\\\\?/([a-f0-9]{10})`, "i").exec(khBody);
    if (linked) return done(linked[1]);

    const options = "advsearch=1&f_sfl=on&f_sfu=on&f_sft=on";
    const queries = [`next=${Number(kId) + 1}&${options}`];
    const core = String(title || "")
      .replace(/\[[^\]]*\]|\([^)]*\)|（[^）]*）|【[^】]*】/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (core) queries.push(`f_search=${encodeURIComponent(core)}&${options}`);

    const linkRegex = new RegExp(`/g/${kId}/([a-f0-9]{10})`, "i");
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
      } catch (_err) {}
    }

    throw new Error(`E-Hentai에서 ID ${kId} 갤러리를 찾지 못했습니다.`);
  }

  async getEHentaiGalleryData(gid, token) {
    const galleryUrl = `${EH_BASE_URL}/g/${gid}/${token}/`;
    const firstHtml = await this.fetch(
      galleryUrl,
      "text/html,*/*;q=0.8",
      EH_BASE_URL,
      `${EH_BASE_URL}/`
    );

    const tags = [...firstHtml.matchAll(/id=["']td_([^"']+)["']/gi)].map((m) => {
      const parts = m[1].split(":");
      const name = parts.pop().replace(/_/g, " ");
      return { tag: [parts.join(":") || "other", name] };
    });
    this.assertAllowed(tags);

    const extractPageUrls = (html) =>
      [
        ...String(html || "").matchAll(
          /href=["']((?:(?:https?:)?\/\/(?:www\.)?e-hentai\.org)?\/s\/[a-z0-9]+\/\d+-\d+)["']/gi
        ),
      ].map((m) => (/^https?:\/\//i.test(m[1]) ? m[1] : `${EH_BASE_URL}${m[1]}`));

    const lengthMatch = /([\d,]+)\s*pages/i.exec(firstHtml);
    const totalPages = lengthMatch ? Number(lengthMatch[1].replace(/,/g, "")) : undefined;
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
      title: titleMatch ? decodeHtml(titleMatch[1]) : `E-Hentai ${gid}`,
      title_jpn: jpnMatch ? decodeHtml(jpnMatch[1]) : "",
      thumb: thumbMatch ? thumbMatch[1].trim() : "",
      filecount: (shown ? Number(shown[2].replace(/,/g, "")) : totalPages) || pageUrls.length || undefined,
      tags,
    };
  }

  assertAllowed(tags) {
    const names = (Array.isArray(tags) ? tags : []).map((t) =>
      Array.isArray(t?.tag) ? t.tag.join(":") : String(t)
    );
    if (names.some(isBlockedTag)) {
      throw new Error("차단 필터에 의해 숨겨진 항목입니다.");
    }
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
          return JSON.parse(html.slice(startIdx + 16, i + 1));
        }
      }

      throw new Error("갤러리 정보 형식이 올바르지 않습니다.");
    } catch (err) {
      if (is404Error(err)) {
        const hint =
          target.titleHint ||
          TITLE_CACHE.get(idStr) ||
          this.extractTitleFrom404Body(err?.body) ||
          "";
        if (hint) TITLE_CACHE.set(idStr, hint);
        const found = await this.findEHentaiGallery(idStr, hint, err?.body);
        return this.getEHentaiGalleryData(found.gid, found.token);
      }
      throw err;
    }
  }

  async gallery(input) {
    const data = await this.loadGallery(input);
    this.assertAllowed(data.tags);
    return data;
  }

  async getDetail(input) {
    const target = this.parseTarget(input);
    const id = target.kind === "eh" ? `eh:${target.gid}:${target.token}` : target.id;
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
      link: data._galleryUrl || `/r/${id}`,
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
      genre: rawGenres.filter((g) => !isBlockedTag(g)),
      status: 1,
      chapters:
        data._source === "e-hentai"
          ? this.ehChapters(data)
          : [
              {
                name: data.filecount ? `읽기 (${data.filecount}P)` : "읽기",
                url: data._galleryUrl || `/r/${id}`,
                dateUpload: Number.isFinite(postedMs) && postedMs > 0 ? String(postedMs) : null,
              },
            ],
    };
  }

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
    const url = src ? decodeHtml(src[1]) : "";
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
            await this.fetch(
              `${data._galleryUrl}?p=${part}`,
              "text/html,*/*;q=0.8",
              EH_BASE_URL,
              data._galleryUrl
            )
          )
        : data._pageUrls;
      const unique = [...new Set(pageUrls)];
      if (!unique.length) {
        throw new Error("E-Hentai에서 이 회차의 페이지를 찾지 못했습니다.");
      }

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
      throw new Error("갤러리에서 이미지를 찾지 못했습니다. WebView에서 페이지를 확인해 주세요.");
    }

    return files.map((url) => ({ url, headers: this.getHeaders() }));
  }
}
