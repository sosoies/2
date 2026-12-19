const mangayomiSources = [{
    "id": 1473829651,
    "name": "Pawchive",
    "lang": "all",
    "baseUrl": "https://pawchive.pw",
    "iconUrl": "https://pawchive.pw/static/logo.png",
    "version": "1.4.0",
    "sourceCodeLanguage": 1,
    "itemType": 0,
    "isManga": true,
    "isNsfw": true,
    "pkgPath": "manga/pawchive.js"
}];

// Pawchive는 Kemono 기반 아카이브입니다. 서비스(Patreon, Pixiv Fanbox)와
// 아이콘 위치(이미지 전용 호스트가 아닌 사이트 주소)는 Keiyoushi의 Pawchive
// 소스를 따릅니다.
// 작품 = 크리에이터 (/{service}/user/{id})
// 회차 = 게시글     (/{service}/user/{id}/post/{postId})
// 페이지 = 게시글의 이미지 파일/첨부파일

const USER_AGENT = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36";
const PAGE_SIZE = 30;        // 탐색 한 페이지당 크리에이터 수 (로컬 페이지 분할)
const POST_PAGE = 50;        // API 한 페이지당 게시글 수 (API 고정값)
const MAX_POST_PAGES = 200;  // 안전 상한: 크리에이터당 게시글 10000개
const POST_CONCURRENCY = 8;  // 게시글 목록을 동시에 요청하는 페이지 수
const CACHE_MS = 10 * 60 * 1000;
const IMAGE_RE = /\.(?:jpe?g|png|gif|webp|bmp|avif)(?:[?#].*)?$/i;
// /data/...(이미지 확장자) 링크 = 원본 파일, /thumbnail/data/... = 미리보기
const DATA_IMAGE_RE = /\/data\/[^?#\s]*\.(?:jpe?g|png|gif|webp|bmp|avif)(?:[?#]|$)/i;
const THUMB_IMAGE_RE = /\/thumbnail\/data\/[^?#\s]*\.(?:jpe?g|png|gif|webp|bmp|avif)(?:[?#]|$)/i;
const decodeEntities = s => String(s).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");
const ACCEPTS = ["text/css", "application/json"];
const RETRY_STATUS = [0, 429, 500, 502, 503, 504];

const TABS = [["creators", "크리에이터"], ["posts", "게시글"]];
const POST_URL_RE = /^\/([a-z]+)\/user\/([\w.-]+)\/post\/([\w.-]+)$/;
const SERVICES = [
    ["", "전체"],
    ["patreon", "Patreon"],
    ["fanbox", "Pixiv Fanbox"]
];
const SORTS = [
    ["favorited", "인기순"],
    ["updated", "최근 업데이트순"],
    ["indexed", "최근 등록순"],
    ["name", "가나다순"],
    ["oldest", "오래된순"],
    ["popular", "인기 게시글"]
];

const attr = (n, k) => String(n?.attr(k) || "").trim();
const norm = s => String(s || "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const serviceLabel = key => (SERVICES.find(s => s[0] === key) || [key, key])[1];
const wait = ms => new Promise(r => setTimeout(r, ms));

// UTF-8이 Latin-1로 잘못 해석된 응답(인코딩 미표기 JSON)을 복구합니다.
const utf8Fix = body => {
    if (!/[\x80-\xff]/.test(body) || /[^\x00-\xff]/.test(body)) return body;
    try { return decodeURIComponent(body.replace(/[%\x80-\xff]/g, c => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))); }
    catch (_) { return body; }
};

// QuickJS에는 URL 전역이 없으므로 HTTP(S) 주소를 직접 절대 경로로 바꿉니다.
function absoluteUrl(value, base) {
    value = String(value || "").trim();
    if (!value) return "";
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
        if (!/^https?:\/\/[^/?#\s]+/i.test(value)) throw new Error("지원하지 않는 주소입니다.");
        return value;
    }
    const match = /^(https?):\/\/([^/?#]+)([^?#]*)(\?[^#]*)?/i.exec(base);
    if (!match) throw new Error("기준 주소가 올바르지 않습니다.");
    if (value.startsWith("//")) return absoluteUrl(match[1] + ":" + value, base);
    const origin = match[1] + "://" + match[2];
    if (value.startsWith("/")) return origin + value;
    const path = match[3] || "/";
    return origin + path.slice(0, path.lastIndexOf("/") + 1) + value;
}

function toTime(value) {
    if (!value) return null;
    if (typeof value === "number") return String(value < 1e12 ? value * 1000 : value);
    const t = Date.parse(String(value));
    return Number.isFinite(t) ? String(t) : null;
}

function origin(value, label) {
    const url = String(value || "").trim().replace(/\/+$/, "");
    if (!/^https?:\/\/[^\/\s?#@]+$/i.test(url))
        throw new Error(`${label}은(는) 경로·쿼리·계정 정보 없이 http(s) 주소만 입력하세요.`);
    return url;
}

class DefaultExtension extends MProvider {
    get supportsLatest() { return true; }

    get client() { return this._client || (this._client = new Client()); }

    pref(key) { try { return String(new SharedPreferences().get(key) || "").trim(); } catch { return ""; } }

    get baseUrl() { return origin(this.pref("base_url") || this.source.baseUrl, "사이트 주소"); }

    // 이미지(/data) 서버. 비워 두면 사이트 주소와 같습니다.
    get dataUrl() { return this.pref("data_url") ? origin(this.pref("data_url"), "이미지 서버 주소") : this.baseUrl; }

    getHeaders(url) {
        const o = /^https?:\/\/[^\/?#]+/i.exec(url || "")?.[0] || this.baseUrl;
        return { "User-Agent": USER_AGENT, Referer: o + "/" };
    }

    getSourcePreferences() {
        return [
            {
                key: "base_url",
                editTextPreference: {
                    title: "사이트 주소",
                    summary: "비워 두면 기본값(https://pawchive.pw)을 사용합니다",
                    value: "", dialogTitle: "사이트 주소",
                    dialogMessage: "예: https://pawchive.pw"
                }
            },
            {
                key: "data_url",
                editTextPreference: {
                    title: "이미지 서버 주소",
                    summary: "이미지가 안 불러와질 때만 입력하세요. 비워 두면 사이트 주소를 사용합니다",
                    value: "", dialogTitle: "이미지 서버 주소",
                    dialogMessage: "예: https://pawchive.pw"
                }
            }
        ];
    }

    // Kemono 계열 API는 Accept: text/css 일 때만 응답하는 경우가 있어 JSON으로 재시도합니다.
    // 일시적 오류(429/5xx/네트워크)는 최대 3번 시도합니다.
    async json(path) {
        let status = 0;
        for (let attempt = 0; attempt < 3; attempt++) {
            for (const accept of ACCEPTS) {
                let res;
                try {
                    res = await this.client.get(this.baseUrl + path, Object.assign({}, this.getHeaders(), { Accept: accept }));
                } catch (_) { status = 0; break; }
                status = res.statusCode;
                if (status >= 200 && status < 300) {
                    try { return JSON.parse(utf8Fix(res.body)); }
                    catch (_) { throw new Error("사이트가 올바른 JSON을 반환하지 않았습니다. WebView에서 사이트를 열어 확인하세요."); }
                }
                if (![400, 403, 406].includes(status)) break;
            }
            if (!RETRY_STATUS.includes(status) || attempt === 2) break;
            await wait(1000 * (attempt + 1));
        }
        throw new Error(status ? `요청 실패 (HTTP ${status})` : "사이트에 연결할 수 없습니다.");
    }

    async creators() {
        const now = Date.now();
        if (this._creators && now - this._creatorsAt < CACHE_MS) return this._creators;
        const data = await this.json("/api/v1/creators");
        if (!Array.isArray(data)) throw new Error("크리에이터 목록 형식이 올바르지 않습니다.");
        this._creators = data.filter(c => c && c.id && c.service && c.name);
        this._creatorsAt = now;
        return this._creators;
    }

    card(c) {
        return {
            name: String(c.name).trim(),
            link: `/${c.service}/user/${c.id}`,
            imageUrl: `${this.baseUrl}/icons/${c.service}/${c.id}`
        };
    }

    async browse(page, sort, service, query) {
        if (!Number.isInteger(page) || page < 1) throw new Error("페이지 번호가 올바르지 않습니다.");
        if (sort === "popular") sort = "favorited"; // 크리에이터 탭에서는 인기순과 같음
        let list = (await this.creators()).slice();
        if (service) list = list.filter(c => c.service === service);
        const q = norm(query);
        if (q) list = list.filter(c => norm(c.name).includes(q));
        if (sort === "name") list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
        else if (sort === "oldest") list.sort((a, b) => (Number(a.indexed) || 0) - (Number(b.indexed) || 0));
        else list.sort((a, b) => (Number(b[sort]) || 0) - (Number(a[sort]) || 0));
        const start = (page - 1) * PAGE_SIZE;
        return {
            list: list.slice(start, start + PAGE_SIZE).map(c => this.card(c)),
            hasNextPage: start + PAGE_SIZE < list.length
        };
    }

    getPopular(page) { return this.browse(page, "favorited", "", ""); }
    getLatestUpdates(page) { return this.browse(page, "updated", "", ""); }

    search(query, page, filters) {
        const pick = (type, fallback) => {
            const f = filters?.find(x => x.type === type);
            return f?.values?.[f.state]?.value ?? fallback;
        };
        const text = type => String(filters?.find(x => x.type === type)?.state ?? "").trim().slice(0, 100);
        const q = String(query || "").trim().slice(0, 100);
        const service = pick("service", "");
        const sort = pick("sort", "favorited");
        const creator = text("creator");
        if (pick("tab", "creators") === "posts") return this.browsePosts(page, q, service, sort, creator);
        // 크리에이터 탭: 작가 필터는 이름 검색과 같으므로 검색어가 없을 때 검색어로 사용
        return this.browse(page, sort, service, q || creator);
    }

    // 게시글 탭: 사이트의 전체 게시글(/posts)을 최신순으로 보여줍니다. 검색어는 제목·본문 검색입니다.
    get thumbHost() { return this.baseUrl.replace(/^(https?:\/\/)(?:www\.)?/i, "$1img."); }

    thumbUrl(path) { return path ? `${this.thumbHost}/thumbnail/data${String(path).startsWith("/") ? "" : "/"}${path}` : ""; }

    postCard(p) {
        const first = [p.file, ...(p.attachments || [])].find(e => e?.path && IMAGE_RE.test(String(e.path)));
        return {
            name: String(p.title || "").trim() || `게시글 ${p.id}`,
            link: `/${p.service}/user/${p.user}/post/${p.id}`,
            imageUrl: first ? this.thumbUrl(first.path) : ""
        };
    }

    // 작가 이름(또는 숫자 id)으로 크리에이터를 찾습니다. 이름이 같으면 인기순 우선.
    async findCreator(text, service) {
        const all = await this.creators();
        const pool = service ? all.filter(c => c.service === service) : all;
        const raw = String(text).trim(), q = norm(raw);
        const byId = pool.find(c => String(c.id) === raw);
        if (byId) return byId;
        const exact = pool.filter(c => norm(c.name) === q);
        const found = (exact.length ? exact : pool.filter(c => norm(c.name).includes(q)))
            .sort((a, b) => (Number(b.favorited) || 0) - (Number(a.favorited) || 0));
        return found[0] || null;
    }

    // 한 작가의 게시글 전부 (검색어 포함). 10분 캐시.
    async creatorPosts(service, id, q) {
        const key = `${service}/${id}/${q}`;
        this._creatorPosts = this._creatorPosts || {};
        const hit = this._creatorPosts[key];
        if (hit && Date.now() - hit.at < CACHE_MS) return hit.rows;
        const rows = [], seen = new Set();
        let finished = false;
        for (let start = 0; start < MAX_POST_PAGES && !finished; start += POST_CONCURRENCY) {
            const count = Math.min(POST_CONCURRENCY, MAX_POST_PAGES - start);
            const parts = await Promise.all(Array.from({ length: count }, (_, k) =>
                this.json(`/api/v1/${service}/user/${id}/posts?o=${(start + k) * POST_PAGE}${q ? "&q=" + encodeURIComponent(q) : ""}`)));
            for (const part of parts) {
                if (!Array.isArray(part) || !part.length) { finished = true; continue; }
                for (const post of part) {
                    if (!post || !post.id || seen.has(String(post.id))) continue;
                    seen.add(String(post.id));
                    rows.push(Object.assign({}, post, { service, user: id }));
                }
            }
        }
        this._creatorPosts = { [key]: { at: Date.now(), rows } };
        return rows;
    }

    // sort: latest(기본) / oldest / name(제목 가나다) / popular(전체 게시글만)
    async browsePosts(page, query, service, sort, creator) {
        if (!Number.isInteger(page) || page < 1) throw new Error("페이지 번호가 올바르지 않습니다.");
        const offset = (page - 1) * POST_PAGE;

        // 작가를 지정한 경우: 그 작가의 게시글을 모두 받아 기기에서 정렬/분할합니다.
        if (creator) {
            const c = await this.findCreator(creator, service);
            if (!c) throw new Error(`작가를 찾을 수 없습니다: ${creator}`);
            const rows = (await this.creatorPosts(c.service, c.id, query)).map((post, index) => ({ post, index, t: Number(toTime(post.published || post.added)) || 0 }));
            if (sort === "oldest") rows.sort((a, b) => (a.t - b.t) || (b.index - a.index));
            else if (sort === "name") rows.sort((a, b) => this.postCard(a.post).name.localeCompare(this.postCard(b.post).name));
            else rows.sort((a, b) => (b.t - a.t) || (a.index - b.index));
            return {
                list: rows.slice(offset, offset + POST_PAGE).map(r => this.postCard(r.post)),
                hasNextPage: offset + POST_PAGE < rows.length
            };
        }

        const q = [query, service ? `service:${service}` : ""].filter(Boolean).join(" ");
        const qpart = q ? "&q=" + encodeURIComponent(q) : "";
        const toCards = rows => rows.filter(p => p && p.id && p.user && p.service).map(p => this.postCard(p));
        const totalOf = data => {
            const n = Number(data?.true_count ?? data?.count);
            return !Array.isArray(data) && Number.isFinite(n) && n > 0 ? n : null;
        };
        let list = [], total = null, htmlPath = null;
        try {
            if (sort === "popular") {
                // 인기 게시글 (최근 기준)
                htmlPath = `/posts/popular?o=${offset}`;
                const data = await this.json(`/api/v1/posts/popular?period=recent&o=${offset}`);
                list = toCards(Array.isArray(data) ? data : (data?.results || data?.posts || []));
                total = Number(data?.props?.count) || null;
            } else if (sort === "oldest") {
                // 맨 뒤 페이지부터 거꾸로: 전체 개수를 먼저 알아야 합니다.
                const head = await this.json(`/api/v1/posts?o=0${qpart}`);
                const count = totalOf(head);
                if (!count) throw new Error("전체 게시글 수를 알 수 없습니다.");
                const pages = Math.ceil(count / POST_PAGE);
                if (page > pages) return { list: [], hasNextPage: false };
                const data = (pages - page) === 0 ? head : await this.json(`/api/v1/posts?o=${(pages - page) * POST_PAGE}${qpart}`);
                const rows = (Array.isArray(data) ? data : (data?.posts || [])).slice().reverse();
                return { list: toCards(rows), hasNextPage: page < pages };
            } else {
                htmlPath = `/posts?o=${offset}${qpart}`;
                const data = await this.json(`/api/v1/posts?o=${offset}${qpart}`);
                const rows = Array.isArray(data) ? data : (data?.posts || []);
                list = toCards(rows);
                total = totalOf(data);
                if (!list.length && rows.length) throw new Error("게시글 형식이 올바르지 않습니다.");
            }
        } catch (_) {
            if (!htmlPath) throw _;
            list = await this.postsFromHtml(htmlPath); // API 실패 시 사이트 페이지를 직접 읽습니다
            total = null;
        }
        const hasNextPage = list.length > 0 && (total !== null ? offset + POST_PAGE < total : list.length >= POST_PAGE);
        return { list, hasNextPage };
    }

    async postsFromHtml(path) {
        let res;
        try {
            res = await this.client.get(`${this.baseUrl}${path}`, Object.assign({}, this.getHeaders(), { Accept: "text/html,application/xhtml+xml" }));
        } catch (_) { throw new Error("사이트에 연결할 수 없습니다."); }
        if (res.statusCode < 200 || res.statusCode >= 300) throw new Error(`요청 실패 (HTTP ${res.statusCode})`);
        const doc = new Document(res.body.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ""));
        const list = [], seen = new Set();
        for (const a of doc.select("a")) {
            const href = attr(a, "href").replace(/^https?:\/\/[^\/]+/i, "");
            if (!POST_URL_RE.test(href) || seen.has(href)) continue;
            seen.add(href);
            const img = attr(a.selectFirst("img"), "src");
            let imageUrl = "";
            if (img && !/^(data|blob):/i.test(img)) { try { imageUrl = absoluteUrl(img, this.baseUrl + "/"); } catch (_) { /* 표지 없음 */ } }
            list.push({
                name: String(a.text || "").replace(/\s+/g, " ").trim() || "게시글",
                link: href,
                imageUrl
            });
        }
        return list;
    }

    async postDetail(url) {
        const [, service, uid, pid] = POST_URL_RE.exec(url);
        const [data, profile] = await Promise.all([
            this.json(`/api/v1/${service}/user/${uid}/post/${pid}`),
            this.json(`/api/v1/${service}/user/${uid}/profile`).catch(() => null)
        ]);
        const post = data?.post || data || {};
        const title = String(post.title || "").trim() || `게시글 ${pid}`;
        const first = [post.file, ...(post.attachments || []), ...(data?.attachments || [])]
            .find(e => e?.path && IMAGE_RE.test(String(e.path)));
        const text = String(post.content || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
            .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim().slice(0, 1000);
        return {
            name: title, link: url,
            imageUrl: first ? this.thumbUrl(first.path) : "",
            description: text,
            author: profile?.name ? String(profile.name).trim() : uid,
            genre: [serviceLabel(service)],
            status: 1,
            chapters: [{
                name: `1 - ${title}`, url,
                dateUpload: toTime(post.published || post.added),
                scanlator: serviceLabel(service)
            }]
        };
    }

    getFilterList() {
        return [
            { type_name: "HeaderFilter", name: "탭: 크리에이터 / 게시글. 게시글 탭에서 작가를 입력하면 그 작가의 글만 보입니다. 게시글 정렬: 인기 게시글(작가 미지정 시), 가나다순=제목순(작가 지정 시), 오래된순, 그 외는 최신순." },
            {
                type_name: "SelectFilter", type: "tab", name: "탭", state: 0,
                values: TABS.map(([v, l]) => ({ type_name: "SelectOption", name: l, value: v }))
            },
            {
                type_name: "SelectFilter", type: "service", name: "서비스", state: 0,
                values: SERVICES.map(([v, l]) => ({ type_name: "SelectOption", name: l, value: v }))
            },
            { type_name: "TextFilter", type: "creator", name: "작가 (이름 또는 ID)", state: "" },
            {
                type_name: "SelectFilter", type: "sort", name: "정렬", state: 0,
                values: SORTS.map(([v, l]) => ({ type_name: "SelectOption", name: l, value: v }))
            }
        ];
    }

    async getDetail(url) {
        if (POST_URL_RE.test(url)) return this.postDetail(url); // 게시글 탭에서 연 항목
        const m = /^\/([a-z]+)\/user\/([\w.-]+)$/.exec(url);
        if (!m) throw new Error("크리에이터 주소가 올바르지 않습니다.");
        const [, service, id] = m;

        // 프로필은 선택 사항: 게시글 요청과 동시에 보내고, 실패하면 id를 이름으로 사용
        const profileRequest = this.json(`/api/v1/${service}/user/${id}/profile`).catch(() => null);

        // 한 페이지가 50개 미만이어도 다음 페이지가 있을 수 있으므로(숨김/삭제된 글 등)
        // 빈 페이지가 나올 때까지 끝까지 가져옵니다. 게시글이 수천 개인 크리에이터도
        // 시간 제한(약 40초) 안에 끝나도록 POST_CONCURRENCY개 페이지씩 동시에 요청합니다.
        // 중간에 실패하면 목록이 조용히 잘리지 않도록 오류로 처리합니다.
        const rows = [], seen = new Set();
        let finished = false;
        for (let start = 0; start < MAX_POST_PAGES && !finished; start += POST_CONCURRENCY) {
            const count = Math.min(POST_CONCURRENCY, MAX_POST_PAGES - start);
            const parts = await Promise.all(Array.from({ length: count }, (_, k) =>
                this.json(`/api/v1/${service}/user/${id}/posts?o=${(start + k) * POST_PAGE}`)));
            for (const part of parts) {
                if (!Array.isArray(part) || !part.length) { finished = true; continue; }
                for (const p of part) {
                    if (!p || !p.id || seen.has(String(p.id))) continue;
                    seen.add(String(p.id));
                    rows.push(p);
                }
            }
        }

        let name = id;
        const profile = await profileRequest;
        if (profile?.name) name = String(profile.name).trim();

        // 날짜 내림차순(최신 글이 위). 날짜가 같거나 없으면 API 순서를 유지합니다.
        const dated = rows.map((p, index) => ({ p, index, t: Number(toTime(p.published || p.added)) || 0 }));
        dated.sort((a, b) => (b.t - a.t) || (a.index - b.index));

        // 앱은 회차 이름의 첫 숫자를 회차 번호로 읽고, 번호가 같으면 하나만 남깁니다.
        // 제목이 "261219 [작품] ..." 처럼 날짜로 시작하면 번호가 어긋나거나 중복되어
        // 회차가 사라지므로, 목록 순서 번호(최신이 가장 큼)를 이름 앞에 붙입니다.
        const chapters = dated.map(({ p, t }, i) => {
            const title = String(p.title || "").trim() || `게시글 ${p.id}`;
            return {
                name: `${dated.length - i} - ${title}`,
                url: `/${service}/user/${id}/post/${p.id}`,
                dateUpload: t ? String(t) : null,
                scanlator: serviceLabel(service)
            };
        });

        return {
            name, link: url,
            imageUrl: `${this.baseUrl}/icons/${service}/${id}`,
            description: `아카이브된 ${serviceLabel(service)} 크리에이터 (게시글 ${chapters.length}개)`,
            author: name,
            genre: [serviceLabel(service)],
            status: 5,
            chapters
        };
    }

    // server: API가 파일마다 알려주는 이미지 서버(예: https://n1.example). 없으면 이미지 서버 설정/사이트 주소.
    fileUrl(path, server) {
        path = String(path || "").trim();
        if (!path) return "";
        if (/^(?:https?:)?\/\//i.test(path)) return absoluteUrl(path, this.baseUrl + "/");
        if (!path.startsWith("/")) path = "/" + path;
        let host = this.dataUrl;
        if (server && /^https?:\/\/[^\/\s?#@]+\/?$/i.test(String(server).trim())) host = String(server).trim().replace(/\/+$/, "");
        return host + (path.startsWith("/data/") ? "" : "/data") + path;
    }

    // 게시글 HTML 페이지에서 실제 이미지 주소를 읽습니다. 원본 파일은 사이트 본 주소가 아니라
    // n1, n2… 같은 별도 서버(예: https://n4.pawchive.pw/data/..?f=파일명)에 있고,
    // 서버 번호는 파일마다 다르므로 페이지에 걸린 링크를 그대로 쓰는 것이 가장 정확합니다.
    async htmlPages(url) {
        let html = "", status = 0;
        for (let attempt = 0; attempt < 3; attempt++) {
            let res;
            try {
                res = await this.client.get(this.baseUrl + url, Object.assign({}, this.getHeaders(), { Accept: "text/html,application/xhtml+xml" }));
            } catch (_) { status = 0; res = null; }
            if (res) {
                status = res.statusCode;
                if (status >= 200 && status < 300) { html = res.body; break; }
            }
            if (!RETRY_STATUS.includes(status)) break;
            await wait(1000 * (attempt + 1));
        }
        if (!html) throw new Error(status ? `요청 실패 (HTTP ${status})` : "사이트에 연결할 수 없습니다.");

        const doc = new Document(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ""));
        const seen = new Set(), urls = [];
        const add = value => {
            let full;
            try { full = absoluteUrl(decodeEntities(value), this.baseUrl + "/"); } catch (_) { return; }
            if (full && !seen.has(full)) { seen.add(full); urls.push(full); }
        };
        for (const a of doc.select("a")) {
            const href = attr(a, "href");
            if (DATA_IMAGE_RE.test(href)) add(href);
        }
        // 원본 링크가 없으면 미리보기 이미지(img 서버의 썸네일)라도 사용
        if (!urls.length) {
            for (const img of doc.select("img")) {
                const src = attr(img, "src");
                if (THUMB_IMAGE_RE.test(src)) add(src);
            }
        }
        return urls;
    }

    async apiPages(url) {
        const m = /^\/([a-z]+)\/user\/([\w.-]+)\/post\/([\w.-]+)$/.exec(url);
        const data = await this.json(`/api/v1/${m[1]}/user/${m[2]}/post/${m[3]}`);
        const post = data?.post || data || {};

        // 경로별 이미지 서버 (previews / attachments 에 server 필드가 있을 수 있음)
        const serverOf = {};
        for (const e of [...(data?.previews || []), ...(data?.attachments || []), ...(post.attachments || []), post.file || {}])
            if (e?.path && e?.server) serverOf[e.path] = e.server;

        const seen = new Set(), urls = [];
        const add = full => { if (full && !seen.has(full)) { seen.add(full); urls.push(full); } };
        const push = e => {
            const path = e?.path;
            if (path && IMAGE_RE.test(String(path))) add(this.fileUrl(path, e.server || serverOf[path]));
        };
        push(post.file);
        for (const a of post.attachments || []) push(a);
        for (const a of data?.attachments || []) push(a);

        // 본문에 삽입된 이미지 (외부 호스트인 경우가 많음)
        if (post.content) {
            const doc = new Document(String(post.content));
            for (const img of doc.select("img")) {
                const src = attr(img, "src");
                if (src && !/^(data|blob):/i.test(src)) {
                    try { add(absoluteUrl(src, this.baseUrl + "/")); } catch (_) { /* 지원하지 않는 주소는 건너뜀 */ }
                }
            }
        }

        // 마지막 수단: 다른 곳에서 못 찾았을 때 미리보기 이미지
        if (!urls.length) for (const p of data?.previews || []) push(p);

        return urls;
    }

    async getPageList(url) {
        if (!/^\/([a-z]+)\/user\/([\w.-]+)\/post\/([\w.-]+)$/.test(url)) throw new Error("게시글 주소가 올바르지 않습니다.");
        let urls = [];
        try { urls = await this.htmlPages(url); } catch (_) { /* HTML 실패 시 API로 시도 */ }
        if (!urls.length) urls = await this.apiPages(url);
        if (!urls.length) throw new Error("이 게시글에는 이미지가 없습니다. (동영상이나 다른 파일만 있을 수 있습니다)");
        const headers = this.getHeaders(this.baseUrl + url);
        return urls.map(u => ({ url: u, headers }));
    }
}
