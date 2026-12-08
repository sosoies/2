const mangayomiSources = [{
    "name": "Pixiv",
    "lang": "ko",
    "baseUrl": "https://www.pixiv.net",
    "apiUrl": "",
    "iconUrl": "https://www.pixiv.net/favicon.ico",
    "typeSource": "single",
    "itemType": 0,
    "isNsfw": true,
    "version": "0.1.8",
    "dateFormat": "",
    "dateFormatLocale": "",
    "pkgPath": "manga/src/ko/pixiv.js"
}];

// Tachiyomi(keiyoushi) Pixiv -> Mangayomi 포팅 (사이트 기본 필터 및 R-18 확장판)
// 링크 및 단축키 규칙:
//   /artworks/{id} 또는 aid:{id}      : 단일 작품 (챕터 1개)
//   /user/{uid}/series/{sid} 또는 sid:{id} : 시리즈 (챕터 = 시리즈 내 작품)
//   /users/{uid} 또는 user:{id}       : 작가 (챕터 = 작가의 작품 전체)

const PX_BASE = "https://www.pixiv.net";
const PX_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const PX_UA_DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const PX_QUALITY = ["thumb_mini", "small", "regular", "original"];

// getFilterList 의 인덱스와 반드시 일치해야 합니다.
const F = {
    SPECIAL: 1,
    TYPE: 2,
    TAGS: 3,
    TAGMODE: 4,
    USERS: 6,
    RATING: 7,
    AI: 8,
    SORT: 9,
    BEFORE: 10,
    AFTER: 11,
};

class DefaultExtension extends MProvider {
    // ───────────── 공통 유틸 ─────────────
    _pref(key, def) {
        try {
            const v = new SharedPreferences().get(key);
            return (v === undefined || v === null || v === "") ? def : v;
        } catch (e) {
            return def;
        }
    }

    _lang() {
        return (this.source && this.source.lang) ? this.source.lang : "ko";
    }

    _cookie() {
        return String(this._pref("pref_cookie", "")).replace(/[\r\n]+/g, "").trim();
    }

    // Mangayomi Dart 측 String? 타입 오류 방지용 문자열 추출기
    _str(v, def) {
        const fallback = def !== undefined ? def : "";
        if (v === undefined || v === null) return fallback;
        if (typeof v === "string") return v;
        if (typeof v === "number" || typeof v === "boolean") return String(v);
        if (typeof v === "object") {
            const keys = ["original", "regular", "large", "medium", "small", "thumb_mini", "square_medium", "url", "thumb", "image", "name", "title"];
            for (const k of keys) {
                if (typeof v[k] === "string" && v[k]) return v[k];
            }
            return fallback;
        }
        return fallback;
    }

    _headers(desktop) {
        const h = {
            "Referer": PX_BASE + "/discovery",
            "User-Agent": desktop ? PX_UA_DESKTOP : PX_UA,
            "Accept": "application/json, text/plain, */*",
            "X-Requested-With": "XMLHttpRequest",
        };
        const ck = this._cookie();
        if (ck) {
            h["Cookie"] = ck.indexOf("=") >= 0 ? ck : "PHPSESSID=" + ck;
            const mu = ck.match(/PHPSESSID=(\d+)_/) || ck.match(/^(\d+)_/);
            if (mu) h["x-user-id"] = mu[1];
        }
        return h;
    }

    getHeaders(url) {
        return {
            "Referer": PX_BASE + "/",
            "User-Agent": PX_UA,
        };
    }

    _url(path, params) {
        let u = PX_BASE + path;
        const parts = [];
        const all = Object.assign({ lang: this._lang() }, params || {});
        for (const k in all) {
            const v = all[k];
            if (v === undefined || v === null || v === "") continue;
            parts.push(k + "=" + encodeURIComponent(v));
        }
        if (parts.length) u += (u.indexOf("?") >= 0 ? "&" : "?") + parts.join("&");
        return u;
    }

    async _get(url, headers) {
        const res = await new Client().get(url, headers || this._headers(false));
        return res.body;
    }

    async _json(url, headers, contextLabel) {
        const body = await this._get(url, headers);
        const raw = String(body || "").trim();
        let j;
        try {
            j = JSON.parse(raw);
        } catch (e) {
            const label = contextLabel ? contextLabel + " " : "";
            throw new Error(label + "응답을 해석할 수 없습니다. (로그인 쿠키 만료 또는 차단 여부를 확인해 주세요)");
        }
        if (j && j.error) {
            const label = contextLabel ? contextLabel + " " : "";
            throw new Error(label + "API 오류: " + (j.message || "알 수 없는 오류"));
        }
        return j && j.body !== undefined ? j.body : j;
    }

    _text(html) {
        const raw = this._str(html, "");
        if (!raw) return "";
        return raw
            .replace(/<br\s*\/?>/gi, "\n")
            .replace(/<\/p>/gi, "\n")
            .replace(/<[^>]+>/g, "")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
            .replace(/&#0?39;/g, "'")
            .replace(/&nbsp;/g, " ")
            .replace(/&amp;/g, "&")
            .trim();
    }

    _escapeRegex(s) {
        return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    _pickList(body) {
        if (!body) return [];
        if (Array.isArray(body)) return body;
        const keys = ["illusts", "illust_details", "latest", "series_contents", "works"];
        for (const k of keys) if (Array.isArray(body[k])) return body[k];
        return [];
    }

    // 일러스트 목록 -> Mangayomi 목록 (시리즈는 1개로 묶음)
    _toMangas(list, seen) {
        const out = [];
        for (const q of list) {
            if (!q || q.is_ad_container || !q.id) continue;
            const s = q.series;
            if (s && s.id) {
                const sid = String(s.id);
                if (seen.has("s" + sid)) continue;
                seen.add("s" + sid);
                const uid = this._str(s.userId || s.user_id || (q.author_details && q.author_details.user_id), "0");
                const cover = this._str(s.coverImage) || this._str(q.url) || this._str(q.thumb);
                out.push({
                    name: this._str(s.title, "(제목 없음)"),
                    link: "/user/" + uid + "/series/" + sid,
                    imageUrl: cover,
                });
            } else {
                const key = "a" + q.id;
                if (seen.has(key)) continue;
                seen.add(key);
                const img = this._str(q.url) || this._str(q.thumb);
                out.push({
                    name: this._str(q.title, "(제목 없음)"),
                    link: "/artworks/" + String(q.id),
                    imageUrl: img,
                });
            }
        }
        return out;
    }

    _state() {
        if (!this._st) this._st = { seen: new Set(), sig: null, next: 1, userIds: null };
        return this._st;
    }

    _matchIllustType(item, filterType) {
        if (!filterType) return true;
        const t = item && (item.illustType !== undefined ? item.illustType : item.illust_type);
        if (t === undefined || t === null) return true;
        if (filterType === "illust") return Number(t) === 0;
        if (filterType === "manga") return Number(t) === 1;
        if (filterType === "ugoira") return Number(t) === 2;
        return true;
    }

    // /ajax/illust/{id} (데스크톱 API) 응답을 목록 카드 형태로 변환
    _cardFromAjaxIllust(b, id) {
        if (!b) return null;
        const urls = b.urls || {};
        const tags = (b.tags && Array.isArray(b.tags.tags)) ? b.tags.tags.map((t) => this._str(t.tag)) : [];
        const nav = b.seriesNavData;
        return {
            id: b.illustId || b.id || id,
            title: this._str(b.illustTitle || b.title, "(제목 없음)"),
            url: this._str(urls.small) || this._str(urls.regular) || this._str(urls.thumb_mini) || this._str(urls.original),
            tags: tags,
            illustType: b.illustType,
            series: nav && nav.seriesId ? { id: nav.seriesId, title: this._str(nav.title, "(제목 없음)"), userId: b.userId } : null,
            author_details: { user_id: b.userId, user_name: this._str(b.userName) },
        };
    }

    // 디스커버리(추천 작품) 로더 - pixiv.net/discovery?mode=r18|all 대응
    async _fetchDiscovery(mode, f, seen, page) {
        const hasCookie = Boolean(this._cookie());
        if (mode === "r18" && !hasCookie) {
            throw new Error("R-18 디스커버리를 보려면 로그인 쿠키(PHPSESSID)가 필요합니다. 확장 설정에서 입력해 주세요.");
        }

        const targetMode = mode === "r18" ? "r18" : "all";
        const h = this._headers(true);
        h["Referer"] = PX_BASE + "/discovery" + (targetMode === "r18" ? "?mode=r18" : "");
        const countItems = (b) => {
            if (!b) return 0;
            const n = (v) => Array.isArray(v) ? v.length : (v && typeof v === "object" ? Object.keys(v).length : 0);
            return n(b.illusts) + n(b.artworks) + n(b.recommendedIllusts) + n(b.nextIds) + n(b.thumbnails && b.thumbnails.illust);
        };
        const attempts = [
            { headers: h, params: { mode: targetMode, limit: 60 } },
            { headers: h, params: { mode: targetMode, limit: 48, lang: "ja" } },
            { headers: this._headers(false), params: { mode: targetMode, limit: 48 } },
        ];
        let body = null;
        for (const at of attempts) {
            try {
                body = await this._json(this._url("/ajax/discovery/artworks", at.params), at.headers, "디스커버리");
            } catch (e) {
                body = null;
                continue;
            }
            if (countItems(body) > 0) break;
        }
        if (body === null) {
            body = await this._json(this._url("/ajax/discovery/artworks", { mode: targetMode, limit: 60 }), h, "디스커버리");
        }

        const typeFilter = f && f.type ? f.type : "";
        const hasMore = page < 5; // 디스커버리는 호출할 때마다 새 추천이 내려옵니다.
        const toList = (v) => Array.isArray(v) ? v : (v && typeof v === "object" ? Object.values(v) : []);
        const isCard = (w) => w && typeof w === "object" && w.id && !w.isAdContainer && !w.is_ad_container;
        const toCard = (w) => ({
            id: w.id,
            title: this._str(w.title, "(제목 없음)"),
            url: this._str(w.url) || this._str(w.urls),
            tags: w.tags,
            illustType: w.illustType !== undefined ? w.illustType : w.illust_type,
            series: w.seriesId ? { id: w.seriesId, title: this._str(w.seriesTitle, "(제목 없음)"), userId: w.userId } : (w.series || null),
            author_details: w.author_details || { user_id: w.userId, user_name: this._str(w.userName) },
        });
        const finish = (cards) => {
            const kept = cards.filter((c) => this._matchIllustType(c, typeFilter));
            return kept.length ? { list: this._toMangas(kept, seen), hasNextPage: hasMore } : null;
        };

        // 1) thumbnails.illust 등 작품 카드가 바로 들어 있는 경우
        let works = [];
        if (body) {
            for (const v of [body.illusts, body.artworks, body.thumbnails && body.thumbnails.illust, body.thumbnails && body.thumbnails.illusts, body.thumbnails && body.thumbnails.artworks]) {
                for (const w of toList(v)) works.push(w);
            }
        }
        works = works.filter(isCard);
        let res = finish(works.map(toCard));
        if (res) return res;

        // 2) recommendedIllusts 등: 카드(객체)이거나 ID 목록
        let rawList = [];
        if (body) {
            for (const key of ["recommendedIllusts", "illustIds", "nextIds", "recommendedIds"]) {
                const l = toList(body[key]);
                if (l.length) {
                    rawList = l;
                    break;
                }
            }
        }

        const cards = [];
        const idOnly = [];
        for (const r of rawList) {
            if (r !== null && typeof r === "object") {
                if (isCard(r) && (r.title || r.url || r.urls)) cards.push(toCard(r));
                else {
                    const id = r.illustId || r.id;
                    if (id) idOnly.push(String(id));
                }
            } else if (r !== undefined && r !== null && r !== "") {
                idOnly.push(String(r));
            }
        }
        res = finish(cards);
        if (res) return res;

        if (idOnly.length) {
            const ids = idOnly.slice(0, 60);
            const byId = {};
            for (let i = 0; i < ids.length; i += 30) {
                const chunk = ids.slice(i, i + 30);
                const q = chunk.map((id) => "illust_ids[]=" + encodeURIComponent(id)).join("&");
                try {
                    const detailBody = await this._json(this._url("/touch/ajax/illust/details/many") + "&" + q, this._headers(false), "디스커버리 상세");
                    for (const d of this._pickList(detailBody)) if (d && d.id) byId[String(d.id)] = d;
                } catch (e) {
                    // 아래 개별 조회로 폴백
                }
            }
            res = finish(ids.map((id) => byId[id]).filter((x) => x));
            if (res) return res;

            // 3) 터치 API 가 R-18 상세를 주지 않는 경우: 작품별 데스크톱 API 로 개별 조회
            const single = [];
            for (const id of ids.slice(0, 24)) {
                try {
                    const b = await this._json(this._url("/ajax/illust/" + id), this._headers(true), "작품 조회");
                    const c = this._cardFromAjaxIllust(b, id);
                    if (c && c.id) single.push(c);
                } catch (e) {
                    // 개별 실패는 건너뜀
                }
            }
            res = finish(single);
            if (res) return res;
        }

        if ((works.length || cards.length) && typeFilter) {
            throw new Error("디스커버리 결과가 '작품 종류' 필터와 맞지 않습니다. 작품 종류를 '전체'로 바꿔 보세요.");
        }

        // 원인 파악용 진단 정보
        const sample = rawList.length ? JSON.stringify(rawList[0]).slice(0, 160) : "-";
        const thumbN = body && body.thumbnails ? toList(body.thumbnails.illust).length : 0;
        throw new Error(
            "디스커버리 추천을 불러오지 못했습니다. (thumbnails.illust: " + thumbN +
            "개, recommendedIllusts: " + rawList.length + "개, 첫 항목: " + sample + ")"
        );
    }

    // 웹 랭킹 JSON(/ranking.php?mode=...&p=...&format=json) 로더 (남성 인기 등 touch API 미지원 모드용)
    async _fetchWebRankingIds(mode, page) {
        const h = this._headers(true);
        const url = this._url("/ranking.php", { mode: mode, p: page, format: "json" });
        const body = await this._get(url, h);
        let j;
        try {
            j = JSON.parse(body);
        } catch (e) {
            throw new Error("Pixiv 랭킹 응답을 해석할 수 없습니다. (로그인 쿠키 만료 또는 R-18 권한 여부를 확인해 주세요)");
        }
        if (j.error) throw new Error("Pixiv API 오류: " + (j.message || "랭킹을 찾을 수 없습니다."));
        const contents = Array.isArray(j.contents) ? j.contents : [];
        return contents.map((c) => c && c.illust_id).filter((id) => id !== undefined && id !== null).map(String);
    }

    // 랭킹 공통 로더
    async _fetchRanking(mode, type, page, seen) {
        let ids = [];
        if (mode === "male" || mode === "male_r18") {
            ids = await this._fetchWebRankingIds(mode, page);
        } else {
            const tryTypes = type ? [type] : ["manga", "illust"];
            let rank = null;
            let lastErr = null;
            for (const t of tryTypes) {
                try {
                    rank = await this._json(this._url("/touch/ajax/ranking/illust", { mode: mode, type: t, page: page }), this._headers(false), "랭킹");
                    lastErr = null;
                    break;
                } catch (e) {
                    lastErr = e;
                }
            }
            if (lastErr) throw lastErr;
            ids = ((rank && rank.ranking) || []).map((r) => String(r.illustId));
        }

        if (!ids.length) return { list: [], hasNextPage: false };

        const byId = {};
        for (let i = 0; i < ids.length; i += 30) {
            const chunk = ids.slice(i, i + 30);
            const q = chunk.map((id) => "illust_ids[]=" + encodeURIComponent(id)).join("&");
            const body = await this._json(this._url("/touch/ajax/illust/details/many") + "&" + q, this._headers(false), "랭킹 상세");
            for (const d of this._pickList(body)) if (d && d.id) byId[String(d.id)] = d;
        }
        const ordered = ids.map((id) => byId[id]).filter((x) => x);
        return { list: this._toMangas(ordered, seen), hasNextPage: true };
    }

    // ───────────── 인기 (기본: R-18 일간 만화 랭킹, 비로그인 시 일반 일간으로 폴백) ─────────────
    async getPopular(page) {
        const st = this._state();
        if (page === 1) {
            st.seen = new Set();
            st.sig = "popular";
            st.userIds = null;
        }
        const mode = this._cookie() ? "daily_r18" : "daily";
        return await this._fetchRanking(mode, "manga", page, st.seen);
    }

    // ───────────── 최신 (최소 15개 한계 보완: 검색 최신순으로 추가 확보) ─────────────
    async getLatestUpdates(page) {
        const st = this._state();
        if (page === 1) {
            st.seen = new Set();
            st.sig = "latest";
            st.userIds = null;
        }
        const seen = st.seen;
        const list = [];

        if (page === 1) {
            try {
                const body = await this._json(this._url("/touch/ajax/latest", { type: "manga" }), this._headers(false), "최신");
                for (const item of this._toMangas(this._pickList(body), seen)) list.push(item);
            } catch (e) {
                // 최신 API 실패 시 검색 최신순으로 진행
            }
        }

        try {
            const searchBody = await this._json(this._url("/touch/ajax/search/illusts", {
                word: "manga",
                s_mode: "s_tag",
                type: "manga",
                order: "date_d",
                mode: this._cookie() ? "all" : "safe",
                p: page,
            }), this._headers(false), "최신 확장");
            const raw = this._pickList(searchBody).filter((d) => d && d.id && !d.is_ad_container);
            for (const item of this._toMangas(raw, seen)) list.push(item);
            return { list: list, hasNextPage: raw.length > 0 };
        } catch (e) {
            return { list: list, hasNextPage: false };
        }
    }

    // ───────────── 검색 및 특수 목록(디스커버리/랭킹/팔로우/북마크) ─────────────
    async search(query, page, filters) {
        const q = (query || "").trim();

        // 딥링크 (픽시브 링크, aid:123, user:123, sid:123)
        const deep = await this._deepLink(q);
        if (deep) return { list: [deep], hasNextPage: false };

        const f = this._readFilters(filters);
        const st = this._state();
        const sig = JSON.stringify([q, f]);
        if (page === 1 || st.sig !== sig) {
            st.sig = sig;
            st.seen = new Set();
            st.next = page;
            st.userIds = null;
        }

        // 특수 목록 / 랭킹 / 디스커버리 모드 처리
        if (f.special) {
            return await this._handleSpecialMode(f, page, st.seen);
        }

        // 작가 필터만 있고 검색어가 비어 있으면 해당 작가(들)의 작품 목록 반환
        if (!q && f.users) return await this._searchUserWorks(f.users, f, page, st);

        const word = [q, f.tags].filter((x) => x).join(" ") || "??";

        // 클라이언트 측 필터 (태그/작가명)
        const preds = [];
        if (f.tags) {
            const words = f.tags.split(" ").filter((x) => x);
            if (f.sMode === "s_tag") {
                const re = new RegExp(words.map((w) => this._escapeRegex(w)).join("|"), "i");
                preds.push((d) => (d.tags || []).some((t) => re.test(t)));
            } else if (f.sMode === "s_tag_full") {
                preds.push((d) => words.every((w) => (d.tags || []).indexOf(w) >= 0));
            }
        }
        if (f.users) {
            const words = f.users.split(" ").filter((x) => x);
            const re = new RegExp(words.map((w) => this._escapeRegex(w)).join("|"), "i");
            preds.push((d) => d.author_details && re.test(this._str(d.author_details.user_name)));
        }

        let list = [];
        let hasNext = true;
        let tries = 0;
        const maxTries = preds.length ? 6 : 1;
        while (!list.length && hasNext && tries < maxTries) {
            const p = preds.length ? st.next : page;
            const body = await this._json(this._url("/touch/ajax/search/illusts", {
                word: word,
                s_mode: f.sMode,
                type: f.type,
                order: f.order,
                mode: f.mode,
                ai_type: f.aiType,
                ecd: f.before,
                scd: f.after,
                p: p,
            }), this._headers(false), "검색");
            const raw = this._pickList(body).filter((d) => d && d.id && !d.is_ad_container);
            if (!raw.length) {
                hasNext = false;
                break;
            }
            st.next = p + 1;
            const kept = preds.length ? raw.filter((d) => preds.every((fn) => fn(d))) : raw;
            list = this._toMangas(kept, st.seen);
            tries++;
        }
        return { list: list, hasNextPage: hasNext };
    }

    // 디스커버리 / 랭킹 / 팔로우 신작 / 내 북마크 처리
    async _handleSpecialMode(f, page, seen) {
        const sp = f.special;

        // 0) 디스커버리(추천 작품)
        if (sp === "discovery_all") {
            return await this._fetchDiscovery("all", f, seen, page);
        }
        if (sp === "discovery_r18") {
            return await this._fetchDiscovery("r18", f, seen, page);
        }

        // 1) 각종 랭킹
        if (sp.indexOf("rank_") === 0) {
            const mode = sp.replace("rank_", "");
            return await this._fetchRanking(mode, f.type, page, seen);
        }

        // 로그인 필수 기능 체크
        if (!this._cookie()) {
            throw new Error("이 목록을 보려면 로그인 쿠키(PHPSESSID)가 필요합니다. 확장 설정에서 입력해 주세요.");
        }

        // 2) 팔로우한 작가 신작
        if (sp === "follow_latest") {
            const body = await this._json(this._url("/ajax/follow_latest/illust", {
                p: page,
                mode: f.mode === "r18" ? "r18" : "all",
            }), this._headers(true), "팔로우 신작");
            const works = (body && body.thumbnails && body.thumbnails.illust) || [];
            const mapped = works.map((w) => ({
                id: w.id,
                title: this._str(w.title, "(제목 없음)"),
                url: this._str(w.url) || this._str(w.urls),
                series: w.seriesId ? { id: w.seriesId, title: this._str(w.seriesTitle, "(제목 없음)"), userId: w.userId } : null,
                author_details: { user_id: w.userId, user_name: this._str(w.userName) },
            }));
            return { list: this._toMangas(mapped, seen), hasNextPage: works.length > 0 };
        }

        // 3) 내 북마크 (공개 / 비공개)
        if (sp === "bookmark_public" || sp === "bookmark_private") {
            const rest = sp === "bookmark_private" ? "hide" : "show";
            const limit = 48;
            const offset = (page - 1) * limit;
            const mUid = this._cookie().match(/PHPSESSID=(\d+)_/) || this._cookie().match(/^(\d+)_/);
            const uid = mUid ? mUid[1] : null;
            if (!uid) throw new Error("쿠키에서 사용자 ID를 찾을 수 없습니다. PHPSESSID 값을 다시 확인해 주세요.");

            // pixiv 북마크 API 는 값이 비어 있어도 tag= 파라미터가 반드시 있어야 합니다.
            const bmUrl = this._url("/ajax/user/" + uid + "/illusts/bookmarks", {
                offset: offset,
                limit: limit,
                rest: rest,
            }) + "&tag=" + encodeURIComponent(f.tags || "");
            const body = await this._json(bmUrl, this._headers(true), "북마크");
            const works = (body && body.works) || [];
            const mapped = works.map((w) => ({
                id: w.id,
                title: this._str(w.title, "(제목 없음)"),
                url: this._str(w.url) || this._str(w.urls),
                series: w.seriesId ? { id: w.seriesId, title: this._str(w.seriesTitle, "(제목 없음)"), userId: w.userId } : null,
                author_details: { user_id: w.userId, user_name: this._str(w.userName) },
            }));
            return { list: this._toMangas(mapped, seen), hasNextPage: works.length >= limit };
        }

        return { list: [], hasNextPage: false };
    }

    _readFilters(filters) {
        const sel = (i, def) => {
            const fl = filters && filters[i];
            if (!fl || !fl.values) return def;
            const v = fl.values[fl.state];
            return v ? v.value : def;
        };
        const txt = (i) => {
            const fl = filters && filters[i];
            return (fl && typeof fl.state === "string") ? fl.state.trim() : "";
        };
        return {
            special: sel(F.SPECIAL, ""),
            type: sel(F.TYPE, ""),
            tags: txt(F.TAGS),
            sMode: sel(F.TAGMODE, "s_tag"),
            users: txt(F.USERS),
            mode: sel(F.RATING, "r18"),
            aiType: sel(F.AI, ""),
            order: sel(F.SORT, "date_d"),
            before: txt(F.BEFORE),
            after: txt(F.AFTER),
        };
    }

    async _deepLink(q) {
        if (!q) return null;
        let m;
        if ((m = q.match(/^aid:(\d+)$/i)) || (m = q.match(/pixiv\.net\/(?:[a-z-]+\/)?artworks\/(\d+)/i))) {
            const b = await this._json(this._url("/touch/ajax/illust/details", { illust_id: m[1] }), this._headers(false), "작품 조회");
            const d = b.illust_details || {};
            return {
                name: this._str(d.title, "(제목 없음)"),
                link: "/artworks/" + String(d.id || m[1]),
                imageUrl: this._str(d.url) || this._str(d.urls),
            };
        }
        if ((m = q.match(/pixiv\.net\/(?:[a-z-]+\/)?users?\/(\d+)\/series\/(\d+)/i))) {
            return await this._seriesItem(m[2], m[1]);
        }
        if ((m = q.match(/^sid:(\d+)$/i))) {
            return await this._seriesItem(m[1], null);
        }
        if ((m = q.match(/^user:(\d+)$/i)) || (m = q.match(/pixiv\.net\/(?:[a-z-]+\/)?users?\/(\d+)/i))) {
            const u = await this._json(this._url("/ajax/user/" + m[1], { full: 1 }), this._headers(true), "작가 조회") || {};
            return {
                name: this._str(u.name, "작가 " + m[1]),
                link: "/users/" + m[1],
                imageUrl: this._str(u.imageBig) || this._str(u.image),
            };
        }
        return null;
    }

    async _seriesItem(sid, uid) {
        const b = await this._json(this._url("/touch/ajax/illust/series/" + sid), this._headers(false), "시리즈 조회");
        const s = (b && b.series) || {};
        const u = this._str(uid || s.userId || s.user_id, "0");
        return {
            name: this._str(s.title, "(제목 없음)"),
            link: "/user/" + u + "/series/" + sid,
            imageUrl: this._str(s.coverImage),
        };
    }

    // 닉네임으로 작가 ID 목록 조회
    async _findUserIds(nick) {
        if (/^\d+$/.test(nick)) return [nick];

        if (!this._cookie()) {
            throw new Error("작가 검색에는 로그인이 필요합니다. 확장 설정에서 로그인 쿠키(PHPSESSID)를 입력해 주세요.");
        }

        // 1차: 모바일 터치 JSON API
        try {
            const body = await this._json(this._url("/touch/ajax/search/users", {
                nick: nick,
                s_mode: "s_usr",
                i: 1,
                p: 1,
            }), this._headers(false), "작가 검색");
            const rawUsers = (body && (body.users || body.user_details)) || [];
            if (Array.isArray(rawUsers) && rawUsers.length) {
                const exact = [];
                const others = [];
                for (const u of rawUsers) {
                    if (!u) continue;
                    const id = String(u.user_id || u.userId || "");
                    if (!id) continue;
                    const name = this._str(u.user_name || u.name);
                    if (name.toLowerCase() === nick.toLowerCase()) exact.push(id);
                    else others.push(id);
                }
                const combined = exact.concat(others);
                if (combined.length) return combined;
            }
        } catch (e) {
            // 폴백 진행
        }

        // 2차: 데스크톱 HTML __NEXT_DATA__ 파싱
        const url = this._url("/search/users", { s_mode: "s_usr", nick: nick, i: 1, comment: "", p: 1 });
        const h = this._headers(true);
        h["Accept"] = "text/html,application/xhtml+xml";
        const html = await this._get(url, h);
        const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
        if (!m) throw new Error("작가 검색 결과를 가져올 수 없습니다. 로그인 쿠키(PHPSESSID)가 만료되었거나 차단되었는지 확인해 주세요.");
        let data;
        try {
            data = JSON.parse(m[1]);
        } catch (e) {
            throw new Error("작가 검색 결과를 해석할 수 없습니다.");
        }
        const pp = (data.props && data.props.pageProps) || {};
        const ids = (pp.userIds || []).map(String);
        const users = (pp.userData && pp.userData.users) || pp.userData || {};
        const exact = [];
        const others = [];
        for (const id of ids) {
            const u = Array.isArray(users) ? users.find((x) => String(x.userId) === id) : users[id];
            const name = u ? this._str(u.name) : "";
            if (name.toLowerCase() === nick.toLowerCase()) exact.push(id);
            else others.push(id);
        }
        return exact.concat(others);
    }

    // 작가 필터 입력 시 해당 작가(들)의 작품 목록 반환
    async _searchUserWorks(nick, f, page, st) {
        if (!st.userIds) {
            st.userIds = await this._findUserIds(nick);
        }
        if (!st.userIds.length) return { list: [], hasNextPage: false };

        const targetIds = st.userIds.slice(0, 3);
        const collected = [];
        let anyHasMore = false;

        for (const uid of targetIds) {
            const params = { id: uid, p: page };
            if (f.type) params.type = f.type;
            const body = await this._json(this._url("/touch/ajax/user/illusts", params), this._headers(false), "작가 작품");
            const part = ((body && body.illusts) || []).filter((d) => d && d.id && !d.is_ad_container);
            if (part.length) {
                anyHasMore = true;
                for (const x of part) collected.push(x);
            }
        }

        let filtered = collected;
        if (f.tags) {
            const words = f.tags.split(" ").filter((x) => x);
            if (f.sMode === "s_tag_full") {
                filtered = filtered.filter((d) => words.every((w) => (d.tags || []).indexOf(w) >= 0));
            } else {
                const re = new RegExp(words.map((w) => this._escapeRegex(w)).join("|"), "i");
                filtered = filtered.filter((d) => (d.tags || []).some((t) => re.test(this._str(t))));
            }
        }

        return { list: this._toMangas(filtered, st.seen), hasNextPage: anyHasMore };
    }

    // ───────────── 상세 ─────────────
    _parseLink(url) {
        let m;
        if ((m = url.match(/\/user\/(\d+)\/series\/(\d+)/)) || (m = url.match(/\/users\/(\d+)\/series\/(\d+)/))) {
            return { kind: "series", uid: m[1], sid: m[2] };
        }
        if ((m = url.match(/\/artworks\/(\d+)/))) return { kind: "artwork", id: m[1] };
        if ((m = url.match(/\/users?\/(\d+)/))) return { kind: "user", uid: m[1] };
        throw new Error("지원하지 않는 링크입니다: " + url);
    }

    _chapter(q) {
        const ts = Number(q.upload_timestamp);
        return {
            name: this._str(q.title, "(제목 없음)"),
            url: "/artworks/" + String(q.id),
            dateUpload: ts ? String(ts * 1000) : null,
        };
    }

    async _seriesChapters(sid) {
        const all = [];
        for (let guard = 0; guard < 200; guard++) {
            const body = await this._json(this._url("/touch/ajax/illust/series_content/" + sid, { last_order: all.length }), this._headers(false), "시리즈 회차");
            const part = (body && body.series_contents) || [];
            if (!part.length) break;
            for (const x of part) all.push(x);
        }
        return all;
    }

    async _userIllusts(uid) {
        const all = [];
        for (let p = 1; p <= 100; p++) {
            const body = await this._json(this._url("/touch/ajax/user/illusts", { id: uid, p: p }), this._headers(false), "작가 투고작");
            const part = ((body && body.illusts) || []).filter((d) => d && d.id && !d.is_ad_container);
            if (!part.length) break;
            for (const x of part) all.push(x);
        }
        return all;
    }

    async _userInfo(uid) {
        try {
            return await this._json(this._url("/ajax/user/" + uid, { full: 1 }), this._headers(true), "작가 정보");
        } catch (e) {
            return null;
        }
    }

    async getDetail(url) {
        const l = this._parseLink(url);

        if (l.kind === "artwork") {
            const b = await this._json(this._url("/touch/ajax/illust/details", { illust_id: l.id }), this._headers(false), "작품 상세");
            const d = (b && b.illust_details) || {};
            return {
                name: this._str(d.title, "(제목 없음)"),
                imageUrl: this._str(d.url) || this._str(d.urls),
                author: this._str(d.author_details && d.author_details.user_name),
                description: this._text(d.comment),
                genre: Array.isArray(d.tags) ? d.tags.map((t) => this._str(t)).filter(Boolean) : [],
                status: 1,
                link: PX_BASE + "/artworks/" + l.id,
                chapters: [this._chapter(d)],
            };
        }

        if (l.kind === "series") {
            const b = await this._json(this._url("/touch/ajax/illust/series/" + l.sid), this._headers(false), "시리즈 상세");
            const s = (b && b.series) || {};
            const items = await this._seriesChapters(l.sid);
            const uid = l.uid !== "0" ? l.uid : this._str(s.userId || s.user_id || (items[0] && items[0].author_details && items[0].author_details.user_id), "0");
            const author = this._str((items[0] && items[0].author_details && items[0].author_details.user_name))
                || this._str(((await this._userInfo(uid)) || {}).name);
            const tags = [];
            for (const it of items.slice(0, 5)) {
                for (const rawTag of (it.tags || [])) {
                    const t = this._str(rawTag);
                    if (t && tags.indexOf(t) < 0) tags.push(t);
                }
            }
            const chapters = items.map((q) => this._chapter(q)).reverse();
            return {
                name: this._str(s.title, "(제목 없음)"),
                imageUrl: this._str(s.coverImage) || (items[0] ? (this._str(items[0].url) || this._str(items[0].urls)) : ""),
                author: author,
                description: this._text(s.caption),
                genre: tags,
                status: 5,
                link: PX_BASE + "/user/" + uid + "/series/" + l.sid,
                chapters: chapters,
            };
        }

        // 작가
        const info = (await this._userInfo(l.uid)) || {};
        const items = await this._userIllusts(l.uid);
        const authorName = this._str(info.name, "작가 " + l.uid);
        return {
            name: authorName,
            imageUrl: this._str(info.imageBig) || this._str(info.image) || (items[0] ? (this._str(items[0].url) || this._str(items[0].urls)) : ""),
            author: authorName,
            description: this._text(info.comment),
            genre: [],
            status: 5,
            link: PX_BASE + "/users/" + l.uid,
            chapters: items.map((q) => this._chapter(q)),
        };
    }

    // ───────────── 페이지(이미지) ─────────────
    async getPageList(url) {
        const m = url.match(/\/artworks\/(\d+)/) || url.match(/(\d+)\s*$/);
        if (!m) throw new Error("작품 ID를 찾을 수 없습니다.");
        const body = await this._json(this._url("/ajax/illust/" + m[1] + "/pages"), this._headers(true), "페이지 목록");

        let pref = String(this._pref("pref_image_quality", "original"));
        if (/^\d+$/.test(pref) && PX_QUALITY[Number(pref)]) pref = PX_QUALITY[Number(pref)];
        let start = PX_QUALITY.indexOf(pref);
        if (start < 0) start = PX_QUALITY.length - 1;

        const pick = (u) => {
            if (!u) return null;
            if (typeof u === "string") return u;
            for (let i = start; i >= 0; i--) if (typeof u[PX_QUALITY[i]] === "string") return u[PX_QUALITY[i]];
            for (let i = start + 1; i < PX_QUALITY.length; i++) if (typeof u[PX_QUALITY[i]] === "string") return u[PX_QUALITY[i]];
            return null;
        };

        const headers = { "Referer": PX_BASE + "/", "User-Agent": PX_UA };
        const pages = [];
        for (const p of [].concat(body || [])) {
            const u = pick(p && p.urls);
            if (u) pages.push({ url: u, headers: headers });
        }
        return pages;
    }

    // ───────────── 필터 (사이트 전체 기능 반영) ─────────────
    _opt(name, value) {
        return { type_name: "SelectOption", name: name, value: value };
    }

    getFilterList() {
        return [
            { type_name: "HeaderFilter", name: "팁: 픽시브 링크, aid:123(작품), user:123(작가), sid:123(시리즈) 바로가기 지원" },
            {
                type_name: "SelectFilter", type: "special", name: "탐색 모드 (추천 / 랭킹 / 팔로우 / 북마크)", state: 0,
                values: [
                    this._opt("일반 검색", ""),
                    this._opt("추천 (디스커버리 - 전체)", "discovery_all"),
                    this._opt("추천 (디스커버리 - R-18, 로그인 필요)", "discovery_r18"),
                    this._opt("랭킹 - R-18 일간", "rank_daily_r18"),
                    this._opt("랭킹 - R-18 주간", "rank_weekly_r18"),
                    this._opt("랭킹 - 남성 인기", "rank_male"),
                    this._opt("랭킹 - 남성 인기 R-18 (로그인 필요)", "rank_male_r18"),
                    this._opt("랭킹 - 일간", "rank_daily"),
                    this._opt("랭킹 - 주간", "rank_weekly"),
                    this._opt("랭킹 - 월간", "rank_monthly"),
                    this._opt("랭킹 - 신인", "rank_rookie"),
                    this._opt("팔로우 작가 신작 (로그인 필요)", "follow_latest"),
                    this._opt("내 북마크 - 공개 (로그인 필요)", "bookmark_public"),
                    this._opt("내 북마크 - 비공개 (로그인 필요)", "bookmark_private"),
                ],
            },
            {
                type_name: "SelectFilter", type: "type", name: "작품 종류", state: 0,
                values: [
                    this._opt("전체", ""),
                    this._opt("일러스트", "illust"),
                    this._opt("만화", "manga"),
                    this._opt("움짤 (우고이라)", "ugoira"),
                ],
            },
            { type_name: "TextFilter", type: "tags", name: "태그 (공백 구분, 예: 1000users入り)", state: "" },
            {
                type_name: "SelectFilter", type: "tagmode", name: "검색 대상 및 일치 방식", state: 0,
                values: [
                    this._opt("태그 (부분 일치)", "s_tag"),
                    this._opt("태그 (완전 일치)", "s_tag_full"),
                    this._opt("제목 · 설명문", "s_tc"),
                ],
            },
            { type_name: "HeaderFilter", name: "작가 필터: 닉네임 또는 숫자 ID 입력 시 해당 작가의 작품 목록 표시 (로그인 필요)" },
            { type_name: "TextFilter", type: "users", name: "작가 (닉네임 또는 ID)", state: "" },
            {
                type_name: "SelectFilter", type: "rating", name: "연령 등급", state: 2,
                values: [
                    this._opt("전체", "all"),
                    this._opt("전체 연령", "safe"),
                    this._opt("R-18", "r18"),
                ],
            },
            {
                type_name: "SelectFilter", type: "ai", name: "AI 생성 작품", state: 0,
                values: [
                    this._opt("표시 (전체)", ""),
                    this._opt("AI 생성 작품 숨기기", "1"),
                ],
            },
            {
                type_name: "SelectFilter", type: "sort", name: "정렬", state: 0,
                values: [
                    this._opt("최신순", "date_d"),
                    this._opt("오래된순", "date"),
                    this._opt("인기순 (프리미엄 계정 전용)", "popular_d"),
                ],
            },
            { type_name: "TextFilter", type: "before", name: "게시일 이전 (YYYY-MM-DD)", state: "" },
            { type_name: "TextFilter", type: "after", name: "게시일 이후 (YYYY-MM-DD)", state: "" },
        ];
    }

    // ───────────── 설정 ─────────────
    getSourcePreferences() {
        return [
            {
                key: "pref_image_quality",
                listPreference: {
                    title: "이미지 화질",
                    summary: "%s",
                    valueIndex: 3,
                    entries: ["썸네일 (최소)", "작게", "보통", "원본"],
                    entryValues: ["thumb_mini", "small", "regular", "original"],
                },
            },
            {
                key: "pref_cookie",
                editTextPreference: {
                    title: "로그인 쿠키 (PHPSESSID)",
                    summary: "R-18 열람, 작가 검색, 팔로우/북마크 조회에 필요합니다. 비워 두면 비로그인으로 동작합니다.",
                    value: "",
                    dialogTitle: "로그인 쿠키 입력",
                    dialogMessage: "pixiv.net 에 로그인한 브라우저의 PHPSESSID 값(또는 Cookie 전체)을 붙여 넣으세요.",
                },
            },
        ];
    }
}
