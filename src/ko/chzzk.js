const mangayomiSources = [{
    "id": 931473527,
    "name": "치지직 (CHZZK)",
    "lang": "ko",
    "baseUrl": "https://chzzk.naver.com",
    "apiUrl": "https://api.chzzk.naver.com",
    "iconUrl": "https://raw.githubusercontent.com/<you>/<repo>/main/icon/chzzk.png",
    "version": "1.0.0",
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

class DefaultExtension extends MProvider {
    get supportsLatest() { return false; }

    get client() { return this._client || (this._client = new Client()); }

    pref(key) { try { return String(new SharedPreferences().get(key) ?? "").trim(); } catch { return ""; } }

    get siteUrl() { return this.source.baseUrl.replace(/\/+$/, ""); }

    get apiUrl() { return (this.source.apiUrl || "https://api.chzzk.naver.com").replace(/\/+$/, ""); }

    get showAdult() { try { return new SharedPreferences().get("show_adult") === true; } catch { return false; } }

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
                key: "nid_aut",
                editTextPreference: {
                    title: "NID_AUT 쿠키 (선택)",
                    summary: "연령 제한 콘텐츠 재생용. 기기에만 저장됩니다.",
                    value: "", dialogTitle: "NID_AUT", dialogMessage: "chzzk.naver.com 로그인 후 브라우저 쿠키에서 복사"
                }
            },
            {
                key: "nid_ses",
                editTextPreference: {
                    title: "NID_SES 쿠키 (선택)",
                    summary: "NID_AUT와 함께 입력해야 합니다.",
                    value: "", dialogTitle: "NID_SES", dialogMessage: "chzzk.naver.com 로그인 후 브라우저 쿠키에서 복사"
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

    async getPopular(page) {
        if (!Number.isInteger(page) || page < 1) throw new Error("Bad page number.");
        const store = new SharedPreferences();
        let query = `/service/v1/lives?size=${PAGE_SIZE}&sortType=POPULAR`;
        if (page > 1) {
            // The lives list pages by cursor, so each page stores the cursor for the next one.
            const cursor = store.getString("lives_cursor_" + page, "");
            if (!cursor) return { list: [], hasNextPage: false };
            query += cursor;
        }
        const content = await this.api(query);
        const rows = (content && content.data) || [];
        const list = [], seen = new Set();
        for (const row of rows) {
            const channel = row.channel;
            if (!channel || !/^[0-9a-f]{32}$/.test(channel.channelId || "")) continue;
            if (row.adult && !this.showAdult) continue;
            const link = this.channelLink(channel.channelId);
            if (seen.has(link)) continue;
            seen.add(link);
            list.push({
                name: String(channel.channelName || "").trim() || channel.channelId,
                link,
                imageUrl: coverUrl(row.liveImageUrl) || coverUrl(channel.channelImageUrl)
            });
        }
        const next = content && content.page && content.page.next;
        const hasNextPage = rows.length > 0 && !!next && next.liveId !== undefined;
        if (hasNextPage)
            store.setString("lives_cursor_" + (page + 1), `&concurrentUserCount=${encodeURIComponent(next.concurrentUserCount)}&liveId=${encodeURIComponent(next.liveId)}`);
        return { list, hasNextPage: hasNextPage && list.length > 0 };
    }

    async search(query, page, filters) {
        const q = String(query || "").trim();
        if (!q) return this.getPopular(page);
        if (!Number.isInteger(page) || page < 1) throw new Error("Bad page number.");
        const offset = (page - 1) * PAGE_SIZE;
        const content = await this.api(`/service/v1/search/channels?keyword=${encodeURIComponent(q)}&offset=${offset}&size=${PAGE_SIZE}`);
        const rows = (content && content.data) || [];
        const list = [], seen = new Set();
        for (const row of rows) {
            const channel = row.channel;
            if (!channel || !/^[0-9a-f]{32}$/.test(channel.channelId || "")) continue;
            const link = this.channelLink(channel.channelId);
            if (seen.has(link)) continue;
            seen.add(link);
            list.push({
                name: String(channel.channelName || "").trim() || channel.channelId,
                link,
                imageUrl: coverUrl(channel.channelImageUrl)
            });
        }
        return { list, hasNextPage: rows.length >= PAGE_SIZE && list.length > 0 };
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

        const videos = [];
        let totalPages = 1;
        for (let p = 0; p < Math.min(totalPages, MAX_VOD_PAGES); p++) {
            let content;
            try {
                content = await this.api(`/service/v1/channels/${id}/videos?sortType=LATEST&pagingType=PAGE&page=${p}&size=${VOD_PAGE_SIZE}`);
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
