const mangayomiSources = [{
    "id": 604182937,
    "name": "Weverse",
    "lang": "ko",
    "baseUrl": "https://weverse.io",
    "apiUrl": "https://global.apis.naver.com/weverse/wevweb",
    "iconUrl": "https://www.google.com/s2/favicons?sz=128&domain=weverse.io",
    "version": "1.4.1",
    "sourceCodeLanguage": 1,
    "itemType": 1,
    "isManga": false,
    "isNsfw": false
}];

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
        return { "User-Agent": _UA, "Referer": _BASE_URL + "/" };
    }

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
        h["Origin"] = _BASE_URL;
        h["Accept"] = "application/json, text/plain, */*";
        h["WEV-device-Id"] = "1";
        h["WEV-wdm-v2"] = "off";
        h["WEV-open-community"] = "A";
        h["WEV-timezone-id"] = "Asia/Seoul";
        const token = String(this._pref("access_token") || "").trim();
        if (token) h["Authorization"] = "Bearer " + token;
        return h;
    }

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
        const first = this._key || _SIGN_KEY;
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

    _thumb(post) {
        const ext = (post && post.extension) || {};
        const v = ext.video || {};
        const mi = ext.mediaInfo || {};
        const t = mi.thumbnail;
        return this._normUrl(v.thumb) || this._normUrl(t && t.url) || this._normUrl(t) ||
            this._postThumbnail(post, v);
    }

    async _onAir(communityId) {
        const j = await this._getJson("/post/v1.0/community-" + communityId + "/liveTab", {
            fields: "onAirLivePosts.fieldSet(postsV1).limit(10),reservedLivePosts.fieldSet(postsV1).limit(10)"
        });
        const posts = (j && j.onAirLivePosts && j.onAirLivePosts.data) || [];
        return posts.filter(p => {
            const st = p.extension && p.extension.video && p.extension.video.status;
            return p.postId && (!st || st === "ONAIR");
        });
    }

    _findImage(obj, re, depth) {
        if (!obj || typeof obj !== "object" || depth > 4) return "";
        for (const k in obj) {
            if (!re.test(k)) continue;
            const v = obj[k];
            const u = this._normUrl(v && typeof v === "object" ? (v.url || v.imageUrl) : v);
            if (u) return u;
        }
        for (const k in obj) {
            if (/author|member|post/i.test(k)) continue;
            const u = this._findImage(obj[k], re, depth + 1);
            if (u) return u;
        }
        return "";
    }

    // 표지: 커뮤니티 로고(프로필) → 공식 계정 프사 → 아티스트 프사. 영상 섬네일은 쓰지 않음
    async _communityImage(code, communityId) {
        const logo = /^(logoImage|logoImageUrl|logoUrl|profileImageUrl)$/i;
        const notes = [];
        this._imgNote = "";
        try {
            const id = communityId || (await this._community(code)).id;
            try {
                const c = await this._getJson("/community/v1.0/community-" + id, { fieldSet: "communityHomeV1" });
                const u = this._findImage(c, logo, 0);
                if (u) return u;
                notes.push("커뮤니티 키[" + Object.keys(c || {}).join(",") + "]");
            } catch (e) { notes.push(String(e && e.message ? e.message : e).substring(0, 80)); }

            const j = await this._getJson("/post/v1.0/community-" + id + "/liveTabPosts",
                { fieldSet: "postsV1", pagingType: "CURSOR", limit: "20" });
            const posts = (j && j.data) || [];
            for (const p of posts) {
                const u = this._findImage(p.community, logo, 0);
                if (u) return u;
            }
            const authors = posts.map(p => p.author).filter(a => a && this._normUrl(a.profileImageUrl));
            const best = authors.find(a => a.hasOfficialMark) || authors[0];
            if (best) return this._normUrl(best.profileImageUrl);
            if (posts[0]) notes.push("author 키[" + Object.keys(posts[0].author || {}).join(",") + "]");
        } catch (e) { notes.push(String(e && e.message ? e.message : e).substring(0, 80)); }
        this._imgNote = "프로필 사진을 찾지 못함: " + notes.join(" | ") + " · ";
        return "";
    }

    _card(code, name, imageUrl) {
        const cleanCode = String(code || "").trim().toLowerCase();
        if (!cleanCode) return null;
        const link = this._linkFor(cleanCode);
        const img = this._normUrl(imageUrl || "");
        return {
            name: name || cleanCode,
            url: link,
            link: link,
            imageUrl: img,
            thumbnailUrl: img
        };
    }

    async _resolveCard(artist) {
        const code = String((typeof artist === "string" ? artist : artist && artist.code) || "").trim().toLowerCase();
        if (!code) return null;
        const saved = this._storedList().find(x => x.code === code) || {};
        const name = saved.name || "";
        const img = saved.manual || (await this._communityImage(code)) || saved.avatar || "";
        if (img && !saved.manual && img !== saved.avatar) {
            const list = this._storedList();
            const idx = list.findIndex(x => x.code === code);
            if (idx >= 0) {
                list[idx].avatar = img;
                this._write("weverse_artists", JSON.stringify(list));
            }
        }
        return this._card(code, name, img);
    }

    _codeFromLink(link) {
        const m = String(link).match(/weverse\.io\/([^\/?#\s|]+)/i);
        return m ? m[1].toLowerCase() : String(link).trim().toLowerCase();
    }

    _tabFromLink(link) { return "live"; }

    _linkFor(code) { return _BASE_URL + "/" + code + "/live"; }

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
        if (!Array.isArray(list)) list = [];
        return list
            .filter(a => a && String(a.code || "").trim() !== "")
            .map(a => ({
                code: String(a.code).trim().toLowerCase(),
                name: a.name || "",
                avatar: a.avatar || "",
                manual: a.manual || ""
            }));
    }
    _parseAdd(text) {
        const out = [];
        String(text || "").split(/[\n,;]+/).forEach(part => {
            const bits = part.split("|");
            const left = bits[0].trim();
            const name = (bits[1] || "").trim().substring(0, 40);
            const manual = this._normUrl(bits[2] || "");
            if (!left) return;
            const m = left.match(/weverse\.io\/([^\/?#\s]+)/i);
            const code = (m ? m[1] : left).trim().toLowerCase();
            if (/^[a-z0-9._-]+$/.test(code)) out.push({ code: code, name: name, avatar: "", manual: manual });
        });
        return out;
    }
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
        if (Array.isArray(marked) && marked.length) {
            const validMarks = marked.filter(v => String(v || "").trim() !== "");
            if (validMarks.length) {
                list = list.filter(a => validMarks.indexOf(a.code) === -1);
                this._write("weverse_rem_n", String(this._num("weverse_rem_n") + 1));
                changed = true;
            }
        }
        const added = this._parseAdd(this._pref(this._addKey()));
        if (added.length) {
            added.forEach(a => {
                const i = list.findIndex(x => x.code === a.code);
                if (i >= 0) {
                    a.name = a.name || list[i].name;
                    a.avatar = list[i].avatar || "";
                    a.manual = a.manual || list[i].manual || "";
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
        const cards = [];
        for (const a of syncList) {
            const card = await this._resolveCard(a);
            if (card) cards.push(card);
        }
        return { list: cards, hasNextPage: false };
    }

    async getLatestUpdates(page) { return this.getPopular(page); }

    async search(query, page, filters) {
        if (page > 1) return { list: [], hasNextPage: false };
        const q = String(query || "").trim().toLowerCase();
        if (!q) return this.getPopular(1);
        const code = this._codeFromLink(q);
        const card = await this._resolveCard({ code: code, name: "", imageUrl: "" });
        return { list: card ? [card] : [], hasNextPage: false };
    }

    async getDetail(url) {
        const code = this._codeFromLink(url);
        const tab = "live";
        const com = await this._community(code);
        const saved = this._storedList().find(x => x.code === code) || {};
        this._imgNote = "";
        const imageUrl = saved.manual || (await this._communityImage(code, com.id)) || saved.avatar || "";
        const imgNote = this._imgNote;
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
                const thumbnail = this._thumb(p);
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
        chapters.sort((a, b) => (Number(b.dateUpload) || 0) - (Number(a.dateUpload) || 0));
        const n = chapters.length;
        chapters.forEach((c, i) => { c.name = (n - i) + "화 " + c.name; });

        // 방송 중인 라이브는 별도 API 에서 가져와 맨 위에 둠
        let liveNote = "";
        try {
            const live = await this._onAir(com.id);
            const rows = live.map((p, i) => {
                const v = (p.extension && p.extension.video) || {};
                const thumbnail = this._thumb(p);
                // url 형식은 지난 영상과 같게 유지 (방송 종료 후에도 같은 회차로 인식)
                return {
                    name: (n + live.length - i) + "화 🔴 LIVE " + (p.title || v.title || p.postId),
                    url: JSON.stringify({ postId: p.postId, videoId: v.videoId || "", infra: v.infraVideoId || "", tab: tab }),
                    dateUpload: String(v.onAirStartAt || p.publishedAt || p.createdAt || Date.now()),
                    scanlator: "방송 중",
                    thumbnailUrl: thumbnail,
                    imageUrl: thumbnail
                };
            });
            const ids = live.map(p => p.postId);
            const rest = chapters.filter(c => ids.indexOf(JSON.parse(c.url).postId) < 0);
            chapters.length = 0;
            rows.concat(rest).forEach(c => chapters.push(c));
            if (live.length) {
                liveNote = "🔴 지금 방송 중 · ";
            }
        } catch (e) {
            liveNote = "방송 중 여부 확인 실패(" + String(e && e.message ? e.message : e).substring(0, 120) + ") · ";
        }
        return {
            name: code,
            link: this._linkFor(code),
            imageUrl: imageUrl,
            description: liveNote + imgNote + "Weverse " + code + " 라이브" + " (공개 영상만 재생됩니다) · 게시글 " + total + "개 중 영상 " + chapters.length + "개, 영상 아님 " + skipped + "개 제외 (" + pages + "페이지)",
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
        let post = null;
        if (info.postId) {
            const path = "/post/v1.0/post-" + info.postId;
            const tries = String(this._pref("access_token") || "").trim() ? [path] : [path + "/preview", path];
            for (const pth of tries) {
                try { post = await this._getJson(pth, { fieldSet: "postV1" }); break; } catch (e) { info._perr = String(e && e.message ? e.message : e); }
            }
        }
        const pv = (post && post.extension && post.extension.video) || {};
        if (pv.videoId) info.videoId = pv.videoId;
        if (pv.infraVideoId) info.infra = pv.infraVideoId;
        info._vkeys = Object.keys(pv).join(",");
        if (pv.type === "LIVE") {
            if (pv.status === "ONAIR") return this._liveVideos(info.videoId, headers0);
            if (pv.status === "STANDBY" || pv.status === "DELAY") throw new Error("아직 시작하지 않은 라이브입니다");
            if (pv.status === "DONE") throw new Error("방송이 끝났고 다시보기가 아직 올라오지 않았습니다");
        }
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
        subs.sort((a, b) => b._ko - a._ko);
        const cleanSubs = subs.map(x => ({ file: x.file, label: x.label }));
        if (cleanSubs.length) videos.forEach(v => { v.subtitles = cleanSubs; });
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

    async _liveVideos(videoId, headers) {
        let j;
        try {
            j = await this._getJson("/video/v1.3/lives/" + videoId + "/playInfo",
                { "preview.format": "json", "preview.version": "v2" });
        } catch (e) {
            throw new Error("라이브 정보를 받지 못했습니다. 로그인 쿠키(we2_access_token)를 확인하세요. " + String(e && e.message ? e.message : e));
        }
        let lip = j && j.lipPlayback;
        if (typeof lip === "string") { try { lip = JSON.parse(lip); } catch (e) { lip = null; } }
        const media = ((lip && lip.media) || []).filter(m => m && m.path && /HLS/i.test(String(m.protocol || "")));
        if (!media.length) throw new Error("라이브 재생 주소가 없습니다. 멤버십 전용이거나 DRM 방송일 수 있습니다");
        // 저지연(LL) 스트림은 플레이어가 멈추는 경우가 있어 뒤로 보냄
        const isLL = m => /LL/i.test(String(m.mediaId || "") + String(m.protocol || "")) ? 1 : 0;
        media.sort((a, b) => isLL(a) - isLL(b));
        const h = Object.assign({}, headers, { "Origin": _BASE_URL });
        const proxied = [], direct = [], errs = [];
        let keyInfo = "";
        for (const m of media) {
            let key = null;
            const tag = isLL(m) ? " 저지연" : "";
            let variants = [];
            try {
                const res = await new Client().get(m.path, h);
                if (res.statusCode !== 200) { errs.push("HTTP " + res.statusCode); continue; }
                const body = String(res.body || "");
                this._checkDrm(body);
                variants = this._variants(body, m.path);
            } catch (e) {
                if (e && e.drm) throw new Error(e.message);
                errs.push(String(e && e.message ? e.message : e).substring(0, 80));
            }
            try {
                if (variants.length) {
                    const r = await new Client().get(variants[0].url, h);
                    const body = String(r.body || "");
                    this._checkDrm(body);
                    key = await this._liveKey(body);
                    if (key) keyInfo = key.info;
                }
            } catch (e) {
                if (e && e.drm) throw new Error(e.message);
                keyInfo = String(e && e.message ? e.message : e).substring(0, 80);
            }
            if (key && !key.hex) throw new Error("라이브 복호화 키를 받지 못했습니다 (" + keyInfo + "). 로그인 쿠키(we2_access_token)를 새로 넣어 주세요");
            variants.push({ url: m.path, label: "자동" });
            for (const v of variants) {
                const label = "LIVE " + v.label + tag;
                if (typeof createHlsProxyUrl === "function") {
                    try {
                        const local = await createHlsProxyUrl(v.url,
                            key && key.hex ? Object.assign({ "X-Hls-Key": key.hex }, h) : h);
                        if (local) proxied.push({ url: local, originalUrl: v.url, quality: label, headers: h });
                    } catch (e) { /* 직접 재생만 제공 */ }
                }
                if (!key) direct.push({ url: v.url, originalUrl: v.url, quality: label + " (직접)", headers: h });
            }
        }
        const out = proxied.concat(direct);
        if (!out.length && keyInfo) throw new Error("라이브 복호화 키를 받지 못했습니다 (" + keyInfo + "). 로그인 쿠키를 새로 넣어 주세요");
        if (!out.length) throw new Error("라이브 재생목록을 열지 못했습니다: " + errs.join(", "));
        return out;
    }

    // AES-128 라이브 키를 로그인 토큰으로 받아옴 (토큰은 weverse.io 주소에만 보냄)
    async _liveKey(body) {
        const m = String(body).match(/#EXT-X-KEY:[^\n]*METHOD=AES-128[^\n]*URI="([^"]+)"/);
        if (!m) return null;
        const url = m[1];
        const h = { "User-Agent": _UA, "Referer": _BASE_URL + "/", "Origin": _BASE_URL };
        const token = String(this._pref("access_token") || "").trim();
        if (token && /^https:\/\/([a-z0-9-]+\.)*weverse\.io\//i.test(url)) h["Authorization"] = "Bearer " + token;
        const res = await new Client().get(url, h);
        const raw = String(res.body || "");
        const info = "HTTP " + res.statusCode + ", " + raw.length + "자, " +
            ((res.headers || {})["content-type"] || "형식 없음") + (token ? "" : ", 토큰 미설정");
        let hex = "";
        if (res.statusCode === 200 && raw.length === 16 && !/[^\x00-\xff]/.test(raw) && raw.indexOf("\ufffd") < 0) {
            for (let i = 0; i < 16; i++) hex += (raw.charCodeAt(i) + 256).toString(16).slice(1);
        }
        return { hex: hex, info: info };
    }

    _checkDrm(body) {
        if (/#EXT-X-(?:SESSION-)?KEY:[^\n]*(?:SAMPLE-AES|skd:|widevine|playready)/i.test(body)) {
            const e = new Error("DRM으로 보호된 라이브라서 망가요미에서는 재생할 수 없습니다");
            e.drm = true;
            throw e;
        }
    }

    _variants(body, base) {
        const lines = body.split(/\r?\n/);
        const clean = base.split("?")[0];
        const origin = (clean.match(/^https?:\/\/[^\/]+/) || [""])[0];
        const out = [];
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].indexOf("#EXT-X-STREAM-INF") !== 0) continue;
            let u = (lines[i + 1] || "").trim();
            if (!u || u.charAt(0) === "#") continue;
            if (!/^https?:\/\//i.test(u)) u = u.charAt(0) === "/" ? origin + u : clean.substring(0, clean.lastIndexOf("/") + 1) + u;
            const r = lines[i].match(/RESOLUTION=(\d+)x(\d+)/);
            const q = r ? Math.min(Number(r[1]), Number(r[2])) : 0;
            const bw = Number((lines[i].match(/BANDWIDTH=(\d+)/) || [])[1]) || 0;
            out.push({ url: u, h: q, bw: bw, label: q ? q + "p" : Math.round(bw / 1000) + "k" });
        }
        out.sort((a, b) => (b.h - a.h) || (b.bw - a.bw));
        return out;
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
            { key: "access_token", editTextPreference: {
                title: "로그인 쿠키", summary: "웹뷰 쿠키 전달이 지원되지 않는 환경에서만 사용하세요.",
                value: "", dialogTitle: "we2_access_token", dialogMessage: "F12 > Application > Cookies > we2_access_token 값을 넣으세요."
            } },
            { key: addKey, editTextPreference: {
                title: "➕ 아티스트 추가",
                summary: "위버스 주소 또는 코드를 입력하세요. 여러 개는 쉼표로 구분합니다.",
                value: "",
                dialogTitle: "아티스트 추가",
                dialogMessage: "예: https://weverse.io/xxx"
            } }
        ];
    }

    _buildPrefs() {
        const list = this._sync();
        const prefs = [
            { key: "access_token", editTextPreference: {
                title: "로그인 쿠키", summary: "웹뷰 쿠키 전달이 지원되지 않는 환경에서만 사용하세요.",
                value: "", dialogTitle: "we2_access_token", dialogMessage: "F12 > Application > Cookies > we2_access_token 값을 넣으세요."
            } },
            { key: this._addKey(), editTextPreference: {
                title: "➕ 아티스트 추가",
                summary: "위버스 주소 또는 코드. 표지를 직접 지정: 코드|이름",
                value: "",
                dialogTitle: "아티스트 추가",
                dialogMessage: "예: https://weverse.io/xxx"
            } }
        ];
        const view = list.slice().reverse();
        const entries = view.length
            ? view.map(a => a.name ? a.name + " (" + a.code + ")" : a.code)
            : ["등록된 아티스트 없음"];
        const entryValues = view.length
            ? view.map(a => a.code)
            : [""];

        prefs.push({
            key: this._remKey(list),
            multiSelectListPreference: {
                title: "➖ 아티스트 제거",
                summary: view.length
                    ? "아티스트를 선택하고 확인을 누르세요."
                    : "제거할 아티스트가 없습니다.",
                entries: entries,
                entryValues: entryValues,
                values: []
            }
        });
        return prefs;
    }
}
