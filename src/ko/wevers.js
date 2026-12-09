const mangayomiSources = [{
    "id": 604182937,
    "name": "Weverse",
    "lang": "ko",
    "baseUrl": "https://weverse.io",
    "apiUrl": "https://global.apis.naver.com/weverse/wevweb",
    "iconUrl": "https://www.google.com/s2/favicons?sz=128&domain=weverse.io",
    "version": "0.2.0",
    "sourceCodeLanguage": 1,
    "itemType": 1,
    "isManga": false,
    "isNsfw": false
}];

// ---- 순수 JS HMAC-SHA1 + base64 (런타임에 SHA/HMAC/base64가 없음) ----
function _utf8(s) {
    const out = [];
    for (let i = 0; i < s.length; i++) {
        let c = s.charCodeAt(i);
        if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) {
            c = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00);
        }
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
}
function _sha1(bytes) {
    const rol = (x, n) => (x << n) | (x >>> (32 - n));
    const m = bytes.slice();
    const bitLen = m.length * 8;
    m.push(0x80);
    while (m.length % 64 !== 56) m.push(0);
    for (let i = 7; i >= 0; i--) m.push(i >= 4 ? 0 : (bitLen >>> (i * 8)) & 255);
    let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
    for (let o = 0; o < m.length; o += 64) {
        const w = new Array(80);
        for (let i = 0; i < 16; i++) {
            w[i] = (m[o + i * 4] << 24) | (m[o + i * 4 + 1] << 16) | (m[o + i * 4 + 2] << 8) | m[o + i * 4 + 3];
        }
        for (let i = 16; i < 80; i++) w[i] = rol(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
        let a = h0, b = h1, c = h2, d = h3, e = h4;
        for (let i = 0; i < 80; i++) {
            let f, k;
            if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
            else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
            else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
            else { f = b ^ c ^ d; k = 0xca62c1d6; }
            const t = (rol(a, 5) + f + e + k + w[i]) | 0;
            e = d; d = c; c = rol(b, 30); b = a; a = t;
        }
        h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0;
    }
    const out = [];
    [h0, h1, h2, h3, h4].forEach(h => out.push((h >>> 24) & 255, (h >>> 16) & 255, (h >>> 8) & 255, h & 255));
    return out;
}
function _hmacSha1(key, msg) {
    let k = _utf8(key);
    if (k.length > 64) k = _sha1(k);
    while (k.length < 64) k.push(0);
    const ipad = k.map(b => b ^ 0x36), opad = k.map(b => b ^ 0x5c);
    return _sha1(opad.concat(_sha1(ipad.concat(_utf8(msg)))));
}
function _b64(bytes) {
    const T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let s = "";
    for (let i = 0; i < bytes.length; i += 3) {
        const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
        s += T[(n >> 18) & 63] + T[(n >> 12) & 63] +
            (i + 1 < bytes.length ? T[(n >> 6) & 63] : "=") +
            (i + 2 < bytes.length ? T[n & 63] : "=");
    }
    return s;
}

const _APP_ID = "be4d79eb8fc7bd008ee82c8ec4ff6fd4";
const _SIGN_KEY = "1b9cb6378d959b45714bec49971ade22e6e24e42";
const _UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

class DefaultExtension extends MProvider {
    get supportsLatest() { return true; }

    _pref(key) {
        try { return new SharedPreferences().get(key); } catch (e) { return ""; }
    }

    getHeaders(url) {
        return { "User-Agent": _UA, "Referer": this.source.baseUrl + "/", "Origin": this.source.baseUrl };
    }

    // 위버스 웹 API 서명: wmsgpad(타임스탬프) + wmd(HMAC-SHA1)
    _sign(path, params) {
        const q = [];
        const all = Object.assign({ appId: _APP_ID, language: "ko", os: "WEB", platform: "WEB", wpf: "pc" }, params || {});
        for (const k in all) q.push(k + "=" + encodeURIComponent(all[k]));
        const ts = String(Date.now());
        let url = this.source.apiUrl + path + "?" + q.join("&") + "&wmsgpad=" + ts;
        const wmd = _b64(_hmacSha1(_SIGN_KEY, url.substring(0, 255) + ts));
        return url + "&wmd=" + encodeURIComponent(wmd);
    }

    _apiHeaders() {
        const h = this.getHeaders();
        h["Accept"] = "application/json";
        const token = String(this._pref("access_token") || "").trim();
        if (token) h["Authorization"] = "Bearer " + token;
        return h;
    }

    async _getJson(path, params) {
        const client = new Client();
        const res = await client.get(this._sign(path, params), this._apiHeaders());
        if (res.statusCode !== 200) {
            throw new Error("위버스 요청 실패 (HTTP " + res.statusCode + ") — 주소/서명 방식이 바뀌었을 수 있습니다");
        }
        return JSON.parse(res.body);
    }

    async _community(code) {
        const j = await this._getJson("/community/v1.0/communityIdUrlPathByUrlPathArtistCode", { keyword: code });
        if (!j || !j.communityId) throw new Error("아티스트를 찾지 못했습니다: " + code);
        return { id: j.communityId, code: code };
    }

    _card(code, tab) {
        const t = tab || "media";
        return { name: t === "live" ? code + " (라이브)" : code, link: this._linkFor(code, t), imageUrl: "" };
    }

    _codes() {
        const raw = String(this._pref("artists") || "bts,seventeen,txt,enhypen,newjeans,lesserafim");
        return raw.split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
    }

    _codeFromLink(link) {
        const m = String(link).match(/weverse\.io\/([^\/?#]+)/);
        return m ? m[1] : String(link);
    }

    // 주소의 탭 구분: /live 면 라이브, 그 외는 미디어
    _tabFromLink(link) {
        const m = String(link).match(/weverse\.io\/[^\/?#]+\/(live|media)/);
        return m ? m[1] : "media";
    }

    _linkFor(code, tab) {
        return this.source.baseUrl + "/" + code + "/" + (tab || "media");
    }

    async getPopular(page) {
        if (page > 1) return { list: [], hasNextPage: false };
        return { list: this._codes().map(c => this._card(c)), hasNextPage: false };
    }

    async getLatestUpdates(page) { return this.getPopular(page); }

    async search(query, page, filters) {
        if (page > 1) return { list: [], hasNextPage: false };
        const q = String(query || "").trim().toLowerCase();
        if (!q) return this.getPopular(1);
        // 아티스트 주소 코드(예: bts)를 입력하거나 위버스 주소를 붙여넣기
        return { list: [this._card(this._codeFromLink(q), this._tabFromLink(q))], hasNextPage: false };
    }

    async getDetail(url) {
        const code = this._codeFromLink(url);
        const tab = this._tabFromLink(url);
        const com = await this._community(code);
        const chapters = [];
        let cursor = null;
        for (let i = 0; i < 5; i++) {
            const params = { fieldSet: "postsV1", filterType: "ALL", pagingType: "CURSOR", limit: "20" };
            if (cursor) params.after = cursor;
            const path = tab === "live"
                ? "/post/v1.0/community-" + com.id + "/liveTabPosts"
                : "/media/v1.0/community-" + com.id + "/more";
            const j = await this._getJson(path, params);
            const posts = (j && j.data) || [];
            for (const p of posts) {
                const ext = p.extension || {};
                const vid = (ext.mediaInfo && ext.mediaInfo.video) || ext.video || ext.videoLive || ext.live;
                if (!vid) continue;
                chapters.push({
                    name: (p.title || (ext.mediaInfo && ext.mediaInfo.title) || vid.title || p.postId),
                    url: JSON.stringify({ postId: p.postId, videoId: vid.videoId || "", tab: tab }),
                    dateUpload: (p.createdAt || vid.onAirStartAt) ? String(p.createdAt || vid.onAirStartAt) : null,
                    scanlator: tab === "live" ? "LIVE" : (vid.type || null)
                });
            }
            cursor = j && j.paging && j.paging.nextParams && j.paging.nextParams.after;
            if (!cursor || posts.length === 0) break;
        }
        return {
            name: code,
            link: this._linkFor(code, tab),
            imageUrl: "",
            description: "Weverse " + code + (tab === "live" ? " 라이브" : " 미디어") + " (공개 영상만 재생됩니다)",
            author: code,
            genre: ["Weverse"],
            status: 5,
            chapters: chapters
        };
    }

    async getVideoList(url) {
        let info;
        try { info = JSON.parse(url); } catch (e) { throw new Error("잘못된 회차 주소입니다"); }
        if (!info.videoId && !info.postId) throw new Error("재생할 영상 ID가 없습니다");
        const headers0 = { "User-Agent": _UA, "Referer": this.source.baseUrl + "/" };
        // 라이브 다시보기: 재생 정보 API에서 m3u8 주소를 찾는다 (실패하면 일반 VOD 방식으로)
        if (info.tab === "live" && info.postId) {
            try {
                const lj = await this._getJson("/video/v1.2/lives/" + info.postId + "/playInfo", { "preview.format": "json" });
                const txt = JSON.stringify(lj);
                const urls = [];
                const re = /https?:\\?\/\\?\/[^"\s]+?\.m3u8[^"\s]*/g;
                let mm;
                while ((mm = re.exec(txt)) !== null) {
                    const u = mm[0].replace(/\\\//g, "/");
                    if (urls.indexOf(u) < 0) urls.push(u);
                }
                if (urls.length) {
                    return urls.map((u, i) => ({ url: u, originalUrl: u, quality: "라이브 다시보기 " + (i + 1), headers: headers0 }));
                }
            } catch (e) { /* 아래 VOD 방식으로 계속 */ }
        }
        if (!info.videoId) throw new Error("라이브 재생 주소를 찾지 못했습니다 — 멤버십 전용이거나 아직 다시보기가 없는 영상일 수 있습니다");
        const inKeyJson = await this._getJson("/video/v1.1/vod/" + info.videoId + "/inKey", { preview: "false" });
        const inKey = inKeyJson && inKeyJson.inKey;
        if (!inKey) throw new Error("재생 키를 받지 못했습니다 — 멤버십 전용이거나 로그인이 필요한 영상일 수 있습니다");
        const client = new Client();
        const playUrl = "https://apis.naver.com/rmcnmv/rmcnmv/vod/play/v2.0/" + info.videoId + "?key=" + encodeURIComponent(inKey);
        const res = await client.get(playUrl, this.getHeaders());
        if (res.statusCode !== 200) throw new Error("영상 정보를 불러오지 못했습니다 (HTTP " + res.statusCode + ")");
        const play = JSON.parse(res.body);
        const headers = { "User-Agent": _UA, "Referer": this.source.baseUrl + "/" };
        const videos = [];
        const list = (play.videos && play.videos.list) || [];
        for (const v of list) {
            if (!v.source) continue;
            const label = (v.encodingOption && v.encodingOption.name) || (v.encodingOption && v.encodingOption.height ? v.encodingOption.height + "p" : "MP4");
            videos.push({ url: v.source, originalUrl: v.source, quality: label, headers: headers });
        }
        const subs = [];
        const caps = (play.captions && play.captions.list) || [];
        for (const c of caps) {
            if (c.source) subs.push({ file: c.source, label: c.label || c.language || "자막" });
        }
        if (subs.length) videos.forEach(v => { v.subtitles = subs; });
        if (!videos.length) throw new Error("재생 가능한 영상이 없습니다 (DRM/멤버십 영상은 지원하지 않습니다)");
        return videos;
    }

    getSourcePreferences() {
        return [
            { key: "artists", editTextPreference: {
                title: "아티스트 목록", summary: "인기 탭에 표시할 위버스 주소 코드(쉼표로 구분)",
                value: "bts,seventeen,txt,enhypen,newjeans,lesserafim",
                dialogTitle: "아티스트 목록", dialogMessage: "예: bts,seventeen (weverse.io/ 뒤의 이름)"
            } },
            { key: "access_token", editTextPreference: {
                title: "액세스 토큰(선택)", summary: "본인 계정으로 볼 수 있는 영상이 필요할 때만 입력",
                value: "", dialogTitle: "액세스 토큰", dialogMessage: "이 기기 안에서만 사용됩니다"
            } }
        ];
    }
    }
