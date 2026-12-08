const mangayomiSources = [{
    "name": "4KHD",
    "lang": "all",
    "baseUrl": "https://www.4khd.com",
    "apiUrl": "",
    "iconUrl": "https://www.google.com/s2/favicons?domain=4khd.com&sz=128",
    "typeSource": "single",
    "itemType": 0,
    "version": "0.0.2",
    "pkgPath": "manga/src/all/fourkhd.js",
    "isNsfw": true
}];

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
        this.baseUrl = "https://www.4khd.com";
        this.perPage = 16;
        this.imgRegex = /\.(?:jpe?g|png|webp|gif|avif)(?:$|\?)/i;
        this._postCache = {};
        this._cacheOrder = [];
        this._maxCache = 30;
    }

    // ───────────────────────── 공통 ─────────────────────────

    getHeaders(url) {
        return {
            "Referer": this.baseUrl + "/",
            "Accept": "application/json, text/plain, */*",
            "User-Agent": "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
        };
    }

    get supportsLatest() {
        return true;
    }

    _cachePost(post) {
        if (!post || !post.id) return;
        const key = String(post.id);
        this._postCache[key] = post;
        const idx = this._cacheOrder.indexOf(key);
        if (idx !== -1) this._cacheOrder.splice(idx, 1);
        this._cacheOrder.push(key);
        while (this._cacheOrder.length > this._maxCache) {
            const oldest = this._cacheOrder.shift();
            delete this._postCache[oldest];
        }
    }

    _getCachedPostByUrl(url) {
        const idMatch = String(url || "").match(/[?&]post_id=(\d+)/);
        if (idMatch && this._postCache[idMatch[1]]) {
            return this._postCache[idMatch[1]];
        }
        const slug = this._extractSlug(url);
        if (!slug) return null;
        for (let i = 0; i < this._cacheOrder.length; i++) {
            const p = this._postCache[this._cacheOrder[i]];
            if (p && p.slug === slug) return p;
        }
        return null;
    }

    _extractSlug(url) {
        const path = String(url || "").replace(/^https?:\/\/[^\/]+/i, "").split("?")[0].split("#")[0];
        const slugMatch = path.match(/\/([^\/]+)\.html(?:\/\d+)?\/?$/);
        if (slugMatch && slugMatch[1]) return slugMatch[1];
        const parts = path.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
        return parts.length ? parts[parts.length - 1] : "";
    }

    _qs(params) {
        return Object.keys(params)
            .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== "")
            .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])))
            .join("&");
    }

    _apiUrl(route, params) {
        const p = Object.assign({ rest_route: route }, params || {});
        return this.baseUrl + "/index.php?" + this._qs(p);
    }

    _getHeaderValue(headers, targetName) {
        if (!headers) return "";
        const lowerTarget = targetName.toLowerCase();
        const keys = Object.keys(headers);
        for (let i = 0; i < keys.length; i++) {
            if (keys[i].toLowerCase() === lowerTarget) {
                return String(headers[keys[i]]);
            }
        }
        return "";
    }

    async _getJson(url) {
        const res = await this.client.get(url, this.getHeaders(url));
        const body = (res && res.body) || "";
        const status = res ? res.statusCode : 0;

        if (status === 400 || status === 404) {
            return { json: [], res: res, ended: true };
        }
        if (status && status !== 200) {
            throw new Error("HTTP " + status + " (" + url + ")");
        }

        const trimmed = body.trim();
        const head = trimmed.charAt(0);
        if (head !== "[" && head !== "{") {
            throw new Error("JSON 응답이 아닙니다. Cloudflare 확인이 필요할 수 있으니 앱에서 사이트를 WebView로 한 번 열어 주세요.");
        }

        try {
            return { json: JSON.parse(trimmed), res: res, ended: false };
        } catch (e) {
            throw new Error("응답 JSON 파싱에 실패했습니다.");
        }
    }

    _safeCodePoint(num) {
        try {
            if (!Number.isFinite(num) || num < 0 || num > 0x10FFFF) return "";
            return String.fromCodePoint(num);
        } catch (e) {
            return "";
        }
    }

    _decode(s) {
        if (!s) return "";
        const named = {
            amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ",
            hellip: "…", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’",
            ldquo: "“", rdquo: "”", bull: "•", middot: "·"
        };
        return String(s)
            .replace(/<[^>]*>/g, "")
            .replace(/&#x([0-9a-f]+);/gi, (m, h) => this._safeCodePoint(parseInt(h, 16)) || m)
            .replace(/&#(\d+);/g, (m, d) => this._safeCodePoint(parseInt(d, 10)) || m)
            .replace(/&([a-z0-9]+);/gi, (m, n) => {
                const key = n.toLowerCase();
                return Object.prototype.hasOwnProperty.call(named, key) ? named[key] : m;
            })
            .replace(/\s+/g, " ")
            .trim();
    }

    _abs(u) {
        u = (u || "").trim();
        if (!u) return "";
        if (/^https?:\/\//i.test(u)) return u;
        if (u.indexOf("//") === 0) return "https:" + u;
        if (u.charAt(0) === "/") return this.baseUrl + u;
        return this.baseUrl + "/" + u;
    }

    _attr(tag, name) {
        const re = new RegExp("(?:^|\\s)" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i");
        const m = tag.match(re);
        if (!m) return "";
        return this._decode(m[1] !== undefined ? m[1] : m[2]);
    }

    _stripQuery(u) {
        return u.split("?")[0].split("#")[0];
    }

    // ───────────────────── 글 → 목록 항목 ─────────────────────

    _postUrl(post) {
        let path = String(post.link || "").replace(/^https?:\/\/[^\/]+/i, "").split("?")[0].split("#")[0];
        if (!path) path = "/";
        return path + "?post_id=" + post.id;
    }

    _postTitle(post) {
        return this._decode(post && post.title && post.title.rendered) || "Untitled";
    }

    _contentImages(html) {
        if (!html) return [];
        const imgs = [];
        const tags = html.match(/<img\b[^>]*>/gi) || [];
        const attrNames = ["data-orig-file", "data-large-file", "data-src", "data-lazy-src", "src"];

        for (let i = 0; i < tags.length; i++) {
            for (let j = 0; j < attrNames.length; j++) {
                const v = this._abs(this._attr(tags[i], attrNames[j]));
                if (v && this.imgRegex.test(v)) {
                    imgs.push(v);
                    break;
                }
            }
        }

        let list = imgs;
        if (list.length === 0) {
            const anchors = html.match(/<a\b[^>]*>/gi) || [];
            for (let i = 0; i < anchors.length; i++) {
                const v = this._abs(this._attr(anchors[i], "href"));
                if (v && this.imgRegex.test(v)) list.push(v);
            }
        }

        const seen = {};
        const out = [];
        for (let i = 0; i < list.length; i++) {
            const key = this._stripQuery(list[i]);
            if (seen[key]) continue;
            seen[key] = true;
            out.push(list[i]);
        }
        return out;
    }

    _thumb(post, allowContentFallback) {
        if (!post) return "";
        if (post.jetpack_featured_media_url) return this._abs(post.jetpack_featured_media_url);
        const fm = post._embedded && post._embedded["wp:featuredmedia"];
        if (Array.isArray(fm) && fm.length && fm[0] && fm[0].source_url) {
            return this._abs(fm[0].source_url);
        }
        if (allowContentFallback && post.content && post.content.rendered) {
            const imgs = this._contentImages(post.content.rendered);
            if (imgs.length) return imgs[0];
        }
        return "";
    }

    _genres(post) {
        const terms = post && post._embedded && post._embedded["wp:term"];
        if (!Array.isArray(terms)) return [];
        const out = [];
        const seen = {};
        for (let i = 0; i < terms.length; i++) {
            const group = terms[i] || [];
            for (let j = 0; j < group.length; j++) {
                const n = this._decode(group[j] && group[j].name);
                if (n && !seen[n]) {
                    seen[n] = true;
                    out.push(n);
                }
            }
        }
        return out;
    }

    _toItem(post, allowContentFallback) {
        return {
            name: this._postTitle(post),
            imageUrl: this._thumb(post, allowContentFallback),
            link: this._postUrl(post)
        };
    }

    async _list(params, page) {
        // 목록에서는 _embed 없이 필요한 필드만 요청해 초기 응답 크기와 파싱 시간을 줄인다.
        const base = {
            page: String(page),
            per_page: String(this.perPage),
            _fields: "id,link,title,jetpack_featured_media_url"
        };
        const url = this._apiUrl("/wp/v2/posts", Object.assign(base, params));
        const r = await this._getJson(url);
        const posts = Array.isArray(r.json) ? r.json : [];

        let hasNextPage = posts.length >= this.perPage;
        const totalStr = this._getHeaderValue(r.res && r.res.headers, "x-wp-totalpages");
        if (totalStr) {
            const totalPages = parseInt(totalStr, 10);
            if (!isNaN(totalPages) && totalPages > 0) {
                hasNextPage = page < totalPages;
            }
        }
        if (r.ended) hasNextPage = false;

        return {
            list: posts.map((p) => this._toItem(p, false)),
            hasNextPage: hasNextPage
        };
    }

    // ───────────────────── MProvider 구현 ─────────────────────

    async getPopular(page) {
        return await this._list({ orderby: "modified", order: "desc" }, page);
    }

    async getLatestUpdates(page) {
        return await this._list({ orderby: "date", order: "desc" }, page);
    }

    async search(query, page, filters) {
        query = (query || "").trim();
        if (/^https?:\/\/(?:www\.)?4khd\.com\/.+/i.test(query)) {
            try {
                const post = await this._fetchPost(query, false);
                return { list: [this._toItem(post, true)], hasNextPage: false };
            } catch (e) {
                // 직접 URL 조회 실패 시 일반 검색어로 폴백
            }
        }
        const params = { orderby: "date", order: "desc" };
        if (query) params.search = query;
        return await this._list(params, page);
    }

    async _fetchPost(url, useCache) {
        if (useCache !== false) {
            const cached = this._getCachedPostByUrl(url);
            if (cached && cached.content && cached.content.rendered) {
                return cached;
            }
        }

        const idMatch = String(url || "").match(/[?&]post_id=(\d+)/);
        if (idMatch) {
            const r = await this._getJson(this._apiUrl("/wp/v2/posts/" + idMatch[1], { _embed: "1" }));
            if (r.json && r.json.id) {
                this._cachePost(r.json);
                return r.json;
            }
        }

        const slug = this._extractSlug(url);
        if (!slug) throw new Error("글 주소를 해석할 수 없습니다: " + url);

        const r = await this._getJson(this._apiUrl("/wp/v2/posts", { slug: slug, _embed: "1" }));
        if (Array.isArray(r.json) && r.json.length) {
            this._cachePost(r.json[0]);
            return r.json[0];
        }
        throw new Error("API에서 글 정보를 찾지 못했습니다.");
    }

    async getDetail(url) {
        const post = await this._fetchPost(url, true);
        const internal = this._postUrl(post);
        const ts = post.date ? new Date(post.date).getTime() : Date.now();
        return {
            name: this._postTitle(post),
            imageUrl: this._thumb(post, true),
            description: "",
            genre: this._genres(post),
            status: 1,
            link: this.baseUrl + internal.split("?")[0],
            chapters: [
                {
                    name: "Gallery",
                    url: internal,
                    dateUpload: String(isNaN(ts) ? Date.now() : ts),
                    scanlator: ""
                }
            ]
        };
    }

    async getPageList(url) {
        const post = await this._fetchPost(url, true);
        return this._contentImages(post.content && post.content.rendered);
    }

    getFilterList() {
        return [];
    }

    getSourcePreferences() {
        return [];
    }
}
