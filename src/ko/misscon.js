const mangayomiSources = [{
    "name": "MissKon",
    "lang": "all",
    "baseUrl": "https://misskon.com",
    "apiUrl": "",
    "iconUrl": "https://www.google.com/s2/favicons?sz=256&domain=https://misskon.com",
    "typeSource": "single",
    "itemType": 0,
    "isNsfw": true,
    "version": "1.0.0",
    "dateFormat": "yyyy/MM/dd",
    "dateFormatLocale": "en_US",
    "pkgPath": "manga/src/all/misskon.js"
}];

// Tachiyomi keiyoushi "MissKon" v1.6.6 -> Mangayomi port
class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
    }

    get baseUrl() {
        return "https://misskon.com";
    }

    get headers() {
        return {
            "Referer": this.baseUrl + "/",
            "User-Agent": "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
        };
    }

    // ---------- helpers ----------

    absUrl(url) {
        if (!url) return "";
        if (url.startsWith("//")) return "https:" + url;
        if (url.startsWith("/")) return this.baseUrl + url;
        return url;
    }

    async getHtml(url) {
        const res = await this.client.get(url, this.headers);
        return new Document(res.body);
    }

    // article.item-list 하나 -> 목록 항목
    parseItem(el) {
        const titleEl = el.selectFirst(".post-box-title");
        const a = el.selectFirst("a");
        const img = el.selectFirst(".post-thumbnail img");
        return {
            name: titleEl ? titleEl.text.trim() : "",
            imageUrl: img ? this.absUrl(img.attr("data-src") || img.attr("src")) : "",
            link: a ? this.absUrl(a.attr("href")) : ""
        };
    }

    async parseList(url, nextSelector) {
        const doc = await this.getHtml(url);
        const list = [];
        for (const el of doc.select("article.item-list")) {
            const item = this.parseItem(el);
            if (item.link) list.push(item);
        }
        const hasNextPage = doc.selectFirst(nextSelector) != null;
        return { list: list, hasNextPage: hasNextPage };
    }

    // ---------- popular / latest / search ----------

    async getPopular(page) {
        // 원본: /top3/ 한 페이지 (다음 페이지 없음)
        const res = await this.parseList(this.baseUrl + "/top3/", ".current + a.page");
        res.hasNextPage = false;
        return res;
    }

    async getLatestUpdates(page) {
        return await this.parseList(this.baseUrl + "/page/" + page, ".current + a.page");
    }

    async search(query, page, filters) {
        let categoryPath = "";
        try {
            const f = filters[1];
            if (f.state > 0) categoryPath = f.values[f.state].value;
        } catch (e) { }

        if (categoryPath) {
            // 카테고리(태그/TOP) 선택 시 검색어는 무시됨 (원본과 동일)
            let url = this.baseUrl + categoryPath.replace(/\/$/, "");
            if (page > 1 && !/\/top\d+$/.test(url)) url += "/page/" + page;
            const res = await this.parseList(url + "/", "div.content > div.pagination > span.current + a");
            if (/\/top\d+$/.test(url)) res.hasNextPage = false;
            return res;
        }

        const url = this.baseUrl + "/page/" + page + "/?s=" + encodeURIComponent(query || "");
        return await this.parseList(url, "div.content > div.pagination > span.current + a");
    }

    // ---------- detail ----------

    async getDetail(url) {
        const link = this.absUrl(url);
        const doc = await this.getHtml(link);
        const post = doc.selectFirst("article > .post-inner");

        const titleEl = post ? post.selectFirst(".post-title") : doc.selectFirst(".post-title");
        const name = titleEl ? titleEl.text.trim() : "";

        const genre = [];
        for (const t of doc.select(".post-tag > a")) {
            const txt = t.text.trim();
            if (txt) genre.push(txt);
        }

        const img = doc.selectFirst(".entry img");
        const imageUrl = img ? this.absUrl(img.attr("data-src") || img.attr("src")) : "";

        // 날짜: URL의 yyyy/MM/dd, 없으면 yyyy/MM + /01
        let dateStr = "";
        let m = link.match(/\/(\d{4}\/\d{2}\/\d{2})\//);
        if (m) dateStr = m[1];
        else {
            m = link.match(/\/(\d{4}\/\d{2})\//);
            if (m) dateStr = m[1] + "/01";
        }
        let dateUpload = String(new Date().valueOf());
        if (dateStr) {
            const p = dateStr.split("/");
            dateUpload = String(new Date(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10))).valueOf());
        }

        // 원본: 갤러리가 여러 페이지로 나뉘면 "Page N" 챕터를 각각 생성
        let total = 1;
        const nums = doc.select("div.page-link:first-of-type a.post-page-numbers");
        if (nums.length > 0) {
            const n = parseInt(nums[nums.length - 1].text.trim(), 10);
            if (!isNaN(n) && n > 0) total = n;
        }

        const base = link.replace(/\/+$/, "");
        const chapters = [];
        for (let i = total; i >= 1; i--) {
            chapters.push({
                name: "Page " + i,
                url: i === 1 ? base + "/" : base + "/" + i + "/",
                dateUpload: dateUpload
            });
        }

        return {
            name: name,
            imageUrl: imageUrl,
            description: "",
            genre: genre,
            status: 5, // unknown
            link: link,
            chapters: chapters
        };
    }

    // ---------- pages ----------

    async getPageList(url) {
        const doc = await this.getHtml(this.absUrl(url));
        const pages = [];
        for (const img of doc.select("div.post-inner > div.entry > p > img")) {
            const src = this.absUrl(img.attr("data-src") || img.attr("src"));
            if (!src || src.startsWith("data:image")) continue;
            pages.push({ url: src, headers: this.headers });
        }
        return pages;
    }

    // ---------- filters ----------

    getFilterList() {
        const cats = [
            ["unselected", ""],
            ["Top 3 days", "/top3/"],
            ["Top 7 days", "/top7/"],
            ["Top 30 days", "/top30/"],
            ["Top 60 days", "/top60/"],
            ["Chinese:[MTCos] 喵糖映画", "/tag/mtcos/"],
            ["Chinese:BoLoli", "/tag/bololi/"],
            ["Chinese:CANDY", "/tag/candy/"],
            ["Chinese:FEILIN", "/tag/feilin/"],
            ["Chinese:FToow", "/tag/ftoow/"],
            ["Chinese:GIRLT", "/tag/girlt/"],
            ["Chinese:HuaYan", "/tag/huayan/"],
            ["Chinese:HuaYang", "/tag/huayang/"],
            ["Chinese:IMISS", "/tag/imiss/"],
            ["Chinese:ISHOW", "/tag/ishow/"],
            ["Chinese:JVID", "/tag/jvid/"],
            ["Chinese:KelaGirls", "/tag/kelagirls/"],
            ["Chinese:Kimoe", "/tag/kimoe/"],
            ["Chinese:LegBaby", "/tag/legbaby/"],
            ["Chinese:MF", "/tag/mf/"],
            ["Chinese:MFStar", "/tag/mfstar/"],
            ["Chinese:MiiTao", "/tag/miitao/"],
            ["Chinese:MintYe", "/tag/mintye/"],
            ["Chinese:MISSLEG", "/tag/missleg/"],
            ["Chinese:MiStar", "/tag/mistar/"],
            ["Chinese:MTMeng", "/tag/mtmeng/"],
            ["Chinese:MyGirl", "/tag/mygirl/"],
            ["Chinese:PartyCat", "/tag/partycat/"],
            ["Chinese:QingDouKe", "/tag/qingdouke/"],
            ["Chinese:RuiSG", "/tag/ruisg/"],
            ["Chinese:SLADY", "/tag/slady/"],
            ["Chinese:TASTE", "/tag/taste/"],
            ["Chinese:TGOD", "/tag/tgod/"],
            ["Chinese:TouTiao", "/tag/toutiao/"],
            ["Chinese:TuiGirl", "/tag/tuigirl/"],
            ["Chinese:Tukmo", "/tag/tukmo/"],
            ["Chinese:UGIRLS", "/tag/ugirls/"],
            ["Chinese:UGIRLS - Ai You Wu App", "/tag/ugirls-ai-you-wu-app/"],
            ["Chinese:UXING", "/tag/uxing/"],
            ["Chinese:WingS", "/tag/wings/"],
            ["Chinese:XiaoYu", "/tag/xiaoyu/"],
            ["Chinese:XingYan", "/tag/xingyan/"],
            ["Chinese:XIUREN", "/tag/xiuren/"],
            ["Chinese:XR Uncensored", "/tag/xr-uncensored/"],
            ["Chinese:YouMei", "/tag/youmei/"],
            ["Chinese:YouMi", "/tag/youmi/"],
            ["Chinese:YouMi尤蜜", "/tag/youmiapp/"],
            ["Chinese:YouWu", "/tag/youwu/"],
            ["Korean:AG", "/tag/ag/"],
            ["Korean:Bimilstory", "/tag/bimilstory/"],
            ["Korean:BLUECAKE", "/tag/bluecake/"],
            ["Korean:CreamSoda", "/tag/creamsoda/"],
            ["Korean:DJAWA", "/tag/djawa/"],
            ["Korean:Espacia Korea", "/tag/espacia-korea/"],
            ["Korean:Fantasy Factory", "/tag/fantasy-factory/"],
            ["Korean:Fantasy Story", "/tag/fantasy-story/"],
            ["Korean:Glamarchive", "/tag/glamarchive/"],
            ["Korean:HIGH FANTASY", "/tag/high-fantasy/"],
            ["Korean:KIMLEMON", "/tag/kimlemon/"],
            ["Korean:KIREI", "/tag/kirei/"],
            ["Korean:KiSiA", "/tag/kisia/"],
            ["Korean:Korean Realgraphic", "/tag/korean-realgraphic/"],
            ["Korean:Lilynah", "/tag/lilynah/"],
            ["Korean:Lookas", "/tag/lookas/"],
            ["Korean:Loozy", "/tag/loozy/"],
            ["Korean:Moon Night Snap", "/tag/moon-night-snap/"],
            ["Korean:Paranhosu", "/tag/paranhosu/"],
            ["Korean:PhotoChips", "/tag/photochips/"],
            ["Korean:Pure Media", "/tag/pure-media/"],
            ["Korean:PUSSYLET", "/tag/pussylet/"],
            ["Korean:SAINT Photolife", "/tag/saint-photolife/"],
            ["Korean:SWEETBOX", "/tag/sweetbox/"],
            ["Korean:UHHUNG MAGAZINE", "/tag/uhhung-magazine/"],
            ["Korean:UMIZINE", "/tag/umizine/"],
            ["Korean:WXY ENT", "/tag/wxy-ent/"],
            ["Korean:Yo-U", "/tag/yo-u/"],
            ["Other:AI Generated", "/tag/ai-generated/"],
            ["Other:Cosplay", "/tag/cosplay/"],
            ["Other:JP", "/tag/jp/"],
            ["Other:JVID", "/tag/jvid/"],
            ["Other:Patreon", "/tag/patreon/"]
        ];
        return [
            {
                type_name: "HeaderFilter",
                name: "NOTE: Unable to further search in the category!"
            },
            {
                type_name: "SelectFilter",
                type: "category",
                name: "Category",
                state: 0,
                values: cats.map(x => ({ type_name: "SelectOption", name: x[0], value: x[1] }))
            }
        ];
    }

    getSourcePreferences() {
        return [];
    }
}
