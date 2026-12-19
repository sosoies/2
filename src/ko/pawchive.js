const mangayomiSources = [{
    "id": 1473829651,
    "name": "Pawchive",
    "lang": "all",
    "baseUrl": "https://pawchive.pw",
    "iconUrl": "https://pawchive.pw/static/logo.png",
    "version": "1.0.0",
    "sourceCodeLanguage": 1,
    "itemType": 0,
    "isManga": true,
    "isNsfw": true,
    "pkgPath": "manga/pawchive.js"
}];

// Pawchive is a Kemono-based archive (Patreon / Pixiv Fanbox / SubscribeStar).
// Work    = creator   (/{service}/user/{id})
// Chapter = post      (/{service}/user/{id}/post/{postId})
// Page    = image file or attachment of the post
//
// The endpoints below follow the standard Kemono v1 API. They were NOT
// verified against the live site (see notes delivered with this file).

const USER_AGENT = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36";
const PAGE_SIZE = 30;        // creators per browse page (local pagination)
const POST_PAGE = 50;        // posts per API page (fixed by the API)
const MAX_POST_PAGES = 100;  // safety cap: 5000 posts per creator
const CACHE_MS = 10 * 60 * 1000;
const IMAGE_RE = /\.(?:jpe?g|png|gif|webp|bmp|avif)(?:[?#].*)?$/i;

const SERVICES = [
    ["", "All"],
    ["patreon", "Patreon"],
    ["fanbox", "Pixiv Fanbox"],
    ["subscribestar", "SubscribeStar"]
];
const SORTS = [
    ["favorited", "Popularity"],
    ["updated", "Recently updated"],
    ["indexed", "Recently indexed"],
    ["name", "Alphabetical"]
];

const attr = (n, k) => String(n?.attr(k) || "").trim();
const norm = s => String(s || "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const serviceLabel = key => (SERVICES.find(s => s[0] === key) || [key, key])[1];

// UTF-8 bytes misread as Latin-1 (unlabeled JSON); leaves correct text alone.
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

class DefaultExtension extends MProvider {
    get supportsLatest() { return true; }

    get client() { return this._client || (this._client = new Client()); }

    pref(key) { try { return String(new SharedPreferences().get(key) || "").trim(); } catch { return ""; } }

    get baseUrl() {
        const url = (this.pref("base_url") || this.source.baseUrl).replace(/\/+$/, "");
        if (!/^https?:\/\/[^\/\s?#@]+$/i.test(url))
            throw new Error("Enter an http(s) site origin without a path, query or credentials.");
        return url;
    }

    getHeaders(url) {
        const origin = /^https?:\/\/[^\/?#]+/i.exec(url || "")?.[0] || this.baseUrl;
        return { "User-Agent": USER_AGENT, Referer: origin + "/" };
    }

    getSourcePreferences() {
        return [{
            key: "base_url",
            editTextPreference: {
                title: "Site address",
                summary: "Leave blank for the default (https://pawchive.pw)",
                value: "", dialogTitle: "Site address",
                dialogMessage: "Example: https://pawchive.pw"
            }
        }];
    }

    // Kemono-style APIs often answer only when Accept is text/css; retry as JSON.
    async json(path) {
        const accepts = ["text/css", "application/json"];
        let status = 0;
        for (let i = 0; i < accepts.length; i++) {
            const headers = Object.assign({}, this.getHeaders(), { Accept: accepts[i] });
            const res = await this.client.get(this.baseUrl + path, headers);
            status = res.statusCode;
            if (status >= 200 && status < 300) {
                try { return JSON.parse(utf8Fix(res.body)); }
                catch (_) { throw new Error("The site did not return valid JSON. Open it in the WebView to check."); }
            }
            if (![400, 403, 406].includes(status)) break;
        }
        throw new Error(`Request failed (HTTP ${status}).`);
    }

    async creators() {
        const now = Date.now();
        if (this._creators && now - this._creatorsAt < CACHE_MS) return this._creators;
        const data = await this.json("/api/v1/creators");
        if (!Array.isArray(data)) throw new Error("Unexpected creator list format.");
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
        if (!Number.isInteger(page) || page < 1) throw new Error("Bad page number.");
        let list = (await this.creators()).slice();
        if (service) list = list.filter(c => c.service === service);
        const q = norm(query);
        if (q) list = list.filter(c => norm(c.name).includes(q));
        if (sort === "name") list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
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
        const pick = (type, table, fallback) => {
            const f = filters?.find(x => x.type === type);
            return f?.values?.[f.state]?.value ?? fallback;
        };
        const q = String(query || "").trim().slice(0, 100);
        return this.browse(page, pick("sort", SORTS, "favorited"), pick("service", SERVICES, ""), q);
    }

    getFilterList() {
        return [
            { type_name: "HeaderFilter", name: "Search matches creator names; Service and Sort apply to both browse and search." },
            {
                type_name: "SelectFilter", type: "service", name: "Service", state: 0,
                values: SERVICES.map(([v, l]) => ({ type_name: "SelectOption", name: l, value: v }))
            },
            {
                type_name: "SelectFilter", type: "sort", name: "Sort", state: 0,
                values: SORTS.map(([v, l]) => ({ type_name: "SelectOption", name: l, value: v }))
            }
        ];
    }

    async getDetail(url) {
        const m = /^\/([a-z]+)\/user\/([\w.-]+)$/.exec(url);
        if (!m) throw new Error("Bad creator URL.");
        const [, service, id] = m;

        let name = id;
        try {
            const profile = await this.json(`/api/v1/${service}/user/${id}/profile`);
            if (profile?.name) name = String(profile.name).trim();
        } catch (_) { /* profile is optional; fall back to the id */ }

        const chapters = [];
        for (let i = 0; i < MAX_POST_PAGES; i++) {
            let rows;
            try { rows = await this.json(`/api/v1/${service}/user/${id}/posts?o=${i * POST_PAGE}`); }
            catch (e) { if (i === 0) throw e; break; }
            if (!Array.isArray(rows) || !rows.length) break;
            for (const p of rows) {
                if (!p || !p.id) continue;
                chapters.push({
                    name: String(p.title || "").trim() || `Post ${p.id}`,
                    url: `/${service}/user/${id}/post/${p.id}`,
                    dateUpload: toTime(p.published || p.added),
                    scanlator: serviceLabel(service)
                });
            }
            if (rows.length < POST_PAGE) break;
        }

        return {
            name, link: url,
            imageUrl: `${this.baseUrl}/icons/${service}/${id}`,
            description: `Archived ${serviceLabel(service)} creator (${chapters.length} posts).`,
            author: name,
            genre: [serviceLabel(service)],
            status: 5,
            chapters
        };
    }

    fileUrl(path) {
        path = String(path || "").trim();
        if (!path) return "";
        if (/^(?:https?:)?\/\//i.test(path)) return absoluteUrl(path, this.baseUrl + "/");
        if (!path.startsWith("/")) path = "/" + path;
        return this.baseUrl + (path.startsWith("/data/") ? "" : "/data") + path;
    }

    async getPageList(url) {
        const m = /^\/([a-z]+)\/user\/([\w.-]+)\/post\/([\w.-]+)$/.exec(url);
        if (!m) throw new Error("Bad post URL.");
        const data = await this.json(`/api/v1/${m[1]}/user/${m[2]}/post/${m[3]}`);
        const post = data?.post || data || {};

        const seen = new Set(), urls = [];
        const push = path => {
            if (!path || !IMAGE_RE.test(String(path))) return;
            const full = this.fileUrl(path);
            if (full && !seen.has(full)) { seen.add(full); urls.push(full); }
        };
        push(post.file?.path);
        for (const a of post.attachments || []) push(a?.path);
        for (const a of data?.attachments || []) push(a?.path);

        // Inline images in the post body (often hosted outside the archive).
        if (post.content) {
            const doc = new Document(String(post.content));
            for (const img of doc.select("img")) {
                const src = attr(img, "src");
                if (src && !/^(data|blob):/i.test(src)) {
                    try {
                        const full = absoluteUrl(src, this.baseUrl + "/");
                        if (!seen.has(full)) { seen.add(full); urls.push(full); }
                    } catch (_) { /* skip unsupported URLs */ }
                }
            }
        }

        // Last resort: preview thumbnails when nothing else matched.
        if (!urls.length) for (const p of data?.previews || []) push(p?.path);

        if (!urls.length) throw new Error("No images in this post (it may only contain videos or other files).");
        const headers = this.getHeaders(this.baseUrl + url);
        return urls.map(u => ({ url: u, headers }));
    }
}
