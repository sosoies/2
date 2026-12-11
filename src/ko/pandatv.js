const mangayomiSources = [
    {
        "name": "PandaTV",
        "lang": "ko",
        "baseUrl": "https://www.pandalive.co.kr",
        "apiUrl": "https://api.pandalive.co.kr",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=pandalive.co.kr",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.0.21",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/pandatv.js",
    },
];

// PandaTV(pandalive.co.kr) 라이브 방송. 실제 접속해 확인한 사이트 공개 API:
//   목록     POST /v1/live/index    orderBy, onlyNewBj, onlyRealTimeYN, globalSortYN, subtitleSortYN, limit, offset
//            (사이트 LIVE 페이지가 쓰는 주소. 실패하면 예전 주소 POST /v1/live로 다시 시도)
//   프로필   POST /v1/member/bj     userId = BJ 아이디(/play/… 주소에 쓰이는 값)
//   재생     POST /v1/live/play     action=watch 및 userId = 프로필의 숫자 idx
//   카테고리 GET /v1/config/app    categoryNew (사이트에서 사용하는 코드와 이름)
//   북마크   POST /v1/live/bookmark  limit, isLive, hideOnly, offset (로그인 필요. 북마크한 BJ 목록)
// 목록 API는 키워드나 카테고리로 필터링하지 않음: 카테고리는 각 방송 항목에 있고
// 검색은 해당 목록에서 수행함.
// 로그인 필요 시 웹뷰를 통해 사용자 직접 로그인 후 쿠키를 세션에 반영함.
// 19+, 팬방, 유료, 비밀번호 방 잠금 우회는 지원하지 않음.
const SITE = "https://www.pandalive.co.kr";
const API = "https://api.pandalive.co.kr";
const LOGIN_URL = "https://www.pandalive.co.kr/login";
const PER_PAGE = 24;
const BOOKMARK_PATH = "/v1/live/bookmark";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// 사이트가 categoryNew에 공개하는 카테고리. «전체»는 코드가 아님.
var CATEGORIES = [
    ["", "전체"],
    ["ind", "개인방송"],
    ["music", "음악"],
    ["game", "게임"],
    ["etc", "기타"],
    ["talk", "토크"],
    ["eat", "먹방"],
    ["adt", "성인"],
];

// 사이트 LIVE 페이지의 정렬 옵션과 동일한 파라미터.
// user = 시청순, hot = 인기순, new = 최신순,
// liveplus = LIVE+(onlyRealTimeYN), newbj = NEW BJ.
var SORTS = [
    ["user", "시청자 많은순"],
    ["hot", "사이트 추천순"],
    ["new", "최신순"],
    ["liveplus", "LIVE+ (지연 없음)"],
    ["newbj", "NEW BJ"],
];

var TAB_SAVE_OPTIONS = [
    ["0", "저장하지 않음"],
    ["1", "선택한 조건을 인기 탭에 저장"],
    ["2", "선택한 조건을 최신 탭에 저장"],
    ["3", "인기 탭 기본값 복원"],
    ["4", "최신 탭 기본값 복원"],
    ["5", "두 탭 모두 기본값 복원"],
];

function categoryName(code) {
    var key = String(code || "");
    if (key === "all" || key === "") return "전체";
    for (var i = 0; i < CATEGORIES.length; i++) {
        if (CATEGORIES[i][0] === key) return CATEGORIES[i][1];
    }
    return key || "기타";
}

function sortName(code) {
    var key = String(code || "");
    for (var i = 0; i < SORTS.length; i++) {
        if (SORTS[i][0] === key) return SORTS[i][1];
    }
    return key || "시청자 많은순";
}

function viewName(code) {
    return String(code || "") === "bookmark" ? "내 북마크" : "전체 방송";
}

function sortParams(sort) {
    if (sort === "liveplus") return { orderBy: "hot", onlyNewBj: "N", onlyRealTimeYN: "Y" };
    if (sort === "newbj") return { orderBy: "user", onlyNewBj: "Y", onlyRealTimeYN: "N" };
    if (sort === "hot") return { orderBy: "hot", onlyNewBj: "N", onlyRealTimeYN: "N" };
    if (sort === "new") return { orderBy: "new", onlyNewBj: "N", onlyRealTimeYN: "N" };
    return { orderBy: "user", onlyNewBj: "N", onlyRealTimeYN: "N" };
}

function formBody(fields) {
    var parts = [];
    var keys = Object.keys(fields || {});
    for (var i = 0; i < keys.length; i++) {
        var value = fields[keys[i]];
        if (value === undefined || value === null) continue;
        parts.push(encodeURIComponent(keys[i]) + "=" + encodeURIComponent(String(value)));
    }
    return parts.join("&");
}

function userFrom(text) {
    var s = String(text || "").trim();
    var m = s.match(/pandalive\.co\.kr\/(?:[a-z]{2}\/)?(?:live\/)?(?:play|channel)(?:\/u)?\/([A-Za-z0-9_]+)/i);
    if (m) return m[1];
    m = s.match(/^(?:\/)?(?:live\/)?(?:play|channel)(?:\/u)?\/([A-Za-z0-9_]+)\/?(?:\?.*)?$/i);
    if (m) return m[1];
    return "";
}

function normalizeCookieInput(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    if (s.indexOf("=") === -1 && s.indexOf(";") === -1) {
        return "sessKey=" + s;
    }
    return s;
}

function mergeCookies() {
    var map = {};
    var order = [];
    for (var i = 0; i < arguments.length; i++) {
        var raw = String(arguments[i] || "").trim();
        if (!raw) continue;
        var parts = raw.split(";");
        for (var j = 0; j < parts.length; j++) {
            var token = parts[j].trim();
            if (!token) continue;
            var eq = token.indexOf("=");
            var name = eq > 0 ? token.substring(0, eq).trim() : token;
            var val = eq > 0 ? token.substring(eq + 1).trim() : "";
            if (!name) continue;
            if (!(name in map)) order.push(name);
            map[name] = eq > 0 ? (name + "=" + val) : name;
        }
    }
    return order.map(function (k) { return map[k]; }).join("; ");
}

function cookieValue(cookie, name) {
    var parts = String(cookie || "").split(";");
    for (var i = 0; i < parts.length; i++) {
        var token = parts[i].trim();
        var eq = token.indexOf("=");
        if (eq > 0 && token.substring(0, eq).trim() === name) return token.substring(eq + 1).trim();
    }
    return "";
}

// 응답의 Set-Cookie(여러 개가 쉼표로 이어져 올 수 있음)에서 «이름=값»만 모은다.
// 삭제 지시(값이 비었거나 deleted, Max-Age=0)는 제외한다.
function cookiesFromSetCookie(raw) {
    var text = Array.isArray(raw) ? raw.join(", ") : String(raw || "");
    if (!text) return "";
    var items = text.split(/,(?=\s*[A-Za-z0-9_.\-%]+=)/);
    var out = [];
    for (var i = 0; i < items.length; i++) {
        var attrs = items[i].split(";");
        var nv = attrs[0].trim();
        var eq = nv.indexOf("=");
        if (eq <= 0) continue;
        var name = nv.substring(0, eq).trim();
        var val = nv.substring(eq + 1).trim();
        var flat = items[i].toLowerCase().replace(/\s/g, "");
        if (!val || val === "deleted" || /max-age=0(;|$)/.test(flat)) continue;
        out.push(name + "=" + val);
    }
    return out.join("; ");
}

function cookieNames(cookie) {
    return String(cookie || "").split(";").map(function (t) { return t.split("=")[0].trim(); }).filter(function (x) { return x; });
}

// 로그인 응답 JSON에서 계정 번호(idx)로 보이는 숫자를 찾는다. 쿠키에 userLoginIdx가 없을 때만 사용.
function findIdx(obj, depth) {
    if (!obj || typeof obj !== "object" || depth > 3) return "";
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
        if (/^(userLoginIdx|userIdx|memberIdx|memIdx|idx)$/i.test(keys[i]) && /^\d+$/.test(String(obj[keys[i]]))) return String(obj[keys[i]]);
    }
    for (var j = 0; j < keys.length; j++) {
        if (obj[keys[j]] && typeof obj[keys[j]] === "object") {
            var r = findIdx(obj[keys[j]], depth + 1);
            if (r) return r;
        }
    }
    return "";
}

// 응답 JSON의 항목 이름만 요약한다(값은 포함하지 않음).
function keysSummary(obj) {
    if (!obj || typeof obj !== "object") return "";
    return Object.keys(obj).map(function (k) {
        var v = obj[k];
        if (v && typeof v === "object" && !Array.isArray(v)) return k + "{" + Object.keys(v).slice(0, 12).join(",") + "}";
        return k;
    }).join(",");
}

// 사이트의 API 요청에는 X-Device-Info 헤더가 붙는다:
//   {"t":"webPc","v":"1.0","ui":"<로그인 계정 번호>","ck":{"sessKeyAsp":""}}
// ui는 userLoginIdx 쿠키 값과 같다. 이 헤더가 없으면 서버가 로그인하지 않은 요청으로
// 취급할 수 있어, 로그인 쿠키가 있을 때만 같은 형태로 보낸다.
function deviceInfo(cookie) {
    var ui = cookieValue(cookie, "userLoginIdx");
    if (!ui) return "";
    return JSON.stringify({ t: "webPc", v: "1.0", ui: String(ui), ck: { sessKeyAsp: cookieValue(cookie, "sessKeyAsp") } });
}

// 비밀번호, 팬 전용, 유료. «성인» 카테고리나 isAdult 표시만으로는 막지 않음:
// 19+ 방송은 계정에 권한이 있으면 사이트가 열어 주고, 권한이 없으면 재생 요청에서
// needAdult로 응답하므로(gateOf) 서버의 판단에 따른다.
function lockedReason(item) {
    if (!item) return "";
    if (item.isPw === true) return "비밀번호";
    var type = String(item.type || "");
    if (type && type !== "free") return type === "fan" ? "팬 전용" : "유료";
    return "";
}

function lockedMessage(reason, nick) {
    var who = nick ? ("«" + nick + "»") : "이 방송";
    if (reason === "19+") return who + "은(는) 19+ 방송입니다. 계정 및 본인인증/권한이 없으면 열 수 없습니다.";
    if (reason === "비밀번호") return who + "은(는) 비밀번호로 보호되어 있습니다. 열지 않습니다.";
    if (reason === "팬 전용") return who + "은(는) 이 BJ의 팬 전용 방송입니다. 잠금 해제를 지원하지 않습니다.";
    if (reason === "login") return who + "은(는) 로그인이 필요합니다. 웹뷰에서 로그인한 뒤 다시 시도해 주세요.";
    return who + "은(는) 유료 방송입니다. 잠금 해제를 지원하지 않습니다.";
}

function gateOf(data) {
    var media = (data && data.media) || {};
    var fromMedia = lockedReason(media);
    if (fromMedia) return fromMedia;
    var code = data && data.errorData && data.errorData.code;
    if (code === "needAdult") return "19+";
    if (code === "needPw" || code === "wrongPw") return "비밀번호";
    if (code === "needCoinPurchase" || code === "needUnlimitItem") return "유료";
    if (code === "needLogin") return "login";
    return "";
}

function isOffline(data) {
    if (!data) return false;
    var code = data.errorData && data.errorData.code;
    if (code === "castEnd") return true;
    if (/종료된 방송/.test(String(data.message || ""))) return true;
    if (data.media && data.media.isLive === false) return true;
    return false;
}

function isBlocked(data) {
    return !!(data && data.errorData && data.errorData.code === "block");
}

function playlistUrl(data) {
    var list = (data && data.PlayList) || {};
    var found = [];
    var keys = ["hls", "hls2", "hls3"];
    for (var i = 0; i < keys.length; i++) {
        var arr = list[keys[i]];
        if (arr && arr.length && arr[0] && arr[0].url) found.push(String(arr[0].url));
    }
    for (var j = 0; j < found.length; j++) {
        if (/^https:\/\//i.test(found[j])) return found[j];
    }
    return found.length ? found[0] : "";
}

function absMedia(base, rel) {
    var ref = String(rel || "").trim();
    if (!ref) return "";
    if (/^https?:\/\//i.test(ref)) return ref;
    if (ref.indexOf("//") === 0) return "https:" + ref;
    var origin = (String(base || "").match(/^https?:\/\/[^\/?#]+/i) || [""])[0];
    if (ref.charAt(0) === "/") return origin + ref;
    var dir = String(base || "").split("?")[0];
    var cut = dir.lastIndexOf("/");
    return dir.substring(0, cut + 1) + ref;
}

// HLS 마스터의 화질 목록(최고 화질부터). «자동» 항목 없음:
// 마스터는 스트림 주소를 파악하기 위해서만 읽음.
function playlistVariants(master, src) {
    var text = String(master || "");
    var audios = {};
    var am = /#EXT-X-MEDIA:([^\n]*TYPE=AUDIO[^\n]*)/g;
    var a;
    while ((a = am.exec(text)) !== null) {
        var group = (a[1].match(/GROUP-ID="([^"]+)"/) || ["", ""])[1];
        var uri = (a[1].match(/URI="([^"]+)"/) || ["", ""])[1];
        if (group && uri && !audios[group]) audios[group] = absMedia(src, uri);
    }
    var lines = text.split(/\r?\n/);
    var out = [];
    for (var i = 0; i < lines.length; i++) {
        if (lines[i].indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
        var info = lines[i];
        var next = (lines[i + 1] || "").trim();
        if (!next || next.charAt(0) === "#") continue;
        var res = info.match(/RESOLUTION=\d+x(\d+)/);
        var groupId = (info.match(/AUDIO="([^"]+)"/) || ["", ""])[1];
        out.push({
            height: res ? parseInt(res[1], 10) : 0,
            fps: parseFloat((info.match(/FRAME-RATE=([\d.]+)/) || ["", "0"])[1]) || 0,
            bandwidth: parseInt((info.match(/BANDWIDTH=(\d+)/) || ["", "0"])[1], 10) || 0,
            url: absMedia(src, next),
            audio: audios[groupId] || "",
        });
    }
    out.sort(function (x, y) {
        return y.height - x.height || y.fps - x.fps || y.bandwidth - x.bandwidth;
    });
    return out;
}

function qualityLabel(item) {
    if (!item || !item.height) return "최대";
    return item.height + "p" + (item.fps >= 50 ? "60" : "");
}

function cardOf(item) {
    var nick = String(item.userNick || item.userId || "").trim() || "방송";
    var reason = lockedReason(item);
    return {
        name: (item.isAdult === true ? "[19+] " : "") + nick + (reason ? " (열 수 없음: " + reason + ")" : "") + (item._offline ? " (오프라인)" : ""),
        imageUrl: item.ivsThumbnail || item.thumbUrl || item.userImg || "",
        link: "/play/" + item.userId,
    };
}

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
        this._cookie = "";
        this._loggedIn = false;
        this._memPref = {};
        // 설치 시점에는 설정이 아직 만들어지기 전이므로 여기서는 저장소를 읽지 않는다.
        // 쿠키는 첫 요청 때(withCookie, fetchLives) 불러온다.
    }

    get supportsLatest() {
        return true;
    }

    get sourceKey() {
        return String((this.source && this.source.id) || "pandatv");
    }

    // 설정 화면(getSourcePreferences)에 선언한 값은 new SharedPreferences().get(key)로,
    // 확장이 직접 저장하는 값은 getString/setString으로 읽고 쓴다. 두 저장소는 서로 다르다.
    readUiPreference(key) {
        try {
            var v = new SharedPreferences().get(key);
            return v ? String(v) : "";
        } catch (e) {}
        return "";
    }

    readPreferenceValue(key) {
        try {
            var v = new SharedPreferences().getString(key, "");
            if (v !== null && v !== undefined && String(v).trim() !== "") {
                return String(v).trim();
            }
        } catch (e) {}
        return Object.prototype.hasOwnProperty.call(this._memPref, key) ? String(this._memPref[key] ?? "").trim() : "";
    }

    writePreferenceValue(key, value) {
        var str = String(value ?? "");
        this._memPref[key] = str;
        try {
            new SharedPreferences().setString(key, str);
            return true;
        } catch (e) {}
        return true;
    }

    _encodeSavedCat(cat) {
        return cat === "" ? "__ALL__" : String(cat);
    }

    _decodeSavedCat(raw, fallback) {
        if (raw === undefined || raw === null || raw === "") return fallback;
        if (raw === "__ALL__") return "";
        return raw;
    }

    get tabPrefs() {
        var popSort = this.readPreferenceValue("pandatv_pop_sort_" + this.sourceKey) || "user";
        var popCat = this._decodeSavedCat(this.readPreferenceValue("pandatv_pop_cat_" + this.sourceKey), "");
        var latestSort = this.readPreferenceValue("pandatv_latest_sort_" + this.sourceKey) || "new";
        var latestCat = this._decodeSavedCat(this.readPreferenceValue("pandatv_latest_cat_" + this.sourceKey), "");
        var popView = this.readPreferenceValue("pandatv_pop_view_" + this.sourceKey) === "bookmark" ? "bookmark" : "all";
        var latestView = this.readPreferenceValue("pandatv_latest_view_" + this.sourceKey) === "bookmark" ? "bookmark" : "all";
        return { popSort: popSort, popCat: popCat, latestSort: latestSort, latestCat: latestCat, popView: popView, latestView: latestView };
    }

    applyTabSave(filters, sort, category, view) {
        var action = this.pick(filters, "인기/최신 탭 저장", "0");
        var v = view === "bookmark" ? "bookmark" : "all";
        var label = sortName(sort) + " · " + (v === "bookmark" ? "내 북마크" : categoryName(category));
        var src = this.sourceKey;
        if (action === "1") {
            this.writePreferenceValue("pandatv_pop_sort_" + src, sort || "user");
            this.writePreferenceValue("pandatv_pop_cat_" + src, this._encodeSavedCat(category || ""));
            this.writePreferenceValue("pandatv_pop_view_" + src, v === "bookmark" ? "bookmark" : "all");
            return "[인기 탭 저장] " + label;
        }
        if (action === "2") {
            this.writePreferenceValue("pandatv_latest_sort_" + src, sort || "new");
            this.writePreferenceValue("pandatv_latest_cat_" + src, this._encodeSavedCat(category || ""));
            this.writePreferenceValue("pandatv_latest_view_" + src, v === "bookmark" ? "bookmark" : "all");
            return "[최신 탭 저장] " + label;
        }
        if (action === "3" || action === "5") {
            this.writePreferenceValue("pandatv_pop_sort_" + src, "");
            this.writePreferenceValue("pandatv_pop_cat_" + src, "");
            this.writePreferenceValue("pandatv_pop_view_" + src, "all");
        }
        if (action === "4" || action === "5") {
            this.writePreferenceValue("pandatv_latest_sort_" + src, "");
            this.writePreferenceValue("pandatv_latest_cat_" + src, "");
            this.writePreferenceValue("pandatv_latest_view_" + src, "all");
        }
        if (action === "3") return "[인기 탭 기본값 복원]";
        if (action === "4") return "[최신 탭 기본값 복원]";
        if (action === "5") return "[두 탭 모두 기본값 복원]";
        return "";
    }

    restoreSavedCookie() {
        var saved = String(this.readPreferenceValue("pandatv_session_cookie") || "").trim();
        var manual = normalizeCookieInput(this.readUiPreference("pandatv_manual_cookie"));
        // 웹뷰로 로그인해 저장한 세션이 있으면 그것만 쓰고, 없을 때만 수동 쿠키를 쓴다.
        this._cookie = mergeCookies(saved || manual);
        this._loggedIn = false;
        return this._cookie;
    }

    setSessionCookie(cookieStr, persist) {
        // 새 웹뷰에서 받은 쿠키는 이전 세션과 합치지 않는다.
        // 만료된 쿠키 이름이 남아 서버 인증을 방해하는 문제를 방지한다.
        var cleaned = mergeCookies(cookieStr);
        this._cookie = cleaned;
        this._loggedIn = false; // 서버 응답에서 인증 성공을 확인하기 전까지 미검증 상태
        if (persist !== false) {
            this.writePreferenceValue("pandatv_session_cookie", cleaned);
        }
    }

    invalidateSession() {
        this._cookie = "";
        this._loggedIn = false;
        this.writePreferenceValue("pandatv_session_cookie", "");
        this._cache = null;
    }

    withCookie(headers) {
        if (!this._cookie) this.restoreSavedCookie();
        var out = Object.assign({}, headers || {});
        if (this._cookie) out["Cookie"] = this._cookie;
        return out;
    }

    async collectHostCookies() {
        var collected = [];
        if (typeof this.client.getCookies === "function") {
            var targets = [SITE, API, "https://pandalive.co.kr"];
            for (var i = 0; i < targets.length; i++) {
                try {
                    var c = await this.client.getCookies(targets[i]);
                    if (c) collected.push(String(c));
                } catch (e) {}
            }
        }
        return mergeCookies.apply(null, collected);
    }

    extractWebViewCookie(res) {
        if (!res) return "";
        var direct = res.cookie || res.cookies ||
            (res.headers && (res.headers.Cookie || res.headers.cookie || res.headers["Set-Cookie"] || res.headers["set-cookie"])) || "";
        if (Array.isArray(direct)) {
            var parts = [];
            for (var i = 0; i < direct.length; i++) {
                var item = direct[i];
                if (typeof item === "string") parts.push(item.split(";")[0]);
                else if (item && item.name) parts.push(item.name + "=" + String(item.value || ""));
            }
            return mergeCookies.apply(null, parts);
        }
        if (direct && typeof direct === "object") {
            if (direct.name) return String(direct.name) + "=" + String(direct.value || "");
            var pairs = [];
            var keys = Object.keys(direct);
            for (var j = 0; j < keys.length; j++) {
                if (direct[keys[j]] != null) pairs.push(keys[j] + "=" + String(direct[keys[j]]));
            }
            return mergeCookies.apply(null, pairs);
        }
        return mergeCookies(String(direct || "").split(/,(?=[^;,]+=)/).join(";"));
    }

    // WebView 결과의 쿠키를 우선 사용한다. HTTP Client 쿠키 저장소는
    // WebView와 별개일 수 있으므로 직접 쿠키가 없을 때만 보조 수단으로 사용한다.
    async openWebViewLogin(targetUrl) {
        var url = targetUrl || LOGIN_URL;
        if (typeof WebView === "undefined" || !WebView || typeof WebView.open !== "function") {
            throw new Error("이 Mangayomi 앱에서는 웹뷰 로그인을 쓸 수 없습니다. 검색창에 «계정 아이디 비밀번호» 또는 «쿠키 » 다음에 Cookie 값을 입력해 저장해 주세요.");
        }

        var res = await WebView.open({
            url: url,
            userAgent: UA,
            title: "PandaTV 로그인",
        });

        var directCookie = this.extractWebViewCookie(res);
        var hostCookie = "";
        if (!directCookie) hostCookie = await this.collectHostCookies();

        var freshCookie = directCookie || hostCookie;
        if (!freshCookie) {
            throw new Error("웹뷰 로그인 쿠키를 확장에서 가져오지 못했습니다. 웹뷰에서 로그인을 완료한 뒤 닫았는지 확인해 주세요. 쿠키 값은 로그로 출력하지 않습니다.");
        }

        this.setSessionCookie(freshCookie, true);
        this.restoreSavedCookie();
        this._cache = null;
        return true;
    }

    async ensureLoggedIn(nick, force) {
        if (!force) {
            this.restoreSavedCookie();
            if (this._cookie) return true;
        }
        this._cache = null;
        if (this.hasCredentials()) {
            await this.loginWithCredentials();
            return true;
        }
        var ok = await this.openWebViewLogin(LOGIN_URL);
        if (!ok) throw new Error(lockedMessage("login", nick));
        return true;
    }

    hasCredentials() {
        return !!(this.readPreferenceValue("pandatv_id") && this.readPreferenceValue("pandatv_pw"));
    }

    // 사이트 로그인 요청(POST /v1/member/login: id, pw, idSave, recaptcha)과 같은 형태로 보낸다.
    // 응답의 Set-Cookie를 세션으로 저장한다. 비밀번호는 어떤 메시지에도 넣지 않는다.
    async loginWithCredentials() {
        var id = String(this.readPreferenceValue("pandatv_id") || "");
        var pw = String(this.readPreferenceValue("pandatv_pw") || "");
        if (!id || !pw) throw new Error("저장된 계정이 없습니다. 검색창에 «계정 아이디 비밀번호»를 입력해 주세요.");
        this._lastTry = Date.now();
        var headers = {
            "Accept": "application/json, text/plain, */*",
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "Origin": SITE,
            "Referer": SITE + "/",
            "User-Agent": UA,
            "X-Device-Info": JSON.stringify({ t: "webPc", v: "1.0", ui: "0", ck: { sessKeyAsp: "" } }),
        };
        var res;
        try {
            res = await this.client.post(API + "/v1/member/login", headers, formBody({ id: id, pw: pw, idSave: "Y", recaptcha: "" }));
        } catch (e) {
            throw new Error("PandaTV 로그인 요청이 연결되지 않았습니다. 네트워크를 확인하고 다시 시도해 주세요.");
        }
        var status = res && res.statusCode ? res.statusCode : 0;
        var data = null;
        try { data = JSON.parse(String((res && res.body) || "")); } catch (e) { data = null; }
        if (!data || typeof data !== "object") throw new Error("PandaTV 로그인 응답을 읽지 못했습니다 (HTTP " + status + ").");
        var hdr = (res && res.headers) || {};
        var cookie = cookiesFromSetCookie(hdr["set-cookie"] || hdr["Set-Cookie"] || "");
        this._loginNote = [
            "로그인 응답: HTTP " + status + ", result=" + String(data.result),
            "받은 쿠키 이름: " + (cookieNames(cookie).join(", ") || "없음"),
            "응답 항목: " + (keysSummary(data) || "없음"),
        ];
        if (data.result === false) {
            var code = data.errorData && data.errorData.code ? " [" + data.errorData.code + "]" : "";
            throw new Error("PandaTV 로그인 실패: " + (data.message ? String(data.message) : "알 수 없는 오류") + code);
        }
        if (!cookieValue(cookie, "sessKey")) {
            throw new Error("로그인 응답에 sessKey 쿠키가 없습니다. " + this._loginNote.slice(1).join(" / "));
        }
        if (!cookieValue(cookie, "userLoginIdx")) {
            var idx = findIdx(data, 0);
            if (idx) cookie = mergeCookies(cookie, "userLoginIdx=" + idx);
        }
        this.setSessionCookie(cookie, true);
        this.writePreferenceValue("pandatv_login_at", String(Date.now()));
        this._loginError = "";
        this._cache = null;
        return true;
    }

    // 저장된 계정이 있으면, 세션이 없거나 6시간 넘었을 때 다시 로그인한다. 실패해도 10분간은 재시도하지 않는다.
    async refreshSession() {
        if (!this.hasCredentials()) return;
        var at = parseInt(this.readPreferenceValue("pandatv_login_at") || "0", 10) || 0;
        var stale = !this._cookie || Date.now() - at > 6 * 3600 * 1000;
        if (!stale) return;
        if (Date.now() - (this._lastTry || 0) < 600000) return;
        try {
            await this.loginWithCredentials();
        } catch (e) {
            this._loginError = String(e && e.message ? e.message : e);
        }
    }

    // 썸네일: CDN이 쿠키, Referer, User-Agent 없이도 제공함.
    getHeaders(url) {
        // 설치 직후에도 호출되므로 저장소를 읽지 않는다.
        return { "User-Agent": UA };
    }

    onTv() {
        try { return typeof Mly !== "undefined" && !!(Mly && Mly.runtime); } catch (e) { return false; }
    }

    apiHeaders(referer) {
        var h = this.withCookie({
            "Accept": "application/json, text/plain, */*",
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "Origin": SITE,
            "Referer": referer || (SITE + "/"),
            "User-Agent": UA,
        });
        var info = deviceInfo(h["Cookie"]);
        if (info) h["X-Device-Info"] = info;
        return h;
    }

    playHeaders(userId) {
        return this.withCookie({
            "Accept": "*/*",
            "Origin": SITE,
            "Referer": SITE + "/play/" + userId + "/",
            "User-Agent": UA,
        });
    }

    async apiPost(path, fields, referer) {
        var res;
        try {
            res = await this.client.post(API + path, this.apiHeaders(referer), formBody(fields));
        } catch (e) {
            throw new Error("PandaTV가 응답하지 않습니다(연결 문제). 네트워크를 확인하고 다시 시도를 눌러주세요.");
        }
        var text = String((res && res.body) || "");
        var status = res && res.statusCode ? res.statusCode : 0;
        if (status === 444) throw new Error("PandaTV가 연결을 닫았습니다. 다시 시도를 눌러주세요.");
        var data = null;
        try { data = JSON.parse(text); } catch (e) { data = null; }
        if (!data || typeof data !== "object") {
            if (status >= 400) throw new Error("PandaTV가 오류 " + status + "(으)로 응답했습니다. 다시 시도를 눌러주세요.");
            throw new Error("PandaTV가 데이터 대신 웹페이지를 반환했습니다. 다시 시도를 눌러주세요.");
        }
        if (status === 429 || /너무 많은 요청/.test(String(data.message || ""))) {
            throw new Error("PandaTV에 요청이 너무 많습니다. 잠시 기다린 뒤 다시 시도를 눌러주세요.");
        }
        return data;
    }

    async getText(url, headers) {
        try {
            var res = await this.client.get(url, this.withCookie(headers || { "Accept": "*/*" }));
            return { status: res && res.statusCode ? res.statusCode : 0, body: String((res && res.body) || "") };
        } catch (e) {
            return { status: 0, body: "" };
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

    // 전체 목록은 약 200개 안팎이므로 한 번에 가져온 뒤 페이지로 나눈다.
    // 그래야 카테고리나 잠긴 방송을 걸러내도 빈 페이지가 생기지 않는다.
    // 20초 동안 캐시를 재사용하여 페이지를 넘길 때마다 중복 요청을 하지 않는다.
    async fetchLives(sort, path) {
        var endpoint = path || "/v1/live/index";
        this.restoreSavedCookie();
        await this.refreshSession();
        this.restoreSavedCookie();
        var key = sort || "user";
        var now = Date.now();
        if (this._cache && this._cache.key === key && now - this._cache.at < 20000) return this._cache.list;
        var params = sortParams(key);
        var out = [];
        var seen = {};
        var offset = 0;
        var total = 1;
        var rawCount = 0;
        var firstKeys = "";
        while (offset < total && offset < 2000) {
            var data;
            try {
                data = await this.apiPost(endpoint, {
                    orderBy: params.orderBy,
                    onlyNewBj: params.onlyNewBj,
                    onlyRealTimeYN: params.onlyRealTimeYN,
                    globalSortYN: "N",
                    subtitleSortYN: "N",
                    limit: "100",
                    offset: String(offset),
                }, SITE + "/live");
            } catch (e) {
                // 새 주소가 응답하지 않으면 예전 주소로 한 번 더 시도한다.
                if (endpoint !== "/v1/live") return await this.fetchLives(sort, "/v1/live");
                throw e;
            }
            if (data.result === false) {
                var code = data && data.errorData && data.errorData.code;
                var loginRequired = code === "needLogin" || /로그인/.test(String(data.message || ""));
                if (loginRequired) {
                    if (this._fetchLoginRetry) {
                        this._fetchLoginRetry = false;
                        this.invalidateSession();
                        throw new Error("PandaTV 로그인 세션이 유효하지 않습니다. 다시 로그인해 주세요.");
                    }
                    this._fetchLoginRetry = true;
                    try {
                        await this.ensureLoggedIn("", true);
                        this._cache = null;
                        return await this.fetchLives(sort, endpoint);
                    } finally {
                        this._fetchLoginRetry = false;
                    }
                }
                if (endpoint !== "/v1/live") return await this.fetchLives(sort, "/v1/live");
                throw new Error(data.message ? String(data.message) : "PandaTV에서 목록을 가져오지 못했습니다. 다시 시도를 눌러주세요.");
            }
            var list = data.list || [];
            var page = data.page || {};
            if (page.total != null) total = page.total;
            if (!list.length) break;
            rawCount += list.length;
            if (!firstKeys && list[0] && typeof list[0] === "object") firstKeys = Object.keys(list[0]).join(",");
            for (var i = 0; i < list.length; i++) {
                var id = list[i] && list[i].userId;
                if (!id || seen[id]) continue;
                seen[id] = true;
                out.push(list[i]);
            }
            offset += list.length;
        }
        if (!out.length) {
            var note = "[" + endpoint + "] 받은 항목 " + rawCount + "개" + (firstKeys ? ", 항목 키: " + firstKeys : "");
            if (endpoint !== "/v1/live") {
                this._diag = note;
                return await this.fetchLives(sort, "/v1/live");
            }
            throw new Error("PandaTV 목록이 비어 있습니다. " + (this._diag ? this._diag + " / " : "") + note);
        }
        // 사이트는 유료 «listUp» 방송을 시청자 수가 적어도 맨 위에 고정한다.
        // 인기순과 최신순은 실제 순서를 따르며, 해당 항목은 사라지지 않고 맨 뒤로 보낸다.
        var organic = [];
        var pin = [];
        for (var j = 0; j < out.length; j++) {
            if (out[j].listUp) pin.push(out[j]);
            else organic.push(out[j]);
        }
        out = organic.concat(pin);
        this._cache = { key: key, at: now, list: out };
        if (!this._byId) this._byId = {};
        if (!this._byIdAt) this._byIdAt = {};
        for (var k = 0; k < out.length; k++) {
            this._byId[out[k].userId] = out[k];
            this._byIdAt[out[k].userId] = now;
        }
        return out;
    }

    cached(userId) {
        var it = this._byId && this._byId[userId];
        if (!it) return null;
        if (Date.now() - (this._byIdAt[userId] || 0) > 120000) return null;
        return it;
    }

    async bj(userId) {
        var data = await this.apiPost("/v1/member/bj", { userId: userId }, SITE + "/play/" + userId);
        if (!data || data.result === false || !data.bjInfo || !data.bjInfo.idx) return null;
        return data.bjInfo;
    }

    // idx는 사이트 플레이어가 /v1/live/play로 보내는 값이다. 해당 ID가 없다는
    // 응답이 오면 주소에 있는 아이디로 다시 시도한다.
    // 차단/제한 응답(19+, 비밀번호, 팬 전용, IP 차단)인 경우에는 재시도하지 않는다.
    async play(userId, idx) {
        var data = await this.apiPost("/v1/live/play", { action: "watch", userId: String(idx || userId) }, SITE + "/play/" + userId);
        var code = data && data.errorData && data.errorData.code;
        var missing = data && data.result === false && !code && /유저 정보/.test(String(data.message || ""));
        if (missing && idx && String(idx) !== String(userId)) {
            data = await this.apiPost("/v1/live/play", { action: "watch", userId: String(userId) }, SITE + "/play/" + userId);
        }
        if (code === "needLogin") {
            if (this._playLoginRetry) {
                this._playLoginRetry = false;
                this.invalidateSession();
                throw new Error("PandaTV 로그인 세션이 유효하지 않습니다. 다시 로그인해 주세요.");
            }
            this._playLoginRetry = true;
            try {
                await this.ensureLoggedIn(userId, true);
                data = await this.apiPost("/v1/live/play", { action: "watch", userId: String(idx || userId) }, SITE + "/play/" + userId);
            } finally {
                this._playLoginRetry = false;
            }
            if (data && data.errorData && data.errorData.code === "needLogin") {
                this.invalidateSession();
                throw new Error("새로 로그인했지만 PandaTV가 인증을 승인하지 않았습니다. 웹뷰 로그인 상태를 확인해 주세요.");
            }
        }
        return data || {};
    }

    page(items, page, notice) {
        var n = page > 0 ? page : 1;
        var start = (n - 1) * PER_PAGE;
        var slice = items.slice(start, start + PER_PAGE);
        var cards = slice.map(cardOf);
        if (n === 1 && notice) {
            cards.unshift({
                name: notice,
                imageUrl: "",
                link: "/play/diag",
            });
        }
        return {
            list: cards,
            hasNextPage: start + PER_PAGE < items.length,
        };
    }

    openable(items, category) {
        return items.filter(function (it) {
            if (!it || !it.userId || lockedReason(it)) return false;
            // «성인»은 카테고리가 adt이거나 19+ 표시(isAdult)가 있는 방송 모두.
            // 19+ 방송이어도 카테고리는 다른 값일 수 있기 때문.
            if (category === "adt") return it.category === "adt" || it.isAdult === true;
            if (category && it.category !== category) return false;
            return true;
        });
    }

    filteredNote(lives) {
        var f = lives[0] || {};
        return "서버가 준 방송 " + lives.length + "개가 모두 제외되었습니다 (첫 항목 type=" + String(f.type) +
            ", isAdult=" + String(f.isAdult) + ", isPw=" + String(f.isPw) + ").";
    }

    async getPopular(page) {
        var prefs = this.tabPrefs;
        if (prefs.popView === "bookmark") return this.bookmarkResult("", page, prefs.popSort, "");
        var lives = await this.fetchLives(prefs.popSort);
        var list = this.openable(lives, prefs.popCat);
        if (!list.length && lives.length) throw new Error(this.filteredNote(lives));
        return this.page(list, page);
    }

    async getLatestUpdates(page) {
        var prefs = this.tabPrefs;
        if (prefs.latestView === "bookmark") return this.bookmarkResult("", page, prefs.latestSort, "");
        var lives = await this.fetchLives(prefs.latestSort);
        var list = this.openable(lives, prefs.latestCat);
        if (!list.length && lives.length) throw new Error(this.filteredNote(lives));
        return this.page(list, page);
    }

    async channelResult(userId) {
        var info = await this.bj(userId);
        if (!info) throw new Error("PandaTV에 존재하지 않는 BJ입니다(«" + userId + "»).");
        var nick = String(info.nick || userId).trim();
        var known = this.cached(userId);
        if (known) return { list: [cardOf(known)], hasNextPage: false };
        return {
            list: [{
                name: nick + " · 채널",
                imageUrl: info.thumbUrl || "",
                link: "/play/" + userId,
            }],
            hasNextPage: false,
        };
    }

    // 내 계정의 북마크 목록(사이트 북마크 화면과 같은 요청). 로그인이 필요하다.
    async fetchBookmarks() {
        this.restoreSavedCookie();
        await this.refreshSession();
        this.restoreSavedCookie();
        if (!this._cookie) {
            throw new Error("북마크는 로그인이 필요합니다. 검색창에 «계정 아이디 비밀번호» 또는 «쿠키 …»로 로그인한 뒤 다시 시도해 주세요.");
        }
        var out = [];
        var seen = {};
        var offset = 0;
        var total = 1;
        var retried = false;
        while (offset < total && offset < 1000) {
            var data;
            try {
                data = await this.apiPost(BOOKMARK_PATH, { limit: "20", isLive: "", hideOnly: "N", offset: String(offset) }, SITE + "/");
            } catch (e) {
                throw new Error("북마크 목록 요청(" + BOOKMARK_PATH + ")이 실패했습니다: " + String(e && e.message ? e.message : e));
            }
            if (data.result === false) {
                var code = data.errorData && data.errorData.code;
                if ((code === "needLogin" || /로그인/.test(String(data.message || ""))) && !retried) {
                    retried = true;
                    await this.ensureLoggedIn("", true);
                    continue;
                }
                if (code === "needLogin") {
                    this.invalidateSession();
                    throw new Error("PandaTV 로그인 세션이 유효하지 않습니다. 다시 로그인해 주세요.");
                }
                throw new Error("북마크 목록을 가져오지 못했습니다: " + (data.message ? String(data.message) : "알 수 없는 오류") + (code ? " [" + code + "]" : ""));
            }
            var list = data.list || [];
            var pg = data.page || {};
            if (pg.total != null) total = pg.total;
            if (!list.length) break;
            for (var i = 0; i < list.length; i++) {
                var id = list[i] && list[i].userId;
                if (!id || seen[id]) continue;
                seen[id] = true;
                out.push(list[i]);
            }
            offset += list.length;
        }
        return out;
    }

    // 북마크한 BJ를 보여 준다. 지금 방송 중인 BJ는 방송 목록의 항목으로(맨 앞), 아닌 BJ는 «오프라인»으로 뒤에 둔다.
    async bookmarkResult(text, page, sort, notice) {
        var marks = await this.fetchBookmarks();
        var lives = await this.fetchLives(sort);
        var liveById = {};
        for (var i = 0; i < lives.length; i++) liveById[lives[i].userId] = lives[i];
        var on = [];
        var off = [];
        var markIds = {};
        for (var j = 0; j < marks.length; j++) markIds[marks[j].userId] = true;
        for (var k = 0; k < lives.length; k++) {
            if (markIds[lives[k].userId]) on.push(lives[k]);
        }
        for (var m = 0; m < marks.length; m++) {
            var b = marks[m];
            if (liveById[b.userId]) continue;
            off.push({
                userId: b.userId,
                userNick: b.userNick,
                thumbUrl: b.thumbUrl || b.userImg || "",
                userImg: b.userImg || "",
                _offline: true,
            });
        }
        var items = on.concat(off);
        var q = String(text || "").trim().toLowerCase();
        if (q) {
            items = items.filter(function (it) {
                return String(it.userNick || "").toLowerCase().indexOf(q) >= 0 || String(it.userId || "").toLowerCase().indexOf(q) >= 0;
            });
        }
        var note = notice;
        if (!items.length && page === 1 && !note) {
            note = q ? "북마크에서 «" + text + "»을(를) 찾지 못했습니다." : "북마크한 스트리머가 없습니다. 사이트에서 북마크한 뒤 다시 확인해 주세요.";
        }
        return this.page(items, page, note);
    }

    // 검색창에 «진단»을 입력하면 목록 상태를 카드로 보여 준다. 쿠키 값은 표시하지 않는다.
    async diagResult(extraLines) {
        var lives = await this.fetchLives("user");
        var cookie = this._cookie || "";
        var names = cookie.split(";").map(function (t) { return t.split("=")[0].trim(); }).filter(function (x) { return x; });
        var reasons = {};
        var types = {};
        var adult = 0;
        var adt = 0;
        var open = 0;
        for (var i = 0; i < lives.length; i++) {
            var it = lives[i];
            var r = lockedReason(it);
            if (r) reasons[r] = (reasons[r] || 0) + 1; else open++;
            var t = String(it.type);
            types[t] = (types[t] || 0) + 1;
            if (it.isAdult === true) adult++;
            if (it.category === "adt") adt++;
        }
        function pairs(o) {
            var k = Object.keys(o);
            return k.length ? k.map(function (x) { return x + " " + o[x]; }).join(", ") : "없음";
        }
        var prefs = this.tabPrefs;
        var lines = (extraLines || []).concat([
            "진단: 서버가 준 방송 " + lives.length + "개, 표시 가능 " + open + "개",
            "제외 사유: " + pairs(reasons),
            "19+ 표시(isAdult) " + adult + "개 / 성인 카테고리 " + adt + "개",
            "type 값: " + pairs(types),
            "인기 탭 설정: " + viewName(prefs.popView) + " / " + sortName(prefs.popSort) + " / " + categoryName(prefs.popCat),
            "최신 탭 설정: " + viewName(prefs.latestView) + " / " + sortName(prefs.latestSort) + " / " + categoryName(prefs.latestCat),
            "쿠키 이름: " + (names.length ? names.join(", ") : "없음"),
            "userLoginIdx 쿠키: " + (cookieValue(cookie, "userLoginIdx") ? "있음" : "없음") + " / sessKey 쿠키: " + (cookieValue(cookie, "sessKey") ? "있음" : "없음"),
            "X-Device-Info 전송: " + (deviceInfo(cookie) ? "예" : "아니오"),
            "수동 쿠키 설정: " + (this.readUiPreference("pandatv_manual_cookie") ? "있음" : "없음") +
                " / 저장된 로그인 세션: " + (this.readPreferenceValue("pandatv_session_cookie") ? "있음" : "없음") +
                " / WebView.open: " + ((typeof WebView !== "undefined" && WebView && typeof WebView.open === "function") ? "사용 가능" : "사용 불가"),
            "계정 저장: " + (this.hasCredentials() ? "있음" : "없음") + " / 마지막 로그인: " + this.loginAgeText() +
                (this._loginError ? " / 최근 자동 로그인 오류: " + this._loginError : ""),
        ]);
        return {
            list: lines.map(function (line) { return { name: line, imageUrl: "", link: "/play/diag" }; }),
            hasNextPage: false,
        };
    }

    loginAgeText() {
        var at = parseInt(this.readPreferenceValue("pandatv_login_at") || "0", 10) || 0;
        if (!at) return "기록 없음";
        var min = Math.max(0, Math.round((Date.now() - at) / 60000));
        return min < 60 ? min + "분 전" : Math.round(min / 60) + "시간 전";
    }

    // 검색창에 «계정 아이디 비밀번호»를 입력하면 저장하고 바로 로그인한다. 계정 정보는 이 앱에만 저장된다.
    async saveAccountResult(id, pw) {
        this.writePreferenceValue("pandatv_id", id);
        this.writePreferenceValue("pandatv_pw", pw);
        if (!this.hasCredentials()) throw new Error("계정을 이 앱에 저장하지 못했습니다(저장소 쓰기 실패).");
        await this.loginWithCredentials();
        return this.diagResult(this._loginNote);
    }

    deleteAccountResult() {
        this.writePreferenceValue("pandatv_id", "");
        this.writePreferenceValue("pandatv_pw", "");
        this.writePreferenceValue("pandatv_login_at", "");
        this.invalidateSession();
        return { list: [{ name: "저장된 계정과 로그인 세션을 삭제했습니다.", imageUrl: "", link: "/play/diag" }], hasNextPage: false };
    }

    // 검색창에 «쿠키 이름=값; 이름=값…»을 입력하면 로그인 쿠키로 저장한다. 값은 화면에 표시하지 않는다.
    async saveCookieResult(raw) {
        var cookie = mergeCookies(raw);
        if (!cookieValue(cookie, "sessKey")) {
            throw new Error("입력한 쿠키에 sessKey가 없습니다. PC 브라우저 요청 헤더의 Cookie 값 전체를 붙여 넣어 주세요.");
        }
        this.setSessionCookie(cookie, true);
        if (!this.readPreferenceValue("pandatv_session_cookie")) {
            throw new Error("쿠키를 이 앱에 저장하지 못했습니다(저장소 쓰기 실패).");
        }
        this._cache = null;
        return this.diagResult();
    }

    // 검색창에 «로그인»을 입력하면 웹뷰 로그인 창을 열고, 끝나면 상태를 보여 준다.
    async loginResult() {
        if (this.hasCredentials()) {
            await this.loginWithCredentials();
            return this.diagResult(this._loginNote);
        }
        await this.ensureLoggedIn("", true);
        return this.diagResult();
    }

    async search(query, page, filters) {
        var text = String(query || "").trim();
        if (text === "진단") return this.diagResult();
        var cm = text.match(/^쿠키\s*[:：]?\s*([\s\S]+)$/);
        if (cm) return this.saveCookieResult(cm[1]);
        if (text === "로그인") return this.loginResult();
        if (text === "계정삭제") return this.deleteAccountResult();
        var am = text.match(/^계정\s+(\S+)\s+(\S+)$/);
        if (am) return this.saveAccountResult(am[1], am[2]);
        var fromLink = userFrom(text);
        if (fromLink) return this.channelResult(fromLink);
        var sort = this.pick(filters, "정렬", "user");
        var category = this.pick(filters, "카테고리", "");
        var view = this.pick(filters, "보기", "all");
        var notice = page === 1 ? this.applyTabSave(filters, sort, category, view) : "";
        if (view === "bookmark") return this.bookmarkResult(text, page, sort, notice);
        var lives = await this.fetchLives(sort);
        if (text) {
            var qExact = text.toLowerCase();
            var exact = lives.filter(function (it) {
                var nick = String(it.userNick || "").trim();
                var id = String(it.userId || "").trim();
                return nick === text || nick.toLowerCase() === qExact || id.toLowerCase() === qExact;
            });
            if (exact.length) {
                return this.page(exact, page, notice);
            }
        }
        var list = this.openable(lives, category);
        if (text) {
            var q = text.toLowerCase();
            list = list.filter(function (it) {
                var nick = String(it.userNick || "").toLowerCase();
                var id = String(it.userId || "").toLowerCase();
                return nick.indexOf(q) >= 0 || id.indexOf(q) >= 0;
            });
        }
        if (!list.length && category === "adt") {
            var adultLocked = lives.some(function (it) { return it.category === "adt" && lockedReason(it); });
            if (adultLocked) {
                throw new Error("성인 카테고리의 19+ 방송은 열 수 없습니다: 계정과 본인인증이 필요합니다. 잠금 해제를 지원하지 않습니다.");
            }
        }
        if (!list.length && text && /^[A-Za-z0-9_]{2,32}$/.test(text)) {
            var info = await this.bj(text);
            if (info) return this.channelResult(text);
        }
        return this.page(list, page, notice);
    }

    async loadRoom(userId) {
        if (!userId) throw new Error("인식할 수 없는 PandaTV 링크입니다.");
        var info = await this.bj(userId);
        if (!info) throw new Error("PandaTV에 존재하지 않는 BJ입니다(«" + userId + "»).");
        var nick = String(info.nick || userId).trim();
        var known = this.cached(userId);
        var play = null;
        if (known && lockedReason(known)) {
            play = { media: known, result: false };
        } else {
            play = await this.play(userId, info.idx);
        }
        var media = (play && play.media) || known || {};
        var title = String(media.title || info.channelTitle || nick).trim();
        return { userId: userId, info: info, play: play, media: media, nick: nick, title: title, known: known };
    }

    // 방송 회차 번호. 서재에서 새로고침할 때 «꺼져 있다가 켜짐»을 확인하면 새 번호를 만들어
    // 새 에피소드로 보이게 한다. 방송이 꺼져도 번호는 유지해서 «종료»가 새 에피소드로 잡히지 않게 한다.
    // 네트워크 차단 등으로 상태를 확신할 수 없을 때는 번호를 바꾸지 않는다.
    broadcastId(userId, isLive, certain) {
        var key = "pandatv_sess_" + userId;
        var st = null;
        try { st = JSON.parse(this.readPreferenceValue(key) || "null"); } catch (e) { st = null; }
        if (!st || typeof st !== "object") st = null;
        if (!certain) return st && st.id ? String(st.id) : "0";
        if (isLive) {
            if (!st || !st.live) {
                st = { id: Date.now().toString(36), live: true };
                this.writePreferenceValue(key, JSON.stringify(st));
            }
            return String(st.id);
        }
        if (st && st.live) {
            st.live = false;
            this.writePreferenceValue(key, JSON.stringify(st));
        }
        return st && st.id ? String(st.id) : "0";
    }

    async getDetail(url) {
        var userId = userFrom(url) || String(url || "").replace(/^\/+|\/+$/g, "");
        var room = await this.loadRoom(userId);
        var media = room.media || {};
        var play = room.play || {};
        var reason = gateOf(play) || lockedReason(media) || lockedReason(room.known);
        if (reason === "login") {
            try {
                await this.ensureLoggedIn(room.nick, true);
                room = await this.loadRoom(userId);
                media = room.media || {};
                play = room.play || {};
                reason = gateOf(play) || lockedReason(media) || lockedReason(room.known);
            } catch (e) {}
        }
        var blocked = isBlocked(play);
        var offline = !blocked && !reason && isOffline(play);
        if (!offline && !reason && !blocked && play.result === true && media.isLive !== true && !playlistUrl(play)) offline = true;
        var recording = media.liveType === "rec" || media.onAirType === "rec" || (room.known && (room.known.liveType === "rec" || room.known.onAirType === "rec"));
        var listedLive = !!(room.known && room.known.isLive === true);
        var live = !reason && !offline && (media.isLive === true || listedLive || (!!playlistUrl(play) && play.result !== false));
        var lines = [];
        if (reason) lines.push(lockedMessage(reason, room.nick));
        else if (offline) lines.push(room.nick + " 님은 현재 방송 중이 아닙니다.");
        else if (blocked && listedLive) lines.push("목록에는 있지만 PandaTV가 이 네트워크를 차단해 영상을 제공하지 않습니다. 다른 연결로 다시 시도할 수 있습니다.");
        else if (blocked) lines.push("PandaTV가 이 네트워크를 차단해 방송 상태를 가져오지 못했습니다. 다른 연결로 다시 시도할 수 있습니다.");
        else if (recording) lines.push("실시간 생방송이 아닌 녹화방송 송출 중입니다.");
        else lines.push("현재 방송 중");
        if (room.title && room.title !== room.nick) lines.push(room.title);
        if (media.user != null) lines.push(media.user + "명 시청 중");
        lines.push(categoryName(media.category));
        lines.push(room.nick + " (" + userId + ")");
        if (room.info.channelDesc) lines.push(String(room.info.channelDesc).trim());
        var genre = [];
        function addGenre(name) {
            var n = String(name || "").trim();
            if (!n) return;
            for (var i = 0; i < genre.length; i++) {
                if (genre[i].toLowerCase() === n.toLowerCase()) return;
            }
            genre.push(n);
        }
        addGenre(room.nick);
        addGenre(categoryName(media.category));
        if (media.newBjYN === "Y") addGenre("NEW BJ");
        if (media.latencyMode === "RT") addGenre("LIVE+");
        var chapterName = String(room.title || room.nick || "방송").trim();
        if (reason) chapterName += " (열 수 없음)";
        else if (offline) chapterName += " (오프라인)";
        else if (!blocked && recording) chapterName += " (녹화방송)";
        var image = media.ivsThumbnail || media.thumbUrl || room.info.thumbUrl || "";
        var sid = this.broadcastId(userId, live && !reason, !(blocked && !live));
        var chapter = { name: chapterName, url: "/play/" + userId + "?b=" + sid };
        if (image) chapter.thumbnailUrl = image;
        var adultRoom = media.isAdult === true || !!(room.known && room.known.isAdult === true);
        return {
            name: (adultRoom ? "[19+] " : "") + room.nick,
            imageUrl: image,
            link: "/play/" + userId,
            description: lines.join("\n\n"),
            genre: genre,
            author: room.nick,
            status: live && !reason ? 0 : 5,
            chapters: [chapter],
        };
    }

    async readVariants(url, headers) {
        var headed = await this.getText(url, headers);
        if (headed.body.indexOf("#EXTM3U") !== -1) return { body: headed.body, headers: headers };
        // CDN이 Referer나 User-Agent를 거부하면 헤더 없이 다시 시도함: TV에서는
        // 어차피 해당 헤더가 전송되지 않기 때문.
        var bare = await this.getText(url, { "Accept": "*/*" });
        if (bare.body.indexOf("#EXTM3U") !== -1) return { body: bare.body, headers: { "Accept": "*/*" } };
        var status = headed.status || bare.status;
        throw new Error(status ? ("방송 재생목록이 응답하지 않습니다 (" + status + ").") : "방송 재생목록이 응답하지 않습니다. 다시 시도를 눌러주세요.");
    }

    async streamsFor(room) {
        var play = room.play || {};
        var reason = gateOf(play) || lockedReason(room.media) || lockedReason(room.known);
        if (reason === "login") {
            await this.ensureLoggedIn(room.nick, true);
            room = await this.loadRoom(room.userId);
            play = room.play || {};
            reason = gateOf(play) || lockedReason(room.media) || lockedReason(room.known);
        }
        if (reason) throw new Error(lockedMessage(reason, room.nick));
        if (isBlocked(play)) {
            throw new Error("PandaTV가 이 네트워크를 차단해 방송을 제공하지 않습니다. 다른 연결로 다시 시도할 수 있습니다.");
        }
        if (isOffline(play) || play.media && play.media.isLive === false) {
            throw new Error(room.nick + " 님은 현재 방송 중이 아닙니다.");
        }
        var src = playlistUrl(play);
        if (!src) {
            if (play.result === false) {
                var msg = String(play.message || "").trim();
                throw new Error(msg ? ("PandaTV가 이 방송을 열지 못합니다 (" + msg + ").") : (room.nick + " 님은 현재 방송 중이 아닙니다."));
            }
            throw new Error(room.nick + " 님은 현재 방송 중이 아닙니다.");
        }
        var headers = this.playHeaders(room.userId);
        var read = await this.readVariants(src, headers);
        var variants = playlistVariants(read.body, src);
        var usedHeaders = read.headers;
        if (!variants.length) {
            if (read.body.indexOf("#EXTINF") === -1) throw new Error("PandaTV가 동영상 재생목록을 반환하지 않았습니다.");
            // 읽은 파일은 단 한 번 재생에만 유효할 수 있으므로 플레이어용 새 주소를 다시 요청함.
            var again = await this.play(room.userId, room.info.idx);
            var reason2 = gateOf(again);
            if (reason2) throw new Error(lockedMessage(reason2, room.nick));
            if (isOffline(again)) throw new Error(room.nick + " 님이 방금 방송을 종료했습니다.");
            var fresh = playlistUrl(again);
            if (!fresh) throw new Error(room.nick + " 님이 방금 방송을 종료했습니다.");
            var height = (again.media && again.media.sizeHeight) || (room.media && room.media.sizeHeight) || 0;
            return [{
                url: fresh,
                originalUrl: fresh,
                quality: height ? (height + "p") : "최대",
                headers: usedHeaders,
            }];
        }
        var videos = [];
        var seen = {};
        for (var i = 0; i < variants.length; i++) {
            if (!variants[i].url || seen[variants[i].url]) continue;
            seen[variants[i].url] = true;
            var item = {
                url: variants[i].url,
                originalUrl: variants[i].url,
                quality: qualityLabel(variants[i]),
                headers: usedHeaders,
            };
            if (variants[i].audio) item.audios = [{ file: variants[i].audio, label: "오디오" }];
            videos.push(item);
        }
        if (!videos.length) throw new Error("PandaTV가 동영상 재생목록을 반환하지 않았습니다.");
        return videos;
    }

    // TV에서는 브라우저가 Referer와 Origin을 보낼 수 없어 재생목록 CDN이 403을 반환하므로
    // 확장이 직접 내려받지 않는다. 해당 헤더를 포함한 마스터 URL을 Samsung 플레이어가 연다.
    // 휴대폰에서는 각 화질 변형을 직접 읽는다.
    tvVideo(room) {
        var play = room.play || {};
        var reason = gateOf(play) || lockedReason(room.media) || lockedReason(room.known);
        if (reason) throw new Error(lockedMessage(reason, room.nick));
        if (isBlocked(play)) {
            throw new Error("PandaTV가 이 네트워크를 차단해 방송을 제공하지 않습니다. 다른 연결로 다시 시도할 수 있습니다.");
        }
        if (isOffline(play) || (play.media && play.media.isLive === false)) {
            throw new Error(room.nick + " 님은 현재 방송 중이 아닙니다.");
        }
        var src = playlistUrl(play);
        if (!src) {
            if (play.result === false) {
                var msg = String(play.message || "").trim();
                throw new Error(msg ? ("PandaTV가 이 방송을 열지 못합니다 (" + msg + ").") : (room.nick + " 님은 현재 방송 중이 아닙니다."));
            }
            throw new Error(room.nick + " 님은 현재 방송 중이 아닙니다.");
        }
        var height = (play.media && play.media.sizeHeight) || (room.media && room.media.sizeHeight) || 0;
        return {
            url: src,
            originalUrl: src,
            quality: height ? (height + "p") : "최대",
            headers: this.playHeaders(room.userId),
        };
    }

    async getVideoList(url) {
        var userId = userFrom(url) || String(url || "").replace(/^\/+|\/+$/g, "");
        var room = await this.loadRoom(userId);
        // TV에서는 마스터 항목 하나만 반환해 기본 플레이어가 재생목록, 변형, 세그먼트 요청에
        // Referer와 Origin을 실어 가장 높은 화질로 시작하게 한다.
        // 휴대폰에서는 가장 높은 화질이 첫 번째로 오며 다른 화질도 선택할 수 있다. 자동 없음.
        if (this.onTv()) return [this.tvVideo(room)];
        return this.streamsFor(room);
    }

    getFilterList() {
        function opt(pairs) {
            var out = [];
            for (var i = 0; i < pairs.length; i++) {
                out.push({ type_name: "SelectOption", name: pairs[i][1], value: pairs[i][0] });
            }
            return out;
        }
        return [
            {
                type_name: "HeaderFilter",
                name: "인기/시청자 많은순은 시청자가 많은 방송 기준입니다. 최신순은 가장 최근에 시작한 방송입니다. 사이트 추천순, LIVE+, NEW BJ는 사이트의 정렬 필터이며, 카테고리는 사이트가 공개하는 분류입니다. BJ 이름이 첫 번째 태그로 표시되며, 누르거나 검색하거나 /play/… 링크를 붙여넣으면 채널로 이동합니다. 로그인 필요 시 웹뷰 로그인을 시도합니다.",
            },
            { type_name: "SelectFilter", name: "보기", state: 0, values: opt([["all", "전체 방송"], ["bookmark", "내 북마크 (로그인 필요)"]]) },
            { type_name: "SelectFilter", name: "정렬", state: 0, values: opt(SORTS) },
            { type_name: "SelectFilter", name: "카테고리", state: 0, values: opt(CATEGORIES) },
            { type_name: "SelectFilter", name: "인기/최신 탭 저장", state: 0, values: opt(TAB_SAVE_OPTIONS) },
        ];
    }

    getSourcePreferences() {
        return [
            {
                key: "pandatv_manual_cookie",
                editTextPreference: {
                    title: "Pandatv 쿠키",
                    summary: "sessKey 값만 넣어도 되며, 여러 쿠키를 넣을 때는 이름=값; 형태로 입력하세요. 웹뷰 로그인 성공 시 기존 수동 쿠키는 자동 초기화됩니다.",
                    value: "",
                    dialogTitle: "sessKey",
                    dialogMessage: "F12 > Application > Cookies > sessKey 값만 넣으세요.",
                    text: "",
                },
            },
        ];
    }
}
