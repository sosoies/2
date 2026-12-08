const mangayomiSources = [{
    "name": "Everia.club",
    "lang": "all",
    "baseUrl": "https://everia.club",
    "apiUrl": "",
    "iconUrl": "https://www.google.com/s2/favicons?sz=256&domain=https://everia.club",
    "typeSource": "single",
    "itemType": 0,
    "isNsfw": true,
    "version": "1.0.0",
    "dateFormat": "yyyy/MM/dd",
    "dateFormatLocale": "en_US",
    "pkgPath": "manga/src/all/everiaclub.js"
}];

// Tachiyomi keiyoushi "Everia.club" v1.6.1 -> Mangayomi port
class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
    }

    get baseUrl() {
        return "https://everia.club";
    }

    get headers() {
        return {
            "Referer": this.baseUrl + "/",
            "User-Agent": "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
        };
    }

    // ---------- helpers ----------

    decodeEntities(str) {
        if (!str) return "";
        return str
            .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
            .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCharCode(parseInt(n, 16)))
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, "\"")
            .replace(/&apos;/g, "'")
            .replace(/&nbsp;/g, " ");
    }

    absUrl(url) {
        if (!url) return "";
        if (url.startsWith("//")) return "https:" + url;
        if (url.startsWith("/")) return this.baseUrl + url;
        return url;
    }

    imgSrc(el) {
        if (!el) return "";
        let src = el.attr("data-lazy-src");
        if (!src) src = el.attr("data-src");
        if (!src) src = el.attr("src");
        return this.absUrl(src || "");
    }

    async getHtml(url) {
        const res = await this.client.get(url, this.headers);
        return new Document(res.body);
    }

    // WordPress REST posts -> list
    async fetchPosts(params) {
        const qs = Object.keys(params)
            .filter(k => params[k] !== "" && params[k] !== undefined && params[k] !== null)
            .map(k => encodeURIComponent(k) + "=" + encodeURIComponent(params[k]))
            .join("&");
        const res = await this.client.get(this.baseUrl + "/wp-json/wp/v2/posts?" + qs, this.headers);
        const posts = JSON.parse(res.body);
        const list = [];
        for (const p of posts) {
            let thumb = "";
            try {
                thumb = p._embedded["wp:featuredmedia"][0].source_url || "";
            } catch (e) {
                thumb = "";
            }
            list.push({
                name: this.decodeEntities(p.title && p.title.rendered ? p.title.rendered : ""),
                imageUrl: thumb,
                link: p.link
            });
        }
        // X-WP-TotalPages 헤더 우선, 없으면 per_page 만큼 찼는지로 판단
        let hasNextPage = list.length >= 20;
        try {
            const h = res.headers || {};
            const total = parseInt(h["x-wp-totalpages"] || h["X-WP-TotalPages"] || "", 10);
            if (!isNaN(total)) hasNextPage = parseInt(params.page, 10) < total;
        } catch (e) { }
        return { list: list, hasNextPage: hasNextPage };
    }

    // ---------- popular / latest / search ----------

    async getPopular(page) {
        // 원본: 홈 페이지의 인기글 위젯 (단일 페이지)
        const doc = await this.getHtml(this.baseUrl);
        const items = doc.select(".wli_popular_posts-class li");
        const list = [];
        for (const li of items) {
            const a = li.selectFirst("h3 > a");
            if (!a) continue;
            const name = this.decodeEntities(li.selectFirst("h3").text.trim());
            const link = this.absUrl(a.attr("href"));
            const img = li.selectFirst("img");
            list.push({ name: name, imageUrl: this.imgSrc(img), link: link });
        }
        return { list: list, hasNextPage: false };
    }

    async getLatestUpdates(page) {
        return await this.fetchPosts({ page: String(page), per_page: "20", _embed: "wp:featuredmedia" });
    }

    async search(query, page, filters) {
        let category = "";
        let tags = "";
        let tagsExclude = "";

        if (filters && filters.length) {
            try {
                const cat = filters[0];
                category = cat.values[cat.state].value;
            } catch (e) { }
            try {
                tags = (filters[1].state || "").replace(/\s+/g, "");
            } catch (e) { }
            try {
                tagsExclude = (filters[2].state || "").replace(/\s+/g, "");
            } catch (e) { }
        }

        // everia.club 주소를 직접 붙여넣은 경우: 해당 글 하나를 반환
        if (query && /^https?:\/\/(www\.)?everia\.club\//.test(query.trim())) {
            const url = query.trim();
            const m = url.match(/everia\.club\/(category|tag)\//);
            if (!m) {
                const doc = await this.getHtml(url);
                const t = doc.selectFirst(".entry-title");
                if (t) {
                    const img = doc.selectFirst(".entry-content img");
                    return {
                        list: [{ name: this.decodeEntities(t.text.trim()), imageUrl: this.imgSrc(img), link: url }],
                        hasNextPage: false
                    };
                }
            } else {
                // category / tag 아카이브 HTML 페이지 목록
                let u = url.replace(/\/page\/\d+\/?$/, "").replace(/\/$/, "");
                if (page > 1) u += "/page/" + page;
                return await this.parseArchive(u);
            }
        }

        return await this.fetchPosts({
            page: String(page),
            per_page: "20",
            _embed: "wp:featuredmedia",
            search: query || "",
            categories: category,
            tags: tags,
            tags_exclude: tagsExclude
        });
    }

    async parseArchive(url) {
        const doc = await this.getHtml(url);
        const items = doc.select("#blog-entries > article, #content > article");
        const list = [];
        for (const art of items) {
            const a = art.selectFirst(".entry-title > a");
            if (!a) continue;
            list.push({
                name: this.decodeEntities(art.selectFirst(".entry-title").text.trim()),
                imageUrl: this.imgSrc(art.selectFirst("img")),
                link: this.absUrl(a.attr("href"))
            });
        }
        const hasNextPage = doc.selectFirst(".next") != null;
        return { list: list, hasNextPage: hasNextPage };
    }

    // ---------- detail ----------

    async getDetail(url) {
        const link = this.absUrl(url);
        const doc = await this.getHtml(link);

        const titleEl = doc.selectFirst(".entry-title");
        const name = titleEl ? this.decodeEntities(titleEl.text.trim()) : "";
        const thumb = this.imgSrc(doc.selectFirst(".entry-content img"));

        const genre = [];
        for (const t of doc.select(".post-tags > a")) {
            const txt = this.decodeEntities(t.text.trim());
            if (txt) genre.push(txt);
        }

        // 원본: 갤러리 1개 = 챕터 1개 ("Gallery"), 날짜는 URL의 yyyy/MM/dd
        let chapUrl = link;
        const canonical = doc.selectFirst("link[rel=canonical]");
        if (canonical && canonical.attr("href")) chapUrl = canonical.attr("href");

        let dateUpload = String(new Date().valueOf());
        const dm = chapUrl.match(/(\d{4})\/(\d{2})\/(\d{2})/);
        if (dm) {
            dateUpload = String(new Date(Date.UTC(parseInt(dm[1], 10), parseInt(dm[2], 10) - 1, parseInt(dm[3], 10))).valueOf());
        }

        return {
            name: name,
            imageUrl: thumb,
            description: name,
            genre: genre,
            status: 5, // unknown
            link: link,
            chapters: [{
                name: "Gallery",
                url: chapUrl,
                dateUpload: dateUpload
            }]
        };
    }

    // ---------- pages ----------

    collectImages(doc) {
        // noscript 안의 중복 <img> 제거 후 수집
        for (const ns of doc.select("noscript")) {
            try { ns.remove(); } catch (e) { }
        }
        const urls = [];
        for (const img of doc.select(".entry-content img")) {
            const src = this.imgSrc(img);
            if (!src || src.startsWith("data:image")) continue;
            urls.push(src);
        }
        return urls;
    }

    async getPageList(url) {
        const first = this.absUrl(url);
        const doc = await this.getHtml(first);

        // 멀티 페이지 갤러리 (.page-links)
        const extra = [];
        for (const a of doc.select(".page-links a.post-page-numbers")) {
            const href = this.absUrl(a.attr("href"));
            if (href && href !== first && extra.indexOf(href) === -1) extra.push(href);
        }

        let images = this.collectImages(doc);
        for (const href of extra) {
            try {
                const d = await this.getHtml(href);
                images = images.concat(this.collectImages(d));
            } catch (e) { }
        }

        // 중복 제거 (순서 유지)
        const seen = {};
        const pages = [];
        for (const src of images) {
            if (seen[src]) continue;
            seen[src] = true;
            pages.push({ url: src, headers: this.headers });
        }
        return pages;
    }

    // ---------- filters ----------

    getFilterList() {
        return [
            {
                type_name: "SelectFilter",
                type: "category",
                name: "Category",
                state: 0,
                values: [
                    ["Any", ""],
                    ["China", "42"],
                    ["Cosplay", "7"],
                    ["Japan", "2"],
                    ["Korea", "11"],
                    ["Thailand", "1984"]
                ].map(x => ({ type_name: "SelectOption", name: x[0], value: x[1] }))
            },
            {
                type_name: "TextFilter",
                type: "tags",
                name: "Tag IDs (포함, 콤마 구분)",
                state: ""
            },
            {
                type_name: "TextFilter",
                type: "tags_exclude",
                name: "Tag IDs (제외, 콤마 구분)",
                state: ""
            },
            {
                type_name: "HeaderFilter",
                name: "카테고리는 검색어와 함께 사용 가능. 태그 ID는 /wp-json/wp/v2/tags 에서 확인"
            }
        ];
    }

    getSourcePreferences() {
        return [];
    }
}
