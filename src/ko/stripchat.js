const mangayomiSources = [
    {
        "name": "Stripchat",
        "lang": "en",
        "baseUrl": "https://stripchat.com",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=stripchat.com",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.3.48",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/stripchat.js",
    },
];

// 파트너용 공개 API(go.stripchat.com)를 통한 Stripchat 라이브 방송. Cloudflare를
// 거치지 않으며 라이브 중인 각 모델의 썸네일, 시청자 수, 다중 화질 영상 링크를 제공함:
//   GET https://go.stripchat.com/api/models?limit=60&offset=…&tag=girls/milfs&isNew=true
// 첫 번째 영상 파일에는 «#EXT-X-MOUFLON» 줄(플레이어가 무시하는 지시문)이 포함될 수 있으며,
// 영상 조각(세그먼트)은 암호화되지 않은 일반 mp4 파일임(2026-11-10 확인).
const BASE = "https://stripchat.com";
const VERSION = "1.3.48";
const API = "https://go.stripchat.com/api/models";
const FRONT = "https://stripchat.com/api/front/models";
const PER_PAGE = 60;
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

const GENDERS = [
    ["girls", "여성"],
    ["couples", "커플"],
];

// 확인된 카테고리(2026-11-10): tag=girls/<이름> 지정 시 목록이 실제로 변경됨.
// 사이트에서 무시되는 값: featured / recommended(«추천» = 목록 기본 순서, 즉 인기순),
// hd, stockings.
const CATEGORIES = [
    ["", "전체"],
    ["outdoor", "야외"],
    ["mobile", "모바일"],
    ["vr", "VR"],
    ["interactive-toys", "인터랙티브 토이"],
    ["lovense", "러브센스"],
    ["cam2cam", "캠투캠"],
    ["cheapest-privates", "저렴한 프라이빗"],
    ["milfs", "MILF"],
    ["mature", "성숙한"],
    ["granny", "60세 이상"],
    ["asian", "아시안"],
    ["latin", "라틴"],
    ["ebony", "흑인"],
    ["white", "백인"],
    ["blondes", "금발"],
    ["brunettes", "갈색 머리"],
    ["redheads", "붉은 머리"],
    ["big-tits", "큰 가슴"],
    ["small-tits", "작은 가슴"],
    ["big-ass", "큰 엉덩이"],
    ["curvy", "글래머"],
    ["bbw", "통통한 체형"],
    ["athletic", "건강미/운동선수"],
    ["petite", "아담한 체형"],
    ["hairy", "털이 많은"],
    ["tattoos", "문신"],
    ["piercings", "피어싱"],
    ["glasses", "안경"],
    ["lingerie", "란제리"],
    ["cosplay", "코스프레"],
    ["office", "오피스"],
    ["shower", "샤워"],
    ["oil-show", "오일 쇼"],
    ["dancing", "댄스"],
    ["striptease", "스트립티즈"],
    ["smoking", "흡연"],
    ["foot-fetish", "발 페티시"],
    ["masturbation", "자위"],
    ["fingering", "핑거링"],
    ["dildo-or-vibrator", "딜도 및 바이브레이터"],
    ["squirt", "스쿼트"],
    ["blowjob", "펠라치오"],
    ["deepthroat", "딥스로트"],
    ["anal", "애널"],
    ["double-penetration", "더블 페네트레이션"],
    ["fisting", "피스팅"],
    ["ahegao", "아헤가오"],
    ["spanking", "스팽킹"],
    ["bdsm", "BDSM"],
    ["roleplay", "역할극"],
    ["lesbians", "레즈비언"],
    ["group-sex", "그룹 섹스"],
];

// 국가 필터는 /api/front/models의 filterGroupTags를 통해 지원 카테고리와 조합할 수 있음.
const COUNTRIES = [
    ["", "전체"],
    ["korean", "한국"],
    ["japanese", "일본"],
    ["chinese", "중국"],
    ["american", "미국"],
    ["russian", "러시아"],
    ["ukrainian", "우크라이나"],
    ["italian", "이탈리아"],
    ["spanish", "스페인"],
    ["french", "프랑스"],
    ["german", "독일"],
    ["romanian", "루마니아"],
    ["colombian", "콜롬비아"],
    ["brazilian", "브라질"],
];

const SORTS = [
    ["stripRanking", "인기순(기본)"],
    ["viewersCount", "시청자 수 높은 순"],
];

const SHOW_OPTIONS = [
    ["", "전체"],
    ["new", "신규만"],
    ["fav", "내 즐겨찾기(계정)"],
    ["fav_all", "내 즐겨찾기(오프라인 포함)"],
];

const TAB_SAVE_OPTIONS = [
    ["0", "저장하지 않음"],
    ["1", "선택한 조건을 인기 탭에 저장"],
    ["2", "선택한 조건을 최신 탭에 저장"],
    ["3", "인기 탭 기본값 복원"],
    ["4", "최신 탭 기본값 복원"],
    ["5", "두 탭 모두 기본값 복원"],
];

// 필터 슬러그 → /api/front/models의 filterGroupTags에서 허용하는 ID.
// 여기에 없는 항목은 파트너 API를 사용함(해당 API에는 presets 필드가 없음).
const TAG_IDS = {
    milfs: "ageMilf", mature: "ageMature", granny: "ageOld",
    asian: "ethnicityAsian", latin: "ethnicityLatino", ebony: "ethnicityEbony",
    white: "ethnicityWhite", indian: "ethnicityIndian", arab: "ethnicityMiddleEastern",
    blondes: "hairColorBlonde", brunettes: "hairColorBrown", redheads: "hairColorRed",
    petite: "bodyTypePetite", athletic: "bodyTypeAthletic", curvy: "bodyTypeCurvy", bbw: "bodyTypeBBW",
    italian: "tagLanguageItalian", spanish: "tagLanguageSpanish", french: "tagLanguageFrench",
    german: "tagLanguageGerman", romanian: "tagLanguageRomanian", russian: "tagLanguageRussian",
    ukrainian: "tagLanguageUkrainian", colombian: "tagLanguageColombian", brazilian: "tagLanguageBrazilian",
    american: "tagLanguageUSModels", japanese: "tagLanguageJapanese", chinese: "tagLanguageChinese", korean: "tagLanguageKorean",
    vr: "autoTagVr", mobile: "mobile", "interactive-toys": "autoTagInteractiveToy", lovense: "autoTagLovense",
    "dildo-or-vibrator": "doDildoOrVibrator",
};

const STATUS_TEXT = {
    public: "현재 방송 중",
    private: "프라이빗 쇼 진행 중",
    p2p: "프라이빗 쇼 진행 중",
    groupShow: "그룹 쇼 진행 중",
    virtualPrivate: "프라이빗 쇼 진행 중",
    p2pVoice: "프라이빗 쇼 진행 중",
    idle: "잠시 자리 비움",
    off: "오프라인",
};

function labelOf(pairs, value, fallback) {
    var v = String(value ?? "");
    for (var i = 0; i < pairs.length; i++) {
        if (String(pairs[i][0]) === v) return pairs[i][1];
    }
    return fallback;
}

class DefaultExtension extends MProvider {
    constructor() {
        super();
        // 설정에 붙여넣은 Stripchat 쿠키를 stripchat.com 요청에 자동으로 추가하는 클라이언트.
        var rawClient = new Client();
        var selfRef = this;
        this.client = {
            get: function (url, headers) {
                return rawClient.get(url, selfRef.withCookie(url, headers));
            },
        };
        // 목록에서 확인된 모델: 상세 화면과 영상 재생 시 여기서 다시 찾음.
        this.seen = {};
        this._memPref = {};
    }

    get sourceKey() {
        return String((this.source && this.source.id) || "stripchat");
    }

    readPref(key) {
        try {
            var sp = new SharedPreferences();
            if (typeof sp.getString === "function") {
                var s = sp.getString(key, "");
                if (s !== null && s !== undefined && String(s).trim() !== "") return String(s).trim();
            }
            var v = sp.get(key);
            if (v !== null && v !== undefined && String(v).trim() !== "") return String(v).trim();
        } catch (e) {}
        return Object.prototype.hasOwnProperty.call(this._memPref, key) ? String(this._memPref[key] ?? "").trim() : "";
    }

    writePref(key, value) {
        var str = String(value ?? "");
        this._memPref[key] = str;
        try {
            var sp = new SharedPreferences();
            if (typeof sp.setString === "function") sp.setString(key, str);
            if (typeof sp.set === "function") sp.set(key, str);
        } catch (e) {}
    }

    encodeVal(val) {
        return val === "" ? "__EMPTY__" : String(val);
    }

    decodeVal(raw, fallback) {
        if (raw === undefined || raw === null || raw === "") return fallback;
        if (raw === "__EMPTY__") return "";
        return raw;
    }

    get tabPrefs() {
        var k = this.sourceKey;
        var hasPop = !!(this.readPref("sc_pop_has_" + k) === "1");
        var hasLatest = !!(this.readPref("sc_latest_has_" + k) === "1");
        return {
            hasPop: hasPop,
            popOpts: {
                gender: this.decodeVal(this.readPref("sc_pop_gender_" + k), "girls"),
                country: this.decodeVal(this.readPref("sc_pop_country_" + k), ""),
                category: this.decodeVal(this.readPref("sc_pop_cat_" + k), ""),
                isNew: this.decodeVal(this.readPref("sc_pop_show_" + k), "") === "new",
                show: this.decodeVal(this.readPref("sc_pop_show_" + k), ""),
                sort: this.decodeVal(this.readPref("sc_pop_sort_" + k), "stripRanking"),
            },
            hasLatest: hasLatest,
            latestOpts: {
                gender: this.decodeVal(this.readPref("sc_latest_gender_" + k), "girls"),
                country: this.decodeVal(this.readPref("sc_latest_country_" + k), ""),
                category: this.decodeVal(this.readPref("sc_latest_cat_" + k), ""),
                isNew: this.decodeVal(this.readPref("sc_latest_show_" + k), "") === "new",
                show: this.decodeVal(this.readPref("sc_latest_show_" + k), ""),
                sort: this.decodeVal(this.readPref("sc_latest_sort_" + k), "stripRanking"),
            },
        };
    }

    saveTabPrefix(prefix, opts) {
        var k = this.sourceKey;
        this.writePref("sc_" + prefix + "_has_" + k, "1");
        this.writePref("sc_" + prefix + "_gender_" + k, this.encodeVal(opts.gender || "girls"));
        this.writePref("sc_" + prefix + "_country_" + k, this.encodeVal(opts.country || ""));
        this.writePref("sc_" + prefix + "_cat_" + k, this.encodeVal(opts.category || ""));
        this.writePref("sc_" + prefix + "_show_" + k, this.encodeVal(opts.show || ""));
        this.writePref("sc_" + prefix + "_sort_" + k, this.encodeVal(opts.sort || "stripRanking"));
    }

    clearTabPrefix(prefix) {
        var k = this.sourceKey;
        this.writePref("sc_" + prefix + "_has_" + k, "");
        this.writePref("sc_" + prefix + "_gender_" + k, "");
        this.writePref("sc_" + prefix + "_country_" + k, "");
        this.writePref("sc_" + prefix + "_cat_" + k, "");
        this.writePref("sc_" + prefix + "_show_" + k, "");
        this.writePref("sc_" + prefix + "_sort_" + k, "");
    }

    formatOptsSummary(opts) {
        var parts = [
            labelOf(GENDERS, opts.gender, "여성"),
            labelOf(COUNTRIES, opts.country, "전체"),
            labelOf(CATEGORIES, opts.category, "전체"),
            labelOf(SORTS, opts.sort, "인기순(기본)"),
        ];
        if (opts.show) parts.push(labelOf(SHOW_OPTIONS, opts.show, opts.show));
        return parts.join(" · ");
    }

    applyTabSave(filters, opts) {
        var action = String(this.pick(filters, "인기/최신 탭 저장", "0") || "0");
        var summary = this.formatOptsSummary(opts);
        if (action === "1") {
            this.saveTabPrefix("pop", opts);
            return "[인기 탭 저장] " + summary;
        }
        if (action === "2") {
            this.saveTabPrefix("latest", opts);
            return "[최신 탭 저장] " + summary;
        }
        if (action === "3") {
            this.clearTabPrefix("pop");
            return "[인기 탭 기본값 복원]";
        }
        if (action === "4") {
            this.clearTabPrefix("latest");
            return "[최신 탭 기본값 복원]";
        }
        if (action === "5") {
            this.clearTabPrefix("pop");
            this.clearTabPrefix("latest");
            return "[두 탭 모두 기본값 복원]";
        }
        return "";
    }

    async runSavedTab(page, opts, fallbackFn) {
        if (opts.show === "fav" || opts.show === "fav_all") {
            return this.favorites(page, opts.show === "fav_all");
        }
        var selfRef = this;
        this._frontNote = "";
        this._lastStats = null;
        var listed = await this.fillFront(page, opts, opts.sort).catch(function (e) {
            selfRef._frontNote = "예외: " + String((e && e.message) || e).slice(0, 60);
            return null;
        });
        if (listed && listed.list.length) return this.withDiag(listed, page);
        if (opts.country) {
            if (page > 1 && listed) return { list: [], hasNextPage: false };
            var viaApi = await this.page(page, opts).catch(function () { return null; });
            if (viaApi && viaApi.list.length) {
                var plain = await this.page(page, { gender: opts.gender, sort: opts.sort }).catch(function () { return null; });
                var same = plain && plain.list.length && viaApi.list.slice(0, 5).every(function (c, i) {
                    return plain.list[i] && plain.list[i].link === c.link;
                });
                if (!same) return this.withDiag(viaApi, page);
            }
        }
        var fallback = await this.page(page, opts).catch(function () { return null; });
        if (fallback && fallback.list.length) return this.withDiag(fallback, page);
        return fallbackFn();
    }

    userCookie() {
        try {
            var raw = String(new SharedPreferences().get("cookie") || "");
            return raw.replace(/^\s*cookie\s*:\s*/i, "").replace(/[\r\n]+/g, " ").trim();
        } catch (e) {
            return "";
        }
    }

    cdnCookie() {
        try {
            return !!new SharedPreferences().get("cdn_cookie");
        } catch (e) {
            return false;
        }
    }

    withCookie(url, headers) {
        var cookie = this.userCookie();
        if (!cookie) return headers;
        var u = String(url || "");
        var isSite = /^https?:\/\/([^\/]+\.)?stripchat\.com(\/|$)/i.test(u);
        // 영상 서버(CDN)에도 쿠키를 보내는 시험 옵션(기본 꺼짐).
        var isCdn = /^https?:\/\/([^\/]+\.)?(doppiocdn\.com|saawsedge\.com)(\/|$)/i.test(u);
        if (!isSite) return headers;
        var out = {};
        var has = false;
        Object.keys(headers || {}).forEach(function (k) {
            if (String(k).toLowerCase() === "cookie") has = true;
            out[k] = headers[k];
        });
        if (!has) out["Cookie"] = cookie;
        return out;
    }

    getHeaders(url) {
        return { "User-Agent": UA, "Referer": BASE + "/" };
    }

    playerHeaders(user) {
        return { "Referer": BASE + "/" + user, "Origin": BASE, "User-Agent": UA };
    }

    async json(url) {
        var res;
        try {
            res = await this.client.get(url, { "Referer": BASE + "/", "Accept-Language": "it-IT,it;q=0.9,en;q=0.8" });
        } catch (e) {
            try {
                res = await this.client.get(url, { "Referer": BASE + "/" });
            } catch (e2) {
                throw new Error("Stripchat이 응답하지 않습니다(연결 문제). 네트워크를 확인하고 다시 시도를 눌러주세요.");
            }
        }
        var body = String(res.body || "");
        // 법적 의무 연령 인증(이탈리아 기준): 사용자가 웹뷰에서 직접 수행하며
        // 우회하지 않음.
        if ((res.statusCode === 401 || res.statusCode === 403 || res.statusCode === 451 || !/^\s*[\[{]/.test(body)) && /verify your age|age[ _-]?verif|ageverif|visitors in italy|yoti|agekey|face ?scan|age_gate|agegate/i.test(body.slice(0, 200000))) {
            throw new Error("Stripchat에서 연령 인증을 요구합니다(이탈리아 법적 의무). 웹뷰를 눌러 인증을 완료한 뒤 돌아와서 다시 시도를 눌러주세요.");
        }
        if (res.statusCode >= 400) throw new Error("Stripchat이 오류 " + res.statusCode + "(으)로 응답했습니다. 다시 시도를 눌러주세요.");
        try {
            return JSON.parse(body);
        } catch (e) {
            throw new Error("Stripchat이 목록 대신 웹페이지를 반환했습니다. 연령 또는 보안 인증이 필요할 수 있습니다. 웹뷰를 눌러 완료한 뒤 다시 시도를 눌러주세요.");
        }
    }

    pick(filters, name, fallback) {
        var value = fallback;
        (filters || []).forEach(function (f) {
            if (!f || f.type_name !== "SelectFilter" || f.name !== name) return;
            var opt = (f.values || [])[f.state || 0];
            if (opt) value = opt.value;
        });
        return value;
    }

    thumb(m) {
        if (m && m.id && (m.snapshotTimestamp || m.popularSnapshotTimestamp)) {
            return "https://img.doppiocdn.com/thumbs/" + (m.snapshotTimestamp || m.popularSnapshotTimestamp) + "/" + m.id;
        }
        var list = m ? [m.snapshotUrl, m.popularSnapshotUrl, m.previewUrlThumbBig, m.previewUrl, m.previewUrlThumbSmall] : [];
        for (var i = 0; i < list.length; i++) {
            if (list[i] && /^https?:/i.test(String(list[i]))) return list[i];
        }
        return "";
    }

    card(m) {
        m._at = Date.now();
        this.seen[String(m.username).toLowerCase()] = m;
        var viewers = m.viewersCount ? " · 시청자 " + m.viewersCount + "명" : "";
        return { name: m.username + viewers, imageUrl: this.thumb(m), link: "/" + m.username + "#id=" + m.id };
    }

    async models(page, opts) {
        var extra = opts.country || opts.category;
        var tag = (opts.gender || "girls") + (extra ? "/" + extra : "");
        var url = API + "?limit=" + PER_PAGE + "&offset=" + ((page - 1) * PER_PAGE) + "&tag=" + encodeURIComponent(tag).replace(/%2F/g, "/");
        if (opts.isNew) url += "&isNew=true";
        if (opts.sort) url += "&sortBy=" + encodeURIComponent(opts.sort);
        var data = await this.json(url);
        var list = (data && data.models) || [];
        return { raw: list, total: (data && data.total) || 0 };
    }

    isPublicLive(m) {
        if (!m || !m.username) return false;
        if (String(m.status || "") !== "public") return false;
        if (m.isLive === false || m.isOnline === false) return false;
        return true;
    }

    watchable(list, gender, country) {
        var self = this;
        var ok = list.filter(function (m) { return self.isPublicLive(m) && m.stream && m.stream.url; });
        if (gender === "girls") {
            var girls = ok.filter(function (m) { return !m.gender || m.gender === "female"; });
            // 모든 국가 필터에 동일한 성별 후처리를 적용함.
            if (girls.length >= 10) ok = girls;
        }
        return ok;
    }

    offersHd(m) {
        var list = m && (m.presets || (m.broadcastSettings && m.broadcastSettings.presets));
        if (!list) return true;
        var best = 0;
        for (var i = 0; i < list.length; i++) {
            var n = parseInt(String(list[i]), 10) || 0;
            if (n > best) best = n;
        }
        return best >= 720;
    }

    // 설정의 «720p 이상 방송만 표시» 값. 기본은 꺼짐(전체 표시).
    hdOnly() {
        try {
            return !!new SharedPreferences().get("hd_only");
        } catch (e) {
            return false;
        }
    }

    // 목록용 필터: 공개 방송 중인지와 성별만 확인한다.
    // front API 모델에는 stream.url이 없는 경우가 많고, 재생 시 getVideoList가
    // 모델 ID로 영상 주소를 다시 조회하므로 목록 단계에서 stream.url을 요구하지 않는다.
    listable(list, gender) {
        var self = this;
        var ok = list.filter(function (m) { return self.isPublicLive(m); });
        if (gender === "girls") {
            var girls = ok.filter(function (m) { return !m.gender || m.gender === "female"; });
            if (girls.length >= 10) ok = girls;
        }
        return ok;
    }

    qScore(label) {
        var m = String(label || "").match(/^(\d+)p(\d+)?/i);
        return m ? parseInt(m[1], 10) * 1000 + (m[2] ? parseInt(m[2], 10) : 0) : 0;
    }

    bestHeight(list) {
        var best = 0;
        (list || []).forEach(function (v) {
            var m = String(v.quality || "").match(/^(\d+)p/i);
            var h = m ? parseInt(m[1], 10) : 0;
            if (h > best) best = h;
        });
        return best;
    }

    // 마스터 재생목록에서 화질별 variant 주소를 읽는다.
    parseMaster(body, master, headers) {
        var lines = body.split(/\r?\n/);
        var out = [];
        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            if (line.indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
            var attrs = line;
            var uri = "";
            for (var j = i + 1; j < lines.length; j++) {
                var candidate = lines[j].trim();
                if (!candidate) continue;
                if (candidate.charAt(0) === "#") continue;
                uri = candidate;
                i = j;
                break;
            }
            if (!uri) continue;
            var resolution = (attrs.match(/RESOLUTION=(\d+x\d+)/i) || [])[1] || "";
            var nameMatch = (uri.match(/(?:^|[_/])(\d{3,4}p\d{0,3})(?:[_./?]|$)/i) || [])[1] || "";
            var quality = nameMatch;
            if (!quality && resolution) {
                var height = parseInt(resolution.split("x")[1], 10) || 0;
                var fps = (attrs.match(/FRAME-RATE=([\d.]+)/i) || [])[1];
                quality = height ? (height + "p" + (fps && parseFloat(fps) >= 50 ? "60" : "")) : "";
            }
            if (!quality) {
                var bandwidth = parseInt((attrs.match(/BANDWIDTH=(\d+)/i) || [])[1], 10) || 0;
                quality = bandwidth ? (Math.round(bandwidth / 1000) + " kbps") : "자동";
            }
            var url = /^https?:\/\//i.test(uri) ? uri : master.replace(/[^/]*$/, "") + uri;
            if (!out.some(function (v) { return v.url === url; })) {
                out.push({ url: url, originalUrl: url, quality: quality, headers: headers });
            }
        }
        return out;
    }

    withStream(m) {
        if (m && m.hlsPlaylist && (!m.stream || !m.stream.url)) m.stream = { url: m.hlsPlaylist };
        return m;
    }

    primaryTag(gender) {
        if (gender === "men" || gender === "couples" || gender === "trans") return gender;
        return "girls";
    }

    async apiFirst(path, refererPath) {
        var hosts = [BASE, "https://ita.stripchat.com"];
        var last = null;
        for (var i = 0; i < hosts.length; i++) {
            try {
                var res = await this.apiJson(hosts[i] + path, {
                    "Referer": hosts[i] + (refererPath || "/"),
                    "Accept": "application/json, text/plain, */*",
                    "Content-Type": "application/x-www-form-urlencoded",
                    "X-Requested-With": "XMLHttpRequest",
                    "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
                });
                if (res && res.data && res.status < 500) return res;
                last = res;
            } catch (e) {}
        }
        return last || { status: 0, data: null, body: "" };
    }

    async frontBatch(offset, opts, sort) {
        var tags = [];
        var country = opts && opts.country;
        var category = opts && opts.category;
        if (country) {
            if (!TAG_IDS[country]) { this._frontNote = "국가 태그 ID 없음"; return null; }
            tags.push(TAG_IDS[country]);
        }
        if (category) {
            if (!TAG_IDS[category]) return null;
            tags.push(TAG_IDS[category]);
        }
        if (opts && opts.isNew && !tags.length) tags.push("autoTagNew");
        var path = "/api/front/models?limit=" + PER_PAGE + "&offset=" + offset + "&primaryTag=" + this.primaryTag(opts && opts.gender);
        // 각 필터를 별도 그룹으로 전달해 국가와 카테고리가 동시에 적용되도록 한다.
        // 같은 그룹 안의 태그는 OR, 그룹 간에는 AND 조건으로 처리된다.
        if (tags.length) path += "&filterGroupTags=" + encodeURIComponent(JSON.stringify(tags.map(function (id) { return [id]; })));
        if (sort && sort !== "viewersCount") path += "&sortBy=" + encodeURIComponent(sort);
        var res = await this.apiFirst(path, "/");
        if (!res.data || !res.data.models) {
            this._frontNote = "front API HTTP " + res.status + (res.data ? " (models 없음)" : " (JSON 아님: " + String(res.body || "").slice(0, 40).replace(/\s+/g, " ") + ")");
            return null;
        }
        this._frontNote = "";
        var total = res.data.filteredCount || res.data.totalCount || 0;
        var got = res.data.models.length;
        // 서버가 한 번에 60개보다 적게 줄 수 있으므로 «60개 이상»을 요구하지 않는다.
        // 총 개수를 알면 총 개수로, 모르면 빈 응답이 올 때까지 이어서 불러온다.
        return { raw: res.data.models, got: got, more: got > 0 && (total ? offset + got < total : true) };
    }

    async fillFront(page, opts, sort) {
        var key = [opts && opts.gender, opts && opts.category, opts && opts.country, opts && opts.isNew, sort].join("|");
        if (!this._buckets) this._buckets = {};
        // 1페이지(새로고침)에서는 캐시를 버려 이전 실패(빈 결과)가 계속 남지 않게 한다.
        if (page === 1) delete this._buckets[key];
        if (!this._buckets[key]) this._buckets[key] = { items: [], api: 0, offset: 0, more: true, miss: false, stats: { raw: 0, hd: 0, live: 0 } };
        var bucket = this._buckets[key];
        var need = page * PER_PAGE;
        var guard = 0;
        while ((sort === "viewersCount" || bucket.items.length < need) && bucket.more && bucket.api < (sort === "viewersCount" ? 12 : 24) && guard < 12) {
            guard++;
            bucket.api++;
            var batch;
            try {
                batch = await this.frontBatch(bucket.offset, opts, sort);
            } catch (e) {
                bucket.more = false;
                bucket.miss = true;
                break;
            }
            if (!batch) {
                bucket.more = false;
                bucket.miss = true;
                break;
            }
            if (!batch.raw.length) {
                bucket.more = false;
                break;
            }
            var seen = {};
            bucket.items.forEach(function (m) { seen[m.id || m.username] = 1; });
            var self = this;
            var hd = [];
            var hdOnly = this.hdOnly();
            batch.raw.forEach(function (m) {
                bucket.stats.raw++;
                if (hdOnly && !self.offersHd(m)) { bucket.stats.hd++; return; }
                self.withStream(m);
                if (!self.isPublicLive(m)) { bucket.stats.live++; return; }
                hd.push(m);
            });
            this._lastStats = bucket.stats;
            this.listable(hd, (opts && opts.gender) || "").forEach(function (m) {
                var id = m.id || m.username;
                if (seen[id]) return;
                seen[id] = 1;
                bucket.items.push(m);
            });
            bucket.offset += batch.raw.length;
            bucket.more = batch.more;
        }
        if (bucket.miss && !bucket.items.length) return null;
        if (sort === "viewersCount") {
            bucket.items.sort(function (a, b) {
                return (Number(b.viewersCount) || 0) - (Number(a.viewersCount) || 0);
            });
        }
        var slice = bucket.items.slice((page - 1) * PER_PAGE, page * PER_PAGE);
        return {
            list: slice.map(function (m) { return this.card(m); }, this),
            hasNextPage: bucket.items.length > page * PER_PAGE || bucket.more,
        };
    }

    async page(page, opts) {
        var self = this;
        var r;
        if ((opts.gender || "girls") === "girls" && !opts.country && !opts.category) {
            var both = await Promise.all([this.models(page * 2 - 1, opts), this.models(page * 2, opts)]);
            r = { raw: both[0].raw.concat(both[1].raw), total: both[1].total || both[0].total, last: both[1].raw.length };
        } else {
            r = await this.models(page, opts);
            r.last = r.raw.length;
        }
        var seenIds = {};
        var cards = this.watchable(r.raw, opts.gender || "girls", (opts && opts.country) || "").filter(function (m) {
            var key = String(m.id || m.username || "").toLowerCase();
            if (!key || seenIds[key]) return false;
            seenIds[key] = true;
            return true;
        }).map(function (m) { return self.card(m); });
        return { list: cards, hasNextPage: r.last >= PER_PAGE };
    }

    guestCard(session) {
        if (session && session.user) return null;
        var host = ((session && session.origin) || "https://ita.stripchat.com").replace("https://", "");
        return {
            name: "게스트 · " + VERSION + " · " + host + " · user=아니요",
            imageUrl: "",
            link: "/#ospite",
        };
    }

    diagText(session, where) {
        var host = ((session && session.origin) || "https://ita.stripchat.com").replace("https://", "");
        var who = session && session.user ? "예" : "아니요";
        return (where ? where + ": " : "") + "Stripchat " + VERSION + " · " + host + " · user=" + who + ".";
    }

    withDiag(result, page, notice) {
        if (!result) return result;
        var list = (result.list || []).slice();
        if (page === 1 && notice) {
            list.unshift({
                name: notice,
                imageUrl: "",
                link: "/#tab-notice",
            });
        }
        if (page === 1) {
            var note = this.guestCard(this._session);
            if (note) list.unshift(note);
        }
        return { list: list, hasNextPage: !!result.hasNextPage };
    }

    async getPopular(page) {
        var prefs = this.tabPrefs;
        var self = this;
        if (prefs.hasPop) {
            return this.runSavedTab(page, prefs.popOpts, function () {
                return self.page(page, { gender: "girls", sort: "viewersCount" });
            });
        }
        return this.page(page, { gender: "girls", sort: "viewersCount" });
    }

    async getLatestUpdates(page) {
        var prefs = this.tabPrefs;
        var self = this;
        if (prefs.hasLatest) {
            return this.runSavedTab(page, prefs.latestOpts, async function () {
                if (page === 1 && self._session && !self._session.user) self._session = null;
                var tips = await self.fillRecommended(page);
                if (tips && (tips.list.length || page > 1)) return self.withDiag(tips, page);
                throw new Error(self.diagText(self._session, "최신순") + " 오늘의 추천 목록을 가져오지 못했습니다. 다른 목록을 표시하지 않습니다.");
            });
        }
        if (page === 1 && this._session && !this._session.user) this._session = null;
        var tips = await this.fillRecommended(page);
        if (tips && (tips.list.length || page > 1)) return this.withDiag(tips, page);
        throw new Error(this.diagText(this._session, "최신순") + " 오늘의 추천 목록을 가져오지 못했습니다. 다른 목록을 표시하지 않습니다.");
    }

    v2HomeUrl(origin, topLimit) {
        return origin + "/api/front/v2/models?primaryTag=girls&limit=24&topLimit=" + topLimit
            + "&favoritesLimit=24&msBlock=true&byw=false&flags=0&rcmGrp=A&rbCnGr=true&iem=true"
            + "&decMb=true&dmv=false&ctryTop=true&mlfv=false&rectf=false&iig=true&sac=true&nic=true&shFv=true";
    }

    async featuredModels(topLimit) {
        var session = await this.ensureSession();
        var origins = [];
        if (session && session.origin) origins.push(session.origin);
        ["https://ita.stripchat.com", BASE].forEach(function (host) {
            if (origins.indexOf(host) === -1) origins.push(host);
        });
        var last = "비어 있음";
        for (var i = 0; i < origins.length; i++) {
            var res;
            try {
                res = await this.apiJson(this.v2HomeUrl(origins[i], topLimit), this.sessionHeaders(origins[i], session, origins[i] + "/"));
            } catch (e) {
                last = "응답 없음";
                continue;
            }
            if (!res.data) {
                last = "HTTP " + res.status;
                continue;
            }
            var blocks = res.data.blocks || [];
            for (var j = 0; j < blocks.length; j++) {
                if (blocks[j] && blocks[j].id === "topStreamsModels" && (blocks[j].models || []).length) return blocks[j].models;
            }
            last = "topStreamsModels 없음";
        }
        throw new Error("인기순: 추천 블록이 없습니다 (" + last + ").");
    }

    keepFeatured(m) {
        if (!m || !m.username) return false;
        if (m.status && String(m.status) !== "public") return false;
        if (m.isLive === false || m.isOnline === false) return false;
        this.withStream(m);
        return true;
    }

    keepListed(m) {
        if (!this.isPublicLive(m) || !this.offersHd(m)) return false;
        this.withStream(m);
        return true;
    }

    async fillFeatured(page) {
        if (!this._feat) this._feat = { items: [], got: 0, more: true };
        var need = page * PER_PAGE;
        var guard = 0;
        while (this._feat.items.length < need && this._feat.more && guard < 8) {
            guard++;
            var top = 61 + (guard - 1) * 60;
            var models = await this.featuredModels(top);
            if (guard > 1 && models.length <= this._feat.got) {
                this._feat.more = false;
                break;
            }
            this._feat.got = models.length;
            var items = [];
            var seen = {};
            var self = this;
            models.forEach(function (m) {
                var id = m && (m.id || m.username);
                if (!id || seen[id] || !self.keepFeatured(m)) return;
                seen[id] = 1;
                items.push(m);
            });
            this._feat.items = items;
            if (models.length < top) this._feat.more = false;
        }
        var slice = this._feat.items.slice((page - 1) * PER_PAGE, page * PER_PAGE);
        return {
            list: slice.map(function (m) { return this.card(m); }, this),
            hasNextPage: this._feat.items.length > page * PER_PAGE || this._feat.more,
        };
    }

    async fillRecommended(page) {
        var session = await this.ensureSession();
        var key = "recommended";
        if (!this._buckets) this._buckets = {};
        if (page === 1) delete this._buckets[key];
        if (!this._buckets[key]) this._buckets[key] = { items: [], api: 0, more: true, miss: false };
        var bucket = this._buckets[key];
        var need = page * PER_PAGE;
        var flags = "&userRole=user&nic=true&rcmGrp=A&rbCnGr=true&iem=true&decMb=true&dmv=false&ctryTop=true&mlfv=false&rectf=false&iig=true&sac=true";
        var origins = [];
        if (session && session.origin) origins.push(session.origin);
        ["https://ita.stripchat.com", BASE].forEach(function (host) {
            if (origins.indexOf(host) === -1) origins.push(host);
        });
        var guard = 0;
        while (bucket.items.length < need && bucket.more && bucket.api < 8 && guard < 8) {
            guard++;
            bucket.api++;
            var offset = (bucket.api - 1) * PER_PAGE;
            var path = "/api/front/models?limit=60&offset=" + offset + "&primaryTag=girls&filterGroupTags="
                + encodeURIComponent("[[\"recommended\"]]") + "&sortBy=recommendedScore" + flags;
            var res = null;
            for (var i = 0; i < origins.length; i++) {
                try {
                    res = await this.apiJson(origins[i] + path, this.sessionHeaders(origins[i], session, origins[i] + "/girls/recommended"));
                } catch (e) {
                    res = null;
                }
                if (res && res.data && res.data.models) break;
            }
            var models = (res && res.data && res.data.models) || [];
            if (!models.length) {
                bucket.more = false;
                if (!bucket.items.length) bucket.miss = true;
                break;
            }
            var seen = {};
            bucket.items.forEach(function (m) { seen[m.id || m.username] = 1; });
            var self = this;
            models.forEach(function (m) {
                var id = m && (m.id || m.username);
                if (!id || seen[id] || !self.keepFeatured(m)) return;
                seen[id] = 1;
                bucket.items.push(m);
            });
            var total = (res.data.filteredCount || res.data.totalCount || 0);
            bucket.more = offset + models.length < total && models.length >= 60;
        }
        if (bucket.miss && !bucket.items.length) return null;
        var slice = bucket.items.slice((page - 1) * PER_PAGE, page * PER_PAGE);
        return {
            list: slice.map(function (m) { return this.card(m); }, this),
            hasNextPage: bucket.items.length > page * PER_PAGE || bucket.more,
        };
    }

    async search(query, page, filters) {
        var text = String(query || "").trim();
        var link = text.match(/stripchat\.com\/([A-Za-z0-9_-]+)/i);
        if (link) text = link[1];
        var show = this.pick(filters, "표시", "");
        var opts = {
            gender: this.pick(filters, "성별", "girls"),
            category: this.pick(filters, "카테고리", ""),
            country: this.pick(filters, "국가", ""),
            isNew: show === "new",
            show: show,
            sort: this.pick(filters, "정렬", "stripRanking"),
        };
        var notice = page === 1 ? this.applyTabSave(filters, opts) : "";
        if (show === "fav" || show === "fav_all") {
            var favRes = await this.favorites(page, show === "fav_all");
            return this.withDiag(favRes, page, notice);
        }
        if (!text) {
            var selfRef = this;
            this._frontNote = "";
            this._lastStats = null;
            var listed = await this.fillFront(page, opts, opts.sort).catch(function (e) {
                selfRef._frontNote = "예외: " + String((e && e.message) || e).slice(0, 60);
                return null;
            });
            if (listed && listed.list.length) return this.withDiag(listed, page, notice);
            if (opts.country) {
                if (page > 1 && listed) return { list: notice ? [{ name: notice, imageUrl: "", link: "/#tab-notice" }] : [], hasNextPage: false };
                // front API 결과가 비면 파트너 API(tag=girls/<국가>)로 시도한다.
                // 파트너 API가 국가 태그를 무시해 전체 목록을 돌려주는 경우는 걸러낸다.
                var viaApi = await this.page(page, opts).catch(function () { return null; });
                if (viaApi && viaApi.list.length) {
                    var plain = await this.page(page, { gender: opts.gender, sort: opts.sort }).catch(function () { return null; });
                    var same = plain && plain.list.length && viaApi.list.slice(0, 5).every(function (c, i) {
                        return plain.list[i] && plain.list[i].link === c.link;
                    });
                    if (!same) return this.withDiag(viaApi, page, notice);
                }
                var st = this._lastStats;
                throw new Error(this.diagText(this._session, "국가 필터") + " «" + opts.country + "» 결과가 비어 있습니다. "
                    + (this._frontNote ? this._frontNote + ". " : "")
                    + (st ? "front 조회 " + st.raw + "개 중 HD제외 " + st.hd + ", 비방송 " + st.live + ". " : "")
                    + "다시 시도해도 같으면 이 메시지를 알려주세요.");
            }
            // front API가 실패한 경우 기존 동작으로 복귀한다.
            return this.withDiag(await this.page(page, opts), page, notice);
        }
        if (page > 1) return { list: [], hasNextPage: false };
        if (this._session && !this._session.user) this._session = null;
        var session = await this.ensureSession();
        var origins = [];
        if (session && session.origin) origins.push(session.origin);
        ["https://ita.stripchat.com", BASE].forEach(function (host) {
            if (origins.indexOf(host) === -1) origins.push(host);
        });
        var tag = this.primaryTag(opts.gender);
        var path = "/api/front/v4/models/search/suggestion?query=" + encodeURIComponent(text) + "&primaryTag=" + tag + "&limit=60";
        var res = null;
        var last = "응답 없음";
        for (var i = 0; i < origins.length; i++) {
            try {
                res = await this.apiJson(origins[i] + path, this.sessionHeaders(origins[i], session, origins[i] + "/search/" + encodeURIComponent(text)));
            } catch (e) {
                res = null;
                last = "응답 없음";
                continue;
            }
            if (res && res.data && res.data.models) { last = ""; break; }
            last = res ? "HTTP " + res.status : "응답 없음";
            res = null;
        }
        if (!res || !res.data) throw new Error(this.diagText(session, "검색") + " 검색이 응답하지 않았습니다 (" + last + ").");
        var models = res.data.models || [];
        if (!models.length) throw new Error(this.diagText(session, "검색") + " «" + text + "»에 대한 검색 결과가 없습니다.");
        var self = this;
        var hits = models.map(function (m) {
            if (!m || !m.username) return null;
            self.withStream(m);
            var c = self.card(m);
            if (!self.keepFeatured(m)) {
                var label = STATUS_TEXT[m.status] || "방송 중 아님";
                c.name = m.username + " · " + label;
            }
            return c;
        }).filter(function (c) { return !!c; });
        if (!hits.length) throw new Error(this.diagText(session, "검색") + " «" + text + "»에 대한 검색 결과가 없습니다.");
        return this.withDiag({ list: hits, hasNextPage: false }, 1, notice);
    }

    user(url) {
        var raw = String(url || "");
        var id = (raw.match(/#id=(\d+)/) || ["", ""])[1];
        var name = (raw.split("#")[0].split("?")[0].match(/([A-Za-z0-9_-]+)\/?$/) || ["", ""])[1];
        return { name: name, id: id };
    }

    async model(u) {
        var key = u.name.toLowerCase();
        var known = this.seen[key];
        if (known && Date.now() - (known._at || 0) < 120000) return known;
        var self = this;
        var fresh = null;
        var genders = ["girls", "couples", "trans", "men"];
        for (var g = 0; g < genders.length && !fresh; g++) {
            var pages = await Promise.all([1, 2, 3].map(function (p) {
                return self.models(p, { gender: genders[g] }).catch(function () { return { raw: [] }; });
            }));
            pages.forEach(function (r) {
                r.raw.forEach(function (m) {
                    if (!fresh && m && (String(m.username).toLowerCase() === key || (u.id && String(m.id) === u.id))) fresh = m;
                });
            });
        }
        if (!fresh) fresh = await this.frontByName(u.name);
        if (fresh) {
            fresh._at = Date.now();
            this.seen[key] = fresh;
        }
        return fresh || known || null;
    }

    async frontByName(name) {
        if (!name) return null;
        var res;
        try {
            res = await this.apiFirst("/api/front/v4/models/search/group/username?query=" + encodeURIComponent(name) + "&primaryTag=girls&limit=8", "/");
        } catch (e) {
            return null;
        }
        var models = (res.data && res.data.models) || [];
        var key = String(name).toLowerCase();
        for (var i = 0; i < models.length; i++) {
            if (models[i] && String(models[i].username).toLowerCase() === key) return this.withStream(models[i]);
        }
        return null;
    }

    siteHosts() {
        var all = [BASE, "https://ita.stripchat.com"];
        var first = this._site;
        if (first && all.indexOf(first) !== -1 && first !== BASE) {
            return [BASE, first];
        }
        return all;
    }

    preloadedState(body) {
        this._stateError = "";
        var re = /__PRELOADED_STATE__["']?\]?\s*=(?!=)\s*/g, m, start = -1;
        while ((m = re.exec(body)) !== null) {
            var after = body.slice(re.lastIndex, re.lastIndex + 12);
            if (after.charAt(0) === "{") { start = re.lastIndex; break; }
            var jp = after.match(/^JSON\.parse\(\s*(["'])/);
            if (jp) {
                var q = jp[1], k = re.lastIndex + jp[0].length, str = "";
                while (k < body.length && body.charAt(k) !== q) {
                    if (body.charAt(k) === "\\") { str += body.substr(k, 2); k += 2; } else { str += body.charAt(k); k++; }
                }
                try { return JSON.parse(JSON.parse('"' + str.replace(/\\'/g, "'").replace(/^"|([^\\])"/g, '$1\\"') + '"')); } catch (e) {
                    this._stateError = "JSON.parse 상태를 읽을 수 없음";
                    return null;
                }
            }
        }
        if (start === -1) {
            this._stateError = "페이지에 상태 값이 없음";
            return null;
        }
        var depth = 0, inStr = false, esc = false;
        for (var j = start; j < body.length; j++) {
            var ch = body.charAt(j);
            if (inStr) {
                if (esc) esc = false;
                else if (ch === "\\") esc = true;
                else if (ch === '"') inStr = false;
            } else if (ch === '"') inStr = true;
            else if (ch === "{") depth++;
            else if (ch === "}" && --depth === 0) {
                var raw = body.slice(start, j + 1);
                try { return JSON.parse(raw); } catch (e) {}
                try {
                    return JSON.parse(this.jsToJson(raw));
                } catch (e2) {
                    this._stateError = "상태를 읽을 수 없음 (" + String(e2.message || e2).slice(0, 40) + ")";
                    return null;
                }
            }
        }
        return null;
    }

    jsToJson(raw) {
        var out = "", i = 0, n = raw.length;
        while (i < n) {
            var ch = raw.charAt(i);
            if (ch === '"' || ch === "'") {
                var q = ch, j = i + 1, str = "";
                while (j < n && raw.charAt(j) !== q) {
                    if (raw.charAt(j) === "\\") { str += raw.substr(j, 2); j += 2; continue; }
                    str += raw.charAt(j) === '"' ? '\\"' : raw.charAt(j);
                    j++;
                }
                if (q === "'") str = str.replace(/\\'/g, "'");
                out += '"' + str + '"';
                i = j + 1;
                continue;
            }
            var word = raw.slice(i).match(/^[A-Za-z_$][\w$]*/);
            if (word) {
                var w = word[0], rest = raw.slice(i + w.length).match(/^\s*:/);
                if (rest && /[{,]\s*$/.test(out)) out += '"' + w + '"';
                else if (w === "undefined") out += "null";
                else if (w === "void" && /^\s+0/.test(raw.slice(i + 4))) { out += "null"; i = i + 4 + raw.slice(i + 4).match(/^\s+0/)[0].length; continue; }
                else out += w;
                i += w.length;
                continue;
            }
            if (ch === "!" && (raw.charAt(i + 1) === "0" || raw.charAt(i + 1) === "1")) {
                out += raw.charAt(i + 1) === "0" ? "true" : "false";
                i += 2;
                continue;
            }
            out += ch;
            i++;
        }
        return out;
    }

    userInfo(d) {
        var u = d.user;
        var keys = Object.keys(d).slice(0, 10).join(",");
        if (!u || typeof u !== "object") return "키: " + keys;
        var me = u.user || u.me || u.current || u;
        var info = function (o) {
            return "id=" + (o && o.id !== undefined ? (o.id ? "예" : String(o.id)) : "아니요") + " username=" + (o && o.username ? "예" : "아니요") + " isGuest=" + (o ? String(o.isGuest) : "-") + (o && o.isLogged !== undefined ? " isLogged=" + o.isLogged : "");
        };
        return "user{" + Object.keys(u).slice(0, 12).join(",") + "} " + info(me) + " — 키: " + keys;
    }

    loggedUser(data) {
        var me = data && data.user && (data.user.user || data.user.me || data.user);
        return me && (me.id || me.username) && me.isGuest !== true ? me : null;
    }

    stateModels(data, me) {
        var best = [];
        var walk = function (x, depth) {
            if (!x || typeof x !== "object" || depth > 8) return;
            if (Array.isArray(x)) {
                var models = x.filter(function (o) { return o && typeof o === "object" && o.username && o.id && (!me || o.username !== me.username); });
                if (models.length > best.length && models.length >= x.length / 2) best = models;
                x.forEach(function (o) { walk(o, depth + 1); });
                return;
            }
            Object.keys(x).forEach(function (k) { walk(x[k], depth + 1); });
        };
        walk(data, 0);
        return best;
    }

    htmlModels(body) {
        var text = body.replace(/\\"/g, '"').replace(/\\u002[fF]/g, "/");
        var out = [], seen = {};
        var re = /["']?\busername["']?\s*:\s*["']([A-Za-z0-9_-]+)["']/g, m;
        while ((m = re.exec(text)) !== null) {
            var before = text.slice(Math.max(0, m.index - 1500), m.index);
            var ids = before.match(/["']?\bid["']?\s*:\s*\d+/g);
            var after = text.slice(m.index, m.index + 1500);
            var id = ids ? ids[ids.length - 1].match(/(\d+)$/)[1] : (after.match(/["']?\bid["']?\s*:\s*(\d+)/) || [])[1];
            if (!id || seen[m[1].toLowerCase()]) continue;
            seen[m[1].toLowerCase()] = true;
            out.push({ id: id, username: m[1], status: (after.match(/["']?\bstatus["']?\s*:\s*["'](\w+)["']/) || [])[1] });
        }
        if (out.length) return out;
        var cards = /<a\b[^>]*>/g, a;
        while ((a = cards.exec(body)) !== null) {
            if (!/class="[^"]*model[^"]*"/i.test(a[0])) continue;
            var name = (a[0].match(/href="(?:https?:\/\/[^"\/]+)?\/([A-Za-z0-9_-]{2,})"/) || [])[1];
            if (!name || seen[name.toLowerCase()] || /^(favorites|girls|couples|men|trans|login|signup|tags)$/i.test(name)) continue;
            seen[name.toLowerCase()] = true;
            out.push({ id: "", username: name });
        }
        return out;
    }

    pageHints(body) {
        var title = (body.match(/<title>([^<]{0,40})/i) || ["", "제목 없음"])[1];
        var apis = {};
        (body.match(/\/api\/front\/[A-Za-z0-9_\/{}-]+/g) || []).forEach(function (x) { apis[x] = 1; });
        var globals = {};
        (body.match(/window\.__?[A-Za-z_]+__?\s*=/g) || []).forEach(function (x) { globals[x.replace(/\s*=$/, "")] = 1; });
        var bits = [];
        var as = /__PRELOADED_STATE__["']?\]?\s*=(?!=)/.exec(body);
        if (as) bits.push("값 «" + body.slice(as.index + as[0].length, as.index + as[0].length + 70).replace(/\s+/g, " ") + "»");
        else bits.push("이름 «" + (body.match(/window\.__[A-Z_]+__/g) || []).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 4).join(" ") + "»");
        var um, ure = /username["']?\s*:\s*["']/g, k = 0;
        while ((um = ure.exec(body)) !== null && k < 2) {
            bits.push("«" + body.slice(Math.max(0, um.index - 15), um.index + 30).replace(/\s+/g, " ") + "»");
            k++;
        }
        return (this._stateError ? this._stateError + ", " : "") + bits.join(" ") + " — " + title + ", " + Math.round(body.length / 1024) + "KB, username×" + (body.match(/username/g) || []).length +
            ", model-list×" + (body.match(/model-list/g) || []).length +
            (Object.keys(globals).length ? ", " + Object.keys(globals).slice(0, 4).join(" ") : "") +
            (Object.keys(apis).length ? ", " + Object.keys(apis).slice(0, 4).join(" ") : "");
    }

    viewerFrom(data) {
        var client = data && data.configV3 && data.configV3.initialClient;
        var user = client && client.user;
        if (!user || typeof user !== "object") return null;
        var id = user.id || (user.user && user.user.id);
        if (!id) return null;
        return { id: String(id), username: user.username || (user.user && user.user.username) || "" };
    }

    jwtFrom(data) {
        var client = data && data.configV3 && data.configV3.initialClient;
        var token = client && client.jwtToken;
        return typeof token === "string" ? token : "";
    }

    apiHeaders(origin, token, session) {
        var headers = {
            "Referer": origin + "/favorites",
            "Origin": origin,
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
            "User-Agent": UA,
        };
        if (token) headers.Authorization = token;
        if (session && session.origin === origin) {
            if (session.cookie) headers.Cookie = session.cookie;
            if (session.user && session.csrf) {
                headers["X-Session-CSRF"] = session.csrf;
                headers["X-Session-Verify"] = "1";
            }
            if (!token && session.jwt) headers.Authorization = session.jwt;
        }
        return headers;
    }

    async apiJson(url, headers) {
        var res = await this.client.get(url, headers);
        var body = String(res.body || "");
        var data = null;
        try { data = JSON.parse(body); } catch (e) {}
        return { status: res.statusCode, data: data, body: body };
    }

    async favoriteModels(origin, viewer, token, page, includeOffline, session) {
        var headers = this.apiHeaders(origin, token, session);
        var offset = (page - 1) * PER_PAGE;
        var q = "offset=" + offset + "&sortBy=bestMatch&limit=60&mlfv=false";
        var listed = await this.apiJson(origin + "/api/front/models/favorites?" + q, headers);
        if (listed.status === 401 || listed.status === 403) return { auth: false, models: [], offline: [], more: false };
        var models = (listed.data && listed.data.models) || [];
        var total = (listed.data && (listed.data.totalCount || listed.data.filteredCount)) || models.length;
        var offline = [];
        if (includeOffline) {
            var off = await this.apiJson(origin + "/api/front/models/favorites/offline?" + q, headers);
            offline = (off.data && off.data.models) || [];
        }
        var auth = !!(viewer && viewer.id) || !!token;
        if (!models.length && viewer && viewer.id) {
            var idsRes = await this.apiJson(origin + "/api/front/users/" + encodeURIComponent(viewer.id) + "/favorites", headers);
            if (idsRes.status === 401 || idsRes.status === 403) return { auth: false, models: [], more: false };
            var ids = [];
            var bag = idsRes.data || {};
            var rawIds = bag.modelIds || bag.favoriteIds || bag.ids || [];
            if (Array.isArray(rawIds)) {
                rawIds.forEach(function (x) {
                    var id = x && typeof x === "object" ? (x.id || x.modelId) : x;
                    if (id) ids.push(String(id));
                });
            }
            var slice = ids.slice(offset, offset + PER_PAGE);
            if (slice.length) {
                var q2 = slice.map(function (id) { return "favoriteIds[]=" + encodeURIComponent(id); }).join("&");
                var batch = await this.apiJson(origin + "/api/front/models/favorites?" + q2, headers);
                models = (batch.data && batch.data.models) || [];
                if (!models.length) {
                    var self = this;
                    var oneByOne = await Promise.all(slice.map(function (id) {
                        return self.apiJson(origin + "/api/front/models/" + encodeURIComponent(id), headers).catch(function () { return { data: null }; });
                    }));
                    oneByOne.forEach(function (r) {
                        if (r.data && r.data.username && r.data.id) models.push(r.data);
                    });
                }
                total = ids.length;
            }
        }
        return { auth: auth, models: models, offline: offline, more: total > offset + 60 };
    }

    cookieNames(res) {
        var headers = (res && res.request && res.request.headers) || {};
        var raw = "";
        Object.keys(headers).forEach(function (k) {
            if (String(k).toLowerCase() === "cookie") raw = String(headers[k] || "");
        });
        var names = [];
        raw.split(";").forEach(function (part) {
            var name = part.split("=")[0].trim();
            if (name && names.indexOf(name) === -1) names.push(name);
        });
        return names;
    }

    cookieSummary(names) {
        var other = names.filter(function (n) { return n.indexOf("ABTest_") !== 0; });
        var session = this.sessionCookie(names);
        var ab = names.length - other.length;
        var rest = other.filter(function (n) { return session.indexOf(n) === -1; });
        var shown = session.slice(0, 6).concat(rest.slice(0, 8));
        if (ab) shown.push("ABTest×" + ab);
        if (rest.length > 8) shown.push("+" + (rest.length - 8));
        var sess = session.length ? "세션=" + session.join("+") : "세션=없음";
        return names.length + " (" + sess + (shown.length ? ", " + shown.join(", ") : "") + ")";
    }

    sessionCookie(names) {
        var hits = [];
        (names || []).forEach(function (n) {
            if (n.indexOf("ABTest_") === 0) return;
            if (/session|sid$|auth|jwt/i.test(n) && hits.indexOf(n) === -1) hits.push(n);
        });
        return hits;
    }

    cookieHeader(res) {
        var headers = (res && res.request && res.request.headers) || {};
        var raw = "";
        Object.keys(headers).forEach(function (k) {
            if (String(k).toLowerCase() === "cookie") raw = String(headers[k] || "");
        });
        return raw;
    }

    cookiePairs(raw) {
        var pairs = [];
        String(raw || "").split(";").forEach(function (part) {
            var t = part.trim();
            if (!t) return;
            var i = t.indexOf("=");
            if (i <= 0) return;
            pairs.push({ name: t.slice(0, i).trim(), value: t.slice(i + 1).trim() });
        });
        return pairs;
    }

    packCookies(raw, onlyAuth) {
        var pairs = this.cookiePairs(raw);
        var order = [];
        var map = {};
        var dup = 0;
        pairs.forEach(function (p) {
            if (Object.prototype.hasOwnProperty.call(map, p.name)) dup++;
            else order.push(p.name);
            if (p.value || !Object.prototype.hasOwnProperty.call(map, p.name)) map[p.name] = p.value;
            if (p.value) map[p.name] = p.value;
        });
        var names = order.filter(function (n) {
            if (!map[n]) return false;
            if (!onlyAuth) return true;
            return /session|remember|csrf|family|guest|locale|cf_|clearance|firstVisit|alreadyVisited|agreement/i.test(n);
        });
        var sessionNames = this.sessionCookie(order);
        return {
            header: names.map(function (n) { return n + "=" + map[n]; }).join("; "),
            names: order,
            dup: dup,
            sessionNames: sessionNames,
            sessionPresent: sessionNames.some(function (n) { return !!map[n]; }),
            sessionEmpty: sessionNames.length > 0 && sessionNames.every(function (n) { return !map[n]; }),
            hasCsrf: order.indexOf("__Secure-csrf_token") !== -1 || order.indexOf("csrf_token") !== -1,
            hasFamily: order.indexOf("__Secure-family_id") !== -1 || order.indexOf("family_id") !== -1,
        };
    }

    readClient(data) {
        var client = data && data.initial && data.initial.client;
        if (!client && data && data.configV3) client = data.configV3.initialClient;
        var user = client && client.user;
        var id = user && (user.id || user.userId || (user.user && user.user.id));
        var dynamic = data && (data.dynamic || data.initialDynamic);
        var jwt = "";
        if (dynamic && typeof dynamic.jwtToken === "string") jwt = dynamic.jwtToken;
        else if (client && typeof client.jwtToken === "string") jwt = client.jwtToken;
        return {
            user: id ? { id: String(id), username: user.username || (user.user && user.user.username) || "" } : null,
            csrf: client && typeof client.csrfToken === "string" ? client.csrfToken : "",
            jwt: jwt,
            hasFavorites: dynamic && typeof dynamic.hasFavorites === "boolean" ? dynamic.hasFavorites : null,
        };
    }

    async getJson(url, headers) {
        var res = await this.client.get(url, headers);
        var body = String(res.body || "");
        var data = null;
        try { data = JSON.parse(body); } catch (e) {}
        return { status: res.statusCode, data: data, body: body, res: res };
    }

    baseHeaders(origin) {
        return {
            "Referer": origin + "/",
            "Origin": origin,
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
            "User-Agent": UA,
        };
    }

    async probeOrigin(origin) {
        var headers = this.baseHeaders(origin);
        var res;
        try {
            res = await this.getJson(origin + "/api/front/v3/config/initial", headers);
        } catch (e) {
            return { origin: origin, failed: true, note: { host: origin.replace("https://", ""), status: "응답 없음", user: "null", jwt: "아니요", fav: "정보 없음", cookies: "0", mode: "앱", api: "" } };
        }
        var sent = this.cookieHeader(res.res);
        var packed = this.packCookies(sent, false);
        var info = this.readClient(res.data);
        var mode = "앱";
        var cookie = "";
        if (!info.user && (packed.dup || packed.sessionEmpty)) {
            var again = this.packCookies(sent, false);
            if (again.header) {
                try {
                    var res2 = await this.getJson(origin + "/api/front/v3/config/initial", Object.assign({}, headers, { "Cookie": again.header }));
                    var info2 = this.readClient(res2.data);
                    if (info2.user) { info = info2; mode = "중복정리"; cookie = again.header; res = res2; }
                } catch (e2) {}
            }
        }
        if (!info.user && packed.sessionNames.length) {
            var short = this.packCookies(sent, true);
            if (short.header && short.header !== sent) {
                try {
                    var res3 = await this.getJson(origin + "/api/front/v3/config/initial", Object.assign({}, headers, { "Cookie": short.header }));
                    var info3 = this.readClient(res3.data);
                    if (info3.user) { info = info3; mode = "핵심쿠키"; cookie = short.header; res = res3; }
                } catch (e3) {}
            }
        }
        var dynHeaders = this.baseHeaders(origin);
        if (cookie) dynHeaders.Cookie = cookie;
        var dyn;
        try { dyn = await this.getJson(origin + "/api/front/v3/config/dynamic", dynHeaders); } catch (e4) { dyn = { data: null }; }
        var extra = this.readClient(dyn.data);
        if (!info.jwt && extra.jwt) info.jwt = extra.jwt;
        if (extra.hasFavorites !== null) info.hasFavorites = extra.hasFavorites;
        var note = {
            host: origin.replace("https://", ""),
            status: String(res.status),
            bytes: String(res.body || "").length,
            user: info.user ? "예" : "null",
            jwt: info.jwt ? "예" : "아니요",
            fav: info.hasFavorites === true ? "예" : info.hasFavorites === false ? "아니요" : "정보 없음",
            cookies: packed.names.length + " (세션=" + (packed.sessionNames.length ? packed.sessionNames.slice(0, 4).join("+") : "없음")
                + (packed.sessionEmpty ? " 비어있음" : packed.sessionPresent ? " 있음" : "")
                + ", 중복=" + packed.dup
                + ", csrf=" + (packed.hasCsrf ? "예" : "아니요")
                + ", family=" + (packed.hasFamily ? "예" : "아니요") + ")",
            mode: mode,
            api: "",
        };
        if (res.status === 403 || res.status === 503 || /just a moment|attention required/i.test(String(res.body || "").slice(0, 4000))) {
            note.api = "Cloudflare";
        }
        return {
            origin: origin,
            user: info.user,
            csrf: info.csrf,
            jwt: info.jwt,
            cookie: cookie,
            hasFavorites: info.hasFavorites,
            mode: mode,
            sessionPresent: packed.sessionPresent,
            sessionEmpty: packed.sessionEmpty,
            note: note,
        };
    }

    async ensureSession() {
        if (this._session) return this._session;
        var hosts = ["https://ita.stripchat.com", BASE];
        var notes = [];
        var best = null;
        for (var i = 0; i < hosts.length; i++) {
            var probe = await this.probeOrigin(hosts[i]);
            notes.push(probe.note);
            if (!best) best = probe;
            if (probe.user) { best = probe; break; }
        }
        best.notes = notes;
        best._at = Date.now();
        if (best.user) this._session = best;
        else if (!this._session || !this._session.user) this._session = best;
        return best;
    }

    sessionHeaders(origin, session, referer) {
        var headers = this.baseHeaders(origin);
        if (referer) headers.Referer = referer;
        if (session && session.origin === origin) {
            if (session.cookie) headers.Cookie = session.cookie;
            if (session.user && session.csrf) {
                headers["X-Session-CSRF"] = session.csrf;
                headers["X-Session-Verify"] = "1";
            }
            if (session.user && session.jwt) headers.Authorization = session.jwt;
        }
        return headers;
    }

    async favorites(page, includeOffline) {
        if (this._session && !this._session.user) this._session = null;
        var session = await this.ensureSession();
        var hosts = [];
        if (session && session.origin) hosts.push(session.origin);
        ["https://ita.stripchat.com", BASE].forEach(function (host) {
            if (hosts.indexOf(host) === -1) hosts.push(host);
        });
        var notes = (session && session.notes) ? session.notes.slice() : [];
        var found = null;
        var authed = false;
        for (var h = 0; h < hosts.length && !found; h++) {
            var origin = hosts[h];
            var note = null;
            for (var n = 0; n < notes.length; n++) if (notes[n].host === origin.replace("https://", "")) note = notes[n];
            if (!note) note = { host: origin.replace("https://", ""), status: "?", user: "null", jwt: "아니요", fav: "정보 없음", cookies: "0", mode: "앱", api: "" };
            if (note.api === "Cloudflare") continue;
            var viewer = session && session.origin === origin ? session.user : null;
            var token = session && session.origin === origin ? session.jwt : "";
            if (!viewer && session && session.origin !== origin) {
                var other = await this.probeOrigin(origin);
                viewer = other.user;
                token = other.jwt;
                if (other.user) session = other;
                note = other.note;
            }
            var got;
            try {
                got = await this.favoriteModels(origin, viewer, token, page, includeOffline, session && session.origin === origin ? session : null);
            } catch (e) {
                note.api = "API 응답 없음";
                continue;
            }
            note.api = (viewer || (got && got.auth)) ? "로그인" : "게스트";
            note.user = viewer ? "예" : "null";
            if (got.models.length || (includeOffline && got.offline && got.offline.length)) found = { origin: origin, models: got.models, offline: got.offline || [], more: got.more };
            else if (viewer || got.auth) authed = true;
        }
        if (!found) {
            var lines = notes.map(function (n) {
                return n.host + " HTTP " + n.status + ", " + (n.bytes ? Math.round(n.bytes / 1024) + "KB, " : "") + "user=" + n.user + ", jwt=" + n.jwt + ", 즐겨찾기=" + (n.fav || "정보 없음") + ", 쿠키 " + n.cookies + ", 모드=" + (n.mode || "앱") + (n.api ? ", " + n.api : "");
            });
            var anySession = session && (session.sessionPresent || session.sessionEmpty);
            var cf = notes.length && notes.every(function (n) { return n.api === "Cloudflare" || n.status === "응답 없음"; });
            if (authed) throw new Error("Stripchat 즐겨찾기 " + VERSION + ": 계정은 인식되었지만 목록이 비어 있습니다. " + lines.join(" | "));
            if (cf) throw new Error("Stripchat " + VERSION + "에서 보안 확인(Cloudflare)을 요구합니다. 웹뷰를 눌러 페이지가 열릴 때까지 기다린 뒤 다시 시도를 눌러주세요. " + lines.join(" | "));
            var limit = !anySession
                ? " 웹뷰에서 가져온 쿠키 중 세션 쿠키가 없습니다."
                : session.sessionEmpty
                    ? " 가져온 세션 쿠키가 비어 있어 이전 값이 로그인 값을 덮어썼습니다. Mangayomi가 도메인 구분 없이 이름=값 형태로만 쿠키를 저장하는 한계 때문입니다."
                    : " 세션 쿠키는 있으나 ita 및 stripchat.com의 /api/front/v3/config/initial이 여전히 게스트로 응답합니다. 사이트가 웹뷰 localStorage에도 세션을 보관하는데 Mangayomi 확장 요청에는 함께 전송되지 않습니다.";
            throw new Error("Stripchat 즐겨찾기 " + VERSION + ". " + lines.join(" | ") + "." + limit);
        }
        this._site = found.origin;
        this._session = session && session.origin === found.origin ? session : this._session;
        var gotModels = found.models || [];
        var offlineModels = includeOffline ? (found.offline || []) : [];
        var more = found.more;
        var self = this;
        var seenIds = {};
        var list = [];
        gotModels.forEach(function (o) {
            if (!o || !o.username || seenIds[String(o.username).toLowerCase()]) return;
            seenIds[String(o.username).toLowerCase()] = true;
            var known = self.seen[String(o.username).toLowerCase()];
            var c = known ? self.card(known) : { name: o.username, imageUrl: self.thumb(o), link: "/" + o.username + (o.id ? "#id=" + o.id : "") };
            if (!known) self.seen[String(o.username).toLowerCase()] = Object.assign({ _at: 0 }, o);
            c.name = "● " + String(c.name).replace(/^● /, "");
            list.push(c);
        });
        if (includeOffline) {
            offlineModels.forEach(function (o) {
                if (!o || !o.username || seenIds[String(o.username).toLowerCase()]) return;
                seenIds[String(o.username).toLowerCase()] = true;
                var known = self.seen[String(o.username).toLowerCase()];
                var c = known ? self.card(known) : { name: o.username, imageUrl: self.thumb(o), link: "/" + o.username + (o.id ? "#id=" + o.id : "") };
                if (!known) self.seen[String(o.username).toLowerCase()] = Object.assign({ _at: 0 }, o);
                c.name = String(c.name).replace(/^● /, "");
                var label = STATUS_TEXT[o.status] || "";
                if (label) c.name = c.name + " · " + label;
                list.push(c);
            });
        }
        if (!list.length) {
            if (page > 1) return { list: [], hasNextPage: false };
            throw new Error("현재 라이브 중인 즐겨찾기 모델이 없습니다. «내 즐겨찾기(오프라인 포함)»를 선택해 보세요.");
        }
        return this.withDiag({ list: list, hasNextPage: !!more }, page);
    }

    async enrichFavoriteStatus(models) {
        var pending = {};
        models.forEach(function (m) {
            if (!m || m.status) return;
            if (m.username) pending[String(m.username).toLowerCase()] = m;
            if (m.id) pending["#" + m.id] = m;
        });
        if (!Object.keys(pending).length) return;
        for (var offset = 0; offset <= 120; offset += 60) {
            var res;
            try {
                res = await this.apiFirst("/api/front/models?limit=60&offset=" + offset + "&primaryTag=girls", "/");
            } catch (e) {
                break;
            }
            var list = (res.data && res.data.models) || [];
            if (!list.length) break;
            list.forEach(function (m) {
                var hit = pending["#" + m.id] || pending[String(m.username || "").toLowerCase()];
                if (!hit || hit.status) return;
                if (m.status) hit.status = m.status;
                if (hit.isLive == null) hit.isLive = m.isLive;
                if (hit.isOnline == null) hit.isOnline = m.isOnline;
                if (!hit.hlsPlaylist && m.hlsPlaylist) hit.hlsPlaylist = m.hlsPlaylist;
            });
        }
    }

    async streamById(id) {
        var tries = [
            "https://edge-hls.saawsedge.com/hls/" + id + "/master/" + id + "_auto.m3u8",
            "https://edge-hls.saawsedge.com/hls/" + id + "/master/" + id + "_480p.m3u8",
            "https://edge-hls.doppiocdn.com/hls/" + id + "/master/" + id + "_auto.m3u8",
        ];
        for (var i = 0; i < tries.length; i++) {
            try {
                var res = await this.client.get(tries[i], { "Referer": BASE + "/", "Origin": BASE, "User-Agent": UA });
                if (res.statusCode < 400 && String(res.body || "").indexOf("#EXTM3U") !== -1) return tries[i];
            } catch (e) {}
        }
        return "";
    }

    async getDetail(url) {
        var u = this.user(url);
        if (!u.name) {
            if (String(url || "").indexOf("#ospite") !== -1) {
                throw new Error("Stripchat " + VERSION + ": 사이트가 로그인 상태를 인식하지 못했습니다. 로그인이 요청에 전달되기 전까지는 인기순, 추천, 즐겨찾기가 게스트 기준으로 표시됩니다.");
            }
            throw new Error("인식할 수 없는 Stripchat 링크입니다.");
        }
        var m = await this.model(u);
        var status = m ? String(m.status || "off") : "off";
        var live = !!(m && status === "public" && m.stream && m.stream.url);
        var statusText = STATUS_TEXT[status] || (m ? "공개 방송 중 아님" : "오프라인(또는 상위 라이브 목록에 없음)");
        var lines = [statusText];
        if (m && m.viewersCount) lines.push("시청자 " + m.viewersCount + "명");
        if (m && m.languages && m.languages.length) lines.push("언어: " + m.languages.join(", "));
        return {
            name: u.name,
            imageUrl: m ? this.thumb(m) : undefined,
            link: "/" + u.name + (m && m.id ? "#id=" + m.id : ""),
            description: lines.join("\n\n"),
            genre: ["라이브"],
            status: live ? 0 : 5,
            chapters: [{ name: live ? "▶ 라이브 방송" : "라이브 방송 (" + statusText.toLowerCase() + ")", url: "/" + u.name + (m && m.id ? "#id=" + m.id : "") }],
        };
    }

    async getVideoList(url) {
        var u = this.user(url);
        var m = await this.model(u);
        if ((!m || !m.stream) && (u.id || (m && m.id))) {
            var hid = u.id || m.id;
            var earlyHeaders = this.playerHeaders(u.name);
            var earlyNote = "";
            try {
                var early = await this.publicVideos(hid, u.name, earlyHeaders, m && m.gender);
                earlyNote = early.note;
                if (early.videos.length) return early.videos;
            } catch (e) {}
            if (this._adDiag) throw new Error("재생목록 진단(1.3.48) - 아래 내용을 그대로 알려주세요:\n\n" + this._adDiag);
            var direct = await this.streamById(hid);
            if (direct) return [{ url: direct, originalUrl: direct, quality: this.withNote("라이브", earlyNote), headers: earlyHeaders }];
        }
        if (!m || m.status !== "public" || !m.stream) {
            var st = m ? (STATUS_TEXT[m.status] || "공개 방송 중이 아님") : "오프라인";
            throw new Error(u.name + ": " + st.toLowerCase() + ". 나중에 다시 시도하거나 다른 방을 선택해 주세요.");
        }
        var headers = this.playerHeaders(u.name);
        var id = (m && m.id) || u.id;
        var out = [];
        var note = "";
        if (id) {
            try {
                var offered = await this.publicVideos(id, u.name, headers, m && m.gender);
                out = offered.videos;
                note = offered.note;
            } catch (e) {
                out = [];
                note = "방 프리셋 정보를 읽지 못함";
            }
            if (this._adDiag) throw new Error("재생목록 진단(1.3.48) - 아래 내용을 그대로 알려주세요:\n\n" + this._adDiag);
        }
        if (!out.length) {
            var urls = m.stream.urls || {};
            var seen = {};
            var add = function (u2, label) {
                if (!u2 || seen[u2]) return;
                seen[u2] = true;
                out.push({ url: u2, originalUrl: u2, quality: label, headers: headers });
            };
            var keys = Object.keys(urls).filter(function (k) { return k !== "original"; }).sort(function (a, b) {
                return (parseInt(b, 10) || 0) - (parseInt(a, 10) || 0);
            });
            var origLabel = "원본";
            Object.keys(urls).forEach(function (k) {
                if (k !== "original" && urls[k] === urls.original) origLabel = "원본 · " + k;
            });
            add(urls.original, origLabel);
            keys.forEach(function (k) { add(urls[k], k); });
            add(m.stream.url, "라이브");
            if (out.length) out[0].quality = this.withNote(out[0].quality, note);
        }
        if (!out.length) throw new Error(u.name + " 님의 라이브 영상을 찾지 못했습니다. 웹뷰에서 확인해 보세요.");
        return out;
    }

    withNote(label, note) {
        if (!note) return label;
        return label + " (" + note + ")";
    }

    cleanPresets(list) {
        var names = [];
        var add = function (value) {
            if (typeof value === "string") {
                var matches = value.match(/\b\d{3,4}p\d{0,3}\b/g) || [];
                matches.forEach(function (name) {
                    if (names.indexOf(name) === -1) names.push(name);
                });
                return;
            }
            if (value && typeof value === "object") {
                ["name", "label", "value", "quality", "preset", "resolution", "title"].forEach(function (key) {
                    if (value[key] != null) add(value[key]);
                });
            }
        };
        (list || []).forEach(add);
        names.sort(function (a, b) {
            var pa = a.match(/^(\d+)p(\d+)?$/), pb = b.match(/^(\d+)p(\d+)?$/);
            var ra = (parseInt(pa[1], 10) * 1000) + (pa[2] ? parseInt(pa[2], 10) : 0);
            var rb = (parseInt(pb[1], 10) * 1000) + (pb[2] ? parseInt(pb[2], 10) : 0);
            return rb - ra;
        });
        return names;
    }

    async presetInfo(name, gender) {
        var want = String(name || "").toLowerCase();
        var tag = gender === "male" ? "men" : (gender === "maleFemale" || gender === "females") ? "couples" : gender === "tranny" ? "trans" : "girls";
        var tags = tag === "girls" ? ["girls"] : [tag, "girls"];
        for (var t = 0; t < tags.length; t++) {
            var pages = await Promise.all([0, 60, 120].map(function (offset) {
                return this.apiFirst("/api/front/models?limit=60&offset=" + offset + "&primaryTag=" + tags[t], "/").catch(function () { return { data: null }; });
            }, this));
            for (var p = 0; p < pages.length; p++) {
                var models = (pages[p].data && pages[p].data.models) || [];
                for (var i = 0; i < models.length; i++) {
                    if (!models[i] || String(models[i].username).toLowerCase() !== want) continue;
                    var presets = models[i].presets || (models[i].broadcastSettings && models[i].broadcastSettings.presets) || [];
                    var cleaned = this.cleanPresets(presets);
                    if (cleaned.length) return { presets: cleaned, hls: models[i].hlsPlaylist || "", source: "api" };
                    // API 모델은 찾았지만 프리셋 배열이 비어 있으면 페이지 데이터도 확인한다.
                }
            }
        }
        var page;
        try {
            page = await this.client.get(BASE + "/" + encodeURIComponent(name), {
                "Referer": BASE + "/",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
                "User-Agent": UA,
            });
            if (!page || page.statusCode >= 400) {
                page = await this.client.get("https://ita.stripchat.com/" + encodeURIComponent(name), {
                    "Referer": "https://ita.stripchat.com/",
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                    "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
                    "User-Agent": UA,
                });
            }
        } catch (e) {
            return { presets: [], hls: "", source: "" };
        }
        var text = String((page && page.body) || "").replace(/\\u0022/g, '"').replace(/\\\//g, "/");
        if (!page || page.statusCode >= 400 || text.indexOf("broadcastSettings") === -1) return { presets: [], hls: "", source: "" };
        var found = text.match(/"broadcastSettings"\s*:\s*\{[\s\S]{0,5000}?"presets"\s*:\s*\[([^\]]*)\]/);
        if (!found) found = text.match(/"presets"\s*:\s*\[([^\]]*)\]/);
        var names = [];
        if (found) {
            var re = /"(\d{3,4}p\d{0,3})"/g, mm;
            while ((mm = re.exec(found[1])) !== null) {
                if (names.indexOf(mm[1]) === -1) names.push(mm[1]);
            }
        }
        var hls = (text.match(/https:\/\/edge-hls\.[^"'\s]+\/master\/\d+_\d+p\d*\.m3u8/) || [""])[0];
        return { presets: this.cleanPresets(names), hls: hls, source: names.length ? "page" : "" };
    }

    async publicVideos(id, name, headers, gender) {
        this._adDiag = "";
        // 실제 방송 API에서 streamName과 HLS 서버를 가져온다.
        // 모델 ID를 스트림 ID로 오인해 만든 URL은 사용하지 않는다.
        // Stripchat에서 username 기반 cam API가 변경되어 모델 ID 기반 endpoint를 사용한다.
        // id는 모델 목록/프로필 조회에서 전달되는 실제 model ID다.
        // cam API: username 기반과 모델 ID 기반 엔드포인트를 모두 시도한다.
        var cam = null;
        var camDiag = [];
        var camAny = null;
        var camPaths = [
            "/api/front/v2/models/username/" + encodeURIComponent(name) + "/cam",
            "/api/front/v2/models/" + encodeURIComponent(String(id)) + "/cam",
        ];
        for (var cp = 0; cp < camPaths.length && !cam; cp++) {
            try {
                var camRes = await this.apiFirst(camPaths[cp], "/" + encodeURIComponent(name));
                if (camRes && camRes.data && camRes.data.cam && !camAny) camAny = camRes.data.cam;
                if (camRes && camRes.data && camRes.data.cam && camRes.data.cam.streamName) cam = camRes.data.cam;
                else {
                    var tag = "cam" + (cp + 1) + " ";
                    camDiag.push(tag + "HTTP " + (camRes ? camRes.status : "?"));
                    if (camRes && camRes.data) {
                        camDiag.push(tag + "키 " + Object.keys(camRes.data).slice(0, 5).join(","));
                        if (camRes.data.cam) this.briefChunks(camRes.data.cam, tag + "cam ").forEach(function (t) { camDiag.push(t); });
                    } else if (camRes) {
                        camDiag.push(tag + String(camRes.body || "").replace(/\s+/g, " ").slice(0, 32));
                    }
                }
            } catch (e) {
                camDiag.push("cam" + (cp + 1) + " 예외");
            }
        }
        // cam API가 모두 실패해도 streamName은 모델 ID와 같은 경우가 대부분이므로 ID로 대체한다.
        var streamName = (cam && cam.streamName) || String(id);
        var cc = cam || camAny;
        var viewServers = cc && cc.viewServers;
        var server = viewServers && (viewServers["flashphoner-hls"] || viewServers.hls);

        // 마스터 재생목록 후보를 순서대로 시도하고 화질별 variant를 병합한다.
        // (_auto 마스터에는 720p60 이상의 상위 화질이 함께 들어 있는 경우가 많다.)
        var sn = streamName;
        var candidates = [
            "https://edge-hls.doppiocdn.com/hls/" + sn + "/master/" + sn + "_auto.m3u8",
            "https://edge-hls.doppiocdn.com/hls/" + sn + "/master/" + sn + "_auto.m3u8?playlistType=standard",
            "https://edge-hls.doppiocdn.com/hls/" + sn + "/master/" + sn + "_auto.m3u8?playlistType=lowLatency",
            "https://edge-hls.saawsedge.com/hls/" + sn + "/master/" + sn + "_auto.m3u8",
        ];
        if (server) {
            candidates.push("https://b-" + server + ".doppiocdn.com/hls/" + sn + "/master/" + sn + "_auto.m3u8");
            candidates.push("https://b-" + server + ".doppiocdn.com/hls/" + sn + "/master_" + sn + ".m3u8");
        }
        // 서버(후보)마다 마스터를 읽고, 광고/VOD가 아닌 화질만 골라 병합한다.
        // 일부 서버는 광고 클립(12초 VOD)을 화질 자리에 넣어 보내므로 서버별로 따로 검사한다.
        var merged = [];
        var okHosts = 0;
        var diags = [];
        var droppedAny = false;
        for (var c = 0; c < candidates.length; c++) {
            var res;
            try {
                res = await this.client.get(candidates[c], headers);
            } catch (e) {
                continue;
            }
            var body = String((res && res.body) || "");
            if (!body || body.indexOf("#EXTM3U") === -1) continue;
            var found = this.parseMaster(body, candidates[c], headers);
            if (!found.length) continue;
            okHosts++;
            var chk = await this.dropAdVariants(found, headers);
            if (!chk.list.length) {
                diags.push({ host: String(candidates[c]).replace(/^https:\/\//, ""), checks: chk.checks || [] });
                continue;
            }
            if (chk.note) droppedAny = true;
            chk.list.forEach(function (v) {
                if (!merged.some(function (x) { return x.quality === v.quality; })) merged.push(v);
            });
            if (this.bestHeight(merged) >= 1080) break;
        }
        var self = this;
        merged.sort(function (a, b) { return self.qScore(b.quality) - self.qScore(a.quality); });
        if (!merged.length) {
            if (diags.length) {
                // 진단: 서버별 판정과 재생목록 첫 줄을 화질 목록 항목으로 보여준다(재생 주소는 껍데기).
                var firstUrl = diags[0].checks.length ? diags[0].checks[0].v.url : candidates[0];
                var rows = ["진단 전 화질 광고/VOD 판정 (" + diags.length + "/" + okHosts + "곳)"];
                diags.slice(0, 3).forEach(function (d, di) {
                    var h = d.host.replace(/\/hls\/.*?(\/master|$)/, "$1").replace(/_auto\.m3u8/, "");
                    rows.push("H" + (di + 1) + " " + h.slice(0, 31));
                    d.checks.slice(0, 5).forEach(function (ck) { rows.push(("H" + (di + 1) + " " + ck.v.quality + " " + ck.info).slice(0, 36)); });
                });
                var hd = diags[0].checks[0] && diags[0].checks[0].head || [];
                hd.slice(0, 10).forEach(function (l) { rows.push(("> " + l.replace(/https?:\/\//, "")).slice(0, 36)); });
                var vids = rows.map(function (t, ri) {
                    var du = firstUrl + (firstUrl.indexOf("#") === -1 ? "#" : "&") + "d" + ri;
                    return { url: du, originalUrl: du, quality: t, headers: headers };
                });
                return { videos: vids, note: "" };
            }
            return { videos: [], note: "마스터 재생목록 " + candidates.length + "곳 모두 실패" };
        }
        var adNote = droppedAny ? "광고 화질 제외" : "";
        var best = this.bestHeight(merged);
        var note = best < 720 ? (cam ? "" : "cam API 실패, ID로 대체, ") + "마스터 " + okHosts + "/" + candidates.length + "곳 응답, 최대 " + best + "p" : "";
        if (adNote) note = note ? note + ", " + adNote : adNote;
        if (note) merged[0].quality = this.withNote(merged[0].quality, note);
        return { videos: merged, note: note };
    }

    // 진단용: 객체의 값을 «키=값» 형태로 짧게 나눠 요약한다.
    briefChunks(obj, prefix) {
        var parts = [];
        Object.keys(obj || {}).forEach(function (k) {
            var v = obj[k];
            if (v && typeof v === "object") parts.push(k + "{" + Object.keys(v).slice(0, 3).join(",") + "}");
            else parts.push(k + "=" + String(v).slice(0, 14));
        });
        var out = [];
        var cur = "";
        parts.forEach(function (p) {
            if ((cur ? cur + " " + p : p).length > 24) {
                if (cur) out.push(prefix + cur);
                cur = p;
            } else cur = cur ? cur + " " + p : p;
        });
        if (cur) out.push(prefix + cur);
        return out.slice(0, 8);
    }

    async dropAdVariants(list, headers) {
        var self = this;
        var checks = await Promise.all(list.map(function (v) {
            return self.client.get(v.url, headers).then(function (res) {
                var body = String((res && res.body) || "");
                if (body.indexOf("#EXTM3U") === -1) return { v: v, ad: false, info: "" };
                var segs = body.split(/\r?\n/).filter(function (l) { return l && l.charAt(0) !== "#"; });
                var end = body.indexOf("#EXT-X-ENDLIST") !== -1;
                var vod = /PLAYLIST-TYPE:\s*VOD/i.test(body);
                var cpa = /\/cpa\//i.test(v.url + "\n" + body);
                var dur = (body.match(/#EXTINF:([\d.]+)/) || [])[1] || "";
                var info = "seg" + segs.length + (end ? " END" : "") + (vod ? " VOD" : "") + (cpa ? " cpa" : "") + (dur ? " " + dur + "s" : "");
                var sample = body.split(/\r?\n/).slice(0, 9).join(" | ").slice(0, 420);
                var head = body.split(/\r?\n/).filter(function (l) { return l.trim(); }).slice(0, 12);
                return { v: v, ad: end || vod || cpa || segs.length <= 1, info: info, sample: sample, head: head };
            }).catch(function () { return { v: v, ad: false, info: "조회 실패", sample: "", head: [] }; });
        }));
        var keep = checks.filter(function (c) { return !c.ad; }).map(function (c) { return c.v; });
        var dropped = checks.filter(function (c) { return c.ad; });
        if (!keep.length) return { list: [], checks: checks, note: checks.map(function (c, i) { return c.v.quality + " [" + c.info + "]" + (i === 0 ? " " + c.sample : ""); }).join("\n") };
        return { list: keep, note: dropped.length ? dropped.map(function (c) { return c.v.quality + " 제외(" + c.info + ")"; }).join(", ") : "" };
    }

    // 진단용: 선택된 최상위 화질 재생목록의 구조를 요약한다(화질 이름 뒤에 표시).
    async playlistProbe(url, headers) {
        try {
            var res = await this.client.get(url, headers);
            var body = String((res && res.body) || "");
            if (body.indexOf("#EXTM3U") === -1) return "재생목록 HTTP " + (res && res.statusCode);
            var lines = body.split(/\r?\n/);
            var segs = lines.filter(function (l) { return l && l.charAt(0) !== "#"; });
            var media = segs.filter(function (l) { return /media\.mp4/i.test(l); }).length;
            var cnt = function (re) { return (body.match(re) || []).length; };
            var psch = (body.match(/#EXT-X-MOUFLON:PSCH:([^:\s]+)/) || [])[1] || "-";
            var durs = (body.match(/#EXTINF:([\d.]+)/g) || []).slice(0, 3).map(function (x) { return x.replace("#EXTINF:", ""); }).join("/");
            return "seg" + segs.length + " media.mp4=" + media + " URI=" + cnt(/#EXT-X-MOUFLON:URI/g) + " FILE=" + cnt(/#EXT-X-MOUFLON:FILE/g)
                + " ADV=" + cnt(/MOUFLON-ADVERT/gi) + " PSCH=" + psch + " VOD=" + (/PLAYLIST-TYPE:\s*VOD/i.test(body) ? 1 : 0)
                + " END=" + (body.indexOf("#EXT-X-ENDLIST") !== -1 ? 1 : 0) + " dur=" + durs;
        } catch (e) {
            return "재생목록 조회 실패";
        }
    }

    adPlaylist(body, url) {
        var text = String(body || "");
        var where = text + "\n" + String(url || "");
        if (/MOUFLON-ADVERT/i.test(where)) return true;
        if (/\/cpa\//i.test(where)) return true;
        if (/PLAYLIST-TYPE:\s*VOD/i.test(text)) return true;
        if (/#EXT-X-ENDLIST/i.test(text)) return true;
        return false;
    }

    async playable(url, headers) {
        try {
            var res = await this.client.get(url, headers);
            var body = String((res && res.body) || "");
            var finalUrl = (res && res.request && res.request.url) || url;
            if (body.indexOf("#EXT-X-STREAM-INF") !== -1) {
                var next = body.split(/\r?\n/).filter(function (l) { return l && l.charAt(0) !== "#"; })[0];
                if (!next) return false;
                url = /^https?:/i.test(next) ? next : url.replace(/[^\/]*$/, "") + next;
                res = await this.client.get(url, headers);
                body = String((res && res.body) || "");
                finalUrl = (res && res.request && res.request.url) || url;
            }
            if (this.adPlaylist(body, finalUrl) || this.adPlaylist(body, url)) return false;
            // MOUFLON FILE/URI는 Stripchat 재생목록의 확장 지시문이며
            // HLS 세그먼트가 아니다. 이를 포함했다는 이유만으로 방송을
            // 재생 불가 처리하면 다수의 정상 라이브가 목록에서 탈락한다.
            var segs = body.split(/\r?\n/).filter(function (l) { return l && l.charAt(0) !== "#"; });
            if (!segs.length || segs.some(function (l) { return /(^|\/)media\.mp4(\?|$)/.test(l); })) return false;
            var id = (String(url).match(/\/(\d{5,})/) || [])[1];
            if (id && !segs.some(function (l) { return l.indexOf(id) !== -1; })) return false;
            return true;
        } catch (e) {
            return false;
        }
    }

    getFilterList() {
        var options = function (pairs) {
            return pairs.map(function (p) { return { type_name: "SelectOption", name: p[1], value: p[0] }; });
        };
        return [
            {
                type_name: "HeaderFilter",
                name: "열 수 있는 라이브 방송만 표시합니다. 국가와 지원 카테고리는 함께 적용됩니다. 정렬에서 시청자 수 높은 순을 선택할 수 있습니다. «내 즐겨찾기»는 로그인이 필요합니다. 웹뷰를 눌러 Stripchat에 로그인하세요.",
            },
            { type_name: "SelectFilter", name: "성별", state: 0, values: options(GENDERS) },
            { type_name: "SelectFilter", name: "국가", state: 0, values: options(COUNTRIES) },
            { type_name: "SelectFilter", name: "카테고리", state: 0, values: options(CATEGORIES) },
            {
                type_name: "SelectFilter",
                name: "정렬",
                state: 0,
                values: options(SORTS),
            },
            {
                type_name: "SelectFilter",
                name: "표시",
                state: 0,
                values: options(SHOW_OPTIONS),
            },
            {
                type_name: "SelectFilter",
                name: "인기/최신 탭 저장",
                state: 0,
                values: options(TAB_SAVE_OPTIONS),
            },
        ];
    }

    getSourcePreferences() {
        return [
            {
                key: "cookie",
                editTextPreference: {
                    title: "Stripchat 쿠키 (고화질/로그인용)",
                    summary: "웹뷰 로그인이 전달되지 않을 때, 로그인된 브라우저의 Cookie 값을 붙여넣습니다. 비밀번호와 같은 민감 정보이니 다른 사람에게 공유하지 마세요.",
                    value: "",
                    dialogTitle: "Cookie 값",
                    dialogMessage: "PC 브라우저에서 stripchat.com에 로그인한 뒤, 개발자도구 > 네트워크 > stripchat.com 요청 > 요청 헤더의 Cookie 값을 통째로 붙여넣으세요.",
                    text: "",
                },
            },
            {
                key: "hd_only",
                switchPreferenceCompat: {
                    title: "720p 이상 방송만 표시",
                    summary: "켜면 방 프리셋에 720p 이상이 없는 방송을 목록에서 숨깁니다. 꺼두면 전체가 표시됩니다.",
                    value: false,
                },
            },
        ];
    }
}
```[cite: 1, 4]
