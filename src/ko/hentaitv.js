const mangayomiSources = [{
    id: 1934160751,
    name: "hentai.tv",
    lang: "ko",
    baseUrl: "https://hentai.tv",
    version: "1.7.1",
    isNsfw: !0,
    hasCloudflare: !1,
    itemType: 1,
    isManga: !1
}];

const SHA_K = [
    1116352408, 1899447441, 3049323471, 3921009573, 961987163, 1508970993, 2453635748, 2870763221,
    3624381080, 310598401, 607225278, 1426881987, 1925078388, 2162078206, 2614888103, 3248222580,
    3835390401, 4022224774, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986,
    2554220882, 2821834349, 2952996808, 3210313671, 3336571891, 3584528711, 113926993, 338241895,
    666307205, 773529912, 1294757372, 1396182291, 1695183700, 1986661051, 2177026350, 2456956037,
    2730485921, 2820302411, 3259730800, 3345764771, 3516065817, 3600352804, 4094571909, 275423344,
    430227734, 506948616, 659060556, 883997877, 958139571, 1322822218, 1537002063, 1747873779,
    1955562222, 2024104815, 2227730452, 2361852424, 2428436474, 2756734187, 3204031479, 3329325298
];

// 자막 번역 결과 캐시 (자막 URL -> {고유 문장 번호: 번역문})
const SUB_CACHE = {};
// 진행 중인 백그라운드 번역 (자막 URL -> {promise, state})
const SUB_JOBS = {};
// Gemini 요청 한도(429) 이후 이 시각까지 새 번역 요청을 보내지 않음
let GEMINI_COOL_UNTIL = 0;
// ── 효과음·노래 줄 제거 (번역 전에 영어 자막에서 뺀다) ─────────────────────────
// 지우는 것: 괄호 효과음 라벨 [sighs] (laughs), 대문자 화자 표시 SAKURA:, 신음·비명만 있는 줄, ♪ 가 붙은 노래 줄, 글자가 없는 줄
const _VOCAL_RE = /^(?:a+h+n*|aa+h*|u+g*h+n*|uh+|u+n+|h+m+|m{2,}p*h*|n{2,}g*h*|n+h+|(?:h[aeio]){2,}h*|ha{2,}h*|h+a+h+n*|ha+n+|k+h+|g+h+|ngh+|o{2,}h*|oo+h+|oh{2,}|hn+|a+n+|m+p+h+|[kh]+y+a+h*)$/i;
function _dropCaptionLines(text) {
    const out = [];
    const lines = String(text).split("\n");
    for (let li = 0; li < lines.length; li++) {
        let v = lines[li].trim();
        if (!v) continue;
        if (/[♪♫♬♩]/.test(v)) continue;                         // ♪ 가사
        // 짧은 괄호 라벨 (3단어 이하, 문장부호 없음): 효과음 / 화자
        v = v.replace(/[\[(（［]([^\[\]()（）［］\n]{1,24})[\])）］]/g, function (m, inner) {
            const s = inner.trim();
            if (!s || /[.,!?…:]/.test(s) || s.split(/\s+/).length > 3) return m;
            return " ";
        }).trim();
        v = v.replace(/^[A-Z][A-Z0-9 .'-]{0,20}:\s+/, "").trim();                    // SAKURA: 대사
        if (!/[A-Za-z0-9]/.test(v)) continue;                                        // 남은 글자가 없음
        const words = v.split(/[\s,.!?…~-]+/).filter(Boolean);
        if (words.length && words.every(function (w) { return _VOCAL_RE.test(w); })) continue;   // 신음·비명
        out.push(v.replace(/\s{2,}/g, " "));
    }
    return out.join("\n");
}
let GEMINI_COOL_DAILY = false;      // 쉬는 이유가 "하루 사용량 소진"인지
let GEMINI_CFG_OK = 0;              // 모델이 받아 준 요청 설정 번호 (0: 생각 수준 낮춤 + 응답 형식 지정, 2: 가장 단순)
const GEMINI_SYSTEM_PROMPT = [
    "You are an expert anime subtitle translator. Translate English subtitle lines into natural spoken Korean.",
    'The user message is a JSON array of {"i": number, "t": string}. Reply with a JSON array of {"i": number, "t": string}: every input line exactly once, with the same "i" and the Korean translation in "t". Never merge, split, drop or reorder lines.',
    "- Read the lines as one scene: work out from the flow who is speaking to whom, and translate each line for that speaker and listener.",
    "- Translate the meaning faithfully. Do not add, explain, soften or censor anything (including sexual or violent content), and do not invent what is not said.",
    "- Write natural, concise spoken Korean, as short as a subtitle should be. Avoid translationese (needless 그녀/그, 당신, ~하는 것이다, literal idioms).",
    "- Choose 반말 or 존댓말 from the relationship (friends, family, lovers, classmates: 반말; strangers, superiors, polite characters: 존댓말) and keep each character's voice the same throughout: rough or gentle, old-fashioned or childish speech, verbal tics.",
    "- Words for people follow the speaker: brother → 오빠 from a girl, 형 from a boy; sister → 언니 from a girl, 누나 from a boy; senpai → 선배; sensei → 선생님.",
    "- Japanese names in Hangul by the usual Korean fan spelling, keeping the original name order. Honorifics: -san → 씨 or nothing, -kun / -chan → nothing, -sama → 님.",
    "- Stammers and cut-off words stay stammers; interjections, moans and vocal sounds become natural Korean ones of similar length.",
    "- Jokes and wordplay: keep the effect in Korean rather than the literal words. Song lyrics: translate as lyrics.",
    "- Lines that are only sounds, music marks or symbols stay exactly as they are. Keep bracketed captions in their brackets, translated: [sighs] → [한숨].",
    "- Keep a line break (\\n) where the original has one if it still reads well."
].join("\n");

const sha256 = e => {
    const t = e.length,
        r = new Uint32Array(16 * (t + 9 + 63 >> 6));
    for (let s = 0; s < t; s++) r[s >> 2] |= e[s] << 24 - 8 * (3 & s);
    r[t >> 2] |= 128 << 24 - 8 * (3 & t), r[r.length - 2] = Math.floor(t / 536870912), r[r.length - 1] = t << 3;
    const s = Uint32Array.of(1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225),
        n = new Uint32Array(64);
    for (let e = 0; e < r.length; e += 16) {
        for (let t = 0; t < 16; t++) n[t] = r[e + t];
        for (let e = 16; e < 64; e++) {
            const t = n[e - 15],
                r = n[e - 2];
            n[e] = n[e - 16] + ((t >>> 7 | t << 25) ^ (t >>> 18 | t << 14) ^ t >>> 3) + n[e - 7] + ((r >>> 17 | r << 15) ^ (r >>> 19 | r << 13) ^ r >>> 10)
        }
        let t = s[0],
            i = s[1],
            a = s[2],
            o = s[3],
            l = s[4],
            c = s[5],
            h = s[6],
            p = s[7];
        for (let e = 0; e < 64; e++) {
            const r = p + ((l >>> 6 | l << 26) ^ (l >>> 11 | l << 21) ^ (l >>> 25 | l << 7)) + (l & c ^ ~l & h) + SHA_K[e] + n[e] | 0,
                s = ((t >>> 2 | t << 30) ^ (t >>> 13 | t << 19) ^ (t >>> 22 | t << 10)) + (t & i ^ t & a ^ i & a) | 0;
            p = h, h = c, c = l, l = o + r | 0, o = a, a = i, i = t, t = r + s | 0
        }
        s[0] += t, s[1] += i, s[2] += a, s[3] += o, s[4] += l, s[5] += c, s[6] += h, s[7] += p
    }
    const i = new Uint8Array(32);
    for (let e = 0; e < 32; e++) i[e] = s[e >> 2] >>> 24 - 8 * (3 & e) & 255;
    return i
};

const utf8Bytes = e => Uint8Array.from(
        encodeURIComponent(e).replace(/%([0-9A-F]{2})/g,
            (e, t) => String.fromCharCode(parseInt(t, 16))),
        e => e.charCodeAt(0)
    ),
    hexOf = e => Array.from(e, e => e.toString(16).padStart(2, "0")).join(""),
    B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",
    base64Encode = e => {
        let t = "";
        for (let r = 0; r < e.length; r += 3) {
            const s = e[r] << 16 | (e[r + 1] || 0) << 8 | (e[r + 2] || 0);
            t += B64[s >>> 18 & 63] + B64[s >>> 12 & 63] + (r + 1 < e.length ? B64[s >>> 6 & 63] : "=") + (r + 2 < e.length ? B64[63 & s] : "=")
        }
        return t
    },
    base64Decode = e => {
        const t = String(e).replace(/[^A-Za-z0-9+/]/g, ""),
            r = [];
        for (let e = 0; e < t.length; e += 4) {
            const s = [0, 1, 2, 3].reduce((r, s) => r << 6 | (s + e < t.length ? B64.indexOf(t[e + s]) : 0), 0);
            r.push(s >>> 16 & 255), e + 2 < t.length && r.push(s >>> 8 & 255), e + 3 < t.length && r.push(255 & s)
        }
        return Uint8Array.from(r)
    },
    USER_AGENT = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36",
    PLAYER = "https://nhplayer.com",
    GEMINI_MODEL = "gemini-3.5-flash-lite",
    GEMINI_PREF_KEY = "hentai_gemini_api_key",
    GEMINI_MODE_KEY = "hentai_gemini_mode",
    GEMINI_PREFETCH_KEY = "hentai_gemini_prefetch",
GENRES = [
    ["", "전체"],
    ["ahegao", "ahegao"],
    ["anal", "Anal"],
    ["bdsm", "bdsm"],
    ["big-boobs", "Big Boobs"],
    ["blow-job", "blow-job"],
    ["bondage", "Bondage"],
    ["boob-job", "boob-job"],
    ["censored", "censored"],
    ["comedy", "Comedy"],
    ["cosplay", "cosplay"],
    ["creampie", "creampie"],
    ["dark-skin", "dark-skin"],
    ["facial", "facial"],
    ["fantasy", "fantasy"],
    ["filmed", "filmed"],
    ["foot-job", "foot-job"],
    ["futanari", "futanari"],
    ["gangbang", "gangbang"],
    ["glasses", "Glasses"],
    ["hand-job", "hand-job"],
    ["harem", "harem"],
    ["hd", "hd"],
    ["incest", "Incest"],
    ["inflation", "inflation"],
    ["lactation", "lactation"],
    ["loli", "Loli"],
    ["maid", "Maid"],
    ["masturbation", "masturbation"],
    ["milf", "milf"],
    ["mind-break", "mind-break"],
    ["mind-control", "mind-control"],
    ["monster", "monster"],
    ["ntr", "ntr"],
    ["nurse", "nurse"],
    ["oral", "oral"],
    ["orgy", "orgy"],
    ["plot", "plot"],
    ["pov", "pov"],
    ["pregnant", "pregnant"],
    ["public-sex", "public-sex"],
    ["rape", "rape"],
    ["reverse-rape", "reverse-rape"],
    ["rimjob", "rimjob"],
    ["romance", "Romance"],
    ["scat", "scat"],
    ["school-girl", "School"],
    ["shota", "shota"],
    ["softcore", "softcore"],
    ["swimsuit", "Swimsuit"],
    ["teacher", "teacher"],
    ["tentacle", "tentacle"],
    ["threesome", "threesome"],
    ["toys", "toys"],
    ["uncensored", "Uncensored"],
    ["vanilla", "Vanilla"],
    ["virgin", "Virgin"],
    ["watersports", "watersports"],
    ["x-ray", "x-ray"],
    ["yuri", "yuri"]
]
    sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
    text = (e, t) => String((t ? e?.selectFirst(t) : e)?.text || "").replace(/\s+/g, " ").trim(),
    attr = (e, t) => String(e?.attr(t) || "").trim(),
    header = (e, t) => String(Object.entries(e?.headers || {}).find(([e]) => e.toLowerCase() === t)?.[1] || ""),
    select = (e, t, r) => ({
        type_name: "SelectFilter",
        type: e,
        name: t,
        state: 0,
        values: r.map(([e, t]) => ({
            type_name: "SelectOption",
            name: t,
            value: e
        }))
    }),
    chosen = (e, t) => {
        const r = (e || []).find(e => e.type === t);
        return r?.values?.[r.state]?.value || ""
    },
    entities = e => String(e || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">"),
    rsc = e => {
        const t = [],
            r = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
        let s;
        for (; s = r.exec(String(e || ""));) try {
            t.push(JSON.parse(`"${s[1]}"`))
        } catch (e) {
            t.push(s[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\"))
        }
        return t.join("\n")
    },
    objectAt = (e, t) => {
        let r = 0,
            s = !1;
        for (let n = t; n < e.length; n++) {
            const i = e[n];
            if (s) "\\" === i ? n++ : '"' === i && (s = !1);
            else if ('"' === i) s = !0;
            else if ("{" === i) r++;
            else if ("}" === i && 0 === --r) try {
                return JSON.parse(e.slice(t, n + 1))
            } catch (e) {
                return null
            }
        }
        return null
    },
    episodeObjects = (e, t = !1) => {
        const r = [],
            s = new Set,
            n = t ? /\{"v":\{"id":"[^"]+","slug":"[^"]+","title":/g : /\{"id":"[^"]+","slug":"[^"]+","title":/g;
        let i;
        for (; i = n.exec(e);) {
            const a = objectAt(e, i.index + (t ? 5 : 0));
            a?.slug && a.titleSlug && !s.has(a.slug) && (s.add(a.slug), r.push(a)), n.lastIndex = i.index + 1
        }
        return r
    },
    proofOfWork = e => {
        for (let t = 0; t < 1e6; t++)
            if (0 === sha256(utf8Bytes(e + t.toString(16)))[0]) return t.toString(16);
        throw new Error("nhplayer 작업증명에 실패했습니다.")
    },
    hiddenValue = (e, t) => {
        const r = new RegExp(`<(\\w+)[^>]*\\bid="${t}"[^>]*>`).exec(e)?.[0] || "",
            s = /\bvalue="([^"]*)"/.exec(r)?.[1] ?? /\sdata-[\w-]+="([^"]*)"/.exec(r)?.[1];
        return void 0 !== s ? s : new RegExp(`<template[^>]*\\bid="${t}"[^>]*>\\s*<p>([^<]*)</p>`).exec(e)?.[1] || ""
    };

// ── 설정 값 판별 헬퍼 (체크박스 true/false 및 기존 "on"/"off" 문자열 호환) ────────
function _isPrefOff(v) {
    return v === false || v === "false" || v === 0 || String(v ?? "").toLowerCase() === "off";
}
function _isPrefOn(v, defaultOn = true) {
    if (v === undefined || v === null || v === "") return defaultOn;
    if (v === true || v === "true" || v === 1 || String(v).toLowerCase() === "on") return true;
    if (_isPrefOff(v)) return false;
    return defaultOn;
}

// ── 번역 서버 저장 (앱 안 영구 저장은 없음) ───────────────────────────────────
// 번역한 자막을 서버에 올리고, 같은 자막을 다시 열면 서버에서 받아 온다. 앱 설정 저장소에는 아무것도 저장하지 않는다.
// 서버 주소·토큰·켜기/끄기는 확장 설정에서 바꾼다. 설정의 주소 입력칸에는 아래 기본 주소가 미리 들어 있다. 키는 원문 자막 내용의 해시.
var SUB_SERVER_DEFAULT = "";
var TC_PFX = "hentai";
var _srvAsked = {};                 // 해시 -> 마지막으로 서버에 물어본 시각
var _srvSent = {};                  // 해시 -> 서버에 올린(또는 서버에 있던) 번역 문장 수
var _tcLastHit = {};                // 자막 주소 -> 서버 저장본으로 완성했는지
var _subRejected = {};              // 자막 주소 -> { n: 거부된 문장 수, reason }

function _tcHash(str) {
  str = String(str || "");
  var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (var i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + "x" + str.length.toString(36);
}

function _srvConf(ext) {
  try {
    const modeVal = ext.getPreference(TC_PFX + "_server_mode");
    if (!_isPrefOn(modeVal, true)) return null;
    var u = String(ext.getPreference(TC_PFX + "_server_url") || "").trim() || SUB_SERVER_DEFAULT;
    u = u.replace(/\/+$/, "");
    if (!/^https?:\/\/[^\s\/]+/i.test(u)) return null;
    return { url: u, token: String(ext.getPreference(TC_PFX + "_server_token") || "").trim() };
  } catch (e) { return null; }
}
function _srvHeaders(conf) {
  var h = { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": USER_AGENT };
  if (conf.token) h["Authorization"] = "Bearer " + conf.token;
  return h;
}
// 서버 형식: 읽기 GET <주소>?h=<해시> → 번역 배열(또는 {arr:[...]}), 쓰기 POST <주소> {h,name,total,done,arr}
async function _srvLoad(ext, conf, hash, n) {
  try {
    var q = conf.url + (conf.url.indexOf("?") >= 0 ? "&" : "?") + "h=" + encodeURIComponent(hash);
    var res = await Promise.race([ext.client.get(q, _srvHeaders(conf)), sleep(8000).then(function () { return null; })]);
    if (!res || res.statusCode < 200 || res.statusCode >= 300 || !res.body) return null;
    var d = JSON.parse(String(res.body));
    var arr = Array.isArray(d) ? d : (d && Array.isArray(d.arr) ? d.arr : null);
    if (!arr || arr.length !== n) return null;
    for (var i = 0; i < n; i++) if (typeof arr[i] !== "string") return null;
    return arr;
  } catch (e) { return null; }
}
function _srvSave(ext, conf, hash, name, n, arr) {
  try {
    var done = arr.filter(function (x) { return !!x; }).length;
    Promise.race([ext.client.post(conf.url, _srvHeaders(conf), { h: hash, name: String(name || "").slice(0, 60), total: n, done: done, arr: arr }), sleep(20000)])
      .catch(function () { /* 서버 저장 실패는 번역과 재생에 영향을 주지 않는다 */ });
  } catch (e) { /* 무시 */ }
}

class DefaultExtension extends MProvider {
    get supportsLatest() {
        return !0
    }

    get client() {
        return this._client || (this._client = new Client({
            timeout: 60,
            connectTimeout: 15
        }))
    }

    getHeaders(e) {
        return {
            "User-Agent": USER_AGENT,
            Referer: /^https?:\/\/(?:[^/]+\.)?nhplayer\.com/.test(String(e || "")) ? `${PLAYER}/` : `${this.source.baseUrl}/`
        }
    }

    absolute(e) {
        const t = String(e || "").trim();
        return t ? /^https?:\/\//.test(t) ? t : `${this.source.baseUrl}${t.startsWith("/") ? "" : "/"}${t}` : ""
    }

    seriesSlug(e) {
        const t = /^(?:https?:\/\/(?:www\.)?hentai\.tv)?\/series\/([a-z0-9-]+)\/?(?:[?#]|$)/.exec(String(e || ""));
        if (!t) throw new Error("hentai.tv 시리즈 주소가 아닙니다.");
        return t[1]
    }

    episodeSlug(e) {
        const t = /^(?:https?:\/\/(?:www\.)?hentai\.tv)?\/hentai\/([a-z0-9-]+)\/?(?:[?#]|$)/.exec(String(e || ""));
        if (!t) throw new Error("hentai.tv 회차 주소가 아닙니다.");
        return t[1]
    }

    async html(e, t) {
        const r = await this.client.get(e, t || this.getHeaders(e));
        if (r.statusCode < 200 || r.statusCode >= 300) throw new Error(`요청에 실패했습니다 (HTTP ${r.statusCode}): ${e.replace(/^https?:\/\/[^/]+/, "")}`);
        return String(r.body || "")
    }

    // 설정 값 읽기 (앱 버전에 따라 방식이 달라 두 방식을 모두 시도)
    getPreference(key) {
        try {
            const v = getPreferenceValue(this.source.id, key);
            if (v !== undefined && v !== null && v !== "") return v;
        } catch (e) {}
        try { return new SharedPreferences().get(key); } catch (e) { return null; }
    }

    // 저장된 번역 목록에 표시할 이름 (에피소드 주소 기반)
    tcLabel() {
        try {
            const s = String(this._tcKey || "").replace(/-/g, " ").trim();
            return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
        } catch (e) { return ""; }
    }

    // 설정 화면 항목
    getSourcePreferences() {
        return this.baseSourcePreferences();
    }

    baseSourcePreferences() {
        return [{
            key: GEMINI_MODE_KEY,
            checkBoxPreference: {
                title: "Gemini 한국어 번역",
                summary: "영어 자막을 Gemini로 한국어 번역한 트랙을 만듭니다. 끄면 번역 요청을 보내지 않고 영어 자막만 표시합니다.",
                value: true
            }
        }, {
            key: GEMINI_PREF_KEY,
            editTextPreference: {
                title: "Gemini API 키",
                summary: "Google AI Studio에서 발급한 Gemini API 키를 입력하세요.",
                value: "",
                dialogTitle: "Gemini API 키 입력",
                dialogMessage: "API 키를 입력하고 저장하세요."
            }
        }, {
            key: GEMINI_PREFETCH_KEY,
            checkBoxPreference: {
                title: "다음 화 Gemini 미리 번역",
                summary: "영상을 열고 나면 뒤에서 다음 화의 영어 자막을 미리 번역해 저장합니다. Gemini 요청량(429 한도)을 더 쓰며, 다음 화를 안 보면 낭비됩니다. Gemini 번역과 번역 저장이 켜져 있어야 동작합니다.",
                value: true
            }
        }, {
            key: TC_PFX + "_drop_captions",
            checkBoxPreference: {
                title: "자막 번역 시 효과음·노래 줄 제거",
                summary: "번역 전에 [sighs] 같은 효과음, 화자 표시(SAKURA:), 신음·비명만 있는 줄, ♪ 노래 줄을 자막에서 뺍니다. 번역할 줄이 줄어 더 빠르고, 이미 열어 본 자막에는 앱을 다시 켠 뒤 적용됩니다.",
                value: true
            }
        }, {
            key: TC_PFX + "_server_mode",
            checkBoxPreference: {
                title: "번역 서버 저장",
                summary: "번역한 자막을 서버에 올리고, 같은 자막을 열 때 서버에서 먼저 받아 옵니다. 서버가 8초 안에 응답하지 않으면 건너뜁니다.",
                value: true
            }
        }, {
            key: TC_PFX + "_server_url",
            editTextPreference: {
                title: "번역 서버 주소",
                summary: "번역 저장에 사용할 서버 주소입니다. 서버를 끄려면 위 토글을 끄세요.",
                value: SUB_SERVER_DEFAULT,
                dialogTitle: "번역 서버 주소",
                dialogMessage: "http:// 또는 https:// 로 시작하는 서버 주소를 입력하세요."
            }
        }, {
            key: TC_PFX + "_server_token",
            editTextPreference: {
                title: "번역 서버 토큰 (선택)",
                summary: "서버가 인증을 요구할 때만 입력합니다. 이 서버로만 전송됩니다.",
                value: "",
                dialogTitle: "번역 서버 토큰",
                dialogMessage: "서버에 설정한 토큰을 입력하세요. 필요 없으면 비워 두세요."
            }
        }];
    }

    dropCaptionsEnabled() {
        try { return _isPrefOn(this.getPreference(TC_PFX + "_drop_captions"), true); } catch (e) { return true; }
    }

    // Gemini 번역 켜기/끄기 (기본: 켬)
    geminiEnabled() {
        let v;
        try { v = getPreferenceValue(this.source.id, GEMINI_MODE_KEY); } catch (e) {}
        if (v === undefined || v === null || v === "") {
            try { v = new SharedPreferences().get(GEMINI_MODE_KEY); } catch (e) {}
        }
        return _isPrefOn(v, true);
    }

    // Mangayomi에 저장된 API 키 읽기
    // 앱 버전에 따라 동작하는 방식이 달라서 두 방식을 모두 시도한다.
    getGeminiApiKey() {
        const log = [];

        // 방식 1: getPreferenceValue(sourceId, key)
        try {
            const v = getPreferenceValue(this.source.id, GEMINI_PREF_KEY);
            log.push("gpv=" + typeof v + ":" + String(v ?? "").length);
            if (v && String(v).trim()) {
                this._keyLog = "";
                return String(v).trim();
            }
        } catch (e) {
            log.push("gpv err " + String(e?.message || e).slice(0, 40));
        }

        // 방식 2: SharedPreferences().get(key)
        try {
            const v = new SharedPreferences().get(GEMINI_PREF_KEY);
            log.push("sp=" + typeof v + ":" + String(v ?? "").length);
            if (v && String(v).trim()) {
                this._keyLog = "";
                return String(v).trim();
            }
        } catch (e) {
            log.push("sp err " + String(e?.message || e).slice(0, 40));
        }

        // 실패 원인을 안내 자막에 표시하기 위해 저장
        this._keyLog = log.join(" / ");
        return "";
    }

    // 자막 시간 줄을 표준 WebVTT 형식(HH:MM:SS.mmm --> HH:MM:SS.mmm)으로 정규화
    // (쉼표 구분 SRT식 시간, 시간 생략 형식, 큐 설정 등을 정리)
    normalizeTiming(timing) {
        const m = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/.exec(String(timing || ""));
        if (!m) return String(timing || "");

        const f = (h, mi, sec, ms) =>
            String(h || 0).padStart(2, "0") + ":" +
            String(mi).padStart(2, "0") + ":" +
            sec + "." +
            String(ms).padEnd(3, "0");

        return f(m[1], m[2], m[3], m[4]) + " --> " + f(m[5], m[6], m[7], m[8]);
    }

    // WebVTT 자막 파싱
    parseVtt(vtt) {
        const source = String(vtt || "")
            .replace(/^\uFEFF/, "")
            .replace(/\r\n/g, "\n")
            .replace(/\r/g, "\n");

        const blocks = source.split(/\n{2,}/);
        const cues = [];

        for (const block of blocks) {
            const lines = block.split("\n");
            const timeIndex = lines.findIndex(line => line.includes("-->"));

            if (timeIndex < 0) continue;

            const timing = lines[timeIndex].trim();
            const content = lines.slice(timeIndex + 1).join("\n").trim();

            if (!content) continue;

            cues.push({
                timing,
                text: content
            });
        }

        return cues;
    }

    // Gemini 응답에서 번역 배열 추출
    parseGeminiTranslations(responseText) {
        let raw = String(responseText || "").trim()
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/, "")
            .trim();

        let parsed;

        try {
            parsed = JSON.parse(raw);
        } catch (e) {
            const match = raw.match(/\[[\s\S]*\]/);
            if (match) {
                parsed = JSON.parse(match[0]);
            } else {
                throw new Error("Gemini 번역 응답을 JSON으로 해석하지 못했습니다.");
            }
        }

        if (Array.isArray(parsed)) {
            return parsed.map(v => String(v ?? ""));
        }

        if (parsed && Array.isArray(parsed.translations)) {
            return parsed.translations.map(v => String(v ?? ""));
        }

        throw new Error("Gemini 응답에 번역 배열이 없습니다.");
    }

    // 자막 텍스트 묶음 번역 (일시 오류/개수 불일치 시 최대 3회 시도)
    // 묶음이 실패하면(줄 수 불일치, 번역 거부 등) 반으로 나눠 다시 요청해 정상인 줄은 살리고, 끝까지 실패하는 한 줄만 영어로 남긴다.
    // 429(한도)와 키 오류는 나누지 않고 그대로 올려 보낸다. 나눠서 보내는 추가 요청은 한 번 열 때 st.extra 회까지만 쓴다.
    async translateWithSplit(batch, start, apiKey, cache, st, depth, url) {
        try {
            const out = await this.translateBatch(batch, apiKey, depth === 0 ? 3 : (batch.length === 1 ? 2 : 1));
            for (let j = 0; j < batch.length; j++) {
                const tr = String(out[j] || "").trim();
                if (tr) cache[start + j] = tr;
            }
        } catch (e) {
            const msg = String((e && e.message) || e);
            if (!e || !e.content || e.fatal || /HTTP 429|quota|rate.?limit/i.test(msg)) throw e;
            st.lastError = e;
            if (batch.length === 1) {
                cache[start] = batch[0];   // 거부된 줄은 영어 그대로 두고 다시 요청하지 않는다
                const r = _subRejected[url] || (_subRejected[url] = { n: 0, reason: "" });
                r.n++;
                r.reason = msg.replace(/^Gemini 번역 결과가 비어 있습니다: /, "").slice(0, 40);
                return;
            }
            const mid = Math.ceil(batch.length / 2);
            const halves = [[batch.slice(0, mid), start], [batch.slice(mid), start + mid]];
            for (let h = 0; h < halves.length; h++) {
                if (st.extra <= 0) return;
                st.extra--;
                await this.translateWithSplit(halves[h][0], halves[h][1], apiKey, cache, st, depth + 1, url);
            }
        }
    }

    // Gemini 응답에서 줄 번호(i)가 붙은 번역을 순서대로 꺼낸다. 빠진 줄은 빈 문자열로 둔다.
    parseIndexedTranslations(responseText, n) {
        const raw = String(responseText || "").trim()
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/, "")
            .trim();
        let parsed;
        try {
            parsed = JSON.parse(raw);
        } catch (e) {
            const match = raw.match(/\[[\s\S]*\]/);
            if (!match) throw new Error("Gemini 번역 응답을 JSON으로 해석하지 못했습니다.");
            parsed = JSON.parse(match[0]);
        }
        if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.translations)) parsed = parsed.translations;
        if (!Array.isArray(parsed)) throw new Error("Gemini 응답에 번역 배열이 없습니다.");
        const out = new Array(n).fill("");
        if (parsed.length && parsed.every(function (v) { return typeof v === "string"; })) {
            // 형식을 지키지 않고 문자열 배열만 보낸 경우: 개수가 같을 때만 순서대로 사용
            if (parsed.length === n) for (let k = 0; k < n; k++) out[k] = parsed[k];
            return out;
        }
        for (const item of parsed) {
            const i = Number(item && item.i);
            const t = item && (item.t !== undefined ? item.t : item.text);
            if (Number.isInteger(i) && i >= 0 && i < n && typeof t === "string" && !out[i]) out[i] = t;
        }
        return out;
    }

    // 429 응답에서 하루 사용량 소진 여부와 재시도 대기 시간(초)을 읽는다.
    gemini429Info(body) {
        const info = { daily: false, retryAfter: 0 };
        try {
            const details = (JSON.parse(body || "{}").error || {}).details || [];
            for (const d of details) {
                if (d && d.retryDelay) info.retryAfter = Number(String(d.retryDelay).replace(/s$/, "")) || info.retryAfter;
                for (const v of (d && d.violations) || []) {
                    if (/PerDay/i.test(String((v && v.quotaId) || ""))) info.daily = true;
                }
            }
        } catch (e) { /* 해석 실패는 기본 동작 */ }
        return info;
    }

    async translateBatch(texts, apiKey, attempts) {
        const endpoint =
            `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

        const input = JSON.stringify(texts.map(function (t, i) { return { i: i, t: t }; }));
        const schema = {
            type: "ARRAY",
            items: { type: "OBJECT", properties: { i: { type: "INTEGER" }, t: { type: "STRING" } }, required: ["i", "t"] }
        };
        const thinking = /^gemini-2\.5/.test(GEMINI_MODEL) ? { thinkingBudget: 0 } : { thinkingLevel: "low" };
        // 모델이 거부(HTTP 400)하면 더 단순한 설정으로 넘어가고, 받아 준 설정은 기억한다.
        const configs = [
            { responseMimeType: "application/json", responseSchema: schema, temperature: 0.3, thinkingConfig: thinking },
            { responseMimeType: "application/json", responseSchema: schema, temperature: 0.3 },
            { responseMimeType: "application/json", temperature: 0.3 }
        ];

        const headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "x-goog-api-key": apiKey
        };

        let lastError = new Error("Gemini 번역 실패");
        let cfg = Math.min(GEMINI_CFG_OK, configs.length - 1);

        for (let attempt = 0; attempt < (attempts || 3); attempt++) {
            if (attempt > 0) await sleep(1500 * attempt);

            try {
                // Mangayomi가 객체 body를 직접 JSON으로 인코딩하므로 문자열로 바꾸지 않는다.
                const body = {
                    systemInstruction: { parts: [{ text: GEMINI_SYSTEM_PROMPT }] },
                    contents: [{ role: "user", parts: [{ text: input }] }],
                    generationConfig: configs[cfg]
                };
                const response = await this.client.post(endpoint, headers, body);
                const status = response.statusCode;

                if (status < 200 || status >= 300) {
                    let message = "";
                    try {
                        const errorJson = JSON.parse(response.body || "{}");
                        message = errorJson?.error?.message || "";
                    } catch (e) {}

                    const err = new Error(
                        `Gemini API 오류 (HTTP ${status}) ${message}`.trim()
                    );

                    // 키가 잘못된 경우가 아니면, 모델이 설정을 거부한 것으로 보고 더 단순한 설정으로 다시 시도
                    if (status === 400 && !/api key/i.test(message) && cfg < configs.length - 1) {
                        cfg++;
                        attempt--;
                        lastError = err;
                        continue;
                    }

                    if (status === 429) {
                        const info = this.gemini429Info(response.body);
                        err.daily = info.daily;
                        err.retryAfter = info.retryAfter;
                        if (info.daily) {
                            err.message = "Gemini API 오류 (HTTP 429) 오늘 무료 사용량을 다 썼습니다. " + message;
                            err.stopNow = true;
                            throw err;
                        }
                        if (info.retryAfter > 25) {       // 오래 기다려야 하면 지금 재시도해도 소용없다
                            err.stopNow = true;
                            throw err;
                        }
                        lastError = err;
                        if (info.retryAfter && attempt + 1 < (attempts || 3)) await sleep((info.retryAfter + 1) * 1000);
                        continue;
                    }

                    // 5xx는 재시도 / 나머지(키 오류 등)는 즉시 중단
                    if (status >= 500) {
                        lastError = err;
                        continue;
                    }

                    err.fatal = true;
                    throw err;
                }

                let data;

                try {
                    data = JSON.parse(response.body || "{}");
                } catch (e) {
                    throw new Error("Gemini API 응답 JSON을 읽지 못했습니다.");
                }

                const resultText = (data?.candidates?.[0]?.content?.parts || [])
                    .filter(part => !part.thought)
                    .map(part => String(part.text || ""))
                    .join("\n");

                if (!resultText) {
                    const reason = data?.promptFeedback?.blockReason ||
                        data?.candidates?.[0]?.finishReason ||
                        "응답 내용 없음";
                    const ce = new Error(`Gemini 번역 결과가 비어 있습니다: ${reason}`);
                    ce.content = true;
                    throw ce;
                }

                const translations = this.parseIndexedTranslations(resultText, texts.length);
                const got = translations.filter(function (x) { return !!x; }).length;

                // 빠진 줄이 있으면 자막이 비므로 재시도 (번역 거부 등으로 계속 실패하면 쪼개기가 처리)
                if (got !== texts.length) {
                    lastError = new Error(
                        `번역 줄 수 불일치 (${got}/${texts.length})`
                    );
                    lastError.content = true;
                    continue;
                }

                GEMINI_CFG_OK = cfg;
                return translations;
            } catch (e) {
                if (e && (e.fatal || e.stopNow)) throw e;
                lastError = e;
            }
        }

        throw lastError;
    }

    // 전체 VTT 번역
    // - 같은 문장은 한 번만 번역하고, 영문자가 없는 줄(♪ 등)은 번역하지 않는다.
    // - 앱 제한시간(약 40초) 안에서는 budgetMs 만큼만 기다리고, 남은 번역은 뒤에서 계속 진행한다.
    //   (같은 영상을 다시 열면 이미 번역된 부분을 바로 사용)
    // - 요청 한도(429)에 걸리면 번역을 멈추고 90초간 새 요청을 보내지 않는다.
    async translateSubtitleToVtt(subtitleUrl, apiKey, budgetMs, tcNameOverride) {
        const response = await this.client.get(
            subtitleUrl,
            {
                "User-Agent": USER_AGENT,
                Referer: `${PLAYER}/`,
                Accept: "text/vtt,text/plain,*/*"
            }
        );

        if (response.statusCode < 200 || response.statusCode >= 300) {
            throw new Error(`영어 자막 다운로드 실패 (HTTP ${response.statusCode})`);
        }

        const originalVtt = String(response.body || "")
            .replace(/^\uFEFF/, "");

        if (!originalVtt.trim()) {
            throw new Error("영어 자막 파일이 비어 있습니다.");
        }

        const cues = this.parseVtt(originalVtt);

        if (!cues.length) {
            throw new Error("WebVTT 자막 구간을 찾지 못했습니다.");
        }

        const BATCH = 150,
            CONCURRENCY = 3,
            BG_MS = 240000,
            COOL_MS = 90000;
        const budget = Math.max(3000, Number(budgetMs) || 20000);

        // 고유 문장 목록 (반복 문장/효과 줄 중복 제거)
        const units = [], unitOf = {}, cueUnit = [], eff = [];
        const dropOn = this.dropCaptionsEnabled();
        for (let i = 0; i < cues.length; i++) {
            const tx = dropOn ? _dropCaptionLines(cues[i].text) : cues[i].text;
            eff.push(tx);
            if (dropOn && !tx) { cueUnit.push(-2); continue; }                       // 통째로 제거되는 줄
            if (!/[A-Za-z]/.test(tx)) { cueUnit.push(-1); continue; }
            if (unitOf[tx] === undefined) { unitOf[tx] = units.length; units.push(tx); }
            cueUnit.push(unitOf[tx]);
        }
        if (!units.length) throw new Error("번역할 영어 대사가 없습니다.");

        const cache = SUB_CACHE[subtitleUrl] || (SUB_CACHE[subtitleUrl] = {});

        // 저장된 번역이 있으면 먼저 채워 넣는다 (모두 있으면 Gemini 요청 없이 바로 완성)
        const tcHash = _tcHash(originalVtt + (dropOn ? "\n#drop1" : ""));
        const tcName = tcNameOverride || this.tcLabel();
        let tcFull = false;
        const srv = _srvConf(this);
        const tcPersist = () => {
            if (!srv) return;
            const arr = units.map(function (_, i) { return cache[i] || ""; });
            const d = arr.filter(function (x) { return !!x; }).length;
            if (d && d > (_srvSent[tcHash] || 0)) { _srvSent[tcHash] = d; _srvSave(this, srv, tcHash, tcName, units.length, arr); }
        };
        // 서버에 같은 자막의 번역이 있으면 먼저 받아 온다 (없는 문장만 채움). 1분에 한 번만 물어본다.
        if (srv && !SUB_JOBS[subtitleUrl] && Date.now() - (_srvAsked[tcHash] || 0) > 60000) {
            _srvAsked[tcHash] = Date.now();
            const remote = await _srvLoad(this, srv, tcHash, units.length);
            if (remote) {
                let got = 0;
                for (let i = 0; i < remote.length; i++) if (remote[i]) { got++; if (!cache[i]) cache[i] = remote[i]; }
                _srvSent[tcHash] = Math.max(_srvSent[tcHash] || 0, got);
                tcFull = units.every(function (_, i) { return !!cache[i]; });
            }
        }

        let job = SUB_JOBS[subtitleUrl];
        if (!job) {
            const pending = [];
            for (let i = 0; i < units.length; i += BATCH) {
                let complete = true;
                for (let j = i; j < Math.min(i + BATCH, units.length); j++) {
                    if (!cache[j]) { complete = false; break; }
                }
                if (!complete) pending.push(i);
            }

            if (pending.length && Date.now() < GEMINI_COOL_UNTIL && !Object.keys(cache).length) {
                throw new Error(GEMINI_COOL_DAILY ?
                    "Gemini 무료 사용량을 오늘 다 쓴 것 같습니다(429). 한 시간 뒤나 내일 다시 열어 주세요." :
                    "Gemini 요청 한도(429)에 걸려 잠시 쉬는 중입니다. 1~2분 뒤 다시 열어 주세요.");
            }

            if (pending.length && Date.now() >= GEMINI_COOL_UNTIL) {
                const bgDeadline = Date.now() + BG_MS;
                const st = { next: 0, lastError: null, fatalError: null, stop: false, extra: 24 };
                job = { state: st };

                const worker = async () => {
                    while (st.next < pending.length && Date.now() < bgDeadline && !st.fatalError && !st.stop) {
                        const start = pending[st.next++];
                        const batch = units.slice(start, start + BATCH);

                        try {
                            await this.translateWithSplit(batch, start, apiKey, cache, st, 0, subtitleUrl);
                        } catch (e) {
                            st.lastError = e;
                            if (e && e.fatal) st.fatalError = e;
                            // 한도(429)에 걸리면 계속 두드리지 않고 멈춤
                            if (/HTTP 429|quota|rate.?limit/i.test(String(e && e.message))) {
                                st.stop = true;
                                const waitMs = e.daily ? 3600000 :
                                    (e.retryAfter ? Math.min(Math.max(e.retryAfter + 2, 10), 300) * 1000 : COOL_MS);
                                GEMINI_COOL_UNTIL = Date.now() + waitMs;
                                GEMINI_COOL_DAILY = !!e.daily;
                            }
                        }
                    }
                };

                job.promise = Promise.all(Array.from({
                    length: Math.min(CONCURRENCY, pending.length)
                }, () => worker())).then(() => { delete SUB_JOBS[subtitleUrl]; tcPersist(); });
                SUB_JOBS[subtitleUrl] = job;
            }
        }

        let fatalError = null, lastError = null;
        if (job) {
            await Promise.race([job.promise, sleep(budget)]);
            fatalError = job.state.fatalError;
            lastError = job.state.lastError;
        }

        if (fatalError) throw fatalError;

        let done = 0;
        for (let i = 0; i < units.length; i++) {
            if (cache[i]) done++;
        }

        tcPersist();
        _tcLastHit[subtitleUrl] = tcFull;

        // 하나도 번역하지 못했으면 원인을 오류 자막으로 표시
        if (done === 0) {
            throw lastError || new Error("번역된 자막이 없습니다. 잠시 후 다시 시도하세요.");
        }

        // 플레이어에 전달할 실제 WebVTT 문자열 생성
        let finalVtt = "WEBVTT\n\n";

        // 일부만 번역된 경우에만 시작 직후 안내를 잠깐 표시
        if (done < units.length) {
            finalVtt += "00:00:00.500 --> 00:00:04.000\n";
            finalVtt += "[Gemini 번역 " + done + "/" + units.length + "문장 - 나머지는 영어, 뒤에서 계속 번역 중이니 잠시 후 다시 열면 완성]\n\n";
        } else if (_subRejected[subtitleUrl] && _subRejected[subtitleUrl].n > 0) {
            finalVtt += "00:00:00.500 --> 00:00:04.000\n";
            finalVtt += "[Gemini가 번역을 거부한 " + _subRejected[subtitleUrl].n + "문장은 영어로 표시됩니다 (" + _subRejected[subtitleUrl].reason + ")]\n\n";
        }

        for (let i = 0; i < cues.length; i++) {
            const u = cueUnit[i];
            if (u === -2) continue;
            finalVtt += this.normalizeTiming(cues[i].timing) + "\n";
            finalVtt += ((u >= 0 && cache[u]) || eff[i]) + "\n\n";
        }

        return finalVtt.trim() + "\n";
    }

    series(e) {
        const t = [],
            r = new Set;

        for (const s of e) {
            const e = String(s.titleSlug || ""),
                n = String(s.title || "").trim();

            /^[a-z0-9-]+$/.test(e) && n && !r.has(e) && (
                r.add(e),
                t.push({
                    name: n,
                    link: `/series/${e}`,
                    imageUrl: this.absolute(s.cover || s.thumb)
                })
            );
        }

        return t;
    }

    async getPopular(e) {
        if (!Number.isSafeInteger(e) || e < 1) {
            throw new Error("올바른 페이지 번호가 아닙니다.");
        }

        const t = await this.html(
                `${this.source.baseUrl}/series${e > 1 ? `?page=${e}` : ""}`
            ),
            r = new Document(t).body,
            s = [];

        for (const e of r.select("a.cat-card")) {
            let t;

            try {
                t = `/series/${this.seriesSlug(attr(e, "href"))}`;
            } catch (e) {
                continue;
            }

            const r = e.selectFirst("img"),
                n = text(e, ".cat-title") || attr(r, "alt");

            n && s.push({
                name: n,
                link: t,
                imageUrl: this.absolute(attr(r, "src"))
            });
        }

        return {
            list: s,
            hasNextPage: new RegExp(`href="[^"]*\\?page=${e + 1}"`).test(t)
        };
    }

    async getLatestUpdates(e) {
        if (e > 1) {
            return {
                list: [],
                hasNextPage: !1
            };
        }

        const t = rsc(await this.html(`${this.source.baseUrl}/`)),
            r = t.indexOf('"items":[');

        return {
            list: this.series(
                episodeObjects(r >= 0 ? t.slice(r) : t)
            ).slice(0, 60),
            hasNextPage: !1
        };
    }

    async search(e, t, r) {
        const s = String(e || "").trim();

        if (s) {
            if (t > 1) {
                return {
                    list: [],
                    hasNextPage: !1
                };
            }

            const e = `${this.source.baseUrl}/api/search?q=${encodeURIComponent(s.slice(0, 100))}&limit=40`;
            let r;

            try {
                r = JSON.parse(await this.html(e, {
                    ...this.getHeaders(e),
                    Accept: "application/json"
                }));
            } catch (e) {
                throw new Error("검색 응답을 읽지 못했습니다.");
            }

            return {
                list: this.series(Array.isArray(r?.videos) ? r.videos : []),
                hasNextPage: !1
            };
        }

        const n = chosen(r, "genre");

        if (!n) return this.getPopular(t);

        const i = await this.html(
            `${this.source.baseUrl}/genre/${n}${t > 1 ? `?page=${t}` : ""}`
        );

        return {
            list: this.series(episodeObjects(rsc(i), !0)),
            hasNextPage: new RegExp(`href="[^"]*\\?page=${t + 1}"`).test(i)
        };
    }

    getFilterList() {
        return [{
            type_name: "HeaderFilter",
            name: "검색어가 있으면 장르는 무시됩니다"
        }, select("genre", "장르", GENRES)];
    }

    async getDetail(e) {
        const t = this.seriesSlug(e),
            r = `${this.source.baseUrl}/series/${t}`,
            s = await this.html(r),
            n = episodeObjects(rsc(s), !0)
                .filter(e => e.titleSlug === t && Number.isFinite(Number(e.ep)))
                .sort((e, t) => Number(e.ep) - Number(t.ep));

        if (!n.length) {
            throw new Error("회차를 찾지 못했습니다.");
        }

        const i = text(new Document(s).body, "h1") || String(n[0].title || "").trim(),
            a = [...new Set(
                n.flatMap(e => Array.isArray(e.tags) ? e.tags : [])
                    .map(e => String(e).trim())
                    .filter(Boolean)
            )].slice(0, 20);

        return {
            name: i,
            link: `/series/${t}`,
            imageUrl: this.absolute(
                /property="og:image" content="([^"]+)"/.exec(s)?.[1] || n[0].cover
            ),
            description: entities(
                /name="description" content="([^"]*)"/.exec(s)?.[1] || ""
            ),
            author: String(n[0].brand || "").trim(),
            genre: a,
            status: 5,
            chapters: n.slice().reverse().map(e => ({
                name: `Episode ${e.ep}`,
                url: `/hentai/${e.slug}`,
                dateUpload: null
            }))
        };
    }

    async getVideoList(e) {
        const startedAt = Date.now();
        try { this._tcKey = this.episodeSlug(e); } catch (err) { /* 이름 표시용일 뿐 재생에 영향 없음 */ }
        const t = this.episodeSlug(e),
            r = rsc(await this.html(`${this.source.baseUrl}/hentai/${t}`)),
            s = new RegExp(`\\{"id":"[^"]+","slug":"${t}","title":`).exec(r),
            curObj = s && objectAt(r, s.index),
            n = String(curObj?.embedUrl || "");

        if (!/^https:\/\/nhplayer\.com\/v\/[A-Za-z0-9]+\/?$/.test(n)) {
            throw new Error("플레이어 주소를 찾지 못했습니다.");
        }

        const {
            url: i,
            subtitle: a
        } = await this.nhplayer(n);

        const o = {
            Referer: `${PLAYER}/`
        };

        let l = i;

        if ("function" == typeof createHlsProxyUrl) {
            const e = await createHlsProxyUrl(i, o);

            /^http:\/\/127\.0\.0\.1:\d+\/[^/]+\/playlist\.m3u8\?/.test(String(e)) &&
                (l = String(e).replace("/playlist.m3u8?", "/video.mp4?"));
        }

        const subtitles = [];

        // 원본 영어 자막
        if (a) {
            subtitles.push({
                file: a,
                label: "English"
            });

            // Gemini 번역 자막 (설정에서 끄면 요청하지 않음)
            const geminiOn = this.geminiEnabled();
            const apiKey = geminiOn ? this.getGeminiApiKey() : "";

            // 앱 제한시간(약 40초) 안에 끝나도록, 영상 추출에 쓴 시간을 뺀 나머지를 번역 시간으로 사용
            const budgetMs = Math.max(4000, Math.min(22000, 35000 - (Date.now() - startedAt)));

            if (!geminiOn) {
                // 번역 끔: 영어 자막만 표시
            } else if (apiKey) {
                try {
                    const translatedVtt = await this.translateSubtitleToVtt(
                        a,
                        apiKey,
                        budgetMs
                    );

                    if (
                        translatedVtt &&
                        /^WEBVTT(?:\s|$)/.test(translatedVtt)
                    ) {
                        subtitles.unshift({
                            file: translatedVtt,
                            label: "한국어 (Gemini 번역" + (_tcLastHit[a] ? " · 서버 저장본" : "") + ")"
                        });
                    } else {
                        throw new Error("번역 결과가 올바른 WebVTT 형식이 아닙니다.");
                    }
                } catch (error) {
                    const message = String(error?.message || error)
                        .replace(/[\r\n]/g, " ")
                        .slice(0, 250);

                    // 번역 오류를 플레이어 자막으로 확인할 수 있게 표시
                    const errorVtt =
                        "WEBVTT\n\n" +
                        "00:00:01.000 --> 00:00:08.000\n" +
                        "[Gemini 번역 오류]\n" +
                        message +
                        "\n";

                    subtitles.unshift({
                        file: errorVtt,
                        label: "한국어 번역 오류"
                    });
                }
            } else {
                // 키를 못 읽은 이유를 함께 표시 (진단용)
                const diag = this._keyLog ?
                    "\n" + String(this._keyLog).replace(/[\r\n]/g, " ").slice(0, 150) :
                    "";

                const noKeyVtt =
                    "WEBVTT\n\n" +
                    "00:00:01.000 --> 00:00:06.000\n" +
                    "[Gemini API 키를 확장 설정에 입력하세요.]" +
                    diag +
                    "\n";

                subtitles.unshift({
                    file: noKeyVtt,
                    label: "한국어 번역 설정 안내"
                });
            }
        }

        // 다음 화 자막을 뒤에서 미리 번역 (설정에서 끄지 않은 경우만, 기다리지 않고 오류는 무시)
        try { this.prefetchNextGemini(curObj); } catch (err) { /* 미리 번역 실패는 재생에 영향 없음 */ }

        return [{
            url: l,
            originalUrl: i,
            quality: "MP4",
            headers: o,
            subtitles
        }];
    }

    // 다음 화(현재 + 1) 영어 자막을 미리 Gemini 로 번역해 둔다. (기본 켜짐)
    //  - 현재 화 번역이 아직 돌고 있으면 끝난 뒤에 시작하고, 429 쉬는 중이면 하지 않는다.
    //  - 번역은 기존 방식대로 뒤에서 이어지고, 완료되면 저장소에 남아 다음 화를 열 때 바로 쓰인다.
    prefetchNextGemini(curObj) {
        let pfOn = true;
        try { pfOn = _isPrefOn(this.getPreference(GEMINI_PREFETCH_KEY), true); } catch (e) { pfOn = true; }
        if (!pfOn || !this.geminiEnabled()) return;
        const apiKey = this.getGeminiApiKey();
        const slug = curObj && curObj.titleSlug ? String(curObj.titleSlug) : "";
        const ep = Number(curObj && curObj.ep);
        if (!apiKey || !slug || !Number.isFinite(ep)) return;
        const pfKey = slug + "|" + (ep + 1);
        const done = (this._pfDone = this._pfDone || {});
        if (done[pfKey]) return;
        done[pfKey] = true;
        const self = this;
        (async function () {
            // 현재 화 번역 작업이 끝나길 기다린다 (최대 5분, 2초마다 확인)
            for (let i = 0; i < 150 && Object.keys(SUB_JOBS).length; i++) await new Promise(function (r) { setTimeout(r, 2000); });
            if (Date.now() < GEMINI_COOL_UNTIL) { delete done[pfKey]; return; }
            const seriesHtml = await self.html(self.source.baseUrl + "/series/" + slug);
            const next = episodeObjects(rsc(seriesHtml), true)
                .filter(function (x) { return x.titleSlug === slug && Number(x.ep) === ep + 1; })[0];
            if (!next || !next.slug) return;      // 다음 화 없음
            const nslug = String(next.slug);
            const r = rsc(await self.html(self.source.baseUrl + "/hentai/" + nslug));
            const m = new RegExp('\\{"id":"[^"]+","slug":"' + nslug + '","title":').exec(r);
            const embed = String((m && objectAt(r, m.index) || {}).embedUrl || "");
            if (!/^https:\/\/nhplayer\.com\/v\/[A-Za-z0-9]+\/?$/.test(embed)) return;
            const info = await self.nhplayer(embed);
            if (!info || !info.subtitle) return;
            const nm = nslug.replace(/-/g, " ").trim();
            await self.translateSubtitleToVtt(info.subtitle, apiKey, 3000, nm.charAt(0).toUpperCase() + nm.slice(1));
        })().catch(function () { delete done[pfKey]; });
    }

    // 기존 nhplayer 영상 추출 및 Proof of Work
    async nhplayer(e) {
        const t = Date.now(),
            r = String(
                /data-id="([^"]+)"/.exec(
                    await this.html(e, {
                        "User-Agent": USER_AGENT,
                        Referer: `${this.source.baseUrl}/`
                    })
                )?.[1] || ""
            ).replace(/&amp;/g, "&");

        if (!r.startsWith("/player.php?")) {
            throw new Error("nhplayer 재생 정보를 찾지 못했습니다.");
        }

        const s = PLAYER + r,
            n = await this.client.get(s, {
                "User-Agent": USER_AGENT,
                Referer: e
            });

        if (n.statusCode < 200 || n.statusCode >= 300) {
            throw new Error(`nhplayer 요청에 실패했습니다 (HTTP ${n.statusCode}).`);
        }

        const i = Date.now(),
            a = String(n.body || ""),
            o = /PHPSESSID=[^;,\s]+/.exec(header(n, "set-cookie"))?.[0] || "",
            l = Object.fromEntries(
                [...(/_pV\s*=\s*\{([^}]*)\}/.exec(a)?.[1] || "")
                    .matchAll(/(\w+):"([^"]*)"/g)]
                    .map(e => [e[1], e[2]])
            ),
            c = String(
                /<script[^>]+src="(player-core-v2\.php[^"]+)"/.exec(a)?.[1] || ""
            ).replace(/&amp;/g, "&");

        if (!l.vid || !c) {
            throw new Error("nhplayer 플레이어 설정을 읽지 못했습니다.");
        }

        const h = {
                "User-Agent": USER_AGENT,
                Referer: s,
                ...o ? {
                    Cookie: o
                } : {}
            },
            p = await this.html(`${PLAYER}/${c}`, h),
            g = /'([0-9a-f]{8}\.[0-9a-f]{16})'/.exec(p)?.[1],
            u = /'([0-9a-f]{16})'/.exec(p)?.[1],
            d = [...p.matchAll(/getElementById\('([^']+)'\)/g)]
                .map(e => e[1])
                .slice(0, 5)
                .map(e => hiddenValue(a, e));

        if (
            !g ||
            !u ||
            d.length < 5 ||
            d.slice(0, 4).some(e => 8 !== e.length) ||
            !d[4]
        ) {
            throw new Error("nhplayer 챌린지 정보를 읽지 못했습니다.");
        }

        const m = proofOfWork(d.join("")),
            f = 800 - (Date.now() - i);

        f > 0 && await new Promise(e => setTimeout(e, f));

        const w = base64Encode(utf8Bytes(JSON.stringify({
                t: Date.now() - t,
                mm: [],
                tm: [],
                cl: [],
                kp: [],
                sc: [],
                i: 0,
                mc: 0,
                tc: 0,
                cc: 0,
                kc: 0,
                b: {
                    sw: 412,
                    sh: 915,
                    aw: 412,
                    ah: 915,
                    cd: 24,
                    pd: 24,
                    tz: -540,
                    hc: 8,
                    dm: 8,
                    pl: "Linux armv8l",
                    lang: "ko-KR",
                    langs: "ko-KR,en-US",
                    dpr: 2.625,
                    ww: 412,
                    wh: 780,
                    touch: !0,
                    pdf: !1,
                    fonts: 0
                }
            }))),
            S = {
                vid: l.vid,
                c: l.ct || "",
                p1: d[0],
                p2: d[1],
                p3: d[2],
                p4: d[3],
                t: d[4],
                sc: g,
                rid: u,
                fp: w,
                df: "",
                pow: m,
                pid: l.pid || "",
                st: l.st || ""
            },
            y = Object.entries(S)
                .map(([e, t]) => `${e}=${encodeURIComponent(t)}`)
                .join("&"),
            b = await this.client.get(
                `${PLAYER}/get-video-url-v2.php?${y}`,
                {
                    ...h,
                    "X-Requested-With": "XMLHttpRequest",
                    Accept: "application/json"
                }
            );

        let $;

        try {
            $ = JSON.parse(b.body);
        } catch (e) {
            throw new Error(`nhplayer 응답을 읽지 못했습니다 (HTTP ${b.statusCode}).`);
        }

        const x = String($?.url || "");

        if (
            200 !== b.statusCode ||
            !/^https?:\/\/[^\s"'<>]+$/.test(x)
        ) {
            throw new Error(`nhplayer: ${$?.error || `HTTP ${b.statusCode}`}`);
        }

        let E = "";

        try {
            E = String.fromCharCode(
                ...base64Decode(/[?&]s=([^&]*)/.exec(r)?.[1] || "")
            );
        } catch (e) {}

        return {
            url: x,
            subtitle: /^https?:\/\/[^\s"'<>]+$/.test(E) ? E : ""
        };
    }
}
