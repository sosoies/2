const mangayomiSources = [{
    "id": 931473527,
    "name": "CHZZK",
    "lang": "ko",
    "baseUrl": "https://chzzk.naver.com",
    "apiUrl": "https://api.chzzk.naver.com",
    "iconUrl": "https://www.google.com/s2/favicons?sz=256&domain=https://chzzk.naver.com",
    "version": "1.0.1",
    "sourceCodeLanguage": 1,
    "itemType": 1,
    "isManga": false,
    "isNsfw": false
}];

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36";
const VOD_API = "https://apis.naver.com/neonplayer/vodplay/v2/playback";
const PAGE_SIZE = 20;
const VOD_PAGE_SIZE = 24;
const MAX_VOD_PAGES = 10;
const SCAN_PAGES = 5;

const SCOPES = [
    ["all", "전체"],
    ["following", "팔로우 스트리머"]
];

const LIVE_SORTS = [
    ["POPULAR", "인기순"],
    ["LATEST", "최신순"]
];

const TAB_SAVE_OPTIONS = [
    ["0", "저장하지 않음"],
    ["1", "선택한 조건을 인기 탭에 저장"],
    ["2", "선택한 조건을 최신 탭에 저장"],
    ["3", "인기 탭 기본값 복원"],
    ["4", "최신 탭 기본값 복원"],
    ["5", "두 탭 모두 기본값 복원"]
];

const utf8Fix = body => {
    if (!/[\x80-\xff]/.test(body) || /[^\x00-\xff]/.test(body)) return body;
    try { return decodeURIComponent(body.replace(/[%\x80-\xff]/g, c => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))); }
    catch (_) { return body; }
};

// QuickJS has no URL global. Resolve HTTP(S) references against the containing page.
function absoluteUrl(value, base) {
    value = String(value || "").trim();
    if (!value) return "";
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
        if (!/^https?:\/\/[^/?#\s]+/i.test(value)) throw new Error("Unsupported URL.");
        return value;
    }
    const match = /^(https?):\/\/([^/?#]+)([^?#]*)(\?[^#]*)?/i.exec(base);
    if (!match) throw new Error("Bad base URL.");
    if (value.startsWith("//")) return absoluteUrl(match[1] + ":" + value, base);
    const origin = match[1] + "://" + match[2];
    const path = match[3] || "/";
    if (value.startsWith("?")) return origin + path + value;
    const parts = /^([^?#]*)([\s\S]*)$/.exec(value);
    const segments = (parts[1].startsWith("/") ? parts[1] : path.slice(0, path.lastIndexOf("/") + 1) + parts[1]).split("/");
    const resolved = [];
    for (const part of segments) {
        if (part === "..") { if (resolved.length > 1) resolved.pop(); }
        else if (part !== ".") resolved.push(part);
    }
    return origin + (resolved.join("/") || "/") + parts[2];
}

// Covers are optional: a bad image URL must not discard the whole listing.
function coverUrl(value) {
    try {
        value = String(value || "").replace("{type}", "480");
        return /^https?:\/\//i.test(value) ? absoluteUrl(value, value) : "";
    } catch { return ""; }
}

function optionLabel(pairs, value, fallback) {
    const target = String(value ?? "");
    const found = pairs.find(([v]) => String(v) === target);
    return found ? found[1] : fallback;
}

function compareKoreanName(a, b) {
    return String(a || "").localeCompare(String(b || ""), "ko", { sensitivity: "base", numeric: true });
}

function formatAdultTitle(title, isAdult) {
    const clean = String(title || "").trim();
    return isAdult ? `[19+] ${clean}` : clean;
}

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this._memPref = {};
    }

    get supportsLatest() { return true; }

    get client() { return this._client || (this._client = new Client()); }

    get sourceKey() { return String((this.source && this.source.id) || "931473527"); }

    pref(key) {
        try {
            const sp = new SharedPreferences();
            if (typeof sp.getString === "function") {
                const s = sp.getString(key, "");
                if (s !== null && s !== undefined && String(s).trim() !== "") return String(s).trim();
            }
            const v = sp.get(key);
            if (v !== null && v !== undefined && String(v).trim() !== "") return String(v).trim();
        } catch {}
        return Object.prototype.hasOwnProperty.call(this._memPref, key) ? String(this._memPref[key] ?? "").trim() : "";
    }

    setPref(key, value) {
        const str = String(value ?? "");
        this._memPref[key] = str;
        try {
            const sp = new SharedPreferences();
            if (typeof sp.setString === "function") sp.setString(key, str);
            if (typeof sp.set === "function") sp.set(key, str);
        } catch {}
    }

    get tabPrefs() {
        const k = this.sourceKey;
        const popSaved = this.pref(`chzzk_pop_saved_${k}`) === "1";
        const latestSaved = this.pref(`chzzk_latest_saved_${k}`) === "1";
        const popScope = this.pref(`chzzk_pop_scope_${k}`) || "all";
        const popSort = this.pref(`chzzk_pop_sort_${k}`) || "POPULAR";
        const latestScope = this.pref(`chzzk_latest_scope_${k}`) || "all";
        const latestSort = this.pref(`chzzk_latest_sort_${k}`) || "LATEST";
        return { popSaved, latestSaved, popScope, popSort, latestScope, latestSort };
    }

    applyTabSave(filters, scope, sort) {
        const action = String(this.filterValue(filters, "tab_save", "0") || "0");
        const scopeLabel = optionLabel(SCOPES, scope, "전체");
        const sortLabel = scope === "following"
            ? "시청자순 (온라인) · 가나다순 (오프라인)"
            : optionLabel(LIVE_SORTS, sort, "인기순");
        const k = this.sourceKey;

        if (action === "1") {
            this.setPref(`chzzk_pop_saved_${k}`, "1");
            this.setPref(`chzzk_pop_scope_${k}`, scope || "all");
            this.setPref(`chzzk_pop_sort_${k}`, sort || "POPULAR");
            return `[인기 탭 저장] ${scopeLabel} · ${sortLabel}`;
        }
        if (action === "2") {
            this.setPref(`chzzk_latest_saved_${k}`, "1");
            this.setPref(`chzzk_latest_scope_${k}`, scope || "all");
            this.setPref(`chzzk_latest_sort_${k}`, sort || "LATEST");
            return `[최신 탭 저장] ${scopeLabel} · ${sortLabel}`;
        }
        if (action === "3") {
            this.setPref(`chzzk_pop_saved_${k}`, "");
            this.setPref(`chzzk_pop_scope_${k}`, "");
            this.setPref(`chzzk_pop_sort_${k}`, "");
            return "[인기 탭 기본값 복원]";
        }
        if (action === "4") {
            this.setPref(`chzzk_latest_saved_${k}`, "");
            this.setPref(`chzzk_latest_scope_${k}`, "");
            this.setPref(`chzzk_latest_sort_${k}`, "");
            return "[최신 탭 기본값 복원]";
        }
        if (action === "5") {
            this.setPref(`chzzk_pop_saved_${k}`, "");
            this.setPref(`chzzk_pop_scope_${k}`, "");
            this.setPref(`chzzk_pop_sort_${k}`, "");
            this.setPref(`chzzk_latest_saved_${k}`, "");
            this.setPref(`chzzk_latest_scope_${k}`, "");
            this.setPref(`chzzk_latest_sort_${k}`, "");
            return "[두 탭 모두 기본값 복원]";
        }
        return "";
    }

    get siteUrl() { return this.source.baseUrl.replace(/\/+$/, ""); }

    get apiUrl() { return (this.source.apiUrl || "https://api.chzzk.naver.com").replace(/\/+$/, ""); }

    get showAdult() { return true; }

    getHeaders(url) {
        return { "User-Agent": USER_AGENT, Referer: this.siteUrl + "/" };
    }

    streamHeaders() {
        return { "User-Agent": USER_AGENT, Referer: this.siteUrl + "/", Origin: this.siteUrl };
    }

    apiHeaders() {
        const headers = { "User-Agent": USER_AGENT, Referer: this.siteUrl + "/", Accept: "application/json" };
        const aut = this.pref("nid_aut"), ses = this.pref("nid_ses");
        if (aut || ses) {
            if (!aut || !ses) throw new Error("NID_AUT와 NID_SES를 둘 다 입력하거나 둘 다 비워 주세요.");
            if (!/^[^\s;,"']+$/.test(aut) || !/^[^\s;,"']+$/.test(ses))
                throw new Error("쿠키 값에 공백이나 ; , 따옴표가 들어 있습니다. 값만 붙여 넣어 주세요.");
            headers.Cookie = `NID_AUT=${aut}; NID_SES=${ses}`;
        }
        return headers;
    }

    getSourcePreferences() {
        return [
            {
                key: "nid_aut",
                editTextPreference: {
                    title: "NID_AUT 쿠키",
                    summary: "19+ 콘텐츠용",
                    value: "", dialogTitle: "NID_AUT", dialogMessage: "F12 > Application > Cookies > NID_AUT 값을 넣으세요."
                }
            },
            {
                key: "nid_ses",
                editTextPreference: {
                    title: "NID_SES 쿠키",
                    summary: "NID_AUT와 함께 입력합니다.",
                    value: "", dialogTitle: "NID_SES", dialogMessage: "F12 > Application > Cookies > NID_SES 값을 넣으세요."
                }
            }
        ];
    }

    async getText(url, headers) {
        for (let attempt = 0; attempt < 2; attempt++) {
            const res = await this.client.get(url, headers);
            if (res.statusCode >= 200 && res.statusCode < 300) return res.body;
            if (![408, 429, 500, 502, 503, 504].includes(res.statusCode) || attempt === 1)
                throw new Error(`요청 실패 (HTTP ${res.statusCode}).`);
            await new Promise(r => setTimeout(r, 1000));
        }
    }

    async api(path) {
        const body = await this.getText(this.apiUrl + path, this.apiHeaders());
        let json;
        try { json = JSON.parse(utf8Fix(body)); }
        catch { throw new Error("치지직 API 응답을 해석하지 못했습니다."); }
        if (json && json.code !== undefined && Number(json.code) !== 200)
            throw new Error(json.message || `치지직 API 오류 (${json.code}).`);
        return json ? json.content : null;
    }

    channelLink(id) { return `/channel/${id}`; }

    filterValue(filters, key, fallback) {
        const f = (filters || []).find(x => x && x.type === key);
        const v = f && f.values && f.values[f.state] ? f.values[f.state].value : undefined;
        return v === undefined || v === null || v === "" ? fallback : v;
    }

    get vodSort() {
        const v = this.pref("vod_sort");
        return v === "POPULAR" || v === "1" ? "POPULAR" : "LATEST";
    }

    getPopular(page) {
        const { popSaved, popScope, popSort } = this.tabPrefs;
        if (popSaved && popScope === "following") return this.followingList("", page, "");
        return this.liveList(popSaved ? popSort : "POPULAR", page);
    }

    getLatestUpdates(page) {
        const { latestSaved, latestScope, latestSort } = this.tabPrefs;
        if (latestSaved && latestScope === "following") return this.followingList("", page, "");
        return this.liveList(latestSaved ? latestSort : "LATEST", page);
    }

    async fetchLives(sort, cursor) {
        try {
            return await this.api(`/service/v1/lives?size=${PAGE_SIZE}&sortType=${sort}${cursor}`);
        } catch (e) {
            if (sort === "POPULAR") throw e;
            return this.api(`/service/v1/lives?size=${PAGE_SIZE}&sortType=POPULAR${cursor}`);
        }
    }

    async liveList(sort, page, notice = "") {
        if (!Number.isInteger(page) || page < 1) throw new Error("Bad page number.");
        if (!/^[A-Z_]+$/.test(sort)) throw new Error("Bad sort.");
        const store = new SharedPreferences();
        let cursor = "";
        if (page > 1) {
            // The lives list pages by cursor, so each page stores the cursor for the next one.
            cursor = typeof store.getString === "function"
                ? store.getString(`lives_cursor_${sort}_${page}`, "")
                : String(store.get(`lives_cursor_${sort}_${page}`) || "");
            if (!cursor) return { list: [], hasNextPage: false };
        }
        const content = await this.fetchLives(sort, cursor);
        const rows = (content && content.data) || [];
        const list = [], seen = new Set();
        if (page === 1 && notice) {
            list.push({
                name: notice,
                link: "/tab-notice",
                imageUrl: ""
            });
        }
        for (const row of rows) {
            const card = this.liveCard(row);
            if (!card || seen.has(card.link)) continue;
            seen.add(card.link);
            list.push(card);
        }
        const nextCursor = rows.length > 0 ? this.cursorQuery(content && content.page && content.page.next) : "";
        if (nextCursor) this.setPref(`lives_cursor_${sort}_${page + 1}`, nextCursor);
        return { list, hasNextPage: !!nextCursor && list.length > 0 };
    }

    cursorQuery(next) {
        if (!next || typeof next !== "object") return "";
        return Object.keys(next)
            .filter(k => /^[A-Za-z]+$/.test(k) && next[k] !== null && next[k] !== undefined)
            .map(k => `&${k}=${encodeURIComponent(next[k])}`)
            .join("");
    }

    async scanLives(q) {
        const needle = q.toLowerCase(), found = [];
        let cursor = "";
        for (let i = 0; i < SCAN_PAGES; i++) {
            let content;
            try { content = await this.fetchLives("POPULAR", cursor); } catch { break; }
            const rows = (content && content.data) || [];
            for (const row of rows) {
                const card = this.liveCard(row);
                if (card && card.name.toLowerCase().includes(needle)) found.push(card);
            }
            cursor = rows.length ? this.cursorQuery(content && content.page && content.page.next) : "";
            if (!cursor) break;
        }
        return found;
    }

    liveCard(row, live = row) {
        const channel = row && row.channel;
        if (!channel || !/^[0-9a-f]{32}$/.test(channel.channelId || "")) return null;
        const isAdult = !!(live && live.adult);
        const baseName = String(channel.channelName || "").trim() || channel.channelId;
        return {
            name: formatAdultTitle(baseName, isAdult),
            link: this.channelLink(channel.channelId),
            imageUrl: coverUrl(live && live.liveImageUrl) || coverUrl(channel.channelImageUrl)
        };
    }

    getFilterList() {
        return [
            { type_name: "HeaderFilter", name: "검색어 없이 정렬을 고르면 생방송 목록이 정렬됩니다. 검색어를 넣으면 스트리머 닉네임(오프라인 포함)과 방송 제목을 함께 검색합니다. '팔로우 스트리머'는 설정에 NID_AUT/NID_SES가 필요하고, 검색어는 닉네임 필터로 쓰입니다." },
            {
                type_name: "SelectFilter", type: "scope", name: "보기", state: 0,
                values: SCOPES.map(([value, name]) => ({ type_name: "SelectOption", name, value }))
            },
            {
                type_name: "SelectFilter", type: "live_sort", name: "생방송 정렬", state: 0,
                values: LIVE_SORTS.map(([value, name]) => ({ type_name: "SelectOption", name, value }))
            },
            {
                type_name: "SelectFilter", type: "tab_save", name: "인기/최신 탭 저장", state: 0,
                values: TAB_SAVE_OPTIONS.map(([value, name]) => ({ type_name: "SelectOption", name, value }))
            }
        ];
    }

    channelCard(row) {
        const channel = (row && row.channel) || row; // tolerate rows that are the channel itself
        if (!channel || !/^[0-9a-f]{32}$/.test(channel.channelId || "")) return null;
        return {
            name: String(channel.channelName || "").trim() || channel.channelId,
            link: this.channelLink(channel.channelId),
            imageUrl: coverUrl(channel.channelImageUrl)
        };
    }

    async search(query, page, filters) {
        const q = String(query || "").trim();
        const scope = this.filterValue(filters, "scope", "all");
        const sort = this.filterValue(filters, "live_sort", "POPULAR");
        const notice = page === 1 ? this.applyTabSave(filters, scope, sort) : "";

        if (scope === "following") return this.followingList(q, page, notice);
        if (!q) return this.liveList(sort, page, notice); // no keyword: browse live streams
        if (!Number.isInteger(page) || page < 1) throw new Error("Bad page number.");

        const offset = (page - 1) * PAGE_SIZE;
        const keyword = encodeURIComponent(q);
        const failed = e => ({ failed: e });
        // Nicknames come from the channel search; broadcast titles from the live search (first page only).
        const [channels, lives] = await Promise.all([
            this.api(`/service/v1/search/channels?keyword=${keyword}&offset=${offset}&size=${PAGE_SIZE}`).catch(failed),
            page === 1 ? this.api(`/service/v1/search/lives?keyword=${keyword}&offset=0&size=${PAGE_SIZE}`).catch(failed) : Promise.resolve(null)
        ]);
        if (channels.failed && (!lives || lives.failed)) throw channels.failed;

        const channelRows = channels.failed ? [] : ((channels && channels.data) || []);
        const liveRows = !lives || lives.failed ? [] : ((lives && lives.data) || []);
        const list = [], seen = new Set();
        if (page === 1 && notice) {
            list.push({
                name: notice,
                link: "/tab-notice",
                imageUrl: ""
            });
        }
        const add = card => { if (card && !seen.has(card.link)) { seen.add(card.link); list.push(card); } };
        for (const row of channelRows) add(this.channelCard(row));
        for (const row of liveRows) add(this.liveCard(row, row.live));
        if (page === 1 && !list.length) for (const card of await this.scanLives(q)) add(card);

        return { list, hasNextPage: channelRows.length >= PAGE_SIZE && list.length > 0 };
    }

    viewerCount(row, channel, liveMap) {
        const id = (row && row.channelId) || (channel && channel.channelId) || "";
        const candidates = [
            liveMap && id && liveMap.get(id),
            row && row.streamer && row.streamer.concurrentUserCount,
            row && row.live && row.live.concurrentUserCount,
            row && row.concurrentUserCount,
            channel && channel.concurrentUserCount
        ];
        for (const val of candidates) {
            const num = Number(val);
            if (Number.isFinite(num) && num >= 0) return num;
        }
        return 0;
    }

    async liveViewerMap() {
        const map = new Map();
        let cursor = "";
        for (let i = 0; i < SCAN_PAGES; i++) {
            let content;
            try {
                content = await this.api(`/service/v1/lives?size=50&sortType=POPULAR${cursor}`);
            } catch {
                break;
            }
            const rows = (content && content.data) || [];
            for (const row of rows) {
                const cid = row && row.channel && row.channel.channelId;
                const viewers = Number(row && row.concurrentUserCount);
                if (cid && Number.isFinite(viewers) && viewers >= 0 && !map.has(cid)) {
                    map.set(cid, viewers);
                }
            }
            cursor = rows.length ? this.cursorQuery(content && content.page && content.page.next) : "";
            if (!cursor) break;
        }
        return map;
    }

    async followingList(q, page, notice = "") {
        if (!Number.isInteger(page) || page < 1) throw new Error("Bad page number.");
        if (!this.pref("nid_aut") || !this.pref("nid_ses"))
            throw new Error("팔로우 스트리머를 보려면 확장 설정에 NID_AUT와 NID_SES를 입력해 주세요.");
        const [content, liveMap] = await Promise.all([
            this.api("/service/v1/channels/followings?page=0&size=505"),
            this.liveViewerMap().catch(() => new Map())
        ]);
        const rows = (content && (content.followingList || content.data)) || [];
        const needle = q.toLowerCase();
        const live = [], offline = [], seen = new Set();
        for (const row of rows) {
            const channel = (row && row.channel) || row;
            const id = (row && row.channelId) || (channel && channel.channelId) || "";
            if (!/^[0-9a-f]{32}$/.test(id) || seen.has(id)) continue;
            const rawName = String((channel && channel.channelName) || "").trim() || id;
            if (needle && !rawName.toLowerCase().includes(needle)) continue;
            seen.add(id);
            const isLive = !!((row.streamer && row.streamer.openLive) || (channel && channel.openLive) || liveMap.has(id));
            const statusText = isLive ? "온라인" : "오프라인";
            const item = {
                rawName,
                isLive,
                viewers: isLive ? this.viewerCount(row, channel, liveMap) : 0,
                card: {
                    name: `${rawName} · ${statusText}`,
                    link: this.channelLink(id),
                    imageUrl: coverUrl(channel && channel.channelImageUrl)
                }
            };
            (isLive ? live : offline).push(item);
        }

        live.sort((a, b) => (b.viewers - a.viewers) || compareKoreanName(a.rawName, b.rawName));
        offline.sort((a, b) => compareKoreanName(a.rawName, b.rawName));
        const ordered = live.concat(offline);

        const all = ordered.map(x => x.card);
        const start = (page - 1) * PAGE_SIZE;
        const slice = all.slice(start, start + PAGE_SIZE);
        if (page === 1 && notice) {
            slice.unshift({
                name: notice,
                link: "/tab-notice",
                imageUrl: ""
            });
        }
        return { list: slice, hasNextPage: all.length > start + PAGE_SIZE };
    }

    async getDetail(url) {
        const id = (/^\/channel\/([0-9a-f]{32})$/.exec(String(url || "")) || [])[1];
        if (!id) throw new Error("Bad channel URL.");

        const [channel, live] = await Promise.all([
            this.api(`/service/v1/channels/${id}`),
            this.api(`/service/v2/channels/${id}/live-detail`).catch(() => null)
        ]);
        if (!channel || !channel.channelName) throw new Error("채널 정보를 찾을 수 없습니다.");

        const sort = this.vodSort;
        const videos = [];
        let totalPages = 1;
        for (let p = 0; p < Math.min(totalPages, MAX_VOD_PAGES); p++) {
            let content;
            try {
                content = await this.vodPage(id, p, sort);
            } catch (e) {
                if (p === 0) throw e;
                break;
            }
            const rows = (content && content.data) || [];
            totalPages = Number(content && content.totalPages) || 1;
            for (const row of rows) {
                if (row.videoNo === undefined || row.videoNo === null) continue;
                videos.push(row);
            }
            if (!rows.length) break;
        }

        const isLive = !!live && live.status === "OPEN";
        let number = videos.length + (isLive ? 1 : 0);
        const chapters = [];
        if (isLive) {
            const liveTitle = formatAdultTitle(live.liveTitle || "생방송", !!live.adult);
            chapters.push({
                name: `${number--} - [LIVE] ${liveTitle}`,
                url: `/live/${id}`,
                dateUpload: String(Date.now()),
                scanlator: "생방송",
                thumbnailUrl: coverUrl(live.liveImageUrl)
            });
        }
        for (const v of videos) {
            const stamp = Number(v.publishDateAt);
            const cleanTitle = String(v.videoTitle || "제목 없음").replace(/\s+/g, " ").trim();
            chapters.push({
                name: `${number--} - ${formatAdultTitle(cleanTitle, !!v.adult)}`,
                url: `/video/${v.videoNo}`,
                dateUpload: Number.isFinite(stamp) && stamp > 0 ? String(stamp) : null,
                scanlator: v.videoType === "REPLAY" ? "다시보기" : (v.videoType === "UPLOAD" ? "업로드" : null),
                thumbnailUrl: coverUrl(v.thumbnailImageUrl)
            });
        }

        const description = [
            String(channel.channelDescription || "").trim(),
            channel.followerCount !== undefined ? `팔로워 ${channel.followerCount}` : ""
        ].filter(Boolean).join("\n\n");

        return {
            name: channel.channelName,
            link: url,
            imageUrl: coverUrl(channel.channelImageUrl),
            description,
            author: channel.channelName,
            genre: isLive && live.liveCategoryValue ? [String(live.liveCategoryValue)] : [],
            status: 0,
            chapters
        };
    }

    async vodPage(id, p, sort) {
        const path = s => `/service/v1/channels/${id}/videos?sortType=${s}&pagingType=PAGE&page=${p}&size=${VOD_PAGE_SIZE}`;
        try { return await this.api(path(sort)); }
        catch (e) {
            if (sort === "LATEST") throw e;
            return this.api(path("LATEST"));
        }
    }

    async getVideoList(url) {
        url = String(url || "");
        const liveId = (/^\/live\/([0-9a-f]{32})$/.exec(url) || [])[1];
        if (liveId) return this.liveVideos(liveId);
        const videoNo = (/^\/video\/(\d+)$/.exec(url) || [])[1];
        if (videoNo) return this.vodVideos(videoNo);
        throw new Error("Bad episode URL.");
    }

    async liveVideos(channelId) {
        const live = await this.api(`/service/v2/channels/${channelId}/live-detail`);
        if (!live || live.status !== "OPEN") throw new Error("지금은 방송 중이 아닙니다.");
        if (!live.livePlaybackJson)
            throw new Error("재생 정보를 받지 못했습니다. 연령 제한 방송이면 설정에 NID_AUT/NID_SES를 입력해 주세요.");
        let playback;
        try { playback = JSON.parse(live.livePlaybackJson); }
        catch { throw new Error("방송 재생 정보를 해석하지 못했습니다."); }
        return this.playbackVideos(playback);
    }

    // livePlaybackJson / liveRewindPlaybackJson 공통: media 목록에서 HLS 스트림과 화질별 목록을 만든다
    async playbackVideos(playback) {
        const headers = this.streamHeaders();
        const medias = ((playback && playback.media) || []).filter(m => m && m.path && /^https?:\/\//i.test(m.path));
        // Plain HLS first; low-latency HLS only when it is all that is offered.
        const hls = medias.filter(m => String(m.mediaId || m.protocol).toUpperCase() === "HLS");
        const chosen = hls.length ? hls : medias;
        if (!chosen.length) throw new Error("재생 가능한 스트림이 없습니다.");

        const videos = [];
        for (const media of chosen) {
            const master = media.path;
            videos.push({ url: master, originalUrl: master, quality: "자동 (HLS)", headers, subtitles: [] });
            for (const variant of await this.hlsVariants(master, headers))
                videos.push({ url: variant.url, originalUrl: variant.url, quality: variant.quality, headers, subtitles: [] });
        }
        return videos;
    }

    async hlsVariants(master, headers) {
        try {
            const text = await this.getText(master, headers);
            const lines = String(text).split(/\r?\n/);
            const found = [];
            for (let i = 0; i < lines.length; i++) {
                if (!lines[i].startsWith("#EXT-X-STREAM-INF:")) continue;
                const uri = (lines[i + 1] || "").trim();
                if (!uri || uri.startsWith("#")) continue;
                const height = Number((/RESOLUTION=\d+x(\d+)/i.exec(lines[i]) || [])[1]) || 0;
                const bandwidth = Number((/BANDWIDTH=(\d+)/i.exec(lines[i]) || [])[1]) || 0;
                found.push({ url: absoluteUrl(uri, master), height, bandwidth });
            }
            found.sort((a, b) => b.height - a.height || b.bandwidth - a.bandwidth);
            return found.map(f => ({ url: f.url, quality: f.height ? `${f.height}p` : `${Math.round(f.bandwidth / 1000)}kbps` }));
        } catch { return []; }
    }

    // 재생 정보(videoId/inKey)가 비어 있을 때 이유를 사람이 읽을 수 있게 설명한다
    vodBlockedReason(meta) {
        const flag = v => (v === undefined || v === null || v === "" ? "-" : String(v).slice(0, 24));
        const detail = `[상태 종류=${flag(meta.videoType)} vodStatus=${flag(meta.vodStatus)} 19+=${flag(meta.adult)} ` +
            `성인인증=${flag(meta.userAdultStatus)} 유료=${flag(meta.paidProductId)} 블라인드=${flag(meta.blindType)} ` +
            `공개=${flag(meta.exposure)} videoId=${meta.videoId ? "있음" : "없음"} inKey=${meta.inKey ? "있음" : "없음"}]`;
        if (meta.paidProductId)
            return `유료(멤버십·구독 전용) 영상이라 재생할 수 없습니다. ${detail}`;
        if (meta.adult && meta.userAdultStatus && String(meta.userAdultStatus).toUpperCase() !== "ADULT")
            return `성인 인증이 안 된 계정입니다. 쿠키(NID_AUT/NID_SES)를 다시 확인해 주세요. ${detail}`;
        return `재생 정보를 받지 못했습니다. 인코딩 중이거나 비공개·삭제된 영상일 수 있습니다. ${detail}`;
    }

    async vodVideos(videoNo) {
        const meta = await this.api(`/service/v2/videos/${videoNo}`);
        if (!meta) throw new Error("영상 정보를 받지 못했습니다.");

        if (!meta.videoId || !meta.inKey) {
            // 아직 방송 중이거나 막 끝난 다시보기는 DASH 대신 HLS 재생 정보가 따로 온다
            if (meta.liveRewindPlaybackJson) {
                let rewind;
                try { rewind = JSON.parse(meta.liveRewindPlaybackJson); }
                catch { throw new Error("다시보기 재생 정보를 해석하지 못했습니다."); }
                return this.playbackVideos(rewind);
            }
            throw new Error(this.vodBlockedReason(meta));
        }

        const mpdUrl = `${VOD_API}/${encodeURIComponent(meta.videoId)}?key=${encodeURIComponent(meta.inKey)}`;
        const headers = this.streamHeaders();
        const xml = String(await this.getText(mpdUrl, { "User-Agent": USER_AGENT, Referer: this.siteUrl + "/", Accept: "application/dash+xml" }));

        const byHeight = new Map();
        for (const rep of xml.match(/<Representation\b[\s\S]*?<\/Representation>/gi) || []) {
            const open = /<Representation\b[^>]*>/i.exec(rep)[0];
            const height = Number((/\bheight="(\d+)"/i.exec(open) || [])[1]) || 0;
            const bandwidth = Number((/\bbandwidth="(\d+)"/i.exec(open) || [])[1]) || 0;
            const base = ((/<BaseURL[^>]*>\s*([^<\s]+)\s*<\/BaseURL>/i.exec(rep) || [])[1] || "").replace(/&amp;/g, "&");
            if (!height || !/\.mp4(?:[?#]|$)/i.test(base)) continue;
            let file;
            try { file = absoluteUrl(base, mpdUrl); } catch { continue; }
            const known = byHeight.get(height);
            if (!known || bandwidth > known.bandwidth) byHeight.set(height, { file, bandwidth });
        }

        const videos = [...byHeight.entries()]
            .sort((a, b) => b[0] - a[0])
            .map(([height, v]) => ({ url: v.file, originalUrl: v.file, quality: `${height}p`, headers, subtitles: [] }));
        videos.push({ url: mpdUrl, originalUrl: mpdUrl, quality: "자동 (DASH)", headers, subtitles: [] });
        return videos;
    }
}
