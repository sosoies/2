const mangayomiSources = [{
    "id": 931473527,
    "name": "치지직 (CHZZK)",
    "lang": "ko",
    "baseUrl": "https://chzzk.naver.com",
    "apiUrl": "https://api.chzzk.naver.com",
    "iconUrl": "https://raw.githubusercontent.com/<you>/<repo>/main/icon/chzzk.png",
    "version": "1.2.3",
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

const FOLLOW_SORTS = [
    ["LIVE_FIRST", "온라인 우선 (기본)"],
    ["LIVE_NAME", "가나다순 (온라인 우선)"],
    ["NAME", "가나다순 (전체)"]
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
        const popFollowSort = this.pref(`chzzk_pop_fsort_${k}`) || "LIVE_FIRST";
        const latestScope = this.pref(`chzzk_latest_scope_${k}`) || "all";
        const latestSort = this.pref(`chzzk_latest_sort_${k}`) || "LATEST";
        const latestFollowSort = this.pref(`chzzk_latest_fsort_${k}`) || "LIVE_FIRST";
        return { popSaved, latestSaved, popScope, popSort, popFollowSort, latestScope, latestSort, latestFollowSort };
    }

    applyTabSave(filters, scope, sort, followSort) {
        const action = String(this.filterValue(filters, "tab_save", "0") || "0");
        const scopeLabel = optionLabel(SCOPES, scope, "전체");
        const sortLabel = scope === "following"
            ? optionLabel(FOLLOW_SORTS, followSort, "온라인 우선 (기본)")
            : optionLabel(LIVE_SORTS, sort, "인기순");
        const k = this.sourceKey;

        if (action === "1") {
            this.setPref(`chzzk_pop_saved_${k}`, "1");
            this.setPref(`chzzk_pop_scope_${k}`, scope || "all");
            this.setPref(`chzzk_pop_sort_${k}`, sort || "POPULAR");
            this.setPref(`chzzk_pop_fsort_${k}`, followSort || "LIVE_FIRST");
            return `[인기 탭 저장] ${scopeLabel} · ${sortLabel}`;
        }
        if (action === "2") {
            this.setPref(`chzzk_latest_saved_${k}`, "1");
            this.setPref(`chzzk_latest_scope_${k}`, scope || "all");
            this.setPref(`chzzk_latest_sort_${k}`, sort || "LATEST");
            this.setPref(`chzzk_latest_fsort_${k}`, followSort || "LIVE_FIRST");
            return `[최신 탭 저장] ${scopeLabel} · ${sortLabel}`;
        }
        if (action === "3") {
            this.setPref(`chzzk_pop_saved_${k}`, "");
            this.setPref(`chzzk_pop_scope_${k}`, "");
            this.setPref(`chzzk_pop_sort_${k}`, "");
            this.setPref(`chzzk_pop_fsort_${k}`, "");
            return "[인기 탭 기본값 복원]";
        }
        if (action === "4") {
            this.setPref(`chzzk_latest_saved_${k}`, "");
            this.setPref(`chzzk_latest_scope_${k}`, "");
            this.setPref(`chzzk_latest_sort_${k}`, "");
            this.setPref(`chzzk_latest_fsort_${k}`, "");
            return "[최신 탭 기본값 복원]";
        }
        if (action === "5") {
            this.setPref(`chzzk_pop_saved_${k}`, "");
            this.setPref(`chzzk_pop_scope_${k}`, "");
            this.setPref(`chzzk_pop_sort_${k}`, "");
            this.setPref(`chzzk_pop_fsort_${k}`, "");
            this.setPref(`chzzk_latest_saved_${k}`, "");
            this.setPref(`chzzk_latest_scope_${k}`, "");
            this.setPref(`chzzk_latest_sort_${k}`, "");
            this.setPref(`chzzk_latest_fsort_${k}`, "");
            return "[두 탭 모두 기본값 복원]";
        }
        return "";
    }

    get siteUrl() { return this.source.baseUrl.replace(/\/+$/, ""); }

    get apiUrl() { return (this.source.apiUrl || "https://api.chzzk.naver.com").replace(/\/+$/, ""); }

    get showAdult() {
        try {
            const sp = new SharedPreferences();
            if (typeof sp.get === "function") {
                const v = sp.get("show_adult");
                if (v === true || String(v) === "true") return true;
            }
            if (typeof sp.getBool === "function") return !!sp.getBool("show_adult", false);
        } catch {}
        return false;
    }

    // Used for cover images only (the app calls it as getHeaders(baseUrl)).
    getHeaders(url) {
        return { "User-Agent": USER_AGENT, Referer: this.siteUrl + "/" };
    }

    // Headers the stream CDN gets. They never include the login cookie.
    streamHeaders() {
        return { "User-Agent": USER_AGENT, Referer: this.siteUrl + "/", Origin: this.siteUrl };
    }

    // The login cookie goes only to the CHZZK API host.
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
                key: "show_adult",
                checkBoxPreference: {
                    title: "19+ 방송·영상 표시",
                    summary: "목록에 연령 제한 항목을 포함합니다 (재생에는 로그인 쿠키가 필요). 기본: 꺼짐",
                    value: false
                }
            },
            {
                key: "vod_sort",
                listPreference: {
                    title: "채널 영상 정렬",
                    summary: "%s",
                    valueIndex: 0,
                    entries: ["최신순", "인기순"],
                    entryValues: ["LATEST", "POPULAR"]
                }
            },
            {
                key: "nid_aut",
                editTextPreference: {
                    title: "NID_AUT 쿠키",
                    summary: "연령 제한 콘텐츠 재생용",
                    value: "", dialogTitle: "NID_AUT", dialogMessage: "F12 > Application > Cookies > NID_AUT 값을 넣으세요."
                }
            },
            {
                key: "nid_ses",
                editTextPreference: {
                    title: "NID_SES 쿠키",
                    summary: "NID_AUT와 함께 입력해야 합니다.",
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

    // ---- browse -----------------------------------------------------------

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
        const { popSaved, popScope, popSort, popFollowSort } = this.tabPrefs;
        if (popSaved && popScope === "following") return this.followingList("", page, "", popFollowSort);
        return this.liveList(popSaved ? popSort : "POPULAR", page);
    }

    getLatestUpdates(page) {
        const { latestSaved, latestScope, latestSort, latestFollowSort } = this.tabPrefs;
        if (latestSaved && latestScope === "following") return this.followingList("", page, "", latestFollowSort);
        return this.liveList(latestSaved ? latestSort : "LATEST", page);
    }

    // Tries the requested sort first; an API that rejects it falls back to the popular list.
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

    // Last resort when the search endpoints find nothing: look for the nickname among the most-watched live streams.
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
        if (live && live.adult && !this.showAdult) return null;
        return {
            name: String(channel.channelName || "").trim() || channel.channelId,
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
                type_name: "SelectFilter", type: "follow_sort", name: "팔로우 정렬", state: 0,
                values: FOLLOW_SORTS.map(([value, name]) => ({ type_name: "SelectOption", name, value }))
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
        const followSort = this.filterValue(filters, "follow_sort", "LIVE_FIRST");
        const notice = page === 1 ? this.applyTabSave(filters, scope, sort, followSort) : "";

        if (scope === "following") return this.followingList(q, page, notice, followSort);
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

    // Followed streamers of the logged-in account, with online/offline status labels and sorting.
    async followingList(q, page, notice = "", followSort = "LIVE_FIRST") {
        if (!Number.isInteger(page) || page < 1) throw new Error("Bad page number.");
        if (!this.pref("nid_aut") || !this.pref("nid_ses"))
            throw new Error("팔로우 스트리머를 보려면 확장 설정에 NID_AUT와 NID_SES를 입력해 주세요.");
        const content = await this.api("/service/v1/channels/followings?page=0&size=505");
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
            const isLive = !!((row.streamer && row.streamer.openLive) || (channel && channel.openLive));
            const statusText = isLive ? "온라인" : "오프라인";
            const item = {
                rawName,
                isLive,
                card: {
                    name: `${rawName} · ${statusText}`,
                    link: this.channelLink(id),
                    imageUrl: coverUrl(channel && channel.channelImageUrl)
                }
            };
            (isLive ? live : offline).push(item);
        }

        let ordered;
        if (followSort === "NAME") {
            ordered = live.concat(offline).sort((a, b) => compareKoreanName(a.rawName, b.rawName));
        } else if (followSort === "LIVE_NAME") {
            live.sort((a, b) => compareKoreanName(a.rawName, b.rawName));
            offline.sort((a, b) => compareKoreanName(a.rawName, b.rawName));
            ordered = live.concat(offline);
        } else {
            ordered = live.concat(offline);
        }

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

    // ---- detail -----------------------------------------------------------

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
                break; // keep what we already have
            }
            const rows = (content && content.data) || [];
            totalPages = Number(content && content.totalPages) || 1;
            for (const row of rows) {
                if (row.adult && !this.showAdult) continue;
                if (row.videoNo === undefined || row.videoNo === null) continue;
                videos.push(row);
            }
            if (!rows.length) break;
        }

        const isLive = !!live && live.status === "OPEN";
        let number = videos.length + (isLive ? 1 : 0);
        const chapters = [];
        if (isLive) {
            chapters.push({
                name: `${number--} - [LIVE] ${String(live.liveTitle || "생방송").trim()}`,
                url: `/live/${id}`,
                dateUpload: String(Date.now()),
                scanlator: "생방송",
                thumbnailUrl: coverUrl(live.liveImageUrl)
            });
        }
        for (const v of videos) {
            const stamp = Number(v.publishDateAt);
            chapters.push({
                name: `${number--} - ${String(v.videoTitle || "제목 없음").replace(/\s+/g, " ").trim()}`,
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

    // ---- playback ---------------------------------------------------------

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

        const headers = this.streamHeaders();
        const medias = (playback.media || []).filter(m => m && m.path && /^https?:\/\//i.test(m.path));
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

    // Splits a master playlist into per-resolution entries. Failure only means "auto" stays the sole choice.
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

    async vodVideos(videoNo) {
        const meta = await this.api(`/service/v2/videos/${videoNo}`);
        if (!meta || !meta.videoId || !meta.inKey)
            throw new Error("재생 정보를 받지 못했습니다. 연령 제한 영상이면 설정에 NID_AUT/NID_SES를 입력해 주세요.");

        const mpdUrl = `${VOD_API}/${encodeURIComponent(meta.videoId)}?key=${encodeURIComponent(meta.inKey)}`;
        const headers = this.streamHeaders();
        const xml = String(await this.getText(mpdUrl, { "User-Agent": USER_AGENT, Referer: this.siteUrl + "/", Accept: "application/dash+xml" }));

        // Progressive MP4 representations play directly; anything else falls back to the DASH manifest.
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
