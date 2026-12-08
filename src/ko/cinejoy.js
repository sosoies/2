const mangayomiSources = [{
    "name": "Cinejoy",
    "lang": "en",
    "baseUrl": "https://cinejoy.pk",
    "apiUrl": "",
    "iconUrl": "https://raw.githubusercontent.com/kodjodevf/mangayomi-extensions/main/javascript/icon/en.cinejoy.png",
    "typeSource": "single",
    "itemType": 1,
    "isNsfw": true,
    "version": "0.1.1",
    "dateFormat": "",
    "dateFormatLocale": "",
    "pkgPath": "anime/src/en/cinejoy.js"
}];

// Ported from yuzono/anime-extensions (src/en/cinejoy, Aniyomi v16.3).
// Catalog: TMDB. Streams: wing.st, encrypted/decrypted through enc-dec.app.

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
        this._servers = null;
        this._serversExpires = 0;
    }

    // ------------------------------------------------------------------
    // Constants
    // ------------------------------------------------------------------
    get TMDB() { return "https://api.themoviedb.org/3"; }
    get TMDB_KEY() { return "8476a7ab80ad76f0936744df0430e67c"; }
    get IMG() { return "https://image.tmdb.org/t/p/"; }
    get WING() { return "https://api.wing.st"; }
    get ENC_DEC() { return "https://enc-dec.app/api"; }
    get SITE() { return "https://cinejoy.pk"; }
    get UA() {
        return "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
    }

    get DEFAULT_SERVERS() {
        return [
            { name: "Light", mayHave4K: true },
            { name: "Lisbon", mayHave4K: true },
            { name: "Nebula", mayHave4K: false },
            { name: "Comet", mayHave4K: true },
            { name: "Zenith", mayHave4K: true },
        ];
    }

    get MOVIE_GENRES() {
        return {
            "Action": "28", "Adventure": "12", "Animation": "16", "Comedy": "35",
            "Crime": "80", "Documentary": "99", "Drama": "18", "Family": "10751",
            "Fantasy": "14", "History": "36", "Horror": "27", "Music": "10402",
            "Mystery": "9648", "Romance": "10749", "Science Fiction": "878",
            "TV Movie": "10770", "Thriller": "53", "War": "10752", "Western": "37",
        };
    }

    get TV_GENRES() {
        return {
            "Action & Adventure": "10759", "Animation": "16", "Comedy": "35",
            "Crime": "80", "Documentary": "99", "Drama": "18", "Family": "10751",
            "Kids": "10762", "Mystery": "9648", "News": "10763", "Reality": "10764",
            "Sci-Fi & Fantasy": "10765", "Soap": "10766", "Talk": "10767",
            "War & Politics": "10768", "Western": "37",
        };
    }

    get ALL_GENRES() {
        return [
            "Action", "Action & Adventure", "Adventure", "Animation", "Comedy", "Crime",
            "Documentary", "Drama", "Family", "Fantasy", "History", "Horror", "Kids",
            "Music", "Mystery", "News", "Reality", "Romance", "Sci-Fi & Fantasy",
            "Science Fiction", "Soap", "TV Movie", "Talk", "Thriller", "War",
            "War & Politics", "Western",
        ].sort();
    }

    getHeaders(url) {
        return { "User-Agent": this.UA };
    }

    // ------------------------------------------------------------------
    // Small utilities
    // ------------------------------------------------------------------
    getPref(key, def) {
        try {
            const v = new SharedPreferences().get(key);
            return v === undefined || v === null ? def : v;
        } catch (e) {
            return def;
        }
    }

    today() {
        return new Date().toISOString().slice(0, 10);
    }

    pctEncode(s) {
        // Same unreserved set as the Kotlin extractor (A-Z a-z 0-9 - . _ ~)
        let out = "";
        const bytes = unescape(encodeURIComponent(String(s)));
        for (let i = 0; i < bytes.length; i++) {
            const c = bytes.charCodeAt(i);
            const ok = (c >= 0x30 && c <= 0x39) || (c >= 0x41 && c <= 0x5a) ||
                (c >= 0x61 && c <= 0x7a) || c === 0x2d || c === 0x2e || c === 0x5f || c === 0x7e;
            out += ok ? String.fromCharCode(c) : "%" + (c < 16 ? "0" : "") + c.toString(16).toUpperCase();
        }
        return out;
    }

    // Base64 helpers working on "binary strings" (one char = one byte).
    b64decodeToBinary(input) {
        const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        const s = input.replace(/-/g, "+").replace(/_/g, "/");
        let out = "", buf = 0, bits = 0;
        for (let i = 0; i < s.length; i++) {
            const ch = s[i];
            if (ch === "=") break;
            const v = B64.indexOf(ch);
            if (v < 0) continue;
            buf = (buf << 6) | v;
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                out += String.fromCharCode((buf >> bits) & 0xff);
                buf &= (1 << bits) - 1;
            }
        }
        return out;
    }

    binaryToB64Url(bin) {
        const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let out = "";
        for (let i = 0; i < bin.length; i += 3) {
            const a = bin.charCodeAt(i);
            const hasB = i + 1 < bin.length;
            const hasC = i + 2 < bin.length;
            const b = hasB ? bin.charCodeAt(i + 1) : 0;
            const c = hasC ? bin.charCodeAt(i + 2) : 0;
            out += B64[a >> 2];
            out += B64[((a & 3) << 4) | (b >> 4)];
            if (hasB) out += B64[((b & 15) << 2) | (c >> 6)];
            if (hasC) out += B64[c & 63];
        }
        // URL-safe, no padding (same as Base64.URL_SAFE | NO_PADDING)
        return out.replace(/\+/g, "-").replace(/\//g, "_");
    }

    resolveUrl(base, rel) {
        if (/^https?:\/\//i.test(rel)) return rel;
        const m = base.match(/^(https?:\/\/[^\/]+)(\/[^?#]*)?/i);
        if (!m) return rel;
        const origin = m[1];
        if (rel.startsWith("//")) return base.split(":")[0] + ":" + rel;
        if (rel.startsWith("/")) return origin + rel;
        const dir = (m[2] || "/").replace(/[^\/]*$/, "");
        const parts = (dir + rel).split("/");
        const stack = [];
        for (const p of parts) {
            if (p === "..") stack.pop();
            else if (p !== ".") stack.push(p);
        }
        return origin + stack.join("/");
    }

    // ------------------------------------------------------------------
    // TMDB
    // ------------------------------------------------------------------
    async tmdb(path, params) {
        const q = Object.assign({ api_key: this.TMDB_KEY }, params || {});
        const qs = Object.keys(q)
            .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(q[k])}`)
            .join("&");
        const res = await this.client.get(`${this.TMDB}${path}?${qs}`, this.getHeaders());
        if (res.statusCode < 200 || res.statusCode >= 300) {
            throw new Error(`TMDB request failed (${res.statusCode}): ${path}`);
        }
        return JSON.parse(res.body);
    }

    poster(path, size) {
        return path ? `${this.IMG}${size || "w500"}${path}` : "";
    }

    mediaToItem(m) {
        const type = m.media_type || (m.title != null ? "movie" : "tv");
        return {
            name: m.title || m.name || "No Title",
            imageUrl: this.poster(m.poster_path),
            link: `/${type}/${m.id}`,
        };
    }

    mediaSortDate(m) {
        return m.release_date || m.first_air_date || "";
    }

    parsePage(data) {
        const list = (data.results || [])
            .filter((m) => m.media_type !== "person")
            .map((m) => this.mediaToItem(m));
        // TMDB only serves pages up to 500.
        const hasNextPage = data.page < Math.min(data.total_pages, 500);
        return { list, hasNextPage };
    }

    // ------------------------------------------------------------------
    // Popular / Latest
    // ------------------------------------------------------------------
    async getPopular(page) {
        const data = await this.tmdb("/trending/all/week", { language: "en-US", page: String(page) });
        return this.parsePage(data);
    }

    async getLatestUpdates(page) {
        const pages = await Promise.all(["movie", "tv"].map((type) => {
            const isMovie = type === "movie";
            const params = {
                language: "en-US",
                sort_by: isMovie ? "primary_release_date.desc" : "first_air_date.desc",
                page: String(page),
                "vote_count.gte": "50",
            };
            params[isMovie ? "primary_release_date.lte" : "first_air_date.lte"] = this.today();
            return this.tmdb(`/discover/${type}`, params).then((d) => {
                d.results.forEach((r) => { r.media_type = type; });
                return d;
            });
        }));
        const all = [].concat(...pages.map((p) => p.results))
            .sort((a, b) => this.mediaSortDate(b).localeCompare(this.mediaSortDate(a)));
        return {
            list: all.map((m) => this.mediaToItem(m)),
            hasNextPage: pages.some((p) => p.page < Math.min(p.total_pages, 500)),
        };
    }

    // ------------------------------------------------------------------
    // Search
    // ------------------------------------------------------------------
    findFilter(filters, name) {
        return (filters || []).find((f) => f.name === name);
    }

    urlToDeepLink(url) {
        const m = url.match(/^https?:\/\/(?:www\.)?cinejoy\.pk(\/[^?#]*)/i);
        if (!m) return null;
        const segs = m[1].split("/").filter(Boolean);
        const first = segs[0];
        if (first === "movie" && segs[1]) return { type: "movie", id: segs[1].split("-")[0] };
        if (first === "series" && segs[1]) return { type: "tv", id: segs[1].split("-")[0] };
        if (first === "watch") {
            if (segs[1] === "movie" && segs[2]) return { type: "movie", id: segs[2] };
            if (segs[1] === "tv" && segs[2]) return { type: "tv", id: segs[2] };
        }
        return null;
    }

    async deepLinkResult(type, id) {
        try {
            const d = await this.tmdb(`/${type}/${id}`, { language: "en-US" });
            d.media_type = type;
            return { list: [this.mediaToItem(d)], hasNextPage: false };
        } catch (e) {
            return { list: [], hasNextPage: false };
        }
    }

    async search(query, page, filters) {
        query = (query || "").trim();

        if (/^https?:\/\//i.test(query)) {
            const dl = this.urlToDeepLink(query);
            if (!dl) throw new Error("Unsupported url");
            return await this.deepLinkResult(dl.type, dl.id);
        }
        const idm = query.match(/^id:(movie|tv)\/(\d+)/);
        if (idm) return await this.deepLinkResult(idm[1], idm[2]);

        const typeF = this.findFilter(filters, "Type");
        const sortF = this.findFilter(filters, "Sort");
        const genreF = this.findFilter(filters, "Genres");
        const yearF = this.findFilter(filters, "Year (empty = any)");
        const typeIndex = typeF ? typeF.state : 0; // 0 all, 1 movies, 2 tv
        const sortIndex = sortF ? sortF.state : 0; // 0 popular, 1 rating, 2 recent
        const isAll = typeIndex === 0;

        let pages = [];
        if (query && isAll) {
            const d = await this.tmdb("/search/multi", {
                language: "en-US", page: String(page), include_adult: "false", query,
            });
            d.results = d.results.filter((m) => m.media_type === "movie" || m.media_type === "tv");
            pages = [d];
        } else {
            const types = typeIndex === 1 ? ["movie"] : typeIndex === 2 ? ["tv"] : ["movie", "tv"];
            const reqs = [];
            for (const type of types) {
                if (query) {
                    reqs.push({
                        type,
                        run: () => this.tmdb(`/search/${type}`, {
                            language: "en-US", page: String(page), query,
                        }),
                    });
                } else {
                    const params = this.discoverParams(page, type, genreF, yearF, sortIndex);
                    if (params) reqs.push({ type, run: () => this.tmdb(`/discover/${type}`, params) });
                }
            }
            let lastError = null;
            const got = await Promise.all(reqs.map(async (r) => {
                try {
                    const d = await r.run();
                    d.results.forEach((m) => { m.media_type = r.type; });
                    return d;
                } catch (e) {
                    lastError = e;
                    return null;
                }
            }));
            pages = got.filter((p) => p !== null);
            if (pages.length === 0 && reqs.length > 0 && lastError) throw lastError;
        }

        let results = [].concat(...pages.map((p) => p.results));
        if (!query) {
            const cmp = sortIndex === 1
                ? (a, b) => (b.vote_average || 0) - (a.vote_average || 0)
                : sortIndex === 2
                    ? (a, b) => this.mediaSortDate(b).localeCompare(this.mediaSortDate(a))
                    : (a, b) => (b.popularity || 0) - (a.popularity || 0);
            results = results.sort(cmp);
        }
        return {
            list: results.map((m) => this.mediaToItem(m)),
            hasNextPage: pages.some((p) => p.page < Math.min(p.total_pages, 500)),
        };
    }

    discoverParams(page, type, genreF, yearF, sortIndex) {
        const isMovie = type === "movie";
        const map = isMovie ? this.MOVIE_GENRES : this.TV_GENRES;
        const selected = genreF ? genreF.state.filter((g) => g.state) : [];
        // A genre that doesn't exist for this media type means no results for it.
        if (selected.some((g) => !map[g.name])) return null;

        const sortBy = sortIndex === 1
            ? "vote_average.desc"
            : sortIndex === 2
                ? (isMovie ? "primary_release_date.desc" : "first_air_date.desc")
                : "popularity.desc";
        const params = {
            sort_by: sortBy,
            language: "en-US",
            page: String(page),
        };
        if (selected.length) params.with_genres = selected.map((g) => map[g.name]).join(",");
        const year = yearF && yearF.state ? String(yearF.state).trim() : "";
        if (/^\d{4}$/.test(year)) {
            params[isMovie ? "primary_release_year" : "first_air_date_year"] = year;
        }
        if (sortIndex === 1) {
            params["vote_count.gte"] = "200";
        } else if (sortIndex === 2) {
            params["vote_count.gte"] = "50";
            params[isMovie ? "primary_release_date.lte" : "first_air_date.lte"] = this.today();
        }
        return params;
    }

    // ------------------------------------------------------------------
    // Detail + episodes
    // ------------------------------------------------------------------
    parseStatus(s) {
        if (s === "Released" || s === "Ended") return 1;
        if (s === "Returning Series" || s === "In Production") return 0;
        return 5;
    }

    parseDateMs(d) {
        if (!d) return String(Date.now());
        const t = Date.parse(d);
        return isNaN(t) ? String(Date.now()) : String(t);
    }

    async getDetail(url) {
        const m = url.match(/\/(movie|tv)\/(\d+)/);
        if (!m) throw new Error("Invalid URL: " + url);
        const type = m[1];
        const id = m[2];
        const d = await this.tmdb(`/${type}/${id}`, { append_to_response: "external_ids" });
        const isMovie = type === "movie";

        const title = isMovie ? d.title : d.name;
        const imdbId = d.external_ids && d.external_ids.imdb_id ? d.external_ids.imdb_id : "";
        const date = isMovie ? d.release_date : d.first_air_date;
        const year = date ? date.substring(0, 4) : "";
        const extra = encodeURIComponent(JSON.stringify([title, year, imdbId]));

        const lines = [];
        lines.push(isMovie ? "Type: Movie" : "Type: TV Show");
        if (d.vote_average > 0) lines.push(`Score: ★ ${d.vote_average.toFixed(1)}`);
        if (d.tagline) lines.push(`Tagline: ${d.tagline}`);
        if (isMovie) {
            if (d.release_date) lines.push(`Release Date: ${d.release_date}`);
        } else {
            if (d.first_air_date) lines.push(`First Air Date: ${d.first_air_date}`);
            if (d.last_air_date) lines.push(`Last Air Date: ${d.last_air_date}`);
        }
        if (d.origin_country && d.origin_country.length) lines.push(`Country: ${d.origin_country.join(", ")}`);
        const orig = isMovie ? d.original_title : d.original_name;
        if (orig && orig.trim() !== title.trim()) lines.push(`Original Title: ${orig}`);
        if (isMovie && d.runtime > 0) {
            const h = Math.floor(d.runtime / 60);
            lines.push(`Runtime: ${h > 0 ? h + "h " : ""}${d.runtime % 60}m`);
        }
        if (d.homepage) lines.push(`Official Site: ${d.homepage}`);
        if (imdbId) lines.push(`IMDB: https://www.imdb.com/title/${imdbId}`);

        const description = (d.overview ? d.overview + "\n\n" : "") + lines.join("\n");

        let chapters = [];
        if (isMovie) {
            chapters = [{
                name: "Movie",
                url: `movie/${id}~${extra}`,
                dateUpload: this.parseDateMs(d.release_date),
                scanlator: "",
            }];
        } else {
            const seasons = (d.seasons || []).filter((s) => s.season_number > 0);
            const perSeason = await Promise.all(seasons.map(async (s) => {
                try {
                    const sd = await this.tmdb(`/tv/${id}/season/${s.season_number}`);
                    return (sd.episodes || []).map((ep) => ({
                        season: s.season_number,
                        number: ep.episode_number,
                        name: `S${s.season_number} E${ep.episode_number} - ${ep.name}`,
                        url: `tv/${id}/${s.season_number}/${ep.episode_number}~${extra}`,
                        dateUpload: this.parseDateMs(ep.air_date),
                        scanlator: `Season ${s.season_number}`,
                    }));
                } catch (e) {
                    return [];
                }
            }));
            chapters = [].concat(...perSeason)
                .sort((a, b) => (b.season - a.season) || (b.number - a.number))
                .map((e) => ({
                    name: e.name, url: e.url, dateUpload: e.dateUpload, scanlator: e.scanlator,
                }));
        }

        return {
            name: title,
            imageUrl: this.poster(d.poster_path),
            description,
            author: (d.production_companies || []).map((c) => c.name).join(", "),
            artist: isMovie ? "" : (d.networks || []).map((n) => n.name).join(", "),
            status: this.parseStatus(d.status),
            genre: (d.genres || []).map((g) => g.name),
            link: `${this.SITE}/${isMovie ? "movie" : "series"}/${id}`,
            chapters,
        };
    }

    // ------------------------------------------------------------------
    // Servers
    // ------------------------------------------------------------------
    cap(s) {
        return s.charAt(0).toUpperCase() + s.slice(1);
    }

    async wingServers() {
        const now = Date.now();
        if (this._servers && this._serversExpires > now) return this._servers;
        let servers;
        try {
            const res = await this.client.get(`${this.WING}/servers`, this.getHeaders());
            const j = JSON.parse(res.body);
            servers = (j.servers || [])
                .filter((s) => !s.status || s.status === "ok")
                .map((s) => ({ name: s.name, mayHave4K: !!s["4k"] }));
            if (servers.length === 0) servers = this.DEFAULT_SERVERS;
        } catch (e) {
            servers = this.DEFAULT_SERVERS;
        }
        this._servers = servers;
        this._serversExpires = now + 10 * 60 * 1000;
        return servers;
    }

    // ------------------------------------------------------------------
    // Video list
    // ------------------------------------------------------------------
    // Accepts "movie/ID~extra", "tv/ID/S/E~extra" (also legacy "#extra"),
    // with or without a leading site origin / slash.
    async parseEpisodeUrl(url) {
        const sep = url.search(/[#~]/);
        const head = sep >= 0 ? url.substring(0, sep) : url;
        const m = head.match(/(movie|tv)\/(\d+)(?:\/(\d+)\/(\d+))?/);
        if (!m) throw new Error("Invalid episode URL: " + url);
        if (m[1] === "tv" && !m[4]) throw new Error("Invalid TV episode URL: " + url);
        const path = m[1] === "movie" ? `movie/${m[2]}` : `tv/${m[2]}/${m[3]}/${m[4]}`;

        let extra = null;
        if (sep >= 0) {
            try {
                const arr = JSON.parse(decodeURIComponent(url.substring(sep + 1)));
                if (Array.isArray(arr) && arr.length >= 3) extra = arr;
            } catch (e) { extra = null; }
        }
        if (!extra) {
            // Fall back to TMDB when the title info was lost from the URL.
            const d = await this.tmdb(`/${m[1]}/${m[2]}`, { append_to_response: "external_ids" });
            const date = m[1] === "movie" ? d.release_date : d.first_air_date;
            extra = [
                m[1] === "movie" ? d.title : d.name,
                date ? date.substring(0, 4) : "",
                d.external_ids && d.external_ids.imdb_id ? d.external_ids.imdb_id : "",
            ];
        }
        return { path, title: extra[0], year: extra[1], imdbId: extra[2] };
    }

    async getVideoList(url) {
        const { path, title, year, imdbId } = await this.parseEpisodeUrl(url);

        const defaults = this.DEFAULT_SERVERS.map((s) => s.name);
        const servers = await this.wingServers();
        const saved = this.getPref("pref_servers", null);
        let selected;
        if (!Array.isArray(saved) || saved.length === 0) {
            selected = servers.filter((s) => defaults.includes(s.name));
        } else {
            selected = servers.filter((s) => saved.includes(s.name));
            if (selected.length === 0) selected = servers.filter((s) => defaults.includes(s.name));
        }

        const preferredServer = String(this.getPref("pref_server", "none"));
        selected = selected.slice().sort((a, b) =>
            (b.name === preferredServer ? 1 : 0) - (a.name === preferredServer ? 1 : 0));

        const subLimit = Math.max(0, parseInt(this.getPref("pref_sub_limit", "25"), 10) || 0);
        const prefQuality = parseInt(this.getPref("pref_quality", "1080"), 10) || 1080;

        const errors = [];
        const perServer = await Promise.all(selected.map(async (server) => {
            try {
                const vids = await this.videosForServer(server, path, title, year, imdbId, subLimit);
                if (vids.length === 0) errors.push(`${server.name}: 스트림 없음`);
                return vids.sort((a, b) => {
                    const qa = this.qualityOf(a), qb = this.qualityOf(b);
                    const pa = qa === prefQuality ? 1 : 0, pb = qb === prefQuality ? 1 : 0;
                    return (pb - pa) || (qb - qa);
                });
            } catch (e) {
                errors.push(`${server.name}: ${e && e.message ? e.message : e}`);
                return [];
            }
        }));

        const seen = {};
        const all = [].concat(...perServer).filter((v) => {
            if (seen[v.url]) return false;
            seen[v.url] = true;
            return true;
        });
        if (all.length === 0) {
            let diag = "";
            if (errors.some((m) => m.indexOf("요청 거부") >= 0)) {
                try { diag = await this.echoTest(); } catch (e) { diag = ""; }
            }
            throw new Error("비디오를 불러오지 못했습니다. " + (diag ? diag + " / " : "") + errors.join(" | "));
        }
        return all;
    }

    qualityOf(video) {
        const m = video.quality.match(/(\d{3,4})p/i);
        if (m) return parseInt(m[1], 10);
        return /4k/i.test(video.quality) ? 2160 : 0;
    }

    wingHeaders() {
        return {
            "User-Agent": this.UA,
            "Referer": `${this.SITE}/`,
            "Origin": this.SITE,
        };
    }

    // Diagnostic: what bytes does the app's HTTP bridge actually send for a
    // latin1 string body? Echoed back by httpbin (raw bytes are returned as a
    // data: URL, UTF-8 text as plain text).
    echoTest() {
        if (this._echoP) return this._echoP;
        this._echoP = (async () => {
            const probe = String.fromCharCode(0x80, 0xff, 0xe9, 0x41);
            const hex = (bin) => {
                let o = "";
                for (let i = 0; i < bin.length; i++) {
                    o += (bin.charCodeAt(i) < 16 ? "0" : "") + bin.charCodeAt(i).toString(16);
                }
                return o;
            };
            const variants = [
                ["latin1+charset", { "Content-Type": "application/octet-stream; charset=iso-8859-1" }],
                ["latin1", {}],
            ];
            const out = [];
            for (const [label, h] of variants) {
                try {
                    const r = await this.client.post("https://httpbin.org/post", h, probe);
                    const d = String(JSON.parse(r.body).data || "");
                    if (d.indexOf("data:") === 0) {
                        out.push(`${label}=바이트 보존(${hex(this.b64decodeToBinary(d.split(",")[1] || ""))})`);
                    } else {
                        out.push(`${label}=UTF-8로 깨짐`);
                    }
                } catch (e) {
                    out.push(`${label}=테스트 실패`);
                }
            }
            return `진단: ${out.join(", ")} (정상이면 80ffe941)`;
        })();
        return this._echoP;
    }

    // POST raw bytes to wing.st from inside a headless WebView at cinejoy.pk.
    // Synchronous XHR is used so the result is a plain string, no Promise needed.
    // Several script layouts are tried because the bridge's return semantics vary.
    async wingViaWebview(dataB64Url) {
        let d = dataB64Url.replace(/-/g, "+").replace(/_/g, "/");
        while (d.length % 4) d += "=";
        const body =
            `var s=atob(${JSON.stringify(d)});` +
            "var u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);" +
            `var x=new XMLHttpRequest();x.open('POST',${JSON.stringify(this.WING + "/g")},false);` +
            "x.overrideMimeType('text/plain; charset=x-user-defined');" +
            "x.send(u);" +
            "var t=x.responseText||'',o='';" +
            "for(var j=0;j<t.length;j++)o+=String.fromCharCode(t.charCodeAt(j)&255);" +
            "var R='OK:'+x.status+':'+btoa(o);";
        const store = `try{${body}window.__cj=R;}catch(e){window.__cj='ERR:'+e;}'done'`;
        const read = "String(window.__cj||'')";
        const variants = [
            ["site", `${this.SITE}/`, [store, read, read]],
            ["wing", `${this.WING}/`, [store, read, read]],
        ];
        const diag = [];
        const pick = (r) => {
            if (Array.isArray(r)) {
                const ok = r.filter((v) => typeof v === "string" && v.indexOf("OK:") >= 0);
                if (ok.length) return ok[ok.length - 1];
                return r.length ? r[r.length - 1] : "";
            }
            return r;
        };
        for (const [name, pageUrl, scripts] of variants) {
            let r;
            try {
                r = await Promise.race([
                    evaluateJavascriptViaWebview(pageUrl, this.wingHeaders(), scripts),
                    new Promise((_, rej) => setTimeout(() => rej(new Error("timeout10s")), 10000)),
                ]);
            } catch (e) {
                diag.push(`${name}:throw ${String(e && e.message ? e.message : e).substring(0, 30)}`);
                continue;
            }
            const rawType = Array.isArray(r) ? `arr${r.length}` : typeof r;
            r = pick(r);
            r = String(r === undefined || r === null ? "" : r).replace(/^"|"$/g, "");
            const m = /^OK:(\d+):([\s\S]*)$/.exec(r);
            if (m) {
                return {
                    statusCode: parseInt(m[1], 10),
                    body: this.b64decodeToBinary(m[2]),
                    headers: {},
                };
            }
            diag.push(`${name}:${rawType}:${r.substring(0, 40).replace(/[^\x20-\x7e]/g, "?") || "empty"}`);
        }
        this._wvFail = true;
        throw new Error(diag.join(";"));
    }

    async videosForServer(server, path, title, year, imdbId, subLimit) {
        const parts = path.split("/");
        const isMovie = parts[0] === "movie";
        const tmdbId = parts[1];
        const errMsg = (e) => (e && e.message ? e.message : String(e));
        const snippet = (t) => String(t === undefined || t === null ? "" : t)
            .substring(0, 80).replace(/[^\x20-\x7e]/g, "?");

        // 1. wing.st request URL
        let wingUrl = `${this.WING}?title=${this.pctEncode(title)}` +
            `&type=${isMovie ? "movie" : "series"}` +
            `&year=${this.pctEncode(year)}`;
        if (imdbId) wingUrl += `&imdb=${this.pctEncode(imdbId)}`;
        wingUrl += `&tmdb=${this.pctEncode(tmdbId)}&server=${this.pctEncode(server.name)}`;
        if (!isMovie) wingUrl += `&season=${this.pctEncode(parts[2])}&episode=${this.pctEncode(parts[3])}`;

        // 2. encrypt through enc-dec.app
        let enc;
        try {
            const encRes = await this.client.get(
                `${this.ENC_DEC}/enc-cinejoy?url=${this.pctEncode(wingUrl)}`, this.getHeaders());
            enc = JSON.parse(encRes.body);
            if (enc.status !== 200 || !enc.result) {
                throw new Error(`HTTP ${encRes.statusCode}, ${snippet(encRes.body)}`);
            }
        } catch (e) {
            throw new Error(`[enc] ${errMsg(e)}`);
        }

        // 3. POST the binary payload to wing.st
        //    How the app's HTTP bridge turns the body into bytes is unknown, so try
        //    several encodings (raw byte array, latin1 string +/- charset) and
        //    remember the one that works.
        let encrypted;
        let wingCt = "";
        try {
            const payload = this.b64decodeToBinary(enc.result.data);
            const bytes = [];
            for (let i = 0; i < payload.length; i++) bytes.push(payload.charCodeAt(i));
            const base = this.wingHeaders();
            let attempts = [
                ["bytes", base, bytes],
                ["latin1+charset", Object.assign({}, base, {
                    "Content-Type": "application/octet-stream; charset=iso-8859-1",
                }), payload],
                ["latin1", base, payload],
            ];
            if (this._wingMode) {
                attempts = attempts.filter((a) => a[0] === this._wingMode)
                    .concat(attempts.filter((a) => a[0] !== this._wingMode));
            }
            const log = [];
            let wingRes = null;
            // Preferred: user-hosted relay (see cinejoy-relay.js). The app's HTTP bridge
            // cannot send raw bytes, so the payload goes as base64 text and the relay
            // forwards the real bytes to wing.st and returns the answer as base64 text.
            const relayUrl = String(this.getPref("pref_relay", "") || "").trim();
            if (relayUrl) {
                try {
                    const rr = await this.client.post(relayUrl,
                        { "Content-Type": "text/plain" }, enc.result.data);
                    const txt = String(rr.body || "").trim();
                    log.push(`relay=${rr.statusCode}`);
                    if (rr.statusCode === 200 && txt.length > 0) {
                        wingRes = { statusCode: 200, body: this.b64decodeToBinary(txt), headers: {} };
                    } else {
                        log.push(`relay-body=${snippet(txt)}`);
                    }
                } catch (e) {
                    log.push(`relay=err(${snippet(errMsg(e)).substring(0, 40)})`);
                }
            } else {
                log.push("relay=미설정");
            }
            for (const [label, hdrs, body] of (wingRes ? [] : attempts)) {
                try {
                    const r = await this.client.post(`${this.WING}/g`, hdrs, body);
                    log.push(`${label}=${r.statusCode}`);
                    if (r.statusCode === 200 && r.body && r.body.length > 0) {
                        wingRes = r;
                        this._wingMode = label;
                        break;
                    }
                } catch (e) {
                    log.push(`${label}=err(${snippet(errMsg(e)).substring(0, 28)})`);
                }
            }
            if (!wingRes) {
                throw new Error(`요청 거부 [${log.join(", ")}] ${payload.length}B`);
            }
            const h = wingRes.headers || {};
            wingCt = h["content-type"] || h["Content-Type"] || "";
            encrypted = wingRes.body;
            for (let i = 0; i < encrypted.length; i++) {
                if (encrypted.charCodeAt(i) > 255) {
                    throw new Error(
                        `바이너리 응답이 텍스트로 디코딩됨 (len=${encrypted.length}, content-type=${wingCt})`);
                }
            }
        } catch (e) {
            throw new Error(`[wing] ${errMsg(e)}`);
        }

        // 4. decrypt through enc-dec.app
        let dec;
        try {
            const payloadObj = { text: this.binaryToB64Url(encrypted), state: enc.result.state };
            const jsonStr = JSON.stringify(payloadObj);
            const uaH = { "User-Agent": this.UA };
            let tries = [
                ["str", Object.assign({}, uaH, { "Content-Type": "application/json" }), jsonStr],
                ["str-utf8", Object.assign({}, uaH, { "Content-Type": "application/json; charset=utf-8" }), jsonStr],
                ["obj", Object.assign({}, uaH, { "Content-Type": "application/json" }), payloadObj],
                ["obj-noct", uaH, payloadObj],
                ["str-noct", uaH, jsonStr],
            ];
            if (this._decMode) {
                tries = tries.filter((t) => t[0] === this._decMode)
                    .concat(tries.filter((t) => t[0] !== this._decMode));
            }
            const dlog = [];
            for (const [label, h, body] of tries) {
                try {
                    const decRes = await this.client.post(`${this.ENC_DEC}/dec-cinejoy`, h, body);
                    let j = null;
                    try { j = JSON.parse(decRes.body); } catch (e) { j = null; }
                    if (j && j.status === 200) {
                        dec = j;
                        this._decMode = label;
                        break;
                    }
                    dlog.push(`${label}=${decRes.statusCode}:${snippet(decRes.body).substring(0, 40)}`);
                } catch (e) {
                    dlog.push(`${label}=err(${snippet(errMsg(e)).substring(0, 30)})`);
                }
            }
            if (!dec) {
                throw new Error(`HTTP 실패 [${dlog.join(" | ")}] (wing len=${encrypted.length}, ct=${wingCt}, json=${jsonStr.length}B)`);
            }
        } catch (e) {
            throw new Error(`[dec] ${errMsg(e)}`);
        }
        const data = dec.result && dec.result.data;
        const streams = (data && data.stream) || [];
        if (streams.length === 0) {
            if (data && data.error) throw new Error(`[wing] ${snippet(data.error)}`);
            return [];
        }

        return await this.buildVideos(server, streams, subLimit);
    }

    async buildVideos(server, streams, subLimit) {
        const hdrs = this.wingHeaders();
        const out = [];

        for (const stream of streams) {
            const url = stream.playlist;
            if (!url || !/^https?:\/\//i.test(url)) continue;

            const subtitles = (stream.captions || [])
                .filter((c) => c.url)
                .map((c) => ({ file: c.url, label: c.language || "unknown" }))
                .slice(0, subLimit);

            const lower = url.toLowerCase();
            const type = (stream.type || "").toLowerCase();
            const isHls = type === "hls" || lower.includes(".m3u8");
            const isDash = type === "dash" || lower.includes(".mpd");

            if (isHls) {
                const vids = await this.expandHls(server, url, hdrs, subtitles, subLimit);
                out.push(...vids);
            } else {
                out.push({
                    url,
                    originalUrl: url,
                    quality: this.buildLabel(server, "Auto", url, subtitles.length),
                    headers: hdrs,
                    subtitles,
                });
            }
        }
        return out;
    }

    async expandHls(server, url, hdrs, subtitles, subLimit) {
        const single = () => [{
            url,
            originalUrl: url,
            quality: this.buildLabel(server, "Auto", url, subtitles.length),
            headers: hdrs,
            subtitles,
        }];

        let text;
        try {
            text = (await this.client.get(url, hdrs)).body;
        } catch (e) {
            return single();
        }
        if (!text || text.indexOf("#EXTM3U") < 0 || text.indexOf("#EXT-X-STREAM-INF") < 0) {
            return single();
        }

        const parseAttrs = (line) => {
            const attrs = {};
            const re = /([A-Z0-9-]+)=("[^"]*"|[^,]*)/g;
            let m;
            while ((m = re.exec(line.substring(line.indexOf(":") + 1))) !== null) {
                attrs[m[1]] = m[2].replace(/^"|"$/g, "");
            }
            return attrs;
        };

        const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l);
        const audios = [];
        const hlsSubs = [];
        const variants = [];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.startsWith("#EXT-X-MEDIA:")) {
                const a = parseAttrs(line);
                if (!a.URI) continue;
                const file = this.resolveUrl(url, a.URI);
                const label = a.NAME || a.LANGUAGE || a["GROUP-ID"] || "unknown";
                if (a.TYPE === "AUDIO") audios.push({ file, label });
                else if (a.TYPE === "SUBTITLES") hlsSubs.push({ file, label });
            } else if (line.startsWith("#EXT-X-STREAM-INF:")) {
                const a = parseAttrs(line);
                let j = i + 1;
                while (j < lines.length && lines[j].startsWith("#")) j++;
                if (j >= lines.length) continue;
                const res = a.RESOLUTION ? a.RESOLUTION.split("x") : null;
                const height = res && res[1] ? parseInt(res[1], 10) : 0;
                variants.push({
                    url: this.resolveUrl(url, lines[j]),
                    quality: height ? `${height}p` : "Auto",
                });
            }
        }

        const allSubs = subtitles.concat(hlsSubs).slice(0, subLimit);
        const result = [];

        // Master playlist: lets the player pick audio/video itself.
        result.push({
            url,
            originalUrl: url,
            quality: this.buildLabel(server, "Auto", url, allSubs.length),
            headers: hdrs,
            subtitles: allSubs,
        });
        for (const v of variants) {
            result.push({
                url: v.url,
                originalUrl: v.url,
                quality: this.buildLabel(server, v.quality, url, allSubs.length),
                headers: hdrs,
                subtitles: allSubs,
                audios,
            });
        }
        return result;
    }

    buildLabel(server, quality, url, subCount) {
        const parts = [this.cap(server.name)];
        if (quality && quality.toLowerCase() !== "auto") {
            parts.push(quality);
            if (quality.indexOf("2160") >= 0 && !/4k/i.test(quality)) parts.push("4K");
        }
        const lower = url.toLowerCase();
        const container = lower.includes(".m3u8") ? "HLS"
            : lower.includes(".mpd") ? "DASH"
                : lower.includes(".mkv") ? "MKV"
                    : lower.includes(".mp4") ? "MP4"
                        : lower.includes(".webm") ? "WebM" : null;
        if (container) parts.push(container);
        if (subCount > 0) parts.push(`${subCount} subs`);
        return parts.join(" · ");
    }

    // ------------------------------------------------------------------
    // Filters
    // ------------------------------------------------------------------
    getFilterList() {
        return [
            { type_name: "HeaderFilter", name: "Sort, Genres and Year only apply when the search is empty" },
            {
                type_name: "SelectFilter", name: "Type", state: 0,
                values: ["All (Movies + TV)", "Movies only", "TV Shows only"]
                    .map((n) => ({ type_name: "SelectOption", name: n, value: n })),
            },
            {
                type_name: "SelectFilter", name: "Sort", state: 0,
                values: ["Most popular", "Most rating", "Most recent"]
                    .map((n) => ({ type_name: "SelectOption", name: n, value: n })),
            },
            {
                type_name: "GroupFilter", name: "Genres",
                state: this.ALL_GENRES.map((g) => ({ type_name: "CheckBox", name: g, value: g })),
            },
            { type_name: "TextFilter", name: "Year (empty = any)", state: "" },
        ];
    }

    // ------------------------------------------------------------------
    // Settings
    // ------------------------------------------------------------------
    getSourcePreferences() {
        const names = this.DEFAULT_SERVERS.map((s) => s.name);
        const display = names.map((n) => this.cap(n));
        return [
            {
                key: "pref_quality",
                listPreference: {
                    title: "선호 화질",
                    summary: "영상 목록에서 먼저 표시할 화질",
                    valueIndex: 1,
                    entries: ["2160p", "1080p", "720p", "480p", "360p"],
                    entryValues: ["2160", "1080", "720", "480", "360"],
                },
            },
            {
                key: "pref_server",
                listPreference: {
                    title: "선호 서버",
                    summary: "영상 목록에서 가장 먼저 표시할 서버",
                    valueIndex: 0,
                    entries: ["없음"].concat(display),
                    entryValues: ["none"].concat(names),
                },
            },
            {
                key: "pref_servers",
                multiSelectListPreference: {
                    title: "사용할 서버",
                    summary: "영상을 불러올 서버를 선택하세요.",
                    entries: display,
                    entryValues: names,
                    values: names,
                },
            },
            {
                key: "pref_relay",
                editTextPreference: {
                    title: "릴레이 주소",
                    summary: "영상 재생에 필요한 중계 서버 주소 (cinejoy-relay.js를 Cloudflare Workers에 배포)",
                    value: "",
                    dialogTitle: "릴레이 주소",
                    dialogMessage: "예: https://cinejoy-relay.내계정.workers.dev",
                },
            },
            {
                key: "pref_sub_limit",
                editTextPreference: {
                    title: "자막 개수 제한",
                    summary: "영상마다 표시할 자막 최대 개수 (기본값 25)",
                    value: "25",
                    dialogTitle: "자막 개수 제한",
                    dialogMessage: "숫자를 입력하세요. (0 = 자막 사용 안 함)",
                },
            },
        ];
    }
}
