const mangayomiSources = [
    {
        "name": "Chaturbate",
        "lang": "en",
        "baseUrl": "https://chaturbate.com",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=chaturbate.com",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.3.13",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/chaturbate.js",
    },
];

// Chaturbate 라이브 방송. 사이트가 직접 사용하는 JSON API 기반
const BASE = "https://chaturbate.com";
const PER_PAGE = 60;
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

const GENDERS = [
    ["f", "여성"],
    ["c", "커플"],
    ["", "전체"],
];

const HASHTAGS = [
    ["", "전체"],
    ["italian", "이탈리아(#italian)"],
    ["squirt", "스쿼트"],
    ["bigboobs", "큰 가슴"],
    ["lovense", "러브센스(인터랙티브 토이)"],
    ["milf", "MILF"],
    ["mature", "성숙한"],
    ["asian", "아시안"],
    ["latina", "라틴"],
    ["ebony", "흑인"],
    ["bigass", "큰 엉덩이"],
    ["curvy", "글래머"],
    ["bbw", "통통한 체형"],
    ["smalltits", "작은 가슴"],
    ["petite", "아담한 체형"],
    ["hairy", "털이 많은"],
    ["anal", "애널"],
    ["feet", "발"],
    ["lesbian", "레즈비언"],
    ["blonde", "금발"],
    ["redhead", "붉은 머리"],
    ["tattoo", "문신"],
    ["natural", "자연산"],
    ["bdsm", "BDSM"],
    ["domination", "도미네이션"],
    ["cosplay", "코스프레"],
    ["ohmibod", "OhMiBod"],
];

const SHOW_OPTIONS = [
    ["", "전체"],
    ["new", "신규만"],
    ["follow", "내 팔로우(라이브)"],
    ["follow_all", "내 팔로우(오프라인 포함)"],
    ["follow_off", "내 팔로우(오프라인만)"],
];

const SORT_OPTIONS = [
    ["default", "기본순"],
    ["viewers", "시청자 많은 순"],
];

const TAB_SAVE_OPTIONS = [
    ["0", "저장하지 않음"],
    ["1", "선택한 조건을 인기 탭에 저장"],
    ["2", "선택한 조건을 최신 탭에 저장"],
    ["3", "인기 탭 기본값 복원"],
    ["4", "최신 탭 기본값 복원"],
    ["5", "두 탭 모두 기본값 복원"],
];

const STATUS_TEXT = {
    public: "온라인",
    private: "프라이빗",
    hidden: "프라이빗",
    group: "그룹쇼",
    away: "자리 비움",
    offline: "오프라인",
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
        this.client = new Client();
        this._memPref = {};
    }

    get sourceKey() {
        return String((this.source && this.source.id) || "chaturbate");
    }

    pref(key) {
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

    setPref(key, value) {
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
        return {
            hasPop: this.pref("cb_pop_saved_" + k) === "1",
            popOpts: {
                gender: this.decodeVal(this.pref("cb_pop_gender_" + k), "f"),
                hashtag: this.decodeVal(this.pref("cb_pop_tag_" + k), ""),
                show: this.decodeVal(this.pref("cb_pop_show_" + k), ""),
                sortBy: this.decodeVal(this.pref("cb_pop_sort_" + k), "viewers"),
            },
            hasLatest: this.pref("cb_latest_saved_" + k) === "1",
            latestOpts: {
                gender: this.decodeVal(this.pref("cb_latest_gender_" + k), "c"),
                hashtag: this.decodeVal(this.pref("cb_latest_tag_" + k), ""),
                show: this.decodeVal(this.pref("cb_latest_show_" + k), ""),
                sortBy: this.decodeVal(this.pref("cb_latest_sort_" + k), "viewers"),
            },
        };
    }

    saveTabPrefix(prefix, opts) {
        var k = this.sourceKey;
        this.setPref("cb_" + prefix + "_saved_" + k, "1");
        this.setPref("cb_" + prefix + "_gender_" + k, this.encodeVal(opts.gender ?? "f"));
        this.setPref("cb_" + prefix + "_tag_" + k, this.encodeVal(opts.hashtag ?? ""));
        this.setPref("cb_" + prefix + "_show_" + k, this.encodeVal(opts.show ?? ""));
        this.setPref("cb_" + prefix + "_sort_" + k, this.encodeVal(opts.sortBy ?? "default"));
    }

    clearTabPrefix(prefix) {
        var k = this.sourceKey;
        this.setPref("cb_" + prefix + "_saved_" + k, "");
        this.setPref("cb_" + prefix + "_gender_" + k, "");
        this.setPref("cb_" + prefix + "_tag_" + k, "");
        this.setPref("cb_" + prefix + "_show_" + k, "");
        this.setPref("cb_" + prefix + "_sort_" + k, "");
    }

    formatOptsSummary(opts) {
        var parts = [
            labelOf(GENDERS, opts.gender, "전체"),
            labelOf(HASHTAGS, opts.hashtag, "전체"),
            labelOf(SORT_OPTIONS, opts.sortBy, "기본순"),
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

    buildRoomOpts(opts, extra) {
        var show = opts.show || "";
        return Object.assign({
            gender: opts.gender || "",
            hashtag: opts.hashtag || "",
            newCams: show === "new",
            follow: show === "follow" || show === "follow_all" || show === "follow_off",
            includeOffline: show === "follow_all" || show === "follow_off",
            offlineOnly: show === "follow_off",
            sortBy: opts.sortBy || "default",
        }, extra || {});
    }

    webCookie(origin) {
        try {
            if (typeof CookieManager !== "undefined" && CookieManager) {
                if (typeof CookieManager.getCookie === "function") {
                    var c1 = CookieManager.getCookie(origin || BASE);
                    if (c1) return String(c1).trim();
                }
                if (typeof CookieManager.get === "function") {
                    var c2 = CookieManager.get(origin || BASE);
                    if (c2) return String(c2).trim();
                }
            }
        } catch (e) {}
        return this.pref("cb_cookie") || "";
    }

    getHeaders(url) {
        var h = { "User-Agent": UA };
        var ck = this.webCookie(BASE);
        if (ck) h["Cookie"] = ck;
        return h;
    }

    headers(origin) {
        var h = {
            "User-Agent": UA,
            "Referer": (origin || BASE) + "/",
            "Accept-Language": "it-IT,it;q=0.9,en;q=0.8"
        };
        var ck = this.webCookie(origin || BASE);
        if (ck) h["Cookie"] = ck;
        return h;
    }

    hosts() {
        var first = this._host || BASE;
        var other = first === BASE ? "https://it.chaturbate.com" : BASE;
        return [first, other];
    }

    async json(path, check) {
        var hosts = this.hosts();
        var lastError = null, lastData;
        for (var i = 0; i < hosts.length; i++) {
            try {
                var data = await this.jsonFrom(hosts[i] + path, hosts[i]);
                lastData = data;
                if (check && data && !check(data)) continue;
                this._host = hosts[i];
                return data;
            } catch (e) {
                lastError = e;
            }
        }
        if (lastData !== undefined) return lastData;
        throw lastError;
    }

    async jsonFrom(url, origin) {
        var res;
        try {
            res = await this.client.get(url, this.headers(origin));
        } catch (e) {
            throw new Error("Chaturbate가 응답하지 않습니다(연결 문제). 네트워크를 확인하고 다시 시도를 눌러주세요.");
        }

        var body = String(res.body || "");

        if (
            ((res.statusCode === 401 || res.statusCode === 403 || res.statusCode === 451 || !/^\s*[\[{]/.test(body)) &&
                /verify your age|age[ _-]?verif|ageverif|visitors in italy|yoti|agekey|face ?scan|age_gate|agegate/i.test(body.slice(0, 200000))) ||
            (/^\s*\{/.test(body) &&
                /"(?:code|error|detail|status)"\s*:\s*"[^"]*age[ _-]?verif/i.test(body.slice(0, 2000)))
        ) {
            throw new Error(this.erroreEta());
        }

        if (res.statusCode === 403 || res.statusCode === 429 || /<title>\s*(just a moment|attention required)/i.test(body)) {
            throw new Error(this.erroreControllo());
        }
        if (res.statusCode === 404) return null;
        if (res.statusCode >= 400) {
            throw new Error("Chaturbate가 오류 " + res.statusCode + "(으)로 응답했습니다. 다시 시도를 눌러주세요.");
        }

        try {
            return JSON.parse(body);
        } catch (e) {
            throw new Error(this.errorePagina());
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

    async fetchFollowedCamsHtml() {
        var host = this._host || BASE;
        var names = [], seen = {};
        var paths = ["/followed-cams/", "/followed-cams/?offline=true"];
        for (var i = 0; i < paths.length; i++) {
            try {
                var res = await this.client.get(host + paths[i], this.headers(host));
                if (!res || res.statusCode < 200 || res.statusCode >= 300) continue;
                var html = String(res.body || "");
                var re = /href="\/([A-Za-z0-9_]{2,32})\/"/g;
                var m;
                while ((m = re.exec(html)) !== null) {
                    var u = m[1];
                    if (/^(api|auth|accounts|p|in|tags|b|c|f|m|s|t|sitemap|privacy|terms|2257|help|support|followed-cams)$/i.test(u)) continue;
                    if (!seen[u]) {
                        seen[u] = true;
                        names.push(u);
                    }
                }
            } catch (e) {}
        }
        return names;
    }

    async fetchFollowRooms(page, opts) {
        var base = "/api/ts/roomlist/room-list/?limit=" + PER_PAGE + "&offset=" + ((page - 1) * PER_PAGE);
        var check = function (d) {
            var r = (d && d.rooms) || [];
            return !r.length || r.some(function (x) { return x && x.is_following === true; });
        };

        // 1) 정상 동작이 확인된 팔로우(라이브) 목록을 먼저 확보
        var liveUrl = base + "&follow=true&enable_recommendations=false";
        if (opts.gender) liveUrl += "&genders=" + encodeURIComponent(opts.gender);
        if (opts.hashtag) liveUrl += "&hashtags=" + encodeURIComponent(opts.hashtag);
        var liveData = await this.json(liveUrl, check);
        var liveRooms = ((liveData && liveData.rooms) || []).filter(function (x) {
            return x && x.username && x.is_following === true;
        });

        if (!opts.includeOffline) {
            if (opts.keywords) {
                var kw0 = opts.keywords.toLowerCase();
                liveRooms = liveRooms.filter(function (x) {
                    return String(x.username || "").toLowerCase().indexOf(kw0) !== -1;
                });
            }
            return { rooms: liveRooms, total_count: (liveData && liveData.total_count) || liveRooms.length };
        }

        // 2) 오프라인 포함/전용: 이미 팔로우로 확인된 유저명 집합을 기준으로 삼아 비팔로우 방 유입 차단
        var followedSet = {};
        var merged = [], seen = {};
        for (var i = 0; i < liveRooms.length; i++) {
            var lr = liveRooms[i];
            followedSet[lr.username] = true;
            if (!seen[lr.username]) {
                seen[lr.username] = true;
                merged.push(lr);
            }
        }

        try {
            var offData = await this.json(base + "&follow=true&offline=true&enable_recommendations=false", check);
            var offRooms = (offData && offData.rooms) || [];
            for (var j = 0; j < offRooms.length; j++) {
                var oroom = offRooms[j];
                if (!oroom || !oroom.username || oroom.is_following !== true) continue;
                followedSet[oroom.username] = true;
                if (!seen[oroom.username]) {
                    seen[oroom.username] = true;
                    merged.push(Object.assign({}, oroom, {
                        current_show: oroom.current_show || "offline"
                    }));
                }
            }
        } catch (e) {}

        // 3) 팔로우 웹페이지에서 누락된 오프라인 팔로우 유저명 보완
        var pageFollows = await this.fetchFollowedCamsHtml();
        for (var k = 0; k < pageFollows.length; k++) {
            var uname = pageFollows[k];
            if (seen[uname]) continue;
            seen[uname] = true;
            merged.push({
                username: uname,
                is_following: true,
                current_show: "offline",
                num_users: null,
                img: "https://thumb.live.mmcdn.com/riw/" + uname + ".jpg"
            });
        }

        if (opts.keywords) {
            var kw = opts.keywords.toLowerCase();
            merged = merged.filter(function (x) {
                return String(x.username || "").toLowerCase().indexOf(kw) !== -1;
            });
        }

        return { rooms: merged, total_count: merged.length };
    }

    async rooms(page, opts, notice) {
        opts = opts || {};

        var data;
        if (opts.follow) {
            data = await this.fetchFollowRooms(page, opts);
        } else {
            var url = "/api/ts/roomlist/room-list/?limit=" + PER_PAGE +
                "&offset=" + ((page - 1) * PER_PAGE);
            if (opts.gender) url += "&genders=" + encodeURIComponent(opts.gender);
            if (opts.hashtag) url += "&hashtags=" + encodeURIComponent(opts.hashtag);
            if (opts.keywords) url += "&keywords=" + encodeURIComponent(opts.keywords);
            if (opts.newCams) url += "&new_cams=true";
            data = await this.json(url, null);
        }

        var rooms = (data && data.rooms) || [];

        if (opts.follow && page === 1) {
            if (!rooms.length) {
                throw new Error(opts.offlineOnly
                    ? "현재 오프라인인 팔로우 방이 없습니다."
                    : (opts.includeOffline
                        ? "팔로우한 방이 없거나 로그인이 필요합니다. 쿠키를 확인해 주세요."
                        : "현재 라이브 중인 팔로우 방이 없습니다. «내 팔로우(오프라인 포함)»를 선택해 보세요."));
            }
        }

        // 시청자 수 내림차순 정렬.
        // 현재 API에서 받아온 페이지 안에서 정렬하며, 전체 페이지를 통합 정렬하지는 않음.
        if (opts.sortBy === "viewers") {
            rooms.sort(function (a, b) {
                return (Number(b.num_users) || 0) - (Number(a.num_users) || 0);
            });
        }

        var list = rooms.filter(function (r) {
            if (!r || !r.username) return false;
            var isOff = !r.current_show || r.current_show === "offline";
            if (opts.offlineOnly) return isOff;
            if (opts.includeOffline) return true;
            return !r.current_show || r.current_show === "public";
        }).map(function (r) {
            var isOff = !r.current_show || r.current_show === "offline";
            var st = isOff ? "오프라인" : (STATUS_TEXT[r.current_show] || r.current_show);
            var extra = opts.follow
                ? " · " + st + (r.num_users != null && r.current_show === "public" ? " (" + r.num_users + "명)" : "")
                : (r.num_users != null ? " · 시청자 " + r.num_users + "명" : "");
            return {
                name: r.username + extra,
                imageUrl: r.img || "https://thumb.live.mmcdn.com/riw/" + r.username + ".jpg",
                link: "/" + r.username + "/",
            };
        });

        if (page === 1 && notice) {
            list.unshift({
                name: notice,
                imageUrl: "",
                link: "/#tab-notice",
            });
        }

        var total = (data && data.total_count) || 0;
        return {
            list: list,
            hasNextPage: rooms.length >= PER_PAGE && (!total || page * PER_PAGE < total)
        };
    }

    onTv() {
        try {
            return typeof Mly !== "undefined" && !!(Mly && Mly.runtime);
        } catch (e) {
            return false;
        }
    }

    erroreEta() {
        if (this.onTv()) {
            return "Chaturbate에서 연령 인증 또는 로그인이 필요합니다. «로그인»을 누르면 이 앱 안에서 페이지가 열립니다. Yoti(휴대폰 QR 코드 포함)를 완료하거나 계정에 로그인한 뒤 뒤로 가기를 눌러주세요. 인증 정보는 유지되며 우회할 수 없습니다.";
        }
        return "Chaturbate에서 연령 인증을 요구합니다(이탈리아 법적 의무). 웹뷰를 눌러 방법(Yoti, Face Scan, AgeKey) 중 하나를 선택해 완료한 뒤 돌아와서 다시 시도를 눌러주세요. 일정 시간 비활성 상태 후 사이트가 다시 요구할 수 있습니다.";
    }

    erroreControllo() {
        if (this.onTv()) {
            return "Chaturbate에서 브라우저 확인을 요구합니다. «로그인»을 눌러 페이지에서 확인을 완료한 뒤 뒤로 가기를 눌러주세요. 유지되며 우회할 수 없습니다.";
        }
        return "Chaturbate에서 보안 확인을 요구합니다. 웹뷰를 눌러 통과한 뒤 다시 시도를 눌러주세요.";
    }

    errorePagina() {
        if (this.onTv()) {
            return "Chaturbate가 데이터 대신 웹페이지를 반환했습니다. 연령 인증이나 확인이 필요합니다. «로그인»을 눌러 완료한 뒤 뒤로 가기를 눌러주세요. 정보가 유지됩니다.";
        }
        return "Chaturbate가 목록 대신 웹페이지를 반환했습니다. 연령 또는 보안 인증이 필요할 수 있습니다. 웹뷰를 눌러 완료한 뒤 다시 시도를 눌러주세요.";
    }

    async getPopular(page) {
        var prefs = this.tabPrefs;
        if (prefs.hasPop) {
            return this.rooms(page, this.buildRoomOpts(prefs.popOpts));
        }
        return this.rooms(page, { gender: "f", sortBy: "viewers" });
    }

    async getLatestUpdates(page) {
        var prefs = this.tabPrefs;
        if (prefs.hasLatest) {
            return this.rooms(page, this.buildRoomOpts(prefs.latestOpts));
        }
        return this.rooms(page, { gender: "c", sortBy: "viewers" });
    }

    async search(query, page, filters) {
        var text = String(query || "").trim();

        var gender = this.pick(filters, "성별", "f");
        var hashtag = this.pick(filters, "해시태그", "");
        var show = this.pick(filters, "표시", "");
        var sortBy = this.pick(filters, "정렬", "default");
        var notice = page === 1 ? this.applyTabSave(filters, {
            gender: gender,
            hashtag: hashtag,
            show: show,
            sortBy: sortBy,
        }) : "";

        // 방 링크를 검색창에 붙여넣으면 해당 방으로 이동
        var m = text.match(/chaturbate\.com\/([A-Za-z0-9_]+)/i);
        if (m) {
            var list = [{
                name: m[1],
                imageUrl: "https://thumb.live.mmcdn.com/riw/" + m[1] + ".jpg",
                link: "/" + m[1] + "/"
            }];
            if (notice) {
                list.unshift({
                    name: notice,
                    imageUrl: "",
                    link: "/#tab-notice",
                });
            }
            return {
                list: list,
                hasNextPage: false
            };
        }

        return this.rooms(page, this.buildRoomOpts({
            gender: gender,
            hashtag: hashtag,
            show: show,
            sortBy: sortBy,
        }, { keywords: text }), notice);
    }

    user(url) {
        var raw = String(url || "").split("#")[0];
        var m = raw.match(/(?:chaturbate\.com)?\/?([A-Za-z0-9_]+)\/?$/);
        return m ? m[1] : "";
    }

    async context(user) {
        var ctx = await this.json("/api/chatvideocontext/" + user + "/");
        if (!ctx) throw new Error("Chaturbate에서 «" + user + "» 방을 찾을 수 없습니다.");
        return ctx;
    }

    async getDetail(url) {
        var user = this.user(url);
        if (!user) throw new Error("인식할 수 없는 Chaturbate 링크입니다.");

        var ctx = await this.context(user);
        var status = String(ctx.room_status || "offline");
        var live = status === "public" && !!ctx.hls_source;
        var statusText = STATUS_TEXT[status] || "오프라인";
        var lines = [statusText];

        if (ctx.room_title) {
            lines.push(String(ctx.room_title).replace(/<[^>]+>/g, "").trim());
        }
        if (ctx.num_viewers) lines.push("시청자 " + ctx.num_viewers + "명");

        return {
            name: user,
            imageUrl: "https://thumb.live.mmcdn.com/riw/" + user + ".jpg",
            link: "/" + user + "/",
            description: lines.join("\n\n"),
            genre: ["라이브"],
            status: live ? 0 : 5,
            chapters: [{
                name: live ? "▶ 라이브 방송" : "라이브 방송 (" + statusText.toLowerCase() + ")",
                url: "/" + user + "/"
            }]
        };
    }

    async getVideoList(url) {
        if (this.onTv()) return this.videoOnTv(url);

        var user = this.user(url);
        var ctx = await this.context(user);

        if (ctx.room_status !== "public" || !ctx.hls_source) {
            var st = STATUS_TEXT[ctx.room_status] || "오프라인";
            throw new Error(user + " 님은 현재 공개 라이브 중이 아닙니다(" + st.toLowerCase() + "). 나중에 다시 시도하거나 다른 방을 선택해 주세요.");
        }

        var src = String(ctx.hls_source);
        var headers = {
            "Referer": BASE + "/" + user + "/",
            "Origin": BASE,
            "User-Agent": UA
        };

        var auto = {
            url: src,
            originalUrl: src,
            quality: "자동",
            headers: headers
        };

        var variants = await this.readVariants(src, headers);

        if (!variants.length || !variants[0].audio) {
            var again = await this.context(user);
            if (!again.hls_source) throw new Error(user + " 님이 방금 방송을 종료했습니다.");
            variants = await this.readVariants(String(again.hls_source), headers);
            if (!variants.length || !variants[0].audio) {
                return [await this.freshAuto(user, auto)];
            }
        }

        var first = variants.filter(function (v) {
            return v.height <= 1080;
        })[0] || variants[variants.length - 1];

        var ordered = [first].concat(variants.filter(function (v) {
            return v !== first;
        }));

        var audio = first.audio || variants[0].audio;

        return ordered.map(function (v) {
            return {
                url: v.url,
                originalUrl: v.url,
                quality: v.height + "p" + (v.fps >= 50 ? "60" : ""),
                headers: headers,
                audios: [{ file: audio, label: "오디오" }]
            };
        });
    }

    async videoOnTv(url) {
        var user = this.user(url);
        var ctx = await this.context(user);

        if (ctx.room_status !== "public" || !ctx.hls_source) {
            var st = STATUS_TEXT[ctx.room_status] || "오프라인";
            throw new Error(user + " 님은 현재 공개 라이브 중이 아닙니다(" + st.toLowerCase() + "). 나중에 다시 시도하거나 다른 방을 선택해 주세요.");
        }

        var headers = {
            "Referer": BASE + "/" + user + "/",
            "Origin": BASE,
            "User-Agent": UA
        };

        var picked = await this.bestVariant(String(ctx.hls_source), headers);

        if (!picked) {
            var again = await this.context(user);
            if (!again.hls_source) throw new Error(user + " 님이 방금 방송을 종료했습니다.");
            picked = await this.bestVariant(String(again.hls_source), headers);

            if (!picked) {
                var fresh = String(again.hls_source);
                return [{
                    url: fresh,
                    originalUrl: fresh,
                    quality: "최대",
                    headers: headers
                }];
            }
        }

        var label = picked.height
            ? (picked.height + "p" + (picked.fps >= 50 ? "60" : ""))
            : "최대";

        var item = {
            url: picked.url,
            originalUrl: picked.url,
            quality: label,
            headers: headers
        };

        if (picked.audio) {
            item.audios = [{ file: picked.audio, label: "오디오" }];
        }

        return [item];
    }

    async bestVariant(src, headers) {
        var master = "";
        try {
            master = String((await this.client.get(src, headers)).body || "");
        } catch (e) {}

        var list = this.variants(master, src);
        if (!list.length) return null;

        var withAudio = list.filter(function (v) {
            return v.audio;
        });

        return (withAudio.length ? withAudio : list)[0];
    }

    async readVariants(src, headers) {
        var master = "";
        try {
            master = String((await this.client.get(src, headers)).body || "");
        } catch (e) {}

        return this.variants(master, src);
    }

    async freshAuto(user, auto) {
        var ctx = await this.context(user);
        if (!ctx.hls_source) throw new Error(user + " 님이 방금 방송을 종료했습니다.");

        auto.url = auto.originalUrl = String(ctx.hls_source);
        return auto;
    }

    variants(master, src) {
        var origin = (src.match(/^https?:\/\/[^\/]+/) || [""])[0];

        var abs = function (u) {
            return /^https?:\/\//i.test(u)
                ? u
                : origin + (u.charAt(0) === "/" ? "" : "/") + u;
        };

        var audios = {};
        var am = /#EXT-X-MEDIA:([^\n]*TYPE=AUDIO[^\n]*)/g;
        var a;

        while ((a = am.exec(master)) !== null) {
            var g = (a[1].match(/GROUP-ID="([^"]+)"/) || ["", ""])[1];
            var u = (a[1].match(/URI="([^"]+)"/) || ["", ""])[1];

            if (g && u && !audios[g]) audios[g] = abs(u);
        }

        var lines = master.split(/\r?\n/);
        var out = [];

        for (var i = 0; i < lines.length; i++) {
            if (lines[i].indexOf("#EXT-X-STREAM-INF:") !== 0) continue;

            var info = lines[i];
            var next = (lines[i + 1] || "").trim();
            if (!next || next.charAt(0) === "#") continue;

            var res = info.match(/RESOLUTION=\d+x(\d+)/);

            out.push({
                height: res ? parseInt(res[1], 10) : 0,
                fps: parseFloat((info.match(/FRAME-RATE=([\d.]+)/) || ["", "0"])[1]) || 0,
                bandwidth: parseInt((info.match(/BANDWIDTH=(\d+)/) || ["", "0"])[1], 10) || 0,
                url: abs(next),
                audio: audios[(info.match(/AUDIO="([^"]+)"/) || ["", ""])[1]] || ""
            });
        }

        out.sort(function (x, y) {
            return y.height - x.height ||
                y.fps - x.fps ||
                y.bandwidth - x.bandwidth;
        });

        return out;
    }

    getFilterList() {
        var options = function (pairs) {
            return pairs.map(function (p) {
                return {
                    type_name: "SelectOption",
                    name: p[1],
                    value: p[0]
                };
            });
        };

        return [
            {
                type_name: "HeaderFilter",
                name: "이름이나 키워드를 입력하거나 방 링크를 붙여넣으세요. «내 팔로우»는 로그인이 필요합니다. 웹뷰를 눌러 Chaturbate에 로그인하세요."
            },
            {
                type_name: "SelectFilter",
                name: "성별",
                state: 0,
                values: options(GENDERS)
            },
            {
                type_name: "SelectFilter",
                name: "해시태그",
                state: 0,
                values: options(HASHTAGS)
            },
            {
                type_name: "SelectFilter",
                name: "표시",
                state: 0,
                values: options(SHOW_OPTIONS)
            },
            {
                type_name: "SelectFilter",
                name: "정렬",
                state: 0,
                values: options(SORT_OPTIONS)
            },
            {
                type_name: "SelectFilter",
                name: "인기/최신 탭 저장",
                state: 0,
                values: options(TAB_SAVE_OPTIONS)
            }
        ];
    }

    getSourcePreferences() {
        return [
            {
                key: "cb_cookie",
                editTextPreference: {
                    title: "Chaturbate 쿠키 (선택)",
                    summary: "웹뷰 로그인 후에도 팔로우 목록이 비로그인으로 뜰 때 Cookie 헤더 값을 붙여넣으세요.",
                    value: "",
                    dialogTitle: "Cookie",
                    dialogMessage: "브라우저/웹뷰의 Chaturbate 쿠키 문자열을 입력하세요"
                }
            }
        ];
    }
}
