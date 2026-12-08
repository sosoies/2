const mangayomiSources = [
    {
        "name": "SOOP",
        "lang": "it",
        "baseUrl": "https://play.sooplive.com",
        "apiUrl": "",
        "iconUrl": "https://res.sooplive.com/favicon.ico",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.0.1",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/soop.js",
    },
];

// SOOP(구 AfreecaTV) 라이브 방송. sooplive.co.kr과 play.sooplive.co.kr은
// sooplive.com으로 리다이렉트됨(확인됨). 로그인 없이 사용하는 사이트 공개 API 호출:
//   목록     GET  api-live.sooplive.com/api/v1/live/broadcast-main-list
//            selectType=action|cate  orderType=view_cnt|broad_start
//   검색     GET  sch.sooplive.com/api.php?m=liveSearch
//   라이브   POST live.sooplive.com/afreeca/player_live_api.php
//            이어서 broad_stream_assign.html → auth_master_playlist.m3u8?aid=
//   다시보기 GET  chapi.sooplive.com/api/<id>/vods/review
//            POST api.m.sooplive.com/station/video/a/view
// Tizen TV에서는 Cookie, Referer, User-Agent가 제거되지만, 공개 라이브 방송의 목록,
// 썸네일, 재생목록, 세그먼트는 해당 헤더 없이도 응답함.
// 19+, 유료, 비밀번호 방송은 열지 않으며 제한을 우회하지 않음.
const BASE = "https://play.sooplive.com";
const LIST = "https://api-live.sooplive.com/api/v1/live/broadcast-main-list";
const SEARCH = "https://sch.sooplive.com/api.php";
const PLAYER = "https://live.sooplive.com/afreeca/player_live_api.php";
const CHAPI = "https://chapi.sooplive.com/api";
const VOD = "https://api.m.sooplive.com/station/video/a/view";
const PER_PAGE = 60;
const REPLAYS = 24;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// gs_cdn과 lg_cdn 단독 값은 웹 페이지를 제공하지 않는 호스트를 가리킴.
// 현재 사이트가 공개 라이브 방송에 반환하는 CDN은 gcp_cdn임.
const CDN_MAP = { gs_cdn: "gs_cdn_pc_web", lg_cdn: "lg_cdn_pc_web" };
const CDN_BAD = { gs_cdn: 1, gs_cdn_chromecast: 1, lg_cdn_chromecast: 1, gs_cdn_pc_app: 1, kt_cdn: 1 };
const CDN_NEXT = ["gcp_cdn", "gs_cdn_pc_web", "lg_cdn_pc_web", "gs_cdn_mobile_web", "lg_cdn_mobile_web", "azure_cdn", "aws_cf"];

// 카테고리 번호는 8자리이며 앞 4자리가 사이트 그룹 코드임
// (카테고리 목록, 2026년 12월 5일 기준). 인기순, 최신순, 검색에서 제외되는 그룹:
//   0004 PC 게임(LoL, 스타크래프트, 배틀그라운드, «기타 게임», 축구 게임 포함)
//   0036 모바일 게임
//   0072 LCK, 0088 SOOPER LEAGUE(e스포츠)
//   0037 축구(프리미어리그, 챔피언스리그, 국가대표)
//   0057 스포츠(당구, 골프, 수영, 피트니스)
//   0019 격투기, 0014 야구, 0069 농구, 0084 생활체육
//   0098 모터스포츠, 0105 KBO
var DROP_GROUP = {
    "0004": 1, "0036": 1, "0072": 1, "0088": 1,
    "0037": 1, "0057": 1, "0019": 1, "0014": 1,
    "0069": 1, "0084": 1, "0098": 1, "0105": 1,
};

function isGameOrSport(cateNo) {
    var no = padCate(cateNo);
    return no.length >= 4 && !!DROP_GROUP[no.substring(0, 4)];
}

// 유지되는 카테고리 중 selectType=cate가 실제로 허용하는 항목만 포함.
const CATEGORIES = [
    ["", "전체"],
    ["00130000", "토크 / 캠"],
    ["00810000", "버추얼"],
    ["00020007", "취미"],
    ["00330000", "먹방"],
    ["00030001", "음악 및 댄스"],
    ["00590000", "더빙 / 라디오"],
    ["00030002", "음악 스트리밍"],
    ["00740000", "여행"],
    ["00020009", "아트"],
    ["00270006", "암호화폐"],
    ["00670000", "낚시"],
    ["00020011", "운세/타로"],
    ["00580000", "동물"],
];

// rule34tv.js와 동일한 용어 기준. 이 검사는 비활성화하지 않음.
// «hololive» 안의 «loli»는 해당하지 않으며 전체 단어 단위로 확인함.
var CJK_MINOR = /幼女|萝莉|蘿莉|正太|小学生|小學生|中学生|中學生|儿童|兒童|ロリ|ショタ|女子高生|男子高生|幼稚園|園児|保育園/;
var WORD_MINOR = /\b(lolis?|lolicon|lolita|shotas?|shotacon|underage|toddlers?|infants?|pre-?teens?|jailbait|school\s*girls?|school\s*boys?|schoolchild(?:ren)?|young\s+girls?|young\s+boys?|young\s+child(?:ren)?|little\s+girls?|little\s+boys?|elementary\s+schools?|middle\s+schools?|grade\s+schools?|primary\s+schools?|kids?|kiddy|children|child)\b/i;

function hasMinorMark(text) {
    var raw = String(text || "");
    if (!raw) return false;
    if (CJK_MINOR.test(raw)) return true;
    var s = raw.toLowerCase().replace(/[_\-./]+/g, " ").replace(/\s+/g, " ").trim();
    s = s.replace(/\bchild\s+bearing\b/g, " ");
    return WORD_MINOR.test(s);
}

function assertAllowedText(text) {
    if (hasMinorMark(text)) {
        throw new Error("검색이 거부되었습니다: 검색어가 미성년자 또는 아동 외형을 나타냅니다.");
    }
}

function padCate(value) {
    var s = String(value == null ? "" : value).replace(/\D/g, "");
    if (!s) return "";
    while (s.length < 8) s = "0" + s;
    return s;
}

function cateLabel(no, fallback) {
    var key = padCate(no);
    for (var i = 0; i < CATEGORIES.length; i++) {
        if (CATEGORIES[i][0] && CATEGORIES[i][0] === key) return CATEGORIES[i][1];
    }
    return String(fallback || "").trim();
}

function httpsUrl(value) {
    var u = String(value || "").trim();
    if (!u) return "";
    if (u.indexOf("//") === 0) return "https:" + u;
    if (u.indexOf("http://") === 0) return "https://" + u.substring(7);
    return u;
}

function liveThumb(broadNo, given) {
    var ready = httpsUrl(given);
    if (ready) return ready;
    if (broadNo) return "https://liveimg.sooplive.com/m/" + broadNo;
    return "";
}

function qualityLabel(height) {
    var h = height || 0;
    if (h >= 2160) return "4K";
    if (h >= 1440) return "1440p";
    if (!h) return "HLS";
    // 540p는 사이트의 실제 화질이므로 480p로 반올림하지 않음.
    return h + "p";
}

function heightOf(resolution, name) {
    var m = /x(\d+)/i.exec(String(resolution || ""));
    if (m) return parseInt(m[1], 10) || 0;
    var known = { sd: 360, hd: 540, hd4k: 720, original: 1080 };
    return known[String(name || "").toLowerCase()] || 0;
}

function formBody(obj) {
    var parts = [];
    var keys = Object.keys(obj || {});
    for (var i = 0; i < keys.length; i++) {
        var v = obj[keys[i]];
        parts.push(encodeURIComponent(keys[i]) + "=" + encodeURIComponent(v == null ? "" : v));
    }
    return parts.join("&");
}

function originOf(url) {
    var m = /^(https?:\/\/[^\/?#]+)/i.exec(String(url || ""));
    return m ? m[1] : "";
}

function resolveRef(base, rel) {
    rel = String(rel || "").trim();
    if (!rel) return "";
    if (rel.indexOf("http") === 0) return rel;
    if (rel.indexOf("//") === 0) return "https:" + rel;
    var origin = originOf(base);
    if (rel.charAt(0) === "/") return origin + rel;
    var clean = String(base || "").split("?")[0];
    var cut = clean.lastIndexOf("/");
    return clean.substring(0, cut + 1) + rel;
}

function attrOf(line, name) {
    var quoted = new RegExp(name + "=\"([^\"]*)\"", "i").exec(line || "");
    if (quoted) return quoted[1];
    var plain = new RegExp(name + "=([^,\\s]+)", "i").exec(line || "");
    return plain ? plain[1] : "";
}

function isAutoName(name) {
    var n = String(name || "").trim().toLowerCase();
    return n === "auto" || n === "adaptive" || n === "자동";
}

function kstMs(value) {
    var m = /(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(String(value || ""));
    if (!m) return "";
    var ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - 9 * 3600000;
    if (!ms) return "";
    return String(ms);
}

function replayTitle(title) {
    var t = String(title || "").replace(/[0-9]+/g, " ").replace(/\s+/g, " ").trim();
    t = t.replace(/^[\s·\-:|]+|[\s·\-:|]+$/g, "");
    return t ? "다시보기 · " + t : "다시보기";
}

function tagsOf(item) {
    var out = [];
    var lists = [item.hashTags, item.hash_tags, item.categoryTags, item.category_tags, item.autoHashtags, item.auto_hashtags];
    for (var i = 0; i < lists.length; i++) {
        var list = lists[i] || [];
        for (var j = 0; j < list.length; j++) {
            var name = typeof list[j] === "string" ? list[j] : (list[j] && (list[j].af_tag || list[j].tag)) || "";
            name = String(name || "").trim();
            if (name) out.push(name);
        }
    }
    return out;
}

function asItem(raw) {
    if (!raw) return null;
    var camel = raw.userId != null;
    var id = String(camel ? raw.userId : raw.user_id || "").trim();
    if (!id) return null;
    var grade = parseInt(camel ? raw.broadGrade : raw.broad_grade, 10);
    if (isNaN(grade)) grade = 0;
    var pwd = camel ? raw.isPassword === true : String(raw.is_password || "").toUpperCase() === "Y";
    var sub = parseInt(camel ? raw.subscriptionOnly : raw.subscription_only, 10);
    if (isNaN(sub)) sub = 0;
    var viewers = parseInt(camel ? raw.currentViewCnt : raw.current_view_cnt, 10);
    if (isNaN(viewers)) viewers = 0;
    return {
        id: id,
        nick: String((camel ? raw.userNick : raw.user_nick) || id).trim(),
        title: String((camel ? raw.broadTitle : raw.broad_title) || "").trim(),
        viewers: viewers,
        cateNo: padCate(camel ? raw.broadCateNo : raw.broad_cate_no),
        cateName: String((camel ? raw.categoryName : raw.broad_cate_name) || "").trim(),
        grade: grade,
        password: !!pwd,
        sub: sub,
        start: String((camel ? raw.broadStart : raw.broad_start) || ""),
        broadNo: String((camel ? raw.broadNo : raw.broad_no) || ""),
        thumb: liveThumb(camel ? raw.broadNo : raw.broad_no, camel ? raw.broadThumb : raw.broad_img),
        tags: tagsOf(raw),
    };
}

function blockedReason(item) {
    if (!item) return "비어 있음";
    if (item.grade === 19) return "adult";
    if (item.password) return "password";
    if (item.sub) return "paid";
    return "";
}

function textBlocked(item) {
    if (!item) return false;
    if (hasMinorMark(item.title) || hasMinorMark(item.nick) || hasMinorMark(item.id)) return true;
    var tags = item.tags || [];
    for (var i = 0; i < tags.length; i++) {
        if (hasMinorMark(tags[i])) return true;
    }
    if (hasMinorMark(item.cateName)) return true;
    return false;
}

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
    }

    get supportsLatest() {
        return true;
    }

    // TV 앱(Tizen)은 Mly를 노출하며, 휴대폰에는 이 이름이 없음.
    onTv() {
        try { return typeof Mly !== "undefined" && !!(Mly && Mly.runtime); } catch (e) { return false; }
    }

    // TV에서는 파트별로 최고 화질(오디오 포함) 항목 하나만 남기고 자동 및 화질
    // 선택 목록을 두지 않음. 휴대폰에서는 모든 화질을 유지함.
    onlyBest(list) {
        var out = [];
        var seen = {};
        for (var i = 0; i < list.length; i++) {
            var part = "1";
            var m = /(\d+)부/.exec(list[i].quality || "");
            if (m) part = m[1];
            if (seen[part]) continue;
            seen[part] = true;
            out.push(list[i]);
        }
        return out.length ? out : list.slice(0, 1);
    }

    getHeaders(url) {
        return { "User-Agent": UA };
    }

    videoHeaders(referer) {
        // TV에서는 이 헤더들이 제거됨. 공개 라이브 방송 CDN은 Cookie나 Referer가
        // 없어도 MPEG-TS 재생목록과 세그먼트를 그대로 응답함.
        return {
            "User-Agent": UA,
            "Referer": referer || (BASE + "/"),
        };
    }

    async getRaw(url, headers) {
        try {
            return await this.client.get(url, headers || { "User-Agent": UA, "Accept": "application/json, text/plain, */*" });
        } catch (e) {
            throw new Error("SOOP이 응답하지 않습니다(연결 문제). 네트워크를 확인하고 다시 시도를 눌러주세요.");
        }
    }

    async getJson(url) {
        var res = await this.getRaw(url);
        return this.readJson(res);
    }

    async postForm(url, fields) {
        var res;
        try {
            res = await this.client.post(url, {
                "User-Agent": UA,
                "Accept": "application/json, text/plain, */*",
                "Content-Type": "application/x-www-form-urlencoded",
            }, formBody(fields));
        } catch (e) {
            throw new Error("SOOP이 응답하지 않습니다(연결 문제). 네트워크를 확인하고 다시 시도를 눌러주세요.");
        }
        return this.readJson(res);
    }

    readJson(res) {
        var code = res && res.statusCode ? res.statusCode : 0;
        var body = res && res.body ? String(res.body) : "";
        if (code === 404) return null;
        if (code && code >= 400) throw new Error("SOOP이 오류 " + code + "(으)로 응답했습니다. 다시 시도를 눌러주세요.");
        if (!body.trim()) return null;
        try {
            return JSON.parse(body);
        } catch (e) {
            throw new Error("SOOP에서 예상치 못한 응답을 받았습니다. 다시 시도를 눌러주세요.");
        }
    }

    pick(filters, name, fallback) {
        var value = fallback;
        (filters || []).forEach(function (f) {
            if (!f || f.type_name !== "SelectFilter" || f.name !== name) return;
            var opt = (f.values || [])[f.state || 0];
            if (opt && opt.value != null) value = opt.value;
        });
        return value;
    }

    card(item) {
        var cate = cateLabel(item.cateNo, item.cateName);
        var bits = [];
        if (item.nick) bits.push(item.nick);
        bits.push("시청자 " + (item.viewers || 0) + "명");
        if (cate) bits.push(cate);
        return {
            name: item.title || item.nick || item.id,
            imageUrl: item.thumb || "",
            link: BASE + "/" + item.id,
            author: item.nick || item.id,
            description: bits.join(" · "),
        };
    }

    keep(item) {
        if (!item || !item.id) return false;
        if (blockedReason(item)) return false;
        if (isGameOrSport(item.cateNo)) return false;
        if (textBlocked(item)) return false;
        return true;
    }

    dedupe(items) {
        var byId = {};
        var order = [];
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            if (!item) continue;
            var prev = byId[item.id];
            if (!prev) {
                byId[item.id] = item;
                order.push(item.id);
            } else if ((item.viewers || 0) > (prev.viewers || 0)) {
                byId[item.id] = item;
            }
        }
        var out = [];
        for (var j = 0; j < order.length; j++) out.push(byId[order[j]]);
        return out;
    }

    async livePage(page, order, cate) {
        var url = LIST + "?selectType=" + (cate ? "cate" : "action")
            + "&selectValue=" + (cate || "all")
            + "&orderType=" + order
            + "&pageNo=" + page
            + "&lang=ko_KR";
        var data = await this.getJson(url);
        if (!data || data.code !== 0 || !data.data) {
            throw new Error("SOOP에서 라이브 방송 목록을 가져오지 못했습니다. 다시 시도를 눌러주세요.");
        }
        var rows = data.data.broadcasts || [];
        var items = [];
        for (var i = 0; i < rows.length; i++) {
            var item = asItem(rows[i]);
            if (this.keep(item)) items.push(item);
        }
        items = this.dedupe(items);
        if (order === "broad_start") {
            items.sort(function (a, b) { return String(b.start).localeCompare(String(a.start)); });
        } else {
            items.sort(function (a, b) { return (b.viewers || 0) - (a.viewers || 0); });
        }
        var total = parseInt(data.data.totalCount, 10) || 0;
        return {
            items: items,
            hasNext: rows.length > 0 && page * PER_PAGE < total,
        };
    }

    // API 초기 페이지는 대부분 게임과 스포츠이므로 앱의 한 페이지가 채워지거나
    // 사이트에 더 이상 항목이 없을 때까지 계속 읽어 들임.
    async filteredLive(page, order, cate) {
        var start = ((page || 1) - 1) * PER_PAGE;
        var need = start + PER_PAGE;
        var items = [];
        var seen = {};
        var apiPage = 1;
        var apiMore = true;
        var guard = 0;
        while (items.length < need && apiMore && guard < 20) {
            guard++;
            var batch = await this.livePage(apiPage, order, cate);
            apiPage++;
            apiMore = batch.hasNext;
            for (var i = 0; i < batch.items.length; i++) {
                var item = batch.items[i];
                if (seen[item.id]) continue;
                seen[item.id] = true;
                items.push(item);
            }
        }
        var slice = items.slice(start, start + PER_PAGE);
        if (order === "broad_start") {
            slice.sort(function (a, b) { return String(b.start).localeCompare(String(a.start)); });
        } else {
            slice.sort(function (a, b) { return (b.viewers || 0) - (a.viewers || 0); });
        }
        var self = this;
        var hasNext = items.length > start + PER_PAGE || (apiMore && slice.length === PER_PAGE);
        return {
            list: slice.map(function (item) { return self.card(item); }),
            hasNextPage: hasNext,
        };
    }

    async getPopular(page) {
        return this.filteredLive(page || 1, "view_cnt", "");
    }

    async getLatestUpdates(page) {
        return this.filteredLive(page || 1, "broad_start", "");
    }

    targetOf(text) {
        var s = String(text || "").trim();
        if (!s) return null;
        var vod = /vod\.sooplive\.com\/player\/(\d+)/i.exec(s);
        if (vod) return { vod: vod[1] };
        var play = /play\.sooplive\.(?:com|co\.kr)\/([A-Za-z0-9_]+)/i.exec(s);
        if (play) return { id: play[1] };
        var station = /sooplive\.(?:com|co\.kr)\/station\/([A-Za-z0-9_]+)/i.exec(s);
        if (station) return { id: station[1] };
        // 실제 ID 형태(숫자 또는 밑줄 포함). 일반 단어는 검색어로 처리함.
        if (/^[A-Za-z0-9_]{3,30}$/.test(s) && (/\d/.test(s) || s.indexOf("_") !== -1)) return { maybeId: s };
        return null;
    }

    async search(query, page, filters) {
        var text = String(query == null ? "" : query).trim();
        if (text) assertAllowedText(text);
        var n = page || 1;
        var cate = padCate(this.pick(filters, "카테고리", ""));
        var order = this.pick(filters, "정렬", "view_cnt") === "broad_start" ? "broad_start" : "view_cnt";
        var target = this.targetOf(text);
        if (target && target.vod && n === 1) {
            var info = await this.vodInfo(target.vod);
            var bj = info && (info.bj_id || info.writer_id);
            if (!bj) throw new Error("이 VOD는 더 이상 SOOP에 없습니다.");
            if (Number(info.grade) === 19 || String(info.adult_status || "") === "notLogin") {
                throw new Error("이 다시보기는 19+ 방송입니다. SOOP은 한국 본인인증 후에만 제공합니다. 확장은 이 제한을 우회하지 않습니다.");
            }
            return { list: [{ name: info.writer_nick || bj, imageUrl: httpsUrl(info.thumb), link: BASE + "/" + bj, author: info.writer_nick || bj }], hasNextPage: false };
        }
        if (target && target.id) {
            return { list: [{ name: target.id, imageUrl: "", link: BASE + "/" + target.id, author: target.id }], hasNextPage: false };
        }
        if (!text) return this.filteredLive(n, order, cate);
        return this.searchLive(text, n, cate, order, target);
    }

    // 인기순과 동일한 제외 기준 적용: 게임과 스포츠를 걸러내고, 남은 항목이
    // 적으면 검색 결과를 추가로 불러옴.
    async searchLive(text, page, cate, order, target) {
        var start = (page - 1) * PER_PAGE;
        var need = start + PER_PAGE;
        var items = [];
        var seen = {};
        var exact = [];
        var exactSeen = {};
        var apiPage = 1;
        var more = true;
        var guard = 0;
        var saw = false;
        while (items.length < need && more && guard < 12) {
            guard++;
            var url = SEARCH + "?m=liveSearch&szKeyword=" + encodeURIComponent(text)
                + "&szOrder=" + order
                + "&nPageNo=" + apiPage
                + "&nListCnt=" + PER_PAGE
                + "&szPlatform=pc";
            var data = await this.getJson(url);
            if (!data || String(data.RESULT) !== "1") {
                throw new Error("SOOP에서 검색 결과를 가져오지 못했습니다. 다시 시도를 눌러주세요.");
            }
            apiPage++;
            var rows = data.REAL_BROAD || [];
            if (rows.length) saw = true;
            more = (data.HAS_MORE_LIST === true || String(data.HAS_MORE_LIST) === "true") && rows.length > 0;
            for (var i = 0; i < rows.length; i++) {
                var item = asItem(rows[i]);
                if (!this.keep(item)) continue;
                if (cate && item.cateNo !== cate) continue;
                var hit = item.nick === text || item.id.toLowerCase() === text.toLowerCase();
                if (hit) {
                    if (!exactSeen[item.id]) {
                        exactSeen[item.id] = true;
                        exact.push(item);
                    }
                    continue;
                }
                if (seen[item.id]) continue;
                seen[item.id] = true;
                items.push(item);
            }
            if (page === 1 && exact.length) break;
        }
        var self = this;
        if (page === 1 && exact.length) {
            return { list: exact.map(function (item) { return self.card(item); }), hasNextPage: false };
        }
        if (!items.length && !exact.length && target && target.maybeId && page === 1 && !saw) {
            return { list: [{ name: target.maybeId, imageUrl: "", link: BASE + "/" + target.maybeId, author: target.maybeId }], hasNextPage: false };
        }
        var slice = items.slice(start, start + PER_PAGE);
        if (order === "broad_start") {
            slice.sort(function (a, b) { return String(b.start).localeCompare(String(a.start)); });
        } else {
            slice.sort(function (a, b) { return (b.viewers || 0) - (a.viewers || 0); });
        }
        var hasNext = items.length > start + PER_PAGE || (more && slice.length === PER_PAGE);
        return { list: slice.map(function (item) { return self.card(item); }), hasNextPage: hasNext };
    }

    userOf(url) {
        var raw = String(url || "").split("#")[0];
        var play = /play\.sooplive\.(?:com|co\.kr)\/([A-Za-z0-9_]+)/i.exec(raw);
        if (play) return play[1];
        var station = /\/station\/([A-Za-z0-9_]+)/i.exec(raw);
        if (station) return station[1];
        var rel = /\/([A-Za-z0-9_]+)\/?$/.exec(raw);
        if (rel) return rel[1];
        if (/^[A-Za-z0-9_]+$/.test(raw)) return raw;
        return "";
    }

    vodNoOf(url) {
        var hash = /[#&]v=(\d+)/.exec(String(url || ""));
        if (hash) return hash[1];
        var path = /vod\.sooplive\.com\/player\/(\d+)/i.exec(String(url || ""));
        return path ? path[1] : "";
    }

    async channel(id) {
        var data = await this.postForm(PLAYER, {
            from_api: "0",
            mode: "landing",
            player_type: "html5",
            stream_type: "common",
            type: "live",
            bid: id,
            bno: "",
            pwd: "",
        });
        return (data && data.CHANNEL) || {};
    }

    liveState(ch) {
        var result = Number(ch && ch.RESULT);
        var grade = Number(ch && ch.GRADE);
        var pwd = String((ch && ch.BPWD) || "").toUpperCase() === "Y";
        var tier = Number(ch && ch.P_MIN_TIER) || 0;
        if (result === -6 || grade === 19) return "adult";
        if (pwd) return "password";
        if (tier > 0) return "paid";
        if (result === 1 && ch.BNO && ch.RMD) return "live";
        return "offline";
    }

    stateText(state, nick) {
        var who = nick || "스트리머";
        if (state === "adult") return "이 방송은 19+이거나 계정 전용입니다. SOOP은 한국 본인인증 후에만 제공합니다. 확장은 이 제한을 우회하지 않습니다.";
        if (state === "password") return "이 방송은 비밀번호로 보호되어 있습니다. 확장은 이를 우회하지 않습니다.";
        if (state === "paid") return "이 방송은 유료(채널 구독 필요)입니다. 확장은 이 제한을 우회하지 않습니다.";
        if (state === "offline") return who + " 님은 현재 방송 중이 아닙니다.";
        return "";
    }

    async replays(id) {
        var data;
        try {
            data = await this.getJson(CHAPI + "/" + encodeURIComponent(id) + "/vods/review?page=1&per_page=" + REPLAYS + "&orderby=reg_date");
        } catch (e) {
            return [];
        }
        return (data && data.data) || [];
    }

    keepReplay(row) {
        if (!row || !row.title_no) return false;
        if (Number(row.auth_no) !== 101) return false;
        var ucc = row.ucc || {};
        if (Number(ucc.grade) === 19) return false;
        if (ucc.paid_ppv) return false;
        if (String(ucc.file_type || "REVIEW").toUpperCase() !== "REVIEW") return false;
        if (hasMinorMark(row.title_name) || hasMinorMark(row.user_nick)) return false;
        var tags = [].concat(ucc.hash_tags || [], ucc.category_tags || []);
        for (var i = 0; i < tags.length; i++) {
            if (hasMinorMark(tags[i])) return false;
        }
        return true;
    }

    async getDetail(url) {
        var id = this.userOf(url);
        if (!id) throw new Error("인식할 수 없는 SOOP 링크입니다.");
        if (hasMinorMark(id)) throw new Error("이 항목은 제외되었습니다: 제목 또는 태그가 미성년자를 나타냅니다.");
        var ch = await this.channel(id);
        var state = this.liveState(ch);
        var nick = String(ch.BJNICK || id).trim();
        var title = String(ch.TITLE || "").trim();
        var cate = cateLabel(ch.CATE, "");
        if (hasMinorMark(title) || hasMinorMark(nick)) {
            throw new Error("이 항목은 제외되었습니다: 제목 또는 태그가 미성년자를 나타냅니다.");
        }
        var watched = [].concat(ch.HASH_TAGS || [], ch.CATEGORY_TAGS || [], ch.AUTO_HASHTAGS || []);
        for (var t = 0; t < watched.length; t++) {
            if (hasMinorMark(typeof watched[t] === "string" ? watched[t] : "")) {
                throw new Error("이 항목은 제외되었습니다: 제목 또는 태그가 미성년자를 나타냅니다.");
            }
        }
        var tags = ch.HASH_TAGS || [];
        var rows = await this.replays(id);
        var chapters = [];
        var liveName = "라이브 방송";
        if (state !== "live") {
            var why = this.stateText(state, nick);
            liveName = state === "adult" ? "라이브 방송 (19+)" : (state === "password" ? "라이브 방송 (비밀번호)" : (state === "paid" ? "라이브 방송 (유료)" : "라이브 방송 (오프라인)"));
            chapters.push({ name: liveName, url: BASE + "/" + id });
        } else {
            var live = { name: "라이브 방송", url: BASE + "/" + id };
            if (ch.BNO) live.thumbnailUrl = "https://liveimg.sooplive.com/m/" + ch.BNO;
            chapters.push(live);
        }
        var cover = state === "live" && ch.BNO ? "https://liveimg.sooplive.com/m/" + ch.BNO : "";
        for (var i = 0; i < rows.length && chapters.length < REPLAYS + 1; i++) {
            var row = rows[i];
            if (!this.keepReplay(row)) continue;
            var chp = {
                name: replayTitle(row.title_name),
                url: BASE + "/" + id + "#v=" + row.title_no,
            };
            var when = kstMs(row.reg_date);
            if (when) chp.dateUpload = when;
            var thumb = httpsUrl(row.ucc && row.ucc.thumb);
            if (thumb) chp.thumbnailUrl = thumb;
            if (!cover && thumb) cover = thumb;
            chapters.push(chp);
        }
        var genre = [];
        this.pushGenre(genre, nick);
        this.pushGenre(genre, cate);
        for (var g = 0; g < tags.length && genre.length < 8; g++) {
            var name = typeof tags[g] === "string" ? tags[g] : "";
            this.pushGenre(genre, name);
        }
        var lines = [];
        lines.push(state === "live" ? "현재 방송 중" : this.stateText(state, nick));
        if (title) lines.push(title);
        if (ch.RESOLUTION) lines.push("화질 " + String(ch.RESOLUTION));
        if (chapters.length > 1) lines.push("라이브 방송 뒤에 채널 다시보기 " + (chapters.length - 1) + "개가 있습니다.");
        return {
            name: title || nick,
            imageUrl: cover,
            link: BASE + "/" + id,
            description: lines.join("\n\n"),
            author: nick,
            genre: genre,
            status: state === "live" ? 0 : 5,
            chapters: chapters,
        };
    }

    pushGenre(genre, name) {
        var n = String(name || "").replace(/\s+/g, " ").trim();
        if (!n || hasMinorMark(n)) return;
        for (var i = 0; i < genre.length; i++) {
            if (genre[i].toLowerCase() === n.toLowerCase()) return;
        }
        genre.push(n);
    }

    cdnList(cdn) {
        var first = CDN_MAP[cdn] || cdn;
        var out = [];
        function add(value) {
            if (!value || CDN_BAD[value] || out.indexOf(value) !== -1) return;
            out.push(value);
        }
        add(first);
        for (var i = 0; i < CDN_NEXT.length; i++) add(CDN_NEXT[i]);
        return out;
    }

    async viewUrl(rmd, cdn, bno, key) {
        var list = this.cdnList(cdn);
        var root = String(rmd || "").replace(/\/+$/, "");
        for (var i = 0; i < list.length; i++) {
            var url = root + "/broad_stream_assign.html?return_type=" + encodeURIComponent(list[i])
                + "&broad_key=" + encodeURIComponent(bno + "-common-" + key + "-hls");
            var res;
            try { res = await this.getRaw(url); } catch (e) { continue; }
            if (!res || (res.statusCode && res.statusCode >= 400)) continue;
            var data = null;
            try { data = JSON.parse(String(res.body || "")); } catch (e2) { continue; }
            if (data && data.view_url) return String(data.view_url);
        }
        return "";
    }

    async aid(id, bno, quality) {
        var data = await this.postForm(PLAYER, {
            from_api: "0",
            mode: "landing",
            player_type: "html5",
            stream_type: "common",
            type: "aid",
            bid: id,
            bno: bno,
            pwd: "",
            quality: quality,
        });
        var ch = (data && data.CHANNEL) || {};
        if (Number(ch.RESULT) !== 1 || !ch.AID) return "";
        return String(ch.AID);
    }

    variants(body, baseUrl) {
        var text = String(body || "");
        if (text.indexOf("#EXTM3U") === -1) return [];
        var lines = text.split(/\r?\n/);
        var out = [];
        for (var i = 0; i < lines.length; i++) {
            var info = lines[i].trim();
            if (info.indexOf("#EXT-X-STREAM-INF") !== 0) continue;
            var next = "";
            for (var j = i + 1; j < lines.length; j++) {
                var row = lines[j].trim();
                if (!row) continue;
                if (row.charAt(0) === "#") break;
                next = row;
                break;
            }
            if (!next || next.indexOf("preloading") !== -1) continue;
            var name = attrOf(info, "NAME");
            if (isAutoName(name)) continue;
            var height = heightOf(attrOf(info, "RESOLUTION"), name);
            var bandwidth = parseInt(attrOf(info, "BANDWIDTH"), 10) || 0;
            out.push({
                url: resolveRef(baseUrl, next),
                height: height,
                bandwidth: bandwidth,
            });
        }
        out.sort(function (a, b) { return b.height - a.height || b.bandwidth - a.bandwidth; });
        var seen = {};
        var unique = [];
        for (var k = 0; k < out.length; k++) {
            if (!out[k].url || seen[out[k].url]) continue;
            seen[out[k].url] = true;
            unique.push(out[k]);
        }
        return unique;
    }

    videosFrom(list, referer) {
        var headers = this.videoHeaders(referer);
        var used = {};
        var out = [];
        for (var i = 0; i < list.length; i++) {
            var label = list[i].quality || qualityLabel(list[i].height);
            if (used[label]) {
                used[label]++;
                label = label + " (" + used[label] + ")";
            } else {
                used[label] = 1;
            }
            out.push({
                url: list[i].url,
                originalUrl: list[i].url,
                quality: label,
                headers: headers,
            });
        }
        return out;
    }

    async liveVideos(id) {
        var ch = await this.channel(id);
        var state = this.liveState(ch);
        if (state !== "live") throw new Error(this.stateText(state, ch.BJNICK || id));
        var aid = await this.aid(id, ch.BNO, "master");
        var master = aid ? await this.viewUrl(ch.RMD, ch.CDN, ch.BNO, "master") : "";
        var body = "";
        var masterFull = "";
        if (master) {
            masterFull = master + (master.indexOf("?") === -1 ? "?" : "&") + "aid=" + encodeURIComponent(aid);
            var res = await this.getRaw(masterFull);
            body = res && res.body ? String(res.body) : "";
        }
        var found = this.variants(body, masterFull);
        if (!found.length) {
            var aidOne = await this.aid(id, ch.BNO, "original");
            var one = aidOne ? await this.viewUrl(ch.RMD, ch.CDN, ch.BNO, "original") : "";
            if (!one) throw new Error((ch.BJNICK || id) + " 님의 라이브 방송에서 재생목록을 받지 못했습니다. 잠시 후 다시 시도해 주세요.");
            found = [{ url: one + (one.indexOf("?") === -1 ? "?" : "&") + "aid=" + encodeURIComponent(aidOne), height: heightOf(ch.RESOLUTION, "original"), quality: qualityLabel(heightOf(ch.RESOLUTION, "original")) }];
        }
        return this.videosFrom(found, BASE + "/" + id);
    }

    async vodInfo(titleNo) {
        var data = await this.postForm(VOD, { nTitleNo: titleNo, nApiLevel: "10" });
        if (!data || Number(data.result) !== 1 || !data.data) return null;
        return data.data;
    }

    async vodVideos(titleNo) {
        var info = await this.vodInfo(titleNo);
        if (!info) throw new Error("이 다시보기는 더 이상 SOOP에 없습니다.");
        if (Number(info.grade) === 19 || String(info.adult_status || "") === "notLogin") {
            throw new Error("이 다시보기는 19+ 방송입니다. SOOP은 한국 본인인증 후에만 제공합니다. 확장은 이 제한을 우회하지 않습니다.");
        }
        if (Number(info.auth_no) !== 101 || info.sub_upload_type) {
            throw new Error("이 다시보기는 채널 구독자 전용입니다. 확장은 이 제한을 우회하지 않습니다.");
        }
        var files = (info.files || []).slice().sort(function (a, b) {
            return (parseInt(a && a.file_order, 10) || 0) - (parseInt(b && b.file_order, 10) || 0);
        });
        var list = [];
        var parts = 0;
        for (var i = 0; i < files.length; i++) {
            var file = files[i];
            if (!file) continue;
            if (file.hide === "Y" || file.hide === 1 || file.hide === true) continue;
            if (String(file.drm_apply_yn || "").toUpperCase() === "Y") continue;
            parts++;
            var qualities = file.quality_info || [];
            var chunk = [];
            for (var q = 0; q < qualities.length; q++) {
                var row = qualities[q];
                if (!row || !row.file || isAutoName(row.name) || isAutoName(row.label)) continue;
                chunk.push({
                    url: httpsUrl(row.file),
                    height: heightOf(row.resolution, row.name),
                    bandwidth: parseInt(String(row.bitrate || "").replace(/\D/g, ""), 10) || 0,
                });
            }
            if (!chunk.length && file.file && !isAutoName(file.file)) {
                var parsed = this.variants(await this.textOf(httpsUrl(file.file)), httpsUrl(file.file));
                for (var p = 0; p < parsed.length; p++) chunk.push(parsed[p]);
            }
            chunk.sort(function (a, b) { return b.height - a.height || b.bandwidth - a.bandwidth; });
            for (var c = 0; c < chunk.length; c++) {
                var label = qualityLabel(chunk[c].height);
                if (files.length > 1) label = parts + "부 · " + label;
                list.push({ url: chunk[c].url, height: chunk[c].height, quality: label });
            }
        }
        if (!list.length) throw new Error("SOOP에서 이 다시보기 파일을 가져오지 못했습니다.");
        return this.videosFrom(list, "https://vod.sooplive.com/player/" + titleNo);
    }

    async textOf(url) {
        var res = await this.getRaw(url);
        if (!res || (res.statusCode && res.statusCode >= 400)) return "";
        return res.body ? String(res.body) : "";
    }

    async getVideoList(url) {
        var list;
        var vod = this.vodNoOf(url);
        if (vod) list = await this.vodVideos(vod);
        else {
            var id = this.userOf(url);
            if (!id) throw new Error("인식할 수 없는 SOOP 링크입니다.");
            list = await this.liveVideos(id);
        }
        if (this.onTv()) return this.onlyBest(list);
        return list;
    }

    getFilterList() {
        var options = function (pairs) {
            var out = [];
            for (var i = 0; i < pairs.length; i++) {
                out.push({ type_name: "SelectOption", name: pairs[i][1], value: pairs[i][0] });
            }
            return out;
        };
        return [
            {
                type_name: "HeaderFilter",
                name: "인기순: 게임과 스포츠를 제외한 시청자 많은 라이브 방송. 최신순: 동일 기준으로 가장 최근에 시작한 방송. 스트리머 이름이나 제목 단어로 검색하세요. 카드의 첫 번째 태그는 스트리머이며, 누르면 해당 채널로 이동합니다. 필터에는 토크, 버추얼, 음악, 라디오, 먹방 등 일상 방송 카테고리가 남습니다. 19+, 유료, 비밀번호 방송은 표시되지 않으며, 미성년자를 나타내는 제목과 태그는 제외됩니다.",
            },
            { type_name: "SelectFilter", name: "카테고리", state: 0, values: options(CATEGORIES) },
            {
                type_name: "SelectFilter",
                name: "정렬",
                state: 0,
                values: options([
                    ["view_cnt", "시청자 많은순"],
                    ["broad_start", "최신순"],
                ]),
            },
        ];
    }

    getSourcePreferences() {
        return [];
    }
}