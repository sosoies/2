const mangayomiSources = [
  {
    name: "Pixiv",
    baseUrl: "https://www.pixiv.net",
    version: "1.4.1",
  }
];

const PX_BASE = "https://www.pixiv.net";
const PX_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const PX_UA_DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const PX_QUALITY = ["thumb_mini", "small", "regular", "original"];

// ==========================================
// [내장 차단 필터] 여기에 직접 추가하세요 (목록·검색 결과에서 숨김)
// ==========================================
// 1. 태그 차단: 태그 이름이 정확히 같으면 숨김 (대소문자·전각/반각 무시). 예: "AI生成", "NTR"
const BLOCKED_TAGS = ["四肢切断", "ケモノ", "獣人", "メカ", "R-18G", "割礼", "女子割礼", "包茎手術", "四肢切断", "夏五", "インジュナ", "男エロ",
"創作BL", "カイ潔", "ゲイ"," BL", "scat", "大スカ", "スカトロ", "うんこ", "yaoi", "やおい", "gay", "HS2", "HoneySelect2", "3D", "3DCG", "ふた×男", "メスケモ", "ふたなり",
"獣化", "シーメール", "男の娘","メス男子", "femboy", "ホモ", "腐向け","腐"
];

// 2. 작품 ID 차단 (예: "123456")
const BLOCKED_IDS = [
    // "123456",
];

// 3. 제목 / 시리즈 제목에 포함된 단어 차단
const BLOCKED_TITLES = [
    // "차단할 단어",
];

// 4. 작가 닉네임에 포함된 단어 차단
const BLOCKED_AUTHORS = [
    // "작가 닉네임",
];

// 5. 작가 ID 차단 (예: "12345")
const BLOCKED_USER_IDS = [
    // "12345",
];
// ==========================================

// 확장 설정에서 추가/제거하는 제외 태그 (목록은 getString/setString 전용 저장소에 보관)
const STORE_TAG_LINKS = "pixiv_custom_block_tags";
const STORE_TAG_ADD_N = "pixiv_tag_add_n";
const STORE_TAG_REM_N = "pixiv_tag_rem_n";
const STORE_TAG_READY = "pixiv_tag_ready";
// 설정 값을 읽는 동안 getSourcePreferences가 다시 불리는 것(재진입)을 막는 표시
const PX_TAG_STATE = { busy: false };

const F = {
    SPECIAL: 1,
    TYPE: 2,
    RATING: 3,
    AI: 4,
    TAGS: 5,
    TAGMODE: 6,
    USERS: 8,
    TABSAVE: 10,
};

class DefaultExtension extends MProvider {
    _pref(key, def) {
        try {
            const v = new SharedPreferences().get(key);
            return (v === undefined || v === null || v === "") ? def : v;
        } catch (e) {
            return def;
        }
    }

    // ───────────── 제외 태그 추가/제거 (확장 설정) ─────────────
    // - 목록·검색에서는 저장된 목록만 읽음 (설정 키를 읽지 않음)
    // - 설정 화면에서 입력/선택한 값(get)은 getSourcePreferences 안에서만 읽어 반영
    _readStore(key) {
        try { return String((new SharedPreferences()).getString(key, "") || ""); } catch (e) { return ""; }
    }

    _writeStore(key, value) {
        try { (new SharedPreferences()).setString(key, value); } catch (e) {}
    }

    _readJson(key, fallback) {
        try {
            const v = this._readStore(key);
            if (!v) return fallback;
            let parsed = JSON.parse(v);
            if (typeof parsed === "string") {
                try { parsed = JSON.parse(parsed); } catch (eInner) {}
            }
            return parsed != null ? parsed : fallback;
        } catch (e) {
            return fallback;
        }
    }

    _setting(key) {
        try { return (new SharedPreferences()).get(key); } catch (e) { return null; }
    }

    // 입력창/선택창의 키에 번호를 붙여, 처리한 뒤 번호를 올려서 입력·선택 상태를 비움
    _tagAddKey() {
        return "pixiv_tag_add_" + (parseInt(this._readStore(STORE_TAG_ADD_N), 10) || 0);
    }

    _tagRemoveKey(items) {
        let h = 0;
        const str = (items || []).map((t) => t.id + "=" + t.label).join("|");
        for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
        return "pixiv_tag_remove_" + (parseInt(this._readStore(STORE_TAG_REM_N), 10) || 0) + "_" + (h >>> 0).toString(36);
    }

    // 쉼표·줄바꿈으로 구분한 태그 입력을 {id(정규화), label(입력 원문)} 목록으로 변환
    _parseTagInput(text) {
        const raw = typeof text === "string" ? text.trim() : "";
        if (!raw) return [];
        const out = [];
        for (const item of raw.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean)) {
            const id = this._norm(item).trim();
            if (id) out.push({ id: id, label: item });
        }
        return out;
    }

    // 저장된 제외 태그 목록 (읽기 전용, 목록·검색에서 사용)
    _customBlockedTags() {
        const memo = this._tagsMemo;
        if (memo && Date.now() - memo.at < 3000) return memo.list;
        let tags = this._readJson(STORE_TAG_LINKS, []);
        tags = Array.isArray(tags) ? tags.filter((t) => t && typeof t.id === "string" && t.id) : [];
        this._tagsMemo = { at: Date.now(), list: tags };
        return tags;
    }

    // 설정 화면에서 입력·선택한 내용을 저장 목록에 반영 (getSourcePreferences 안에서만 호출)
    _syncBlockedTags() {
        const valid = (t) => t && typeof t.id === "string" && t.id;
        let tags = this._readJson(STORE_TAG_LINKS, []);
        tags = Array.isArray(tags) ? tags.filter(valid) : [];

        // 설정 키가 앱에 등록되기 전(첫 실행)이거나, 설정 값을 읽는 중 다시 불린 경우에는 읽지 않음
        if (this._readStore(STORE_TAG_READY) !== "1") return tags;
        if (PX_TAG_STATE.busy) return tags;

        PX_TAG_STATE.busy = true;
        try {
            let changed = false;

            const marked = tags.length ? this._setting(this._tagRemoveKey(tags)) : null;
            if (Array.isArray(marked) && marked.length) {
                tags = tags.filter((t) => marked.indexOf(t.id) === -1);
                changed = true;
                this._writeStore(STORE_TAG_REM_N, String((parseInt(this._readStore(STORE_TAG_REM_N), 10) || 0) + 1));
            }

            const added = this._parseTagInput(this._setting(this._tagAddKey()));
            if (added.length) {
                for (const item of added) {
                    for (let i = 0; i < tags.length; i++) {
                        if (tags[i].id === item.id) {
                            item.label = item.label || tags[i].label;
                            tags.splice(i, 1);
                            break;
                        }
                    }
                    tags.push(item);
                }
                this._writeStore(STORE_TAG_ADD_N, String((parseInt(this._readStore(STORE_TAG_ADD_N), 10) || 0) + 1));
                changed = true;
            }

            if (changed) {
                this._writeStore(STORE_TAG_LINKS, JSON.stringify(tags));
                this._tagsMemo = null;
            }
        } finally {
            PX_TAG_STATE.busy = false;
        }
        return tags;
    }

    // 코드에 적어 둔 BLOCKED_TAGS + 설정에서 추가한 제외 태그 (정규화된 목록)
    _blockedTagList() {
        let custom = [];
        try { custom = this._customBlockedTags(); } catch (e) {}
        const c = this._blockCache;
        if (c && c.src === custom) return c.list;
        const list = this._blockedWords(BLOCKED_TAGS.concat(custom.map((t) => t.id)));
        this._blockCache = { src: custom, list: list };
        return list;
    }

    _tabKey(tab) {
        return "tab_" + tab + "_" + String((this.source && this.source.id) || "pixiv");
    }

    _tabLoad(tab) {
        const key = this._tabKey(tab);
        let raw = "";
        try {
            const sp = new SharedPreferences();
            if (typeof sp.getString === "function") raw = sp.getString(key, "");
            if (!raw && typeof sp.get === "function") raw = sp.get(key);
        } catch (e) {}
        if (!raw && this._tabMem && this._tabMem[key]) raw = this._tabMem[key];
        if (!raw) return null;
        try {
            const j = JSON.parse(String(raw));
            return j && j.f ? j : null;
        } catch (e) {
            return null;
        }
    }

    _tabSave(tab, cfg) {
        const key = this._tabKey(tab);
        const str = cfg ? JSON.stringify(cfg) : "";
        if (!this._tabMem) this._tabMem = {};
        this._tabMem[key] = str;
        try {
            const sp = new SharedPreferences();
            if (typeof sp.setString === "function") sp.setString(key, str);
            if (typeof sp.set === "function") sp.set(key, str);
        } catch (e) {}
    }

    _lang() {
        return (this.source && this.source.lang) ? this.source.lang : "ko";
    }

    _cookie() {
        return String(this._pref("pref_cookie", "")).replace(/[\r\n]+/g, "").trim();
    }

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

    _norm(v) {
        const s = this._str(v);
        try {
            return s.normalize("NFKC").toLowerCase();
        } catch (e) {
            return s.toLowerCase();
        }
    }

    _blockedWords(list) {
        return list.map((x) => this._norm(x).trim()).filter(Boolean);
    }

    _isBlocked(q) {
        if (!q) return false;
        if (BLOCKED_IDS.some((x) => String(x).trim() === String(q.id))) return true;
        const ad = q.author_details || {};
        const uid = String(ad.user_id || ad.userId || q.userId || (q.series && q.series.userId) || "");
        if (uid && BLOCKED_USER_IDS.some((x) => String(x).trim() === uid)) return true;

        const titles = this._norm(q.title) + " " + this._norm(q.series && q.series.title);
        if (this._blockedWords(BLOCKED_TITLES).some((w) => titles.indexOf(w) >= 0)) return true;

        const author = this._norm(ad.user_name || ad.userName || q.userName);
        if (author && this._blockedWords(BLOCKED_AUTHORS).some((w) => author.indexOf(w) >= 0)) return true;

        const blockedTags = this._blockedTagList();
        if (blockedTags.length) {
            const tags = Array.isArray(q.tags) ? q.tags : [];
            for (const t of tags) {
                const name = this._norm(t && typeof t === "object" ? (t.tag || t.name) : t);
                if (name && blockedTags.indexOf(name) >= 0) return true;
            }
        }
        return false;
    }

    _toMangas(list, seen, query) {
        const nq = query ? this._norm(query) : "";
        const out = [];
        for (const q of list) {
            if (!q || q.is_ad_container || !q.id) continue;
            if (this._isBlocked(q)) continue;
            let s = q.series;
            // 회차 제목만 검색어와 일치하면 시리즈로 묶지 않고 해당 작품을 그대로 보여 줌
            if (s && nq && this._norm(q.title).indexOf(nq) >= 0 && this._norm(s.title).indexOf(nq) < 0) s = null;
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
        if (!this._st) this._st = { seen: new Set(), sig: null, next: 1, userIds: null, newIllustLastId: "0" };
        return this._st;
    }

    _typeCodeToName(t) {
        const n = Number(t);
        if (n === 0) return "illust";
        if (n === 1) return "manga";
        if (n === 2) return "ugoira";
        return "";
    }

    _matchIllustType(item, filterOrType) {
        const inc = Array.isArray(filterOrType?.includeTypes)
            ? filterOrType.includeTypes
            : (typeof filterOrType === "string" && filterOrType ? [filterOrType] : (filterOrType?.type ? [filterOrType.type] : []));
        const exc = Array.isArray(filterOrType?.excludeTypes) ? filterOrType.excludeTypes : [];
        if (!inc.length && !exc.length) return true;

        const rawType = item && (item.illustType !== undefined ? item.illustType : item.illust_type);
        if (rawType === undefined || rawType === null) return true;
        const codeName = this._typeCodeToName(rawType);
        if (!codeName) return true;

        if (exc.indexOf(codeName) >= 0) return false;
        if (inc.length) return inc.indexOf(codeName) >= 0;
        return true;
    }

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

        const hasTypeFilter = Boolean((f?.includeTypes && f.includeTypes.length) || (f?.excludeTypes && f.excludeTypes.length) || f?.type);
        const hasMore = page < 5;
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
            const kept = cards.filter((c) => this._matchIllustType(c, f));
            return kept.length ? { list: this._toMangas(kept, seen), hasNextPage: hasMore } : null;
        };

        let works = [];
        if (body) {
            for (const v of [body.illusts, body.artworks, body.thumbnails && body.thumbnails.illust, body.thumbnails && body.thumbnails.illusts, body.thumbnails && body.thumbnails.artworks]) {
                for (const w of toList(v)) works.push(w);
            }
        }
        works = works.filter(isCard);
        let res = finish(works.map(toCard));
        if (res) return res;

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
                }
            }
            res = finish(ids.map((id) => byId[id]).filter((x) => x));
            if (res) return res;

            const single = [];
            for (const id of ids.slice(0, 24)) {
                try {
                    const b = await this._json(this._url("/ajax/illust/" + id), this._headers(true), "작품 조회");
                    const c = this._cardFromAjaxIllust(b, id);
                    if (c && c.id) single.push(c);
                } catch (e) {
                }
            }
            res = finish(single);
            if (res) return res;
        }

        if ((works.length || cards.length) && hasTypeFilter) {
            throw new Error("디스커버리 결과가 '작품 종류' 필터와 맞지 않습니다. 작품 종류 조합을 바꿔 보세요.");
        }

        // 원인 파악용 진단 정보
        const sample = rawList.length ? JSON.stringify(rawList[0]).slice(0, 160) : "-";
        const thumbN = body && body.thumbnails ? toList(body.thumbnails.illust).length : 0;
        throw new Error(
            "디스커버리 추천을 불러오지 못했습니다. (thumbnails.illust: " + thumbN +
            "개, recommendedIllusts: " + rawList.length + "개, 첫 항목: " + sample + ")"
        );
    }

    async _getRes(url, headers) {
        return await new Client().get(url, headers || this._headers(false));
    }

    // 웹 랭킹 JSON(/ranking.php?mode=...&p=...&format=json) 로더 (남성 인기 등 touch API 미지원 모드용)
    // 응답이 JSON이 아니면 요청 방식을 바꿔 다시 시도하고, 마지막에는 랭킹 페이지 HTML에서 작품 번호를 읽음
    async _fetchWebRankingIds(mode, page) {
        if (mode.indexOf("_r18") >= 0 && !this._cookie()) {
            throw new Error("R-18 랭킹을 보려면 로그인 쿠키(PHPSESSID)가 필요합니다. 확장 설정에서 입력해 주세요.");
        }
        const rankingReferer = PX_BASE + "/ranking.php?mode=" + mode;
        const attempts = [
            { url: this._url("/ranking.php", { mode: mode, p: page, format: "json" }), xhr: true },
            { url: PX_BASE + "/ranking.php?mode=" + encodeURIComponent(mode) + "&p=" + page + "&format=json", xhr: false },
        ];
        let last = "";
        for (const at of attempts) {
            const h = this._headers(true);
            h["Referer"] = rankingReferer;
            if (!at.xhr) delete h["X-Requested-With"];
            let res;
            try {
                res = await this._getRes(at.url, h);
            } catch (e) {
                last = "요청 실패: " + String(e);
                continue;
            }
            const text = String((res && res.body) || "").replace(/^\uFEFF/, "").trim();
            let j = null;
            try { j = JSON.parse(text); } catch (e) {}
            if (j && typeof j === "object") {
                if (j.error) throw new Error("Pixiv API 오류: " + (j.message || (typeof j.error === "string" ? j.error : "랭킹을 찾을 수 없습니다.")));
                const contents = Array.isArray(j.contents) ? j.contents : [];
                return contents.map((c) => c && c.illust_id).filter((id) => id !== undefined && id !== null).map(String);
            }
            last = "HTTP " + (res && res.statusCode) + ", 응답 앞부분: " + text.replace(/\s+/g, " ").slice(0, 80);
        }

        // 마지막 수단: 랭킹 페이지 HTML에서 작품 번호 읽기
        try {
            const h = this._headers(true);
            h["Referer"] = rankingReferer;
            h["Accept"] = "text/html,application/xhtml+xml";
            delete h["X-Requested-With"];
            const res = await this._getRes(PX_BASE + "/ranking.php?mode=" + encodeURIComponent(mode) + "&p=" + page, h);
            const html = String((res && res.body) || "");
            const ids = [];
            const seenIds = {};
            const re = /data-id="(\d+)"/g;
            let m;
            while ((m = re.exec(html))) {
                if (!seenIds[m[1]]) {
                    seenIds[m[1]] = 1;
                    ids.push(m[1]);
                }
            }
            if (ids.length) return ids;
            last += " / 랭킹 페이지에서도 작품을 찾지 못함 (HTTP " + (res && res.statusCode) + ")";
        } catch (e) {
            last += " / 랭킹 페이지 요청 실패";
        }
        throw new Error("Pixiv 랭킹 응답을 해석할 수 없습니다. (" + last + ") 로그인 쿠키 만료 또는 R-18 권한 여부를 확인해 주세요.");
    }

    async _fetchRanking(mode, typeFilter, page, seen) {
        const fObj = typeof typeFilter === "object" && typeFilter ? typeFilter : { type: typeFilter || "" };
        const reqType = fObj.includeTypes && fObj.includeTypes.length === 1 ? fObj.includeTypes[0] : (fObj.type || "");

        let ids = [];
        if (mode === "male" || mode === "male_r18") {
            ids = await this._fetchWebRankingIds(mode, page);
        } else {
            const tryTypes = reqType ? [reqType] : ["manga", "illust"];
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
        const ordered = ids.map((id) => byId[id]).filter((x) => x && this._matchIllustType(x, fObj));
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
        const saved = this._tabLoad("popular");
        if (saved) return await this._runSaved(saved, page, st);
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
        const saved = this._tabLoad("latest");
        if (saved) return await this._runSaved(saved, page, st);
        const seen = st.seen;
        const list = [];

        if (page === 1) {
            try {
                const body = await this._json(this._url("/touch/ajax/latest", { type: "manga" }), this._headers(false), "최신");
                for (const item of this._toMangas(this._pickList(body), seen)) list.push(item);
            } catch (e) {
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

    // 저장해 둔 필터 조합으로 인기/최신 탭 목록 불러오기
    async _runSaved(cfg, page, st) {
        if (page === 1) {
            st.next = 1;
            st.userIds = null;
            st.userPage = 1;
            st.webOff = false;
        }
        return await this._searchCore(cfg.q || "", cfg.f, page, st);
    }

    async search(query, page, filters) {
        // 일본어 전각 공백(U+3000)도 일반 공백으로 처리
        const q = String(query || "").replace(/\s+/g, " ").trim();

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
            st.userPage = 1;
            st.newIllustLastId = "0";
            st.webOff = false;
        }

        let notice = "";
        const action = this._tabAction(filters);
        if (page === 1 && action !== "0") notice = this._applyTabAction(action, q, f);

        const res = await this._searchCore(q, f, page, st);
        if (notice) res.list.unshift({ name: notice, link: "/artworks/0", imageUrl: "" });
        return res;
    }

    _tabAction(filters) {
        return this._selValue(filters, "tabSave", "0");
    }

    _applyTabAction(action, q, f) {
        const cfg = {
            q: q,
            f: {
                special: f.special,
                type: f.type,
                includeTypes: f.includeTypes || [],
                excludeTypes: f.excludeTypes || [],
                tags: f.tags,
                sMode: f.sMode,
                users: f.users,
                mode: f.mode,
                aiType: f.aiType,
                order: "date_d",
                before: "",
                after: "",
            }
        };
        if (action === "1") {
            this._tabSave("popular", cfg);
            return "[인기 탭 저장] 인기 탭을 새로고침하면 적용됩니다";
        }
        if (action === "2") {
            this._tabSave("latest", cfg);
            return "[최신 탭 저장] 최신 탭을 새로고침하면 적용됩니다";
        }
        if (action === "3") {
            this._tabSave("popular", null);
            return "[인기 탭 기본값 복원]";
        }
        if (action === "4") {
            this._tabSave("latest", null);
            return "[최신 탭 기본값 복원]";
        }
        this._tabSave("popular", null);
        this._tabSave("latest", null);
        return "[두 탭 모두 기본값 복원]";
    }

    async _searchCore(q, f, page, st) {
        // 기본 모드(최신 작품 - 전체)에서 검색어·작가·태그를 입력하면 일반 검색으로 처리
        if (f.special === "new_illust_all" && (q || f.users || f.tags)) {
            f = Object.assign({}, f, { special: "" });
        }

        // 'R-18' 태그(작품 화면의 태그 누르기 포함)나 검색어는 연령 등급을 R-18로 맞춰 검색
        if (!f.special && !f.users && f.mode !== "r18" && (this._isR18Word(q) || this._isR18Word(f.tags))) {
            if (!this._cookie()) {
                throw new Error("R-18 작품을 보려면 로그인 쿠키(PHPSESSID)가 필요합니다. 확장 설정에서 입력해 주세요.");
            }
            f = Object.assign({}, f, { mode: "r18" });
        }

        if (f.special) {
            return await this._handleSpecialMode(f, page, st.seen);
        }

        if (f.users) return await this._searchUserWorks(f.users, q, f, st);

        const inc = f.includeTypes || [];
        const exc = f.excludeTypes || [];

        // 움짤이 포함된 조합은 touch 검색이 움짤을 놓치므로 웹 검색 API를 사용
        // (만화까지 포함되면 시리즈 묶기를 위해 touch 검색을 쓰고 움짤만 웹 검색으로 보충)
        const plan = this._webPlan(f);
        if (plan && !plan.extra && !st.webOff) {
            const r = await this._searchWeb(q, f, page, st, plan);
            if (r) return r;
        }

        const tagWords = f.tags.split(" ").filter((x) => x);
        const word = q || f.tags || "漫画";
        const apiType = inc.length === 1 ? inc[0] : "";

        // 검색어가 있으면 제목·설명문과 태그를 함께 검색
        let modes;
        if (f.sMode !== "auto") modes = [q ? f.sMode : (f.sMode || "s_tag")];
        else modes = q ? ["s_tc", "s_tag"] : ["s_tag"];

        // 검색어와 태그 칸을 같이 쓰면 태그는 결과에서 걸러냄
        const filterTags = Boolean(q && tagWords.length);
        const hasTypeCombo = inc.length > 1 || exc.length > 0;

        let list = [];
        let hasNext = true;
        let tries = 0;
        while (!list.length && hasNext && tries < ((filterTags || hasTypeCombo) ? 6 : 3)) {
            const p = st.next;
            const results = [];
            let lastErr = null;
            for (const sMode of modes) {
                try {
                    const body = await this._json(this._url("/touch/ajax/search/illusts", {
                        word: word,
                        s_mode: sMode,
                        type: apiType,
                        order: f.order,
                        mode: f.mode,
                        ai_type: f.aiType,
                        ecd: f.before,
                        scd: f.after,
                        p: p,
                    }), this._headers(false), "검색");
                    results.push(this._pickList(body).filter((d) => d && d.id && !d.is_ad_container));
                } catch (e) {
                    lastErr = e;
                }
            }
            if (!results.length) throw lastErr;

            // 만화와 움짤을 함께 보는 조합: 움짤 전용 웹 검색 결과를 보충
            if (plan && plan.extra) {
                for (const sMode of modes) {
                    try {
                        results.push(await this._webSearchCards(word, sMode, p, f, "ugoira"));
                    } catch (e) {
                    }
                }
            }

            // 두 검색 결과를 번갈아 섞음 (중복은 _toMangas에서 제거)
            const raw = [];
            const longest = Math.max.apply(null, results.map((r) => r.length));
            for (let i = 0; i < longest; i++) {
                for (const r of results) if (r[i]) raw.push(r[i]);
            }
            if (!raw.length) {
                hasNext = false;
                break;
            }
            st.next = p + 1;
            const kept = raw
                .filter((d) => this._matchIllustType(d, f))
                .filter((d) => !filterTags || this._matchTags(d, tagWords, f.sMode));
            list = this._toMangas(kept, st.seen, q);
            tries++;
        }
        return { list: list, hasNextPage: hasNext };
    }

    // 작품 종류 조합 중 움짤이 들어가는 경우의 웹 검색 계획 (움짤이 없으면 null)
    _webPlan(f) {
        const inc = (f.includeTypes && f.includeTypes.length) ? f.includeTypes : (f.type ? [f.type] : []);
        const exc = f.excludeTypes || [];
        const all = ["illust", "manga", "ugoira"];
        const allowed = (inc.length ? inc : all).filter((t) => exc.indexOf(t) < 0);
        if (allowed.indexOf("ugoira") < 0) return null;
        if (allowed.indexOf("manga") >= 0) return { apiType: "", only: false, extra: true };
        const hasIllust = allowed.indexOf("illust") >= 0;
        return { apiType: hasIllust ? "illust_and_ugoira" : "ugoira", only: !hasIllust, extra: false };
    }

    // 웹 검색 API 한 쪽 분량을 카드 형태로 변환 (사이트의 일러스트 검색과 같은 /ajax/search/illustrations 우선)
    async _webSearchCards(word, sMode, p, f, apiType) {
        const params = {
            word: word,
            order: f.order,
            mode: f.mode,
            p: p,
            s_mode: sMode,
            type: apiType,
            ai_type: f.aiType,
            ecd: f.before,
            scd: f.after,
        };
        const extract = (body) => {
            if (!body) return [];
            for (const key of ["illust", "illustManga", "artworks"]) {
                const d = body[key] && body[key].data;
                if (Array.isArray(d)) return d;
            }
            return [];
        };
        let lastErr = null;
        // 일러스트 전용 경로를 먼저 쓰고, 비어 있거나 실패하면 artworks 경로로 재시도
        for (const ep of ["illustrations", "artworks"]) {
            try {
                const body = await this._json(
                    this._url("/ajax/search/" + ep + "/" + encodeURIComponent(word), params),
                    this._headers(true),
                    "웹 검색"
                );
                const data = extract(body).filter((w) => w && w.id && !w.isAdContainer && !w.is_ad_container);
                if (data.length) {
                    return data.map((w) => ({
                        id: w.id,
                        title: this._str(w.title, "(제목 없음)"),
                        url: this._str(w.url) || this._str(w.urls),
                        tags: w.tags,
                        illustType: w.illustType !== undefined ? w.illustType : (apiType === "ugoira" ? 2 : undefined),
                        series: null,
                        author_details: { user_id: w.userId, user_name: this._str(w.userName) },
                    }));
                }
            } catch (e) {
                lastErr = e;
            }
        }
        if (lastErr) throw lastErr;
        return [];
    }

    // 움짤이 포함된 조합 검색. null을 돌려주면 호출한 쪽이 기존 touch 검색으로 되돌아감
    async _searchWeb(q, f, page, st, plan) {
        const tagWords = f.tags.split(" ").filter((x) => x);
        const word = q || f.tags || (plan.only ? "うごイラ" : "漫画");
        let modes;
        if (f.sMode !== "auto") modes = [f.sMode];
        else modes = q ? ["s_tag", "s_tc"] : ["s_tag"];
        const filterTags = Boolean(q && tagWords.length);

        let list = [];
        let hasNext = true;
        let tries = 0;
        while (!list.length && hasNext && tries < 6) {
            const p = st.next;
            const results = [];
            let lastErr = null;
            for (const sMode of modes) {
                try {
                    results.push(await this._webSearchCards(word, sMode, p, f, plan.apiType));
                } catch (e) {
                    lastErr = e;
                }
            }
            const failed = !results.length;
            if (failed || results.every((r) => !r.length)) {
                // 일러스트+움짤 조합은 첫 쪽부터 안 되면 기존 touch 검색으로 되돌림 (움짤만 선택한 경우는 되돌릴 곳이 없음)
                if (!plan.only && tries === 0 && p === 1) {
                    st.webOff = true;
                    return null;
                }
                if (failed && lastErr) throw lastErr;
                hasNext = false;
                break;
            }

            // 검색 방식별 결과를 번갈아 섞음 (중복은 _toMangas에서 제거)
            const raw = [];
            const longest = Math.max.apply(null, results.map((r) => r.length));
            for (let i = 0; i < longest; i++) {
                for (const r of results) if (r[i]) raw.push(r[i]);
            }
            st.next = p + 1;

            const kept = raw
                .filter((c) => this._matchIllustType(c, f))
                .filter((c) => !filterTags || this._matchTags(c, tagWords, f.sMode));

            list = this._toMangas(kept, st.seen, q);
            tries++;
        }
        return { list: list, hasNextPage: hasNext };
    }

    _isR18Word(v) {
        const n = this._norm(v).replace(/[\s_\-]+/g, "");
        return n === "r18";
    }

    _matchTags(d, words, sMode) {
        const tags = (d.tags || []).map((t) => this._norm(t));
        const wanted = words.map((w) => this._norm(w));
        if (sMode === "s_tag_full") return wanted.every((w) => tags.indexOf(w) >= 0);
        return wanted.some((w) => tags.some((t) => t.indexOf(w) >= 0));
    }

    // 최신 작품 (https://www.pixiv.net/new_illust.php, R-18은 new_illust_r18.php)
    // mixAll: 작품 종류를 따로 고르지 않으면 일러스트와 만화를 번갈아 섞어서 보여 줌
    async _fetchNewIllust(f, page, seen, r18, mixAll) {
        const hasCookie = Boolean(this._cookie());
        const wantR18 = r18 || f.mode === "r18";
        if (wantR18 && !hasCookie) {
            throw new Error("R-18 최신 작품을 보려면 로그인 쿠키(PHPSESSID)가 필요합니다. 확장 설정에서 입력해 주세요.");
        }
        // 연령 등급: R-18 선택 -> R-18만 / 전체 -> 쿠키가 있으면 일반+R-18을 함께 / 쿠키가 없으면 일반만
        const r18s = wantR18 ? [true] : (f.mode === "all" && hasCookie ? [false, true] : [false]);
        const label = wantR18 ? "최신 작품 - R-18" : "최신 작품";
        const h = this._headers(true);
        h["Referer"] = PX_BASE + (wantR18 ? "/new_illust_r18.php" : "/new_illust.php");

        const inc = (f.includeTypes && f.includeTypes.length) ? f.includeTypes : (f.type ? [f.type] : []);
        const exc = f.excludeTypes || [];
        const allowed = (inc.length ? inc : ["illust", "manga", "ugoira"]).filter((t) => exc.indexOf(t) < 0);

        // 신작 페이지는 일러스트(움짤 포함)와 만화로 나뉨. 움짤은 일러스트 쪽에서 받아 아래에서 거름
        let apiTypes = [];
        if (mixAll) {
            if (allowed.indexOf("illust") >= 0 || allowed.indexOf("ugoira") >= 0) apiTypes.push("illust");
            if (allowed.indexOf("manga") >= 0) apiTypes.push("manga");
        } else {
            const reqType = inc.length === 1 ? inc[0] : (f.type || "");
            apiTypes = [reqType === "manga" ? "manga" : "illust"];
        }
        if (!apiTypes.length) return { list: [], hasNextPage: false };

        const streams = [];
        for (const t of apiTypes) for (const r of r18s) streams.push({ t: t, r: r, key: t + ":" + r });

        const st = this._state();
        if (page === 1 || !st.newLast) st.newLast = {};

        let list = [];
        let hasNext = true;
        // 작품 종류 필터 때문에 한 쪽이 통째로 비면 다음 쪽을 이어서 확인 (최대 5쪽)
        for (let tries = 0; !list.length && hasNext && tries < 5; tries++) {
            const batches = [];
            for (const sm of streams) {
                const lastId = st.newLast[sm.key];
                if (lastId === null) {
                    batches.push([]);
                    continue;
                }
                const body = await this._json(
                    this._url("/ajax/illust/new", {
                        lastId: lastId || "0",
                        limit: 20,
                        type: sm.t,
                        r18: sm.r ? "true" : "false",
                    }),
                    h,
                    label
                );
                const works = (body && (body.illusts || body.works)) || [];
                if (!works.length) {
                    st.newLast[sm.key] = null;
                    batches.push([]);
                    continue;
                }
                const nextId = String(works[works.length - 1].id || "0");
                st.newLast[sm.key] = nextId === (lastId || "0") ? null : nextId;

                batches.push(works
                    .filter((w) => w && w.id && !w.isAdContainer && !w.is_ad_container)
                    .map((w) => ({
                        id: w.id,
                        title: this._str(w.title, "(제목 없음)"),
                        url: this._str(w.url) || this._str(w.urls),
                        tags: w.tags,
                        illustType: w.illustType !== undefined ? w.illustType : w.illust_type,
                        series: w.seriesId ? { id: w.seriesId, title: this._str(w.seriesTitle, "(제목 없음)"), userId: w.userId } : null,
                        author_details: { user_id: w.userId, user_name: this._str(w.userName) },
                    })));
            }
            hasNext = streams.some((sm) => st.newLast[sm.key] !== null);

            // 종류별 결과를 번갈아 섞음 (중복은 _toMangas에서 제거)
            const merged = [];
            const longest = Math.max.apply(null, batches.map((x) => x.length));
            for (let i = 0; i < longest; i++) {
                for (const x of batches) if (x[i]) merged.push(x[i]);
            }
            list = this._toMangas(merged.filter((w) => this._matchIllustType(w, f)), seen);
        }

        return { list: list, hasNextPage: hasNext };
    }

    async _handleSpecialMode(f, page, seen) {
        // 예전에 인기/최신 탭에 저장해 둔 "인기 작품 - R-18"은 R-18 일간 랭킹으로 계속 동작
        const sp = f.special === "popular_r18" ? "rank_daily_r18" : f.special;

        // 최신 작품 - R-18 (https://www.pixiv.net/new_illust_r18.php)
        if (sp === "new_illust_r18") {
            return await this._fetchNewIllust(f, page, seen, true, false);
        }

        // 최신 작품 - 전체 (https://www.pixiv.net/new_illust.php)
        if (sp === "new_illust_all") {
            return await this._fetchNewIllust(f, page, seen, false, true);
        }

        // 0) 디스커버리(추천 작품)
        if (sp === "discovery_all") {
            return await this._fetchDiscovery("all", f, seen, page);
        }
        if (sp === "discovery_r18") {
            return await this._fetchDiscovery("r18", f, seen, page);
        }

        if (sp.indexOf("rank_") === 0) {
            const mode = sp.replace("rank_", "");
            return await this._fetchRanking(mode, f, page, seen);
        }

        if (!this._cookie()) {
            throw new Error("이 목록을 보려면 로그인 쿠키(PHPSESSID)가 필요합니다. 확장 설정에서 입력해 주세요.");
        }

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
                illustType: w.illustType !== undefined ? w.illustType : w.illust_type,
                series: w.seriesId ? { id: w.seriesId, title: this._str(w.seriesTitle, "(제목 없음)"), userId: w.userId } : null,
                author_details: { user_id: w.userId, user_name: this._str(w.userName) },
            })).filter((w) => this._matchIllustType(w, f));
            return { list: this._toMangas(mapped, seen), hasNextPage: works.length > 0 };
        }

        if (sp === "bookmark_public" || sp === "bookmark_private") {
            const rest = sp === "bookmark_private" ? "hide" : "show";
            const limit = 48;
            const offset = (page - 1) * limit;
            const mUid = this._cookie().match(/PHPSESSID=(\d+)_/) || this._cookie().match(/^(\d+)_/);
            const uid = mUid ? mUid[1] : null;
            if (!uid) throw new Error("쿠키에서 사용자 ID를 찾을 수 없습니다. PHPSESSID 값을 다시 확인해 주세요.");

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
                illustType: w.illustType !== undefined ? w.illustType : w.illust_type,
                series: w.seriesId ? { id: w.seriesId, title: this._str(w.seriesTitle, "(제목 없음)"), userId: w.userId } : null,
                author_details: { user_id: w.userId, user_name: this._str(w.userName) },
            })).filter((w) => this._matchIllustType(w, f));
            return { list: this._toMangas(mapped, seen), hasNextPage: works.length >= limit };
        }

        return { list: [], hasNextPage: false };
    }

    _findFilter(filters, type) {
        let list = [];
        if (Array.isArray(filters)) list = filters;
        else if (filters && typeof filters === "object") list = Object.values(filters);
        for (const fl of list) if (fl && fl.type === type) return fl;
        return null;
    }

    _selValue(filters, type, def) {
        const fl = this._findFilter(filters, type);
        if (!fl) return def;
        const vals = Array.isArray(fl.values) ? fl.values : [];
        let st = fl.state !== undefined && fl.state !== null ? fl.state : fl.value;
        if (st && typeof st === "object") {
            if (st.value !== undefined) return String(st.value);
            const byName = vals.find((v) => v && v.name === st.name);
            return byName ? String(byName.value) : def;
        }
        if (typeof st === "string" && st !== "" && !/^\d+$/.test(st)) {
            const byVal = vals.find((v) => v && (String(v.value) === st || v.name === st));
            return byVal ? String(byVal.value) : def;
        }
        const idx = Number(st);
        if (Number.isInteger(idx) && idx >= 0 && idx < vals.length && vals[idx]) return String(vals[idx].value);
        return def;
    }

    _txtValue(filters, type) {
        const fl = this._findFilter(filters, type);
        if (!fl) return "";
        const v = fl.state !== undefined && fl.state !== null ? fl.state : fl.value;
        return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
    }

    _triStateValues(filters, type, targetState) {
        const fl = this._findFilter(filters, type);
        const raw = fl?.state;
        if (!Array.isArray(raw)) return [];
        return raw
            .filter((entry) => entry && typeof entry === "object" && Number(entry.state) === targetState)
            .map((entry) => String(entry.value ?? entry.name ?? "").trim())
            .filter(Boolean);
    }

    _readFilters(filters) {
        const includeTypes = [...new Set(this._triStateValues(filters, "type", 1))];
        const excludeTypes = [...new Set(this._triStateValues(filters, "type", 2).filter((t) => includeTypes.indexOf(t) < 0))];
        const singleType = includeTypes.length === 1 && !excludeTypes.length ? includeTypes[0] : "";
        return {
            special: this._selValue(filters, "special", ""),
            type: singleType,
            includeTypes: includeTypes,
            excludeTypes: excludeTypes,
            tags: this._txtValue(filters, "tags"),
            sMode: this._selValue(filters, "tagmode", "auto"),
            users: this._txtValue(filters, "author"),
            mode: this._selValue(filters, "rating", "all"),
            aiType: this._selValue(filters, "ai", ""),
            order: "date_d",
            before: "",
            after: "",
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

    async _findUserIds(nick) {
        const direct = nick.match(/^(?:user:)?\s*(\d+)$/i) || nick.match(/pixiv\.net\/(?:[a-z-]+\/)?(?:users\/|member(?:_illust)?\.php\?id=)(\d+)/i);
        if (direct) return [direct[1]];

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
                if (exact.length) return exact;
                if (others.length) return others;
            }
        } catch (e) {
        }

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
        return exact.length ? exact : others;
    }

    async _searchUserWorks(nick, q, f, st) {
        if (!st.userIds) {
            const found = await this._findUserIds(nick.trim());
            if (!found.length) {
                throw new Error("'" + nick + "' 작가를 찾지 못했습니다. 작가 ID(숫자)나 프로필 주소를 넣어 보세요.");
            }
            st.userIds = found.slice(0, 3);
            st.userPage = 1;
        }

        const titleWords = q.split(" ").filter((x) => x).map((w) => this._norm(w));
        const tagWords = f.tags.split(" ").filter((x) => x);
        const reqType = (f.includeTypes && f.includeTypes.length === 1) ? f.includeTypes[0] : (f.type || "");
        const keep = (d) => {
            // 작가 작품 API가 type 파라미터를 무시해도 움짤/일러스트/만화 조합이 되도록 직접 거름
            if (!this._matchIllustType(d, f)) return false;
            if (titleWords.length) {
                const text = this._norm(d.title) + " " + this._norm(d.series && d.series.title);
                if (!titleWords.every((w) => text.indexOf(w) >= 0)) return false;
            }
            if (tagWords.length && !this._matchTags(d, tagWords, f.sMode)) return false;
            if (d.x_restrict !== undefined && d.x_restrict !== null) {
                const adult = Number(d.x_restrict) > 0;
                if (f.mode === "r18" && !adult) return false;
                if (f.mode === "safe" && adult) return false;
            }
            return true;
        };

        let list = [];
        let hasMore = true;
        // 조건에 맞는 작품이 나올 때까지 다음 쪽을 확인 (한 번에 최대 10쪽)
        for (let tries = 0; !list.length && hasMore && tries < 10; tries++) {
            const collected = [];
            hasMore = false;
            for (const uid of st.userIds) {
                const body = await this._json(this._url("/touch/ajax/user/illusts", { id: uid, type: reqType, p: st.userPage }), this._headers(false), "작가 작품");
                const part = ((body && body.illusts) || []).filter((d) => d && d.id && !d.is_ad_container);
                if (part.length) hasMore = true;
                for (const x of part) collected.push(x);
            }
            st.userPage++;
            list = this._toMangas(collected.filter(keep), st.seen, q);
        }

        return { list: list, hasNextPage: hasMore };
    }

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

    _opt(name, value) {
        return { type_name: "SelectOption", name: name, value: value };
    }

    _modeOptions() {
        return [
            this._opt("최신 작품 - R-18", "new_illust_r18"),
            this._opt("디스커버리 - 전체", "discovery_all"),
            this._opt("디스커버리 - R-18", "discovery_r18"),
            this._opt("랭킹 - R-18 일간", "rank_daily_r18"),
            this._opt("랭킹 - R-18 주간", "rank_weekly_r18"),
            this._opt("랭킹 - 남성 인기", "rank_male"),
            this._opt("랭킹 - 남성 인기 R-18", "rank_male_r18"),
            this._opt("일반 검색", "")          
            this._opt("팔로우 작가 신작", "follow_latest"),
            this._opt("내 북마크 - 공개", "bookmark_public"),
            this._opt("내 북마크 - 비공개", "bookmark_private"),
        ];
    }

    getFilterList() {
        return [
            {
                type_name: "SelectFilter", type: "special", name: "탐색 모드", state: 0,
                values: [this._opt("최신 작품 - 전체", "new_illust_all")].concat(this._modeOptions()),
            },
            {
                type_name: "GroupFilter", type: "type", name: "작품 종류",
                state: [
                    { type_name: "TriState", name: "일러스트", value: "illust", state: 0 },
                    { type_name: "TriState", name: "만화", value: "manga", state: 0 },
                    { type_name: "TriState", name: "움짤", value: "ugoira", state: 0 },
                ],
            },
            {
                type_name: "SelectFilter", type: "rating", name: "연령 등급", state: 0,
                values: [
                    this._opt("전체", "all"),
                    this._opt("R-18", "r18"),
                ],
            },
            {
                type_name: "SelectFilter", type: "ai", name: "AI 생성 작품", state: 0,
                values: [
                    this._opt("표시", ""),
                    this._opt("숨기기", "1"),
                ],
            },
            { type_name: "TextFilter", type: "tags", name: "태그", state: "" },
            {
                type_name: "SelectFilter", type: "tagmode", name: "검색 대상 및 일치 방식", state: 0,
                values: [
                    this._opt("자동 (제목 · 설명문 + 태그)", "auto"),
                    this._opt("태그 (부분 일치)", "s_tag"),
                    this._opt("태그 (완전 일치)", "s_tag_full"),
                    this._opt("제목 · 설명문", "s_tc"),
                ],
            },
            { type_name: "TextFilter", type: "author", name: "작가", state: "" },
            {
                type_name: "SelectFilter", type: "tabSave", name: "인기/최신 탭 저장", state: 0,
                values: [
                    this._opt("저장하지 않음", "0"),
                    this._opt("선택한 필터를 인기 탭에 저장", "1"),
                    this._opt("선택한 필터를 최신 탭에 저장", "2"),
                    this._opt("인기 탭 기본값 복원", "3"),
                    this._opt("최신 탭 기본값 복원", "4"),
                    this._opt("두 탭 모두 기본값 복원", "5"),
                ],
            },
        ];
    }

    getSourcePreferences() {
        // 설정 화면에서 입력·선택한 제외 태그를 먼저 반영 (설정 값을 읽는 중 다시 불린 경우는 건너뜀)
        let customTags = [];
        try {
            if (!PX_TAG_STATE.busy) this._syncBlockedTags();
            const saved = this._readJson(STORE_TAG_LINKS, []);
            customTags = Array.isArray(saved) ? saved.filter((t) => t && typeof t.id === "string" && t.id) : [];
        } catch (e) {
            customTags = [];
        }
        const view = customTags.slice().reverse();
        // 이 목록이 한 번 반환된 이후부터 설정 값을 읽음 (등록 전에 읽으면 오류가 남)
        if (!PX_TAG_STATE.busy) this._writeStore(STORE_TAG_READY, "1");

        return [
            {
                key: "pref_image_quality",
                listPreference: {
                    title: "이미지 화질",
                    summary: "",
                    valueIndex: 3,
                    entries: ["썸네일 (최소)", "작게", "보통", "원본"],
                    entryValues: ["thumb_mini", "small", "regular", "original"],
                },
            },
            {
                key: "pref_cookie",
                editTextPreference: {
                    title: "로그인 쿠키",
                    summary: "R-18 열람, 작가 검색, 팔로우/북마크 조회에 필요합니다. 디스커버리 같은 맞춤 추천은 쿠키 전체를 넣는 편이 사이트와 더 비슷합니다.",
                    value: "",
                    dialogTitle: "PHPSESSID 또는 쿠키 전체",
                    dialogMessage: "기본: F12 > Application > Cookies > PHPSESSID 값만 넣어도 됩니다.\n맞춤 추천이 사이트와 다르면: F12 > Network 탭에서 pixiv 요청을 하나 눌러 Request Headers의 Cookie 값 전체를 넣으세요.",
                },
            },
            {
                key: this._tagAddKey(),
                editTextPreference: {
                    title: "➕ 제외 태그 추가",
                    summary: "목록·검색 결과에서 숨길 태그를 추가합니다. 쉼표나 줄바꿈으로 여러 개를 한 번에 넣을 수 있습니다.",
                    dialogTitle: "제외 태그 추가",
                    dialogMessage: "Pixiv 태그 이름과 정확히 같아야 합니다 (대소문자·전각/반각은 무시). 예: NTR, AI生成",
                    text: "",
                    value: "",
                },
            },
            {
                key: this._tagRemoveKey(customTags),
                multiSelectListPreference: {
                    title: "➖ 제외 태그 제거",
                    summary: "추가해 둔 제외 태그 중 지울 것을 선택하고 확인을 누르세요.",
                    entries: view.map((t) => t.label || t.id),
                    entryValues: view.map((t) => t.id),
                    values: [],
                },
            },
        ];
    }
}
