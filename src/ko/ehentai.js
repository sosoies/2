const mangayomiSources = [
  {
    id: 912604387,
    name: "E-Hentai",
    lang: "ko",
    baseUrl: "https://e-hentai.org",
    apiUrl: "",
    iconUrl: "https://e-hentai.org/favicon.ico",
    version: "1.3.0",
    sourceCodeLanguage: 1,
    itemType: 0,
    isManga: true,
    isNsfw: true,
  },
];

const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

const EXCLUDE = "";
const BLOCK_MESSAGE = "차단된 갤러리입니다.";

function isMinorText(_text) {
  return false;
}

const LANGUAGES = [
  ["korean", "한국어"],
  ["", "전체"],
  ["japanese", "일본어"],
  ["english", "영어"],
  ["chinese", "중국어"],
];
// f_cats는 "제외할" 분류의 비트 합입니다. 전체 = 1023.
const CATEGORIES = [
  ["", "전체"],
  ["2", "동인지"],
  ["4", "만화"],
  ["8", "아티스트 CG"],
  ["16", "게임 CG"],
  ["32", "이미지셋"],
  ["64", "코스프레"],
  ["128", "아시아"],
  ["256", "건전"],
  ["1", "기타"],
];
// 목록과 검색에서 항상 빼는 분류의 비트 합 (512 = 서양)
const BLOCKED_CATEGORY_BITS = 512;
const RATINGS = [
  ["", "전체"],
  ["2", "2점 이상"],
  ["3", "3점 이상"],
  ["4", "4점 이상"],
  ["5", "5점"],
];

const TAB_ACTIONS = [
  ["0", "저장하지 않음"],
  ["1", "선택한 필터를 인기 탭에 저장"],
  ["2", "선택한 필터를 최신 탭에 저장"],
  ["3", "인기 탭 기본값 복원"],
  ["4", "최신 탭 기본값 복원"],
  ["5", "두 탭 모두 기본값 복원"],
];
const NOTICE_LINK = "eh-notice";

const CURSORS = (globalThis.__EH_CURSORS__ = globalThis.__EH_CURSORS__ || new Map());

class DefaultExtension extends MProvider {
  get supportsLatest() {
    return true;
  }

  get client() {
    return this._client || (this._client = new Client({ timeout: 25, connectTimeout: 8 }));
  }

  get baseUrl() {
    return this.source.baseUrl;
  }

  getHeaders(_url, referer) {
    return {
      "User-Agent": USER_AGENT,
      Referer: referer || `${this.baseUrl}/`,
      Cookie: "nw=1",
    };
  }

  pref(key, fallback) {
    try {
      const value = new SharedPreferences().get(key);
      return value === undefined || value === null ? fallback : String(value);
    } catch (_err) {
      return fallback;
    }
  }

  getSourcePreferences() {
    return [
      {
        key: "eh_language",
        listPreference: {
          title: "인기·최신 탭 언어",
          summary: "%s",
          valueIndex: 0,
          entries: LANGUAGES.map(([, label]) => label),
          entryValues: LANGUAGES.map(([value]) => value),
        },
      },
    ];
  }

  async request(url, referer) {
    const response = await this.client.get(url, {
      ...this.getHeaders(url, referer),
      Accept: "text/html,*/*;q=0.8",
    });
    const status = Number(response?.statusCode || 0);
    const body = String(response?.body || "");
    if (status < 200 || status >= 300) {
      throw new Error(`E-Hentai 요청에 실패했습니다 (HTTP ${status}).`);
    }
    if (/temporarily banned|excessive (?:rate of )?page loads/i.test(body.slice(0, 600))) {
      throw new Error("E-Hentai에서 일시 차단되었습니다. 잠시 후 다시 시도해 주세요.");
    }
    return body;
  }

  decode(value) {
    return String(value || "")
      .replace(/<[^>]*>/g, "")
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;|&apos;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .trim();
  }

  // ---------- 목록 ----------
  parseList(html) {
    const list = [];
    const seen = new Set();
    for (const row of new Document(html).select("table.itg tr, div.itg div.gl1t")) {
      const title = row.selectFirst(".glink").text.trim();
      const href = row.selectFirst('a[href*="/g/"]').attr("href");
      const link = /\/g\/\d+\/[a-z0-9]+\//i.exec(href || "")?.[0];
      if (!title || !link || seen.has(link)) continue;
      seen.add(link);

      const tags = row.select("div.gt, div.gtl").map((el) => el.attr("title") || el.text);
      if (isMinorText(title) || tags.some(isMinorText)) continue;

      const img = row.selectFirst("img");
      const src = img.attr("data-src") || img.attr("src");
      list.push({
        name: title,
        link,
        imageUrl: /^https?:\/\//i.test(src) ? src : "",
      });
    }
    return list;
  }

  // E-Hentai는 페이지 번호 대신 "다음" 링크를 쓰므로 링크를 기억해 둡니다.
  async listing(page, firstUrl) {
    const cursors = CURSORS.get(firstUrl) || [firstUrl];
    CURSORS.set(firstUrl, cursors);
    if (page === 1) cursors.length = 1;

    let html = "";
    let index = Math.min(page, cursors.length) - 1;
    for (; index < page; index++) {
      if (!cursors[index]) return { list: [], hasNextPage: false };
      html = await this.request(cursors[index]);
      const next = /id="[ud]next"[^>]*href="([^"]+)"/i.exec(html);
      cursors[index + 1] = next ? this.decode(next[1]) : "";
    }
    return { list: this.parseList(html), hasNextPage: Boolean(cursors[page]) };
  }

  searchUrl({ query = "", language = "", category = "", rating = "", expunged = false }) {
    const terms = [query, language && `language:${language}$`, EXCLUDE].filter(Boolean).join(" ");
    let url = `${this.baseUrl}/?f_search=${encodeURIComponent(terms)}`;
    url += `&f_cats=${category ? 1023 - Number(category) : BLOCKED_CATEGORY_BITS}`;
    if (rating || expunged) url += "&advsearch=1";
    if (rating) url += `&f_sr=on&f_srdd=${rating}`;
    if (expunged) url += "&f_sh=on";
    return url;
  }

  // 탭에 저장한 필터. 저장한 값이 없으면 null
  savedTab(tab) {
    try {
      const raw = new SharedPreferences().getString(`eh_tab_${tab}`, "");
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  saveTab(tab, filters) {
    new SharedPreferences().setString(`eh_tab_${tab}`, filters ? JSON.stringify(filters) : "");
  }

  tabFilters(tab, defaults) {
    return this.savedTab(tab) || { language: this.pref("eh_language", "korean"), ...defaults };
  }

  getPopular(page) {
    return this.listing(page, this.searchUrl(this.tabFilters("popular", { rating: "4" })));
  }

  getLatestUpdates(page) {
    return this.listing(page, this.searchUrl(this.tabFilters("latest", {})));
  }

  // 저장/복원을 실행하고 안내 문구를 돌려줍니다.
  applyTabAction(action, selected) {
    const names = { popular: "인기", latest: "최신" };
    const tabs = { 1: ["popular"], 2: ["latest"], 3: ["popular"], 4: ["latest"], 5: ["popular", "latest"] }[action];
    if (!tabs) return "";
    const saving = action === "1" || action === "2";
    for (const tab of tabs) this.saveTab(tab, saving ? selected : null);

    const label = (options, value) => options.find(([v]) => v === value)?.[1] || "전체";
    const target = tabs.map((tab) => names[tab]).join("·");
    if (!saving) return `[${target} 탭 기본값 복원]`;
    return `[${target} 탭 저장] ${label(CATEGORIES, selected.category)} · ${label(LANGUAGES, selected.language)} · 평점 ${label(RATINGS, selected.rating)}`;
  }

  // "female:big breasts, artist:name" -> female:"big breasts$" artist:"name$"
  buildQuery(raw) {
    const text = String(raw || "").trim();
    if (isMinorText(text)) throw new Error("검색할 수 없는 검색어입니다.");
    return text
      .split(",")
      .map((part) => {
        const term = part.trim();
        const match = /^(-?[a-z]+):([^"$]+)$/i.exec(term);
        return match ? `${match[1]}:"${match[2].trim()}$"` : term;
      })
      .filter(Boolean)
      .join(" ");
  }

  search(query, page, filters) {
    // 갤러리 주소를 붙여넣으면 바로 엽니다.
    const direct = /e-hentai\.org(\/g\/\d+\/[a-z0-9]+)/i.exec(String(query || ""));
    if (direct) {
      return this.getDetail(`${direct[1]}/`).then((d) => ({
        list: [{ name: d.name, link: d.link, imageUrl: d.imageUrl }],
        hasNextPage: false,
      }));
    }

    const value = (type) => {
      const filter = (filters || []).find((f) => f.type === type);
      return filter ? filter.values[filter.state]?.value ?? "" : "";
    };
    // 검색은 언어를 고르지 않으면 전체에서 찾습니다.
    const selected = {
      language: value("language"),
      category: value("category"),
      rating: value("rating"),
      expunged: Boolean((filters || []).find((f) => f.type === "expunged")?.state),
    };
    const notice = page === 1 ? this.applyTabAction(value("tabSave"), selected) : "";
    const result = this.listing(page, this.searchUrl({ query: this.buildQuery(query), ...selected }));
    if (!notice) return result;
    return result.then((r) => ({
      ...r,
      list: [{ name: notice, link: NOTICE_LINK, imageUrl: "" }, ...r.list],
    }));
  }

  getFilterList() {
    const select = (type, name, options) => ({
      type_name: "SelectFilter",
      type,
      name,
      state: 0,
      values: options.map(([value, label]) => ({ type_name: "SelectOption", name: label, value })),
    });
    return [
      select("language", "언어", [["", "전체"], ...LANGUAGES.filter(([value]) => value)]),
      select("category", "분류", CATEGORIES),
      select("rating", "최소 평점", RATINGS),
      { type_name: "CheckBox", type: "expunged", name: "삭제 처리된 갤러리 검색", value: "1", state: false },
      select("tabSave", "인기/최신 탭 저장", TAB_ACTIONS),
    ];
  }

  // ---------- 상세 ----------
  galleryUrl(input) {
    const match = /\/g\/(\d+)\/([a-z0-9]+)/i.exec(String(input || ""));
    if (!match) throw new Error("E-Hentai 갤러리 주소가 아닙니다.");
    return `${this.baseUrl}/g/${match[1]}/${match[2]}/`;
  }

  async loadGallery(url) {
    const html = await this.request(url);
    const title = this.decode(/<h1[^>]*id="gn"[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1]);
    const japanese = this.decode(/<h1[^>]*id="gj"[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1]);
    if (!title && !japanese) {
      throw new Error("갤러리를 열 수 없습니다. 삭제되었거나 ExHentai 전용일 수 있습니다.");
    }
    const tags = [...html.matchAll(/id="td_([^"]+)"/gi)].map((m) => m[1].replace(/_/g, " "));
    if (isMinorText(title) || isMinorText(japanese) || tags.some(isMinorText)) {
      throw new Error(BLOCK_MESSAGE);
    }
    return { html, title, japanese, tags };
  }

  pageLinks(html) {
    const links = [...html.matchAll(/href="((?:https?:\/\/e-hentai\.org)?\/s\/[a-z0-9]+\/\d+-\d+)"/gi)]
      .map((m) => (m[1].startsWith("/") ? `${this.baseUrl}${m[1]}` : m[1]));
    return [...new Set(links)];
  }

  async getDetail(input) {
    if (input === NOTICE_LINK) {
      return {
        name: "탭 설정 안내",
        link: NOTICE_LINK,
        imageUrl: "",
        description: "필터 저장 결과를 알려주는 항목입니다. 인기·최신 탭을 새로고침해 주세요.",
        genre: [],
        status: 5,
        chapters: [],
      };
    }
    const url = this.galleryUrl(input);
    const { html, title, japanese, tags } = await this.loadGallery(url);

    const shown = /Showing\s+[\d,]+\s*-\s*([\d,]+)\s+of\s+([\d,]+)/i.exec(html);
    const count = (text) => Number(String(text).replace(/,/g, ""));
    const size = shown ? count(shown[1]) : this.pageLinks(html).length || 20;
    const total = shown ? count(shown[2]) : this.pageLinks(html).length;
    const parts = Math.max(1, Math.ceil(total / size));
    const posted = /Posted:<\/td>\s*<td[^>]*>([\d-]+) ([\d:]+)/i.exec(html);
    const time = posted ? Date.parse(`${posted[1]}T${posted[2]}:00Z`) : NaN;

    const namespace = (ns) =>
      tags.filter((t) => t.startsWith(`${ns}:`)).map((t) => t.slice(ns.length + 1));
    const cover = /id="gd1"[\s\S]{0,400}?url\(([^)]+)\)/i.exec(html)?.[1] || "";
    const category = this.decode(/id="gdc"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i.exec(html)?.[1]);

    // 앱은 위쪽을 최신 회차로 보므로 뒤 묶음부터 반환합니다.
    const chapters = Array.from({ length: parts }, (_v, i) => ({
      name: `${i + 1}화 (${i * size + 1}-${Math.min((i + 1) * size, total)}P)`,
      url: `${url}?p=${i}`,
      dateUpload: Number.isFinite(time) ? String(time) : null,
    })).reverse();

    return {
      name: title || japanese,
      link: url.slice(this.baseUrl.length),
      imageUrl: cover.replace(/["']/g, ""),
      author: [...namespace("artist"), ...namespace("group")].join(", "),
      description: [
        japanese && `원제: ${japanese}`,
        category && `분류: ${category}`,
        `${total}장`,
        ...["language", "parody", "character"].map((ns) =>
          namespace(ns).length ? `${ns}: ${namespace(ns).join(", ")}` : ""
        ),
      ]
        .filter(Boolean)
        .join("\n"),
      genre: tags.filter((t) => !/^(artist|group|language|parody|character):/.test(t)),
      status: 1,
      chapters,
    };
  }

  // ---------- 본문 ----------
  async image(pageUrl, referer) {
    const html = await this.request(pageUrl, referer);
    const tag = /<img\b[^>]*\bid="img"[^>]*>/i.exec(html)?.[0] || "";
    const url = this.decode(/\bsrc="([^"]+)"/i.exec(tag)?.[1]);
    if (/\/509s?\.gif/i.test(url)) {
      throw new Error("E-Hentai 이미지 조회 한도를 넘었습니다. 몇 시간 뒤에 다시 시도해 주세요.");
    }
    if (!/^https?:\/\//i.test(url)) {
      throw new Error("E-Hentai 이미지 주소를 읽지 못했습니다.");
    }
    return { url, headers: this.getHeaders(url, pageUrl) };
  }

  async getPageList(input) {
    const url = this.galleryUrl(input);
    const part = Number(/[?&]p=(\d+)/.exec(input)?.[1] || 0);
    // 첫 쪽에서 태그를 확인한 뒤에 이미지를 가져옵니다.
    const first = await this.loadGallery(url);
    const html = part ? await this.request(`${url}?p=${part}`, url) : first.html;
    const links = this.pageLinks(html);
    if (!links.length) throw new Error("이 회차의 페이지를 찾지 못했습니다.");

    const images = [];
    for (let i = 0; i < links.length; i += 3) {
      images.push(...(await Promise.all(links.slice(i, i + 3).map((u) => this.image(u, url)))));
    }
    return images;
  }
}
