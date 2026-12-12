const mangayomiSources = [{
    "id": 614820937,
    "name": "씨미 (CI.ME)",
    "lang": "ko",
    "baseUrl": "https://ci.me",
    "apiUrl": "",
    "iconUrl": "https://streaming.cf.ci.me/public/assets/images/open_graph/ko/open_graph_default.png",
    "version": "1.0.10",
    "sourceCodeLanguage": 1,
    "itemType": 1,
    "isManga": false,
    "isNsfw": false,
    "hasCloudflare": false
}];

class DefaultExtension extends MProvider {
    get supportsLatest() { return true; }

    get base() {
        let v = "";
        try { v = (new SharedPreferences().get("site_url") || "").trim(); } catch (e) { v = ""; }
        return (v || this.source.baseUrl || "https://ci.me").replace(/\/+$/, "");
    }

    get authCookie() {
        try {
            const v = (new SharedPreferences().get("auth_cookie") || "").trim();
            return /^[^;,\s"]+$/.test(v) ? v : "";
        } catch (e) { return ""; }
    }

    getHeaders(url) {
        const b = (this.source.baseUrl || "https://ci.me").replace(/\/+$/, "");
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36",
            "Referer": b + "/",
            "Origin": b
        };
    }

    // ---------- helpers ----------
    apiHeaders(referer) {
        const h = this.getHeaders(this.base);
        h["Accept"] = "application/json";
        if (referer) h["Referer"] = referer;
        const c = this.authCookie;
        if (c) h["Cookie"] = "mauth-authorization-code=" + c;
        return h;
    }

    async getJson(url, referer) {
        const res = await new Client().get(url, this.apiHeaders(referer));
        if (res.statusCode === 404) throw new Error("씨미: 찾을 수 없습니다 (404)");
        if (res.statusCode === 401 || res.statusCode === 403)
            throw new Error("씨미: 로그인이 필요합니다. 설정에 로그인 쿠키를 넣어 주세요.");
        if (res.statusCode !== 200) throw new Error("씨미: HTTP " + res.statusCode);
        let j;
        try { j = JSON.parse(res.body); } catch (e) { throw new Error("씨미: 응답을 읽지 못했습니다"); }
        return j && j.data !== undefined ? j.data : j;
    }

    sectionItems(data) {
        const out = [];
        const sections = Array.isArray(data?.sections) ? data.sections : (data?.section ? [data.section] : []);
        for (const s of sections) if (Array.isArray(s?.items)) for (const it of s.items) out.push(it);
        return out;
    }

    liveCards(items, query) {
        const q = (query || "").trim().toLowerCase();
        const list = [], seen = {};
        for (const it of items) {
            if (!it || it.state !== "ACTIVE" || !it.channel || !it.channel.slug) continue;
            if (it.isAdult && !this.authCookie) continue;
            const slug = String(it.channel.slug);
            if (seen[slug]) continue;
            const name = String(it.channel.name || slug);
            if (q && (name + " " + slug + " " + (it.title || "")).toLowerCase().indexOf(q) < 0) continue;
            seen[slug] = 1;
            this.remember(slug, name);
            list.push({ name: name + (it.isAdult ? " 🔞" : ""), link: slug, imageUrl: this.img(it.imageUrl) });
        }
        return list;
    }

    known() {
        try { return JSON.parse(new SharedPreferences().getString("known_channels", "{}")) || {}; } catch (e) { return {}; }
    }

    remember(slug, name) {
        try {
            const k = this.known();
            if (k[slug] === name) return;
            k[slug] = name;
            const keys = Object.keys(k);
            if (keys.length > 500) delete k[keys[0]];
            new SharedPreferences().setString("known_channels", JSON.stringify(k));
        } catch (e) {}
    }

    img(u) { return typeof u === "string" && /^https?:\/\//i.test(u) ? u : ""; }

    cleanSlug(s) {
        let v = String(s || "").trim();
        const m = /ci\.me\/@([^\/?#]+)/i.exec(v);
        if (m) v = m[1];
        return decodeURIComponent(v.replace(/^@/, ""));
    }

    // ---------- browse ----------
    async livesPage(sort, query) {
        const data = await this.getJson(this.base + "/api/app/lives?sort=" + sort, this.base + "/");
        return { list: this.liveCards(this.sectionItems(data), query), hasNextPage: false };
    }

    async getPopular(page) {
        if (page > 1) return { list: [], hasNextPage: false };
        return await this.livesPage("POPULAR", "");
    }

    async getLatestUpdates(page) {
        if (page > 1) return { list: [], hasNextPage: false };
        return await this.livesPage("RECENT", "");
    }

    async search(query, page, filters) {
        if (page > 1) return { list: [], hasNextPage: false };
        const q = (query || "").trim();
        if (!q) return await this.livesPage("POPULAR", "");
        // @핸들 또는 주소를 직접 입력하면 그 채널을 바로 연다
        if (q.charAt(0) === "@" || /ci\.me\/@/i.test(q)) {
            const slug = this.cleanSlug(q);
            return { list: [{ name: "@" + slug, link: slug, imageUrl: "" }], hasNextPage: false };
        }
        const lowerQ = q.toLowerCase();
        const out = [], seen = {};
        const add = (slug, name, img) => {
            if (seen[slug]) return;
            seen[slug] = 1;
            out.push({ name: name || slug, link: slug, imageUrl: img || "" });
        };
        // 1) 방송 중인 채널
        try {
            const a = await this.getJson(this.base + "/api/app/lives?sort=POPULAR", this.base + "/");
            const b = await this.getJson(this.base + "/api/app/lives?sort=RECENT", this.base + "/");
            for (const c of this.liveCards(this.sectionItems(a).concat(this.sectionItems(b)), q)) add(c.link, c.name.replace(" 🔞", ""), c.imageUrl);
        } catch (e) {}
        // 2) 전에 본 적 있는 채널(오프라인 포함)과 직접 추가한 핸들
        const k = this.known();
        for (const slug in k) {
            if ((slug + " " + k[slug]).toLowerCase().indexOf(lowerQ) >= 0) add(slug, k[slug], "");
        }
        let extra = "";
        try { extra = new SharedPreferences().get("extra_channels") || ""; } catch (e) { extra = ""; }
        for (const raw of extra.split(/[,\s]+/)) {
            const slug = this.cleanSlug(raw);
            if (slug && (slug + " " + (k[slug] || "")).toLowerCase().indexOf(lowerQ) >= 0) add(slug, k[slug] || slug, "");
        }
        // 3) 핸들을 그대로 입력한 경우: 채널이 실제로 있는지 확인
        if (/^[A-Za-z0-9_.-]{2,64}$/.test(q) && !seen[q]) {
            try {
                const d = await this.getJson(this.base + "/api/app/page/live/" + encodeURIComponent(q), this.base + "/@" + q + "/live");
                const ch = (d && d.channel) || (d && d.live && d.live.channel);
                if (d && (d.live || ch)) {
                    const nm = ch && ch.name ? String(ch.name) : q;
                    this.remember(q, nm);
                    add(q, nm, this.img(d.live && d.live.imageUrl));
                }
            } catch (e) {}
        }
        return { list: out, hasNextPage: false };
    }

    // ---------- detail ----------
    async getDetail(url) {
        const slug = this.cleanSlug(url);
        const pageUrl = this.base + "/@" + slug;
        let live = null, channel = null;
        try {
            const d = await this.getJson(this.base + "/api/app/page/live/" + encodeURIComponent(slug), pageUrl + "/live");
            live = d && d.live ? d.live : null;
            channel = (d && d.channel) || (live && live.channel) || null;
        } catch (e) { live = null; }

        const entries = [];
        if (live && live.state === "ACTIVE") {
            entries.push({
                title: "🔴 LIVE · " + (live.title || "방송 중"),
                url: "live:" + slug,
                ts: Date.parse(live.openedAt || "") || Date.now(),
                tag: "라이브",
                top: true
            });
        }

        // 다시보기 (최대 10쪽 = 300개)
        let cont = "", pages = 0, name = channel && channel.name ? String(channel.name) : slug, cover = this.img(live && live.imageUrl);
        while (pages < 10) {
            let u = this.base + "/api/app/channels/" + encodeURIComponent(slug) + "/videos?sort=RECENT&limit=30";
            if (cont) u += "&continuation=" + encodeURIComponent(cont);
            let data;
            try { data = await this.getJson(u, pageUrl + "/vods"); } catch (e) { break; }
            for (const it of this.sectionItems(data)) {
                if (!it || !/^[0-9]{1,20}$/.test(String(it.id)) || (it.state && it.state !== "ACTIVE")) continue;
                if (it.isAdult && !this.authCookie) continue;
                if (it.channel && it.channel.name && name === slug) name = String(it.channel.name);
                if (!cover) cover = this.img(it.imageUrl);
                const mins = typeof it.duration === "number" ? Math.round(it.duration / 60000) : 0;
                entries.push({
                    title: String(it.title || ("영상 " + it.id)) + (mins ? " (" + mins + "분)" : ""),
                    url: "vod:" + slug + ":" + it.id,
                    ts: Date.parse(it.liveOpenedAt || it.openedAt || it.createdAt || "") || 0,
                    id: Number(it.id),
                    tag: "다시보기"
                });
            }
            cont = data && data.hasMoreData === true && typeof data.continuation === "string" ? data.continuation : "";
            pages++;
            if (!cont) break;
        }

        // 최신순 정렬(라이브 먼저, 날짜가 같거나 없으면 영상 ID 큰 순)
        entries.sort((x, y) => (y.top ? 1 : 0) - (x.top ? 1 : 0) || y.ts - x.ts || (y.id || 0) - (x.id || 0));
        // 앱의 회차 인식이 제목 속 숫자("1447분" 등)에 속지 않게 앞에 내림차순 번호를 붙인다
        const total = entries.length;
        const chapters = entries.map((e, i) => ({
            name: (total - i) + " - " + e.title,
            url: e.url,
            dateUpload: String(e.ts || Date.now()),
            scanlator: e.tag
        }));
        this.remember(slug, name);

        return {
            name: name,
            link: slug,
            imageUrl: cover,
            description: (live && live.title ? "방송 제목: " + live.title + "\n" : "") + pageUrl,
            author: name,
            genre: ["씨미", "라이브"],
            status: live && live.state === "ACTIVE" ? 0 : 5,
            chapters: chapters
        };
    }

    // ---------- video ----------
    streamHeaders() {
        return { "User-Agent": this.getHeaders("")["User-Agent"], "Origin": "https://ci.me", "Referer": "https://ci.me/" };
    }

    async getVideoList(url) {
        const parts = String(url).split(":");
        if (parts[0] === "live") return await this.liveVideo(parts[1]);
        if (parts[0] === "vod") return await this.vodVideo(parts[1], parts[2]);
        // 호환: 슬러그만 들어온 경우 라이브로 처리
        return await this.liveVideo(this.cleanSlug(url));
    }

    async liveVideo(slug) {
        const d = await this.getJson(this.base + "/api/app/page/live/" + encodeURIComponent(slug), this.base + "/@" + slug + "/live");
        const live = d && d.live;
        if (!live || live.state !== "ACTIVE") throw new Error("지금은 방송 중이 아닙니다.");
        const m3u8 = live.playback && live.playback.url;
        if (!m3u8) {
            throw new Error(live.isAdult
                ? "연령 제한 방송입니다. 설정에 씨미 로그인 쿠키(mauth-authorization-code)를 넣어 주세요."
                : "재생 주소를 찾지 못했습니다.");
        }
        const headers = this.streamHeaders();
        const out = [];
        const uhd = live.playback.urlUhd;
        if (uhd) out.push(await this.hlsVideo(uhd, headers, "4K (UHD)"));
        out.push(await this.hlsVideo(m3u8, headers, "자동 (HLS)"));
        return out;
    }

    async hlsVideo(m3u8, headers, label) {
        const proxied = await createHlsProxyUrl(m3u8, headers);
        return { url: proxied, originalUrl: m3u8, quality: label, headers: headers, subtitles: [] };
    }

    async vodVideo(slug, id) {
        if (!/^[0-9]{1,20}$/.test(String(id))) throw new Error("잘못된 영상 주소입니다.");
        const ref = this.base + "/@" + slug + "/vods/" + id;
        const data = await this.getJson(this.base + "/api/app/videos/" + id, ref);
        if (data.state && data.state !== "ACTIVE") throw new Error("아직 재생할 수 없는 영상입니다.");
        const m3u8 = data.playback && data.playback.url;
        if (!m3u8) {
            throw new Error(data.isAdult
                ? "연령 제한 영상입니다. 설정에 씨미 로그인 쿠키를 넣어 주세요."
                : "재생 주소를 찾지 못했습니다.");
        }
        // 서명 쿠키(CloudFront-*) 받기
        const h = this.apiHeaders(ref);
        h["Content-Type"] = "application/json";
        const res = await new Client().post(this.base + "/api/app/streams/sign-cookie", h, { type: "VIDEO", videoId: id });
        if (res.statusCode === 401 || res.statusCode === 403)
            throw new Error("씨미: 이 영상은 로그인이 필요합니다.");
        if (res.statusCode !== 200) throw new Error("씨미: 서명 쿠키 HTTP " + res.statusCode);
        let raw = "";
        for (const k in res.headers) if (k.toLowerCase() === "set-cookie") raw = String(res.headers[k]);
        const vals = {};
        const re = /(CloudFront-(?:Policy|Signature|Key-Pair-Id))=([^;,\s]+)/g;
        let m;
        while ((m = re.exec(raw)) !== null) vals[m[1]] = m[2];
        if (!vals["CloudFront-Policy"] || !vals["CloudFront-Signature"] || !vals["CloudFront-Key-Pair-Id"])
            throw new Error("씨미: 서명 쿠키를 받지 못했습니다.");
        const headers = this.streamHeaders();
        headers["Cookie"] = Object.keys(vals).map(k => k + "=" + vals[k]).join("; ");

        let diag = false;
        try { diag = !!new SharedPreferences().get("vod_diag"); } catch (e) { diag = false; }
        if (diag) {
            let sign = "";
            try {
                const j = JSON.parse(res.body), d = (j && j.data) || {};
                sign = "서명쿠키 ttl=" + d.ttlSec + " 갱신=" + d.refreshAfterSec + " 만료=" + d.expiresAt + " 경로=" + String(d.cookiePath || "").replace(/^(.{40}).*$/, "$1…");
            } catch (e) { sign = "서명쿠키 본문 읽기 실패"; }
            const attrs = [];
            const ar = /(Max-Age=\d+|Expires=[A-Za-z]{3},[^;]+)/gi;
            let am;
            while ((am = ar.exec(raw)) !== null && attrs.length < 3) attrs.push(am[1]);
            sign += " | 쿠키속성 " + (attrs.join(" ") || "없음");
            throw new Error(sign + " | " + await this.diagnoseVod(m3u8, headers));
        }

        let useProxy = false;
        try { useProxy = !!new SharedPreferences().get("vod_use_proxy"); } catch (e) { useProxy = false; }
        // 기본은 프록시 없이 직접 재생(시간 이동과 이어받기를 플레이어가 직접 처리). 프록시 방식은 맨 뒤에 따로 둔다
        const viaDirect = { url: m3u8, originalUrl: m3u8, quality: "자동 (직접 재생)", headers: headers, subtitles: [] };
        const out = [viaDirect];
        // 시간 이동용: TYPE을 VOD로 바꾼 재생목록(실험적)
        let convert = false;
        try { convert = !!new SharedPreferences().get("vod_convert2"); } catch (e) { convert = false; }
        if (convert) try {
            const mr0 = await new Client().get(m3u8, headers);
            const ls0 = String(mr0.body).split(/\r?\n/);
            const found = [];
            for (let i = 0; i < ls0.length; i++) {
                if (ls0[i].indexOf("#EXT-X-STREAM-INF:") !== 0 || !ls0[i + 1]) continue;
                const res = /RESOLUTION=\d+x(\d+)/.exec(ls0[i]);
                found.push({ h: res ? Number(res[1]) : 0, url: this.resolveUrl(m3u8, ls0[i + 1].trim()) });
            }
            found.sort((a, b) => b.h - a.h);
            if (!found.length) found.push({ h: 0, url: m3u8 });
            for (const f of found.slice(0, 3)) {
                const du = await this.convertPlaylist(f.url, headers);
                out.push({ url: du, originalUrl: f.url, quality: (f.h ? f.h + "p" : "자동") + " · 시간이동용", headers: headers, subtitles: [] });
            }
        } catch (e) {}
        // 화질별 목록(선택 사항). 각 항목마다 프록시를 만들면 로딩이 느려져서, 이 목록은 프록시 없이 직접 재생한다
        let showVariants = true;
        try { showVariants = !!new SharedPreferences().get("vod_variants2"); } catch (e) { showVariants = true; }
        if (showVariants) try {
            const mr = await new Client().get(m3u8, headers);
            if (mr.statusCode === 200 && mr.body.indexOf("#EXT-X-STREAM-INF") >= 0) {
                const dir = m3u8.replace(/[?#].*$/, "").replace(/\/[^\/]*$/, "/");
                const origin = /^(https?:\/\/[^\/]+)/.exec(m3u8)[1];
                const lines = mr.body.split(/\r?\n/);
                const vs = [];
                for (let i = 0; i < lines.length; i++) {
                    if (lines[i].indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
                    const uri = (lines[i + 1] || "").trim();
                    if (!uri || uri.charAt(0) === "#") continue;
                    const res = /RESOLUTION=(\d+)x(\d+)/.exec(lines[i]);
                    const bw = /(?:^|[:,])BANDWIDTH=(\d+)/.exec(lines[i]);
                    const fr = /FRAME-RATE=([0-9.]+)/.exec(lines[i]);
                    const abs = /^https?:\/\//i.test(uri) ? uri : (uri.charAt(0) === "/" ? origin + uri : dir + uri);
                    vs.push({ h: res ? Number(res[2]) : 0, bw: bw ? Number(bw[1]) : 0, fps: fr ? Math.round(Number(fr[1])) : 0, url: abs });
                }
                vs.sort((a, b) => b.h - a.h || b.bw - a.bw);
                for (const v of vs) {
                    const label = (v.h ? v.h + "p" + (v.fps > 30 ? v.fps : "") : "화질") + (v.bw ? " · " + Math.round(v.bw / 1000) + "kbps" : "");
                    out.push({ url: v.url, originalUrl: v.url, quality: label, headers: headers, subtitles: [] });
                }
            }
        } catch (e) {}
        try {
            const viaProxy = await this.hlsVideo(m3u8, headers, "자동 (프록시)");
            if (useProxy) out.unshift(viaProxy); else out.push(viaProxy);
        } catch (e) {}
        return out;
    }

    resolveUrl(base, u) {
        if (/^https?:\/\//i.test(u)) return u;
        if (u.charAt(0) === "/") return /^(https?:\/\/[^\/]+)/.exec(base)[1] + u;
        return base.replace(/[?#].*$/, "").replace(/\/[^\/]*$/, "/") + u;
    }

    b64(str) {
        const T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        const parts = [];
        let chunk = "";
        for (let i = 0; i < str.length; i += 3) {
            const a = str.charCodeAt(i) & 255;
            const b = i + 1 < str.length ? str.charCodeAt(i + 1) & 255 : NaN;
            const c = i + 2 < str.length ? str.charCodeAt(i + 2) & 255 : NaN;
            chunk += T.charAt(a >> 2) + T.charAt(((a & 3) << 4) | ((isNaN(b) ? 0 : b) >> 4))
                + (isNaN(b) ? "=" : T.charAt(((b & 15) << 2) | ((isNaN(c) ? 0 : c) >> 6)))
                + (isNaN(c) ? "=" : T.charAt(c & 63));
            if (chunk.length > 8192) { parts.push(chunk); chunk = ""; }
        }
        parts.push(chunk);
        return parts.join("");
    }

    // 재생목록이 TYPE=EVENT(라이브 녹화 형식)라서 플레이어가 시간 이동을 못 하는 경우를 위해,
    // 조각 주소를 절대 주소로 바꾸고 TYPE을 VOD로 고친 재생목록을 data: 주소로 만든다
    async convertPlaylist(mediaUrl, headers) {
        const r = await new Client().get(mediaUrl, headers);
        if (r.statusCode !== 200) throw new Error("재생목록 HTTP " + r.statusCode);
        const lines = String(r.body).split(/\r?\n/);
        const out = [];
        let hasType = false;
        for (let line of lines) {
            if (line.indexOf("#EXT-X-PLAYLIST-TYPE") === 0) { out.push("#EXT-X-PLAYLIST-TYPE:VOD"); hasType = true; continue; }
            if (line.charAt(0) === "#") {
                line = line.replace(/URI="([^"]+)"/g, (m, u) => 'URI="' + this.resolveUrl(mediaUrl, u) + '"');
                out.push(line);
            } else if (line) {
                out.push(this.resolveUrl(mediaUrl, line));
            }
            if (line === "#EXT-X-TARGETDURATION" || /^#EXT-X-TARGETDURATION/.test(line)) {
                if (!hasType) { out.push("#EXT-X-PLAYLIST-TYPE:VOD"); hasType = true; }
            }
        }
        if (out.indexOf("#EXT-X-ENDLIST") < 0) out.push("#EXT-X-ENDLIST");
        return "data:application/vnd.apple.mpegurl;base64," + this.b64(out.join("\n") + "\n");
    }

    // 다시보기가 중간에 멈추는 원인을 찾기 위한 진단 (설정에서 켜면 재생 대신 결과를 오류창으로 보여 준다)
    async diagnoseVod(m3u8, headers) {
        const note = [];
        const resolve = (base, u) => {
            if (/^https?:\/\//i.test(u)) return u;
            if (u.charAt(0) === "/") return /^(https?:\/\/[^\/]+)/.exec(base)[1] + u;
            return base.replace(/[?#].*$/, "").replace(/\/[^\/]*$/, "/") + u;
        };
        try {
            const client = new Client();
            let mu = m3u8;
            const mr = await client.get(m3u8, headers);
            note.push("마스터 HTTP " + mr.statusCode);
            if (mr.statusCode !== 200) return note.join(" | ");
            if (mr.body.indexOf("#EXT-X-STREAM-INF") >= 0) {
                const ls = mr.body.split(/\r?\n/);
                const i = ls.findIndex(l => l.indexOf("#EXT-X-STREAM-INF:") === 0);
                mu = resolve(m3u8, ls[i + 1].trim());
                note.push("화질 " + ls.filter(l => l.indexOf("#EXT-X-STREAM-INF:") === 0).length + "개");
            }
            const pr = await client.get(mu, headers);
            note.push("미디어목록 HTTP " + pr.statusCode + " " + Math.round(String(pr.body).length / 1024) + "KB");
            if (pr.statusCode !== 200) return note.join(" | ");
            const lines = String(pr.body).split(/\r?\n/);
            const segs = lines.filter(l => l && l.charAt(0) !== "#");
            const map = /#EXT-X-MAP:URI="([^"]+)"/.exec(pr.body);
            note.push("조각 " + segs.length + "개" + (map ? " MAP" : "") + (pr.body.indexOf("#EXT-X-BYTERANGE") >= 0 ? " BYTERANGE" : "")
                + (pr.body.indexOf("#EXT-X-ENDLIST") >= 0 ? " ENDLIST" : " (ENDLIST 없음)"));
            const body = String(pr.body);
            const cnt = re => (body.match(re) || []).length;
            const durs = (body.match(/#EXTINF:([0-9.]+)/g) || []).map(x => Number(x.slice(8)));
            const tag = n => { const m = new RegExp("#" + n + ":?([^\\r\\n]*)").exec(body); return m ? m[1].slice(0, 20) : "-"; };
            note.push("태그 VERSION=" + tag("EXT-X-VERSION") + " TYPE=" + tag("EXT-X-PLAYLIST-TYPE") + " TARGET=" + tag("EXT-X-TARGETDURATION")
                + " DISCONT=" + cnt(/#EXT-X-DISCONTINUITY/g) + " GAP=" + cnt(/#EXT-X-GAP/g) + " DATETIME=" + cnt(/#EXT-X-PROGRAM-DATE-TIME/g)
                + " INDEP=" + cnt(/#EXT-X-INDEPENDENT-SEGMENTS/g) + " 조각길이 " + (durs.length ? Math.min.apply(null, durs).toFixed(2) + "~" + Math.max.apply(null, durs).toFixed(2) : "-")
                + " 합계 " + Math.round(durs.reduce((a, b) => a + b, 0) / 60) + "분");
            if (segs.length) {
                const pick = [["첫", 0], ["중간", Math.floor(segs.length / 2)], ["끝", segs.length - 1]];
                const r = [];
                for (const p of pick) {
                    const su = resolve(mu, segs[p[1]]);
                    const h = Object.assign({}, headers, { "Range": "bytes=0-0" });
                    let st;
                    try { st = (await client.get(su, h)).statusCode; } catch (e) { st = "오류"; }
                    r.push(p[0] + ":" + st);
                }
                note.push("조각요청 " + r.join(" "));
                note.push("예시 " + resolve(mu, segs[0]).replace(/^https?:\/\/[^\/]+/, "").replace(/\?.*$/, "").slice(0, 70));
            }
        } catch (e) { note.push("진단 오류: " + e); }
        return "[진단] " + note.join(" | ");
    }

    // ---------- settings ----------
    getSourcePreferences() {
        return [
            {
                key: "auth_cookie",
                editTextPreference: {
                    title: "로그인 쿠키 (연령 제한용)",
                    summary: "연령 제한 방송·영상을 볼 때만 입력. 비워 두면 사용 안 함",
                    value: "",
                    dialogTitle: "mauth-authorization-code",
                    dialogMessage: "씨미에 로그인한 브라우저의 ci.me 쿠키 mauth-authorization-code 값을 붙여 넣으세요. 쿠키 사용은 계정 제재 위험이 있습니다."
                }
            },
            {
                key: "vod_diag",
                switchPreferenceCompat: {
                    title: "다시보기 진단 (문제 확인용)",
                    summary: "켜면 재생 대신 진단 결과를 오류창으로 보여 줍니다. 확인 후 꺼 주세요",
                    value: false
                }
            },
            {
                key: "vod_convert2",
                switchPreferenceCompat: {
                    title: "다시보기 시간이동용 화질 추가 (실험, 재생 안 될 수 있음)",
                    summary: "앱이 data 주소를 못 받으면 재생되지 않습니다 (기본: 꺼짐)",
                    value: false
                }
            },
            {
                key: "vod_variants2",
                switchPreferenceCompat: {
                    title: "다시보기 화질 목록 표시",
                    summary: "화질을 직접 고를 수 있게 합니다 (기본: 켜짐)",
                    value: true
                }
            },
            {
                key: "vod_use_proxy",
                switchPreferenceCompat: {
                    title: "다시보기에 앱 프록시 먼저 사용",
                    summary: "기본은 직접 재생. 직접 재생이 안 될 때만 켜세요 (기본: 꺼짐)",
                    value: false
                }
            },
            {
                key: "extra_channels",
                editTextPreference: {
                    title: "내 채널 목록 (오프라인 검색용)",
                    summary: "쉼표로 구분한 @핸들. 방송 중이 아니어도 이름으로 검색됨",
                    value: "",
                    dialogTitle: "채널 핸들",
                    dialogMessage: "예: jeongnaeunyang, ruvihanavi (씨미 주소 ci.me/@핸들 의 핸들)"
                }
            },
            {
                key: "site_url",
                editTextPreference: {
                    title: "사이트 주소",
                    summary: "비워 두면 https://ci.me",
                    value: "",
                    dialogTitle: "사이트 주소",
                    dialogMessage: "예: https://ci.me"
                }
            }
        ];
    }
            }
