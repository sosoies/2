const mangayomiSources = [{
    "id": 604182937,
    "name": "Weverse",
    "lang": "ko",
    "baseUrl": "https://weverse.io",
    "apiUrl": "https://global.apis.naver.com/weverse/wevweb",
    "iconUrl": "https://www.google.com/s2/favicons?sz=128&domain=weverse.io",
    "version": "0.7.3",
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

const _API_URL = "https://global.apis.naver.com/weverse/wevweb";
const _BASE_URL = "https://weverse.io";
const _APP_ID = "be4d79eb8fc7bd008ee82c8ec4ff6fd4";
const _SIGN_KEY = "1b9cb6378d959b45714bec49971ade22e6e24e42";
const _UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

class DefaultExtension extends MProvider {
    get supportsLatest() { return true; }

    _pref(key) {
        try { return new SharedPreferences().get(key); } catch (e) { return ""; }
    }

    getHeaders(url) {
        return { "User-Agent": _UA, "Referer": _BASE_URL + "/", "Origin": _BASE_URL };
    }

    // 위버스 웹 API 서명: (경로+쿼리)[:255] + wmsgpad 를 HMAC-SHA1 → base64 → wmd
    _sign(path, params, key) {
        const q = [];
        const all = Object.assign({ appId: _APP_ID, language: "ko", platform: "WEB", wpf: "pc" }, params || {});
        for (const k in all) q.push(k + "=" + encodeURIComponent(all[k]));
        const pathQuery = path + "?" + q.join("&");
        const ts = String(Date.now());
        const wmd = _b64(_hmacSha1(key || _SIGN_KEY, pathQuery.substring(0, 255) + ts));
        return _API_URL + pathQuery + "&wmsgpad=" + ts + "&wmd=" + encodeURIComponent(wmd);
    }

    _apiHeaders() {
        const h = this.getHeaders();
        h["Accept"] = "application/json, text/plain, */*";
        h["WEV-device-Id"] = "1";
        h["WEV-wdm-v2"] = "off";
        h["WEV-open-community"] = "A";
        h["WEV-timezone-id"] = "Asia/Seoul";
        const token = String(this._pref("access_token") || "").trim();
        if (token) h["Authorization"] = "Bearer " + token;
        return h;
    }

    // 위버스 웹 스크립트에서 서명 키 후보(40자리 16진수) 찾기
    async _discoverKeys() {
        if (this._disc) return this._disc;
        const found = [];
        try {
            const client = new Client();
            const home = await client.get(_BASE_URL + "/", this.getHeaders());
            const html = String(home.body || "");
            const srcs = [];
            const re = /src="([^"]+\.js[^"]*)"/g;
            let m;
            while ((m = re.exec(html)) !== null) {
                let u = m[1];
                if (u.indexOf("//") === 0) u = "https:" + u;
                else if (u.indexOf("http") !== 0) u = _BASE_URL + (u.charAt(0) === "/" ? "" : "/") + u;
                if (srcs.indexOf(u) < 0) srcs.push(u);
            }
            this._dbg = "html " + html.length + "자, 스크립트 " + srcs.length + "개";
            srcs.sort((a, b) => (/main/.test(b) ? 1 : 0) - (/main/.test(a) ? 1 : 0));
            for (const u of srcs.slice(0, 10)) {
                try {
                    const js = await client.get(u, this.getHeaders());
                    const body = String(js.body || "");
                    const kr = /["']([a-fA-F0-9]{40})["']/g;
                    let k;
                    while ((k = kr.exec(body)) !== null) {
                        if (found.indexOf(k[1]) < 0) found.push(k[1]);
                    }
                    if (found.length >= 6) break;
                } catch (e) { /* 다음 스크립트 */ }
            }
        } catch (e) { /* 키를 못 찾으면 기본 키만 사용 */ }
        this._disc = found;
        return found;
    }

    async _getJson(path, params, post) {
        const client = new Client();
        const manual = String(this._pref("sign_key") || "").trim();
        const first = this._key || manual || _SIGN_KEY;
        const call = (k) => post
            ? client.post(this._sign(path, params, k), Object.assign(this._apiHeaders(), { "Content-Type": "application/json" }), "{}")
            : client.get(this._sign(path, params, k), this._apiHeaders());
        let res = await call(first);
        if ((res.statusCode === 403 || res.statusCode === 401) && !this._key) {
            const cands = await this._discoverKeys();
            for (const k of cands) {
                if (k === first) continue;
                const r2 = await call(k);
                if (r2.statusCode !== 403 && r2.statusCode !== 401) { this._key = k; res = r2; break; }
            }
        } else if (res.statusCode === 200 && !this._key) {
            this._key = first;
        }
        if (res.statusCode !== 200) {
            const snip = String(res.body || "").replace(/\s+/g, " ").substring(0, 160);
            throw new Error("HTTP " + res.statusCode + " @ " + path +
                (this._disc ? " (키 후보 " + this._disc.length + "개, " + (this._dbg || "") + ")" : "") +
                (snip ? " 응답: " + snip : "") +
                (String(this._pref("access_token") || "").trim() ? "" : " [토큰 미설정]"));
        }
        try { return JSON.parse(res.body); } catch (e) { throw new Error("JSON 해석 실패 @ " + path); }
    }

    // 여러 후보 주소를 차례로 시도
    async _tryPaths(paths, params) {
        const errs = [];
        for (const pth of paths) {
            try { const r = await this._getJson(pth, params); this._lastPath = pth; return r; } catch (e) { errs.push(String(e && e.message ? e.message : e)); }
        }
        throw new Error("위버스 요청 실패: " + errs.join(" | "));
    }

    async _community(code) {
        const errs = [];
        try {
            const j = await this._getJson("/community/v1.0/communityIdUrlPathByUrlPathArtistCode", { keyword: code });
            if (j && j.communityId) return { id: j.communityId, code: code, raw: j };
            errs.push("communityId 없음");
        } catch (e) { errs.push(String(e && e.message ? e.message : e)); }
        // 대체: 웹 페이지에 들어 있는 communityId 찾기
        try {
            const client = new Client();
            const res = await client.get(_BASE_URL + "/" + code, this.getHeaders());
            const m = String(res.body || "").match(/"communityId"\s*:\s*(\d+)/);
            if (m) return { id: m[1], code: code, html: String(res.body || "") };
            errs.push("페이지에서 communityId를 못 찾음(HTTP " + res.statusCode + ")");
        } catch (e) { errs.push(String(e && e.message ? e.message : e)); }
        throw new Error("아티스트(" + code + ") 조회 실패: " + errs.join(" | "));
    }

    _normUrl(u) {
        if (!u || typeof u !== "string") return "";
        const s = u.trim().replace(/\\\//g, "/");
        if (!s) return "";
        if (s.indexOf("//") === 0) return "https:" + s;
        if (/^https?:\/\//i.test(s)) return s;
        return "";
    }


    // 게시물/영상 응답에서 회차 썸네일 주소를 최대한 폭넓게 추출
    _postThumbnail(post, video) {
        const roots = [video || {}, post && post.extension || {}, post || {}];
        const found = [];
        const visited = [];
        const walk = (value, depth, score) => {
            if (!value || depth > 6 || typeof value !== "object" || visited.indexOf(value) >= 0) return;
            visited.push(value);
            if (Array.isArray(value)) {
                value.slice(0, 30).forEach(v => walk(v, depth + 1, score));
                return;
            }
            for (const k in value) {
                const v = value[k];
                const key = String(k).toLowerCase();
                if (/profile|avatar|author|artist|member/.test(key)) continue;
                const isThumb = /thumbnail|thumb|cover|preview|poster|still/.test(key);
                const isImage = /image|photo|visual|representative/.test(key);
                const rank = score + (isThumb ? 10 : (isImage ? 5 : 0));
                if (typeof v === "string" && (isThumb || isImage)) {
                    const u = this._normUrl(v);
                    if (u && /\.(?:jpe?g|png|webp|gif)(?:[?#]|$)/i.test(u) || (u && /(?:image|thumbnail|thumb|photo|cover|poster)/i.test(u))) {
                        found.push({ url: u, rank: rank });
                    }
                } else if (v && typeof v === "object") {
                    walk(v, depth + 1, rank);
                }
            }
        };
        roots.forEach((r, i) => walk(r, 0, i === 0 ? 3 : (i === 1 ? 2 : 1)));
        found.sort((a, b) => b.rank - a.rank);
        return found.length ? found[0].url : "";
    }

    async _communityImage(code) {
        // 1) 커뮤니티 조회 API 응답에서 이미지 필드 탐색
        try {
            const j = await this._getJson("/community/v1.0/communityIdUrlPathByUrlPathArtistCode", { keyword: code });
            const raw = JSON.stringify(j || {});
            const m = raw.match(/"(?:profileImageUrl|avatarUrl|coverImageUrl|bannerImageUrl|thumb(?:nail)?Url|imageUrl)"\s*:\s*"([^"]+)"/i);
            const u = this._normUrl(m && m[1]);
            if (u) return u;
        } catch (e) { /* 다음 방법으로 대체 */ }

        // 2) 위버스 아티스트 웹 페이지에서 og:image 또는 이미지 URL 탐색
        try {
            const client = new Client();
            const res = await client.get(_BASE_URL + "/" + code, this.getHeaders());
            const html = String(res.body || "");
            const og = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
                || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
            const u = this._normUrl(og && og[1]);
            if (u) return u;
        } catch (e) { /* 실패 시 빈 문자열 */ }

        return "";
    }

    _card(code, name, imageUrl) {
        const link = this._linkFor(code);
        const img = this._normUrl(imageUrl || "");
        // Mangayomi 목록 카드에서 식별자로 사용하는 url과 상세 진입용 link를 모두 제공
        return {
            name: name || code,
            url: link,
            link: link,
            imageUrl: img,
            thumbnailUrl: img
        };
    }

    async _resolveCard(artist) {
        const code = typeof artist === "string" ? artist : artist.code;
        const name = typeof artist === "string" ? "" : (artist.name || "");
        let img = typeof artist === "string" ? "" : (artist.imageUrl || "");
        if (!img) {
            img = await this._communityImage(code);
            if (img && typeof artist === "object") {
                const list = this._storedList();
                const idx = list.findIndex(x => x.code === code);
                if (idx >= 0) {
                    list[idx].imageUrl = img;
                    this._write("weverse_artists", JSON.stringify(list));
                }
            }
        }
        return this._card(code, name, img);
    }

    _codeFromLink(link) {
        const m = String(link).match(/weverse\.io\/([^\/?#\s|]+)/i);
        return m ? m[1].toLowerCase() : String(link).trim().toLowerCase();
    }

    _tabFromLink(link) { return "live"; } // 미디어 탭은 지원하지 않음

    _linkFor(code) { return _BASE_URL + "/" + code + "/live"; }

    // ---- 아티스트 목록 저장/추가/삭제 (확장 설정) ----
    _read(key) {
        try { return String(new SharedPreferences().getString(key, "") || ""); } catch (e) { return ""; }
    }
    _write(key, val) {
        try { new SharedPreferences().setString(key, val); } catch (e) {}
    }
    _num(key) { return parseInt(this._read(key), 10) || 0; }
    _addKey() { return "weverse_add_" + this._num("weverse_add_n"); }
    _remKey(list) {
        const str = list.map(a => a.code + "=" + (a.name || "")).join("|");
        let h = 0;
        for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
        return "weverse_remove_" + this._num("weverse_rem_n") + "_" + (h >>> 0).toString(36);
    }
    _storedList() {
        let list = null;
        try { list = JSON.parse(this._read("weverse_artists") || "null"); } catch (e) { list = null; }
        if (!Array.isArray(list)) list = [{ code: "hebi", name: "", imageUrl: "" }]; // 처음 실행: hebi 기본 등록
        return list.map(a => ({
            code: a.code,
            name: a.name || "",
            imageUrl: a.imageUrl || ""
        }));
    }
    _parseAdd(text) {
        const out = [];
        String(text || "").split(/[\n,;]+/).forEach(part => {
            const bar = part.indexOf("|");
            const left = (bar >= 0 ? part.substring(0, bar) : part).trim();
            const name = bar >= 0 ? part.substring(bar + 1).trim().substring(0, 40) : "";
            if (!left) return;
            const m = left.match(/weverse\.io\/([^\/?#\s]+)/i);
            const code = (m ? m[1] : left).trim().toLowerCase();
            if (/^[a-z0-9._-]+$/.test(code)) out.push({ code: code, name: name, imageUrl: "" });
        });
        return out;
    }
    // 설정에서 입력한 추가/삭제를 반영하고 현재 목록을 돌려준다
    _sync() {
        const memo = this._syncMemo;
        if (memo && Date.now() - memo.at < 1500) return memo.list.slice();
        if (this._syncing) return this._storedList();
        this._syncing = true;
        try {
            const out = this._syncInner();
            this._syncMemo = { at: Date.now(), list: out };
            return out.slice();
        } catch (e) {
            return this._storedList();
        } finally {
            this._syncing = false;
        }
    }
    _syncInner() {
        let list = this._storedList();
        let changed = false;
        const marked = this._pref(this._remKey(list));
        if (marked && marked.length && typeof marked !== "string") {
            list = list.filter(a => marked.indexOf(a.code) === -1);
            this._write("weverse_rem_n", String(this._num("weverse_rem_n") + 1));
            changed = true;
        }
        const added = this._parseAdd(this._pref(this._addKey()));
        if (added.length) {
            added.forEach(a => {
                const i = list.findIndex(x => x.code === a.code);
                if (i >= 0) {
                    a.name = a.name || list[i].name;
                    a.imageUrl = a.imageUrl || list[i].imageUrl || "";
                    list.splice(i, 1);
                }
                list.push(a);
            });
            this._write("weverse_add_n", String(this._num("weverse_add_n") + 1));
            changed = true;
        }
        if (changed || !this._read("weverse_artists")) this._write("weverse_artists", JSON.stringify(list));
        return list;
    }

    async getPopular(page) {
        if (page > 1) return { list: [], hasNextPage: false };
        const syncList = this._sync();
        const stored = this._storedList();
        const merged = syncList.map(a => {
            const found = stored.find(s => s.code === a.code);
            return Object.assign({}, a, { imageUrl: (found && found.imageUrl) || a.imageUrl || "" });
        });
        const cards = [];
        for (const a of merged) {
            cards.push(await this._resolveCard(a));
        }
        return { list: cards, hasNextPage: false };
    }

    async getLatestUpdates(page) { return this.getPopular(page); }

    async search(query, page, filters) {
        if (page > 1) return { list: [], hasNextPage: false };
        const q = String(query || "").trim().toLowerCase();
        if (!q) return this.getPopular(1);
        const code = this._codeFromLink(q);
        return { list: [await this._resolveCard({ code: code, name: "", imageUrl: "" })], hasNextPage: false };
    }

    async getDetail(url) {
        const code = this._codeFromLink(url);
        const tab = "live";
        const com = await this._community(code);
        const imageUrl = await this._communityImage(code);
        const chapters = [];
        const seen = {};
        let skipped = 0, pages = 0, total = 0;
        let next = null;
        const base = "/post/v1.0/community-" + com.id;
        const paths = [base + "/liveTabPosts", base + "/artistTabPosts"];
        let okPath = null;
        for (let i = 0; i < 60; i++) {
            const params = { fieldSet: "postsV1", filterType: "ALL", pagingType: "CURSOR", limit: "20" };
            if (next) { for (const k in next) params[k] = next[k]; }
            const j = okPath ? await this._getJson(okPath, params) : await this._tryPaths(paths, params);
            if (!okPath) okPath = this._lastPath; // 처음 성공한 주소를 이후 페이지에도 사용
            pages++;
            const posts = (j && j.data) || [];
            total += posts.length;
            for (const p of posts) {
                const ext = p.extension || {};
                let vid = (ext.mediaInfo && ext.mediaInfo.video) || ext.video || ext.videoLive || ext.live;
                if (!vid) {
                    for (const k in ext) {
                        const v = ext[k];
                        if (v && typeof v === "object" && (v.videoId || v.infraVideoId)) { vid = v; break; }
                    }
                }
                const ptype = String(p.postType || p.type || "");
                if (!vid && !/LIVE|VIDEO|MEDIA|VOD/i.test(ptype)) { skipped++; continue; }
                if (seen[p.postId]) continue;
                seen[p.postId] = true;
                const v = vid || {};
                const thumbnail = this._postThumbnail(p, v);
                chapters.push({
                    name: (p.title || (ext.mediaInfo && ext.mediaInfo.title) || v.title || p.postId),
                    url: JSON.stringify({ postId: p.postId, videoId: v.videoId || "", infra: v.infraVideoId || "", tab: tab }),
                    dateUpload: (p.createdAt || v.onAirStartAt) ? String(p.createdAt || v.onAirStartAt) : null,
                    scanlator: tab === "live" ? "LIVE" : (v.type || null),
                    thumbnailUrl: thumbnail,
                    imageUrl: thumbnail
                });
            }
            const np = j && j.paging && j.paging.nextParams;
            if (!np || typeof np !== "object" || Object.keys(np).length === 0 || posts.length === 0) break;
            next = np;
        }
        // 최신순으로 정렬하고, 앱이 제목 속 숫자를 회차 번호로 오해하지 않도록 앞에 순번을 붙인다
        chapters.sort((a, b) => (Number(b.dateUpload) || 0) - (Number(a.dateUpload) || 0));
        const n = chapters.length;
        chapters.forEach((c, i) => { c.name = (n - i) + "화 " + c.name; });
        return {
            name: code,
            link: this._linkFor(code),
            imageUrl: imageUrl,
            description: "Weverse " + code + " 라이브" + " (공개 영상만 재생됩니다) · 게시글 " + total + "개 중 영상 " + chapters.length + "개, 영상 아님 " + skipped + "개 제외 (" + pages + "페이지)",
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
        const headers0 = { "User-Agent": _UA, "Referer": _BASE_URL + "/" };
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
        if (!info.infra && info.postId) {
            // 목록 응답에는 재생용 infraVideoId가 없을 수 있어 게시글 상세에서 가져온다
            try {
                const pj = await this._getJson("/post/v1.0/post-" + info.postId, { fieldSet: "postV1" });
                const pv = (pj.extension && (pj.extension.video || pj.extension.videoLive || pj.extension.live)) || {};
                if (pv.infraVideoId) info.infra = pv.infraVideoId;
                if (pv.videoId) info.videoId = pv.videoId;
                info._vkeys = Object.keys(pv).join(",");
            } catch (e) { info._perr = String(e && e.message ? e.message : e); }
        }
        const inKeyJson = await this._getJson("/video/v1.1/vod/" + info.videoId + "/inKey", { preview: "false" }, true);
        const inKey = inKeyJson && inKeyJson.inKey;
        if (!inKey) throw new Error("재생 키를 받지 못했습니다 — 멤버십 전용이거나 로그인이 필요한 영상일 수 있습니다");
        const client = new Client();
        const vodId = info.infra || info.videoId;
        const playUrl = "https://apis.naver.com/rmcnmv/rmcnmv/vod/play/v2.0/" + vodId + "?key=" + encodeURIComponent(inKey) +
            "&sid=2019&nonce=" + Date.now() + "&devt=html5_pc&prv=N&aup=N&stpb=N&cpl=ko&env=prod&lc=ko&adi=%5B%5D&adu=%2F";
        const res = await client.get(playUrl, this.getHeaders());
        if (res.statusCode !== 200) throw new Error("영상 정보를 불러오지 못했습니다 (HTTP " + res.statusCode + ")");
        const play = JSON.parse(res.body);
        if (play.errorCode) {
            throw new Error("재생 정보 오류 " + play.errorCode + ": " + (play.errorMessage || "") +
                " (사용한 ID: " + vodId + (info.infra ? "" : ", infraVideoId 없음") + (info._vkeys ? ", 영상필드[" + info._vkeys + "]" : "") + (info._perr ? ", 상세조회 실패: " + info._perr : "") + ")");
        }
        const headers = { "User-Agent": _UA, "Referer": _BASE_URL + "/" };
        const videos = [];
        const list = (play.videos && play.videos.list) || [];
        for (const v of list) {
            if (!v.source) continue;
            const label = (v.encodingOption && v.encodingOption.name) || (v.encodingOption && v.encodingOption.height ? v.encodingOption.height + "p" : "MP4");
            const hgt = (v.encodingOption && Number(v.encodingOption.height)) || parseInt(String(label).replace(/[^0-9]/g, ""), 10) || 0;
            videos.push({ url: v.source, originalUrl: v.source, quality: label, headers: headers, _h: hgt, _br: Number(v.bitrate && v.bitrate.video) || 0 });
        }
        const streams = play.streams || [];
        for (const st of streams) {
            if (!st || !st.source) continue;
            const keyCount = Array.isArray(st.keys) ? st.keys.length : (st.keys ? 1 : 0);
            if (keyCount > 0 || st.drmType) continue; // DRM 스트림은 지원하지 않음
            if (/m3u8/.test(st.source) || /HLS/i.test(String(st.type || ""))) {
                videos.push({ url: st.source, originalUrl: st.source, quality: "HLS", headers: headers, _h: 0, _br: 0 });
            }
        }
        const subs = [];
        const caps = (play.captions && play.captions.list) || [];
        for (const c of caps) {
            if (!c.source) continue;
            const lang = String(c.language || c.locale || c.code || "").toLowerCase();
            const lbl = String(c.label || c.language || "자막");
            const isKo = lang.indexOf("ko") === 0 || /한국어|korean|\[ko/i.test(lbl);
            subs.push({ file: c.source, label: isKo ? "한국어" : lbl, _ko: isKo ? 1 : 0 });
        }
        // 한국어 자막을 맨 앞으로 (앱이 첫 번째 자막을 기본으로 고르도록)
        subs.sort((a, b) => b._ko - a._ko);
        const cleanSubs = subs.map(x => ({ file: x.file, label: x.label }));
        if (cleanSubs.length) videos.forEach(v => { v.subtitles = cleanSubs; });
        // 가장 높은 화질을 맨 앞으로 (앱이 첫 번째 영상을 기본으로 재생)
        videos.sort((a, b) => (b._h - a._h) || (b._br - a._br));
        videos.forEach(v => { delete v._h; delete v._br; });
        if (!videos.length) {
            const sum = streams.map(x => (x && x.type ? x.type : "?") + (x && x.source ? "" : "(주소없음)") +
                (Array.isArray(x && x.keys) ? "(keys " + x.keys.length + ")" : "") + (x && x.drmType ? "(drm " + x.drmType + ")" : "")).join(",");
            throw new Error("재생 가능한 영상이 없습니다 — 응답 요약: 키[" + Object.keys(play).join(",") + "] mp4 " + list.length +
                "개, streams[" + sum + "] " + JSON.stringify(play).substring(0, 200));
        }
        return videos;
    }

    getSourcePreferences() {
        try {
            return this._buildPrefs();
        } catch (e) {
            return this._basePrefs(this._addKey());
        }
    }

    _basePrefs(addKey) {
        return [
            { key: addKey, editTextPreference: {
                title: "➕ 아티스트 추가",
                summary: "위버스 주소 또는 코드를 입력하세요. 여러 개는 쉼표로 구분합니다.",
                value: "",
                dialogTitle: "아티스트 추가",
                dialogMessage: "예: https://weverse.io/hebi/live  또는  bts"
            } },
            { key: "sign_key", editTextPreference: {
                title: "서명 키(고급)", summary: "403 오류가 계속될 때만 입력 (보통 비워 두세요)",
                value: "", dialogTitle: "서명 키", dialogMessage: "자동으로 찾지 못했을 때만 사용"
            } },
            { key: "access_token", editTextPreference: {
                title: "액세스 토큰", summary: "본인 계정으로 볼 수 있는 영상이 필요할 때 입력",
                value: "", dialogTitle: "액세스 토큰", dialogMessage: "이 기기 안에서만 사용됩니다"
            } }
        ];
    }

    _buildPrefs() {
        const list = this._sync();
        const prefs = [
            { key: this._addKey(), editTextPreference: {
                title: "➕ 아티스트 추가",
                summary: "위버스 주소 또는 코드를 입력하세요. 여러 개는 쉼표로 구분하고, | 뒤에 표시 이름을 적을 수 있습니다.",
                value: "",
                dialogTitle: "아티스트 추가",
                dialogMessage: "예: https://weverse.io/hebi/live  또는  bts | 방탄소년단 , seventeen"
            } }
        ];
        if (list.length) {
            const view = list.slice().reverse();
            prefs.push({ key: this._remKey(list), multiSelectListPreference: {
                title: "➖ 아티스트 제거",
                summary: "제거할 아티스트를 선택하고 확인을 누르세요. 선택 없이 확인하면 아무것도 삭제되지 않습니다.",
                entries: view.map(a => a.name ? a.name + " (" + a.code + ")" : a.code),
                entryValues: view.map(a => a.code),
                values: []
            } });
        }
        return prefs.concat([
            { key: "sign_key", editTextPreference: {
                title: "서명 키(고급)", summary: "403 오류가 계속될 때만 입력 (보통 비워 두세요)",
                value: "", dialogTitle: "서명 키", dialogMessage: "자동으로 찾지 못했을 때만 사용"
            } },
            { key: "access_token", editTextPreference: {
                title: "Wevers 쿠키", summary: "엑세스 토큰을 넣어야합니다.",
                value: "", dialogTitle: "we2_access_token", dialogMessage: "F12 > Application > Cookies > we2_access_token 값을 넣으세요."
            } }
        ]);
    }
}
