const mangayomiSources = [
  {
    name: "AniKoto (KR)",
    id: 1356478903,
    lang: "ko",
    baseUrl: "https://anikototv.to",
    iconUrl: "https://www.google.com/s2/favicons?sz=256&domain=https://anikototv.to",
    typeSource: "single",
    itemType: 1,
    version: "0.5.0-ko",
    pkgPath: "anime/src/ko/anikoto.js",
    isManga: false,
    isNsfw: false,
    hasCloudflare: false,
    isFullData: false,
    appMinVerReq: "0.5.0",
    sourceCodeUrl: "https://raw.githubusercontent.com/sosoies/2/main/src/ko/anikoto.min.js",
    dateFormat: "",
    dateFormatLocale: "",
    additionalParams: "",
    sourceCodeLanguage: 1,
    notes: "한국어 UI + 애니시아 · Jimaku · Gemini 한국어 자막",
  },
  {
    name: "Anichi (KR)",
    id: 878498227,
    lang: "ko",
    baseUrl: "https://anichi.to",
    iconUrl: "https://www.google.com/s2/favicons?sz=256&domain=https://anichi.to",
    typeSource: "single",
    itemType: 1,
    version: "0.2.0-ko",
    pkgPath: "anime/src/ko/anikoto.js",
    isManga: false,
    isNsfw: false,
    hasCloudflare: false,
    isFullData: false,
    appMinVerReq: "0.5.0",
    sourceCodeUrl: "https://raw.githubusercontent.com/sosoies/2/main/src/ko/anikoto.min.js",
    dateFormat: "",
    dateFormatLocale: "",
    additionalParams: "",
    sourceCodeLanguage: 1,
    notes: "한국어 UI + 애니시아 · Jimaku · Gemini 한국어 자막",
  },
  {
    name: "AnimeKai (KR)",
    id: 232158531,
    lang: "ko",
    baseUrl: "https://animekaitv.to",
    iconUrl: "https://www.google.com/s2/favicons?sz=256&domain=https://animekaitv.to",
    typeSource: "single",
    itemType: 1,
    version: "0.2.0-ko",
    pkgPath: "anime/src/ko/anikoto.js",
    isManga: false,
    isNsfw: false,
    hasCloudflare: false,
    isFullData: false,
    appMinVerReq: "0.5.0",
    sourceCodeUrl: "https://raw.githubusercontent.com/sosoies/2/main/src/ko/anikoto.min.js",
    dateFormat: "",
    dateFormatLocale: "",
    additionalParams: "",
    sourceCodeLanguage: 1,
    notes: "한국어 UI + 애니시아 · Jimaku · Gemini 한국어 자막",
  },
];

var DEFAULT_PROXY = "http://localhost:8765";

var MEGAPLAY_ENC_KEY = "i?LMTAx0Q6,:}50U";
var MEGAPLAY_ENC_IV = "W0;27ToaUpl_P%'c";
var MEGAPLAY_CDN_SECRET = "MpCdnT0k3n!9f2K#xQ7vL5mR8wN1pY4s";
var MEGAPLAY_TOKEN_TTL = 21600;

const _B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function b64ToBytes(str) {
  str = str.replace(/[^A-Za-z0-9+/=]/g, "");
  const out = [];
  let buf = 0, bits = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "=") break;
    const v = _B64.indexOf(ch);
    if (v < 0) continue;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }
  }
  return new Uint8Array(out);
}
var GEMINI_MODEL = "gemini-3.5-flash-lite";
var GEMINI_PREF_KEY = "anikoto_gemini_api_key";
var GEMINI_BATCH = 150;          // 한 번에 번역할 자막 줄 수
var GEMINI_CONCURRENCY = 3;     // 동시 요청 수 (429가 나면 2로 낮추세요)
var GEMINI_BUDGET_MS = 22000;   // 번역에 쓸 최대 시간 (스트림 추출 시간 포함해 앱 제한시간 약 40초 고려)
var GEMINI_HARD_CAP_MS = 28000; // 이 시간이 지나면 번역을 중단하고 있는 만큼만 사용
var GEMINI_BG_MS = 240000;       // 앱에 응답한 뒤에도 뒤에서 번역을 이어가는 최대 시간
// ── 효과음·노래 줄 제거 (번역 전에 영어 자막에서 뺀다) ─────────────────────────
// 지우는 것: 괄호 효과음 라벨 [sighs] (laughs), 대문자 화자 표시 SAKURA:, 신음·비명만 있는 줄, ♪ 가 붙은 노래 줄, 글자가 없는 줄
var _VOCAL_RE = /^(?:a+h+|aa+h*|u+g*h+|uh+|u+n+|h+m+|m{2,}|n{2,}g*h*|(?:h[aeio]){2,}h*|ha{2,}h+|h+a+h+|k+h+|g+h+|ngh+|o{2,}h*|oo+h+|oh{2,}|hn+|a+n+)$/i;
// 효과음·화자 표시 중 문장 속 설명 괄호는 건드리지 않도록, 괄호 라벨은 줄의 맨 앞/맨 끝에 있을 때만 지운다.
var _NOT_SPEAKER = /^(?:NOTE|WARNING|CAUTION|ATTENTION|TIME|TITLE|SIGN|TEXT|NEXT|EPISODE|TL|TN|PS)$/;
function _dropCaptionLines(text) {
  const out = [];
  const lines = String(text).split("\n");
  const isLabel = function (inner) {
    const s = inner.trim();
    return !!s && !/[.,!?…:]/.test(s) && s.split(/\s+/).length <= 3;   // 짧고 문장부호 없는 괄호만 효과음/화자 라벨로 본다
  };
  const head = /^[\[(（［]([^\[\]()（）［］\n]{1,24})[\])）］]\s*/;
  const tail = /\s*[\[(（［]([^\[\]()（）［］\n]{1,24})[\])）］]$/;
  for (let li = 0; li < lines.length; li++) {
    let v = lines[li].trim();
    if (!v) continue;
    if (/[♪♫♬♩]/.test(v)) continue;                         // ♪ 가사
    let m;
    while ((m = head.exec(v)) && isLabel(m[1])) v = v.slice(m[0].length);        // (laughs) 대사 / [Yuki] 대사
    while ((m = tail.exec(v)) && isLabel(m[1])) v = v.slice(0, m.index);         // 대사 (sniffs)
    v = v.trim();
    const sp = /^([A-Z][A-Z0-9 .'-]{0,20}):\s+/.exec(v);                         // SAKURA: 대사 (NOTE: 같은 머리말은 유지)
    if (sp && !_NOT_SPEAKER.test(sp[1].trim())) v = v.slice(sp[0].length).trim();
    if (!/[A-Za-z0-9]/.test(v)) continue;                                        // 남은 글자가 없음
    const words = v.split(/[\s,.!?…~-]+/).filter(Boolean);
    if (words.length && words.every(function (w) { return _VOCAL_RE.test(w); })) continue;   // 신음·비명
    out.push(v.replace(/\s{2,}/g, " "));
  }
  return out.join("\n");
}

function _prefBool(ext, key, defaultVal) {
  try {
    var v = ext.getPreference(key);
    if (v === undefined || v === null || String(v) === "") return defaultVal;
    if (typeof v === "boolean") return v;
    var s = String(v).toLowerCase();
    if (s === "true" || s === "on" || s === "1") return true;
    if (s === "false" || s === "off" || s === "0") return false;
    return defaultVal;
  } catch (e) {
    return defaultVal;
  }
}

var _geminiCoolDaily = false;    // 쉬는 이유가 "하루 사용량 소진"인지
var _geminiCfgOk = 0;             // 모델이 받아 준 요청 설정 번호 (0: 생각 수준 낮춤 + 응답 형식 지정, 2: 가장 단순)
var GEMINI_SYSTEM_PROMPT = [
    "You are an expert anime subtitle translator. Translate English or Japanese subtitle lines into natural spoken Korean.",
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
    "- Japanese source: Japanese drops subjects and pronouns, so work out who is meant from the scene and do not translate 私 / あなた / 彼 literally. Keep sentence-final nuance (よ, ね, わ, ぞ, さ) as Korean speech style, and translate 先輩 / 先生 / お兄ちゃん / お姉ちゃん by the speaker as above.",
    "- Keep a line break (\\n) where the original has one if it still reads well."
].join("\n");
var _geminiCoolUntil = 0;       // 429 이후 이 시각까지 새 번역 요청을 보내지 않음
var _subTransJobs = {};         // 자막 URL -> 진행 중인 백그라운드 번역
var _subTransCache = {};        // 자막 URL -> { cue 인덱스: 번역문 }
var _sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ============================================================================
//    애니시아(Anissia) 한국어 자막 모듈
//  - 애니시아 API는 "작품 목록"과 "자막 제작자(블로그 주소)"만 제공합니다.
//    실제 자막 파일은 제작자 블로그/드라이브에 있으므로
//    애니시아 → 제작자 블로그 → 해당 회차 글 → 첨부파일 순서로 찾습니다.
//  - 이 모듈의 모든 오류는 내부에서 처리되며 영상 재생에 영향을 주지 않습니다.
// ============================================================================

var ANISSIA_API = "https://api.anissia.net";
var ANILIST_API = "https://graphql.anilist.co";
var ANISSIA_BUDGET_MS = 20000;   // 애니시아 검색 전체 제한 시간 (스트림 추출과 병렬 실행)
var ANISSIA_REQ_LIMIT = 40;      // 제작자 1명당 최대 HTTP 요청 수
var ANISSIA_MAX_CREATORS = 5;    // 확인할 제작자 수
var ANISSIA_CONCURRENCY = 3;     // 제작자 동시 조회 수
// 애니시아 조회와 동시에 바로 확인하는 한국어 자막 블로그. 애니시아가 확인한 작품의 한국어 제목으로 글을 찾는다.
var ANISSIA_EXTRA_BLOGS = [
  { name: "Kairan", website: "https://kairan03.blogspot.com" },
  { name: "Csora", website: "https://csora556.blogspot.com" },
];
var ANISSIA_OK_TTL = 30 * 60 * 1000;
var ANISSIA_MISS_TTL = 10 * 60 * 1000;
var _anissiaCache = {};          // "anilistId|회차" -> { ts, result }
var _anissiaPending = {};        // 진행 중인 검색 (중복 실행 방지)
var _anilistInfoCache = {};
var _cp949Map = null;

// 한글 완성형 11172자 중 KS X 1001(EUC-KR)에 포함된 글자 표시용 비트맵 (1 = 포함)
var _CP949_HANGUL_BITS = "kwf/PhGwAxMBKBARAACTBXseEbADlwE7EhGgAJOVazBRsAIRATIwEbACEQEKMHm4BhMBMBAAgAATAQsQEQAAkwMrEAAAAJMFa3RRsCMTATswEAAAAAAAcBGwAxMAKRARgCEBAAAwFbAOAwEwMAAAAhEBIxAAAAATgWsQEAADEwETEBEwAAEAADBVuCIAAAAwEbAClwf7OhGwAxMBIQAAAAAbDTs4EbADEwEzEQEAABMFKxwRAAEAAAAQEbAAEwEqMBmwAgEAEBAAAAARAQMwEDACEwdrFBEAABMFK3T5uI8TATsQAAAAAAAAcNmwShMBOxARAAMRAAAwWbEqEQEAEAAAAREBCxAAAAATASsQAAABAQAgEBGgAhEBITBZsAIBAAAwGbAHEwE7OBGwAwAAAAAAAAATDTs4EbADAQAQAAAAABMBIBAQAAABAAAQAQAAAAAAMBEYAgAAABAAAAARASMAAAAAkwELEBEwABEBKzARsMcTATswAYACAAAAMBGwgxMBKzARsAMRAAowEbACEQAgAAAAAREBKxARoAITASsQAAABAQAAMBGQAhMBKzARsGYAAAAwEbAC0wdrOhGwBwMBIAAAAAATBWs4EbADEwG4EAAAABsFKxABAAMAAAAQEaACEQEKcHmwohEBChAAAAARAQAQEZAAEQEJAAAAAJMFu/L5sCITATsyASAAAAAAMFmwBpMBOzARoCMRAABwEbACEQAQEAAAARMBAxABAACTBysWEAABAQAAMBEAAhEBKTARsAAAAAAwUbAOEwU7OBGwAwMAAQAAAACTATkQAAACAwA7AAAAABMBIwAAAAAAAAAQAAAAAQAgMBGQAgAAAAAAAAAAAAAQAAACEQEDAAAAABMBK7B5sCMTATswEbACEQEh8NmwQxMBOzARsAMRASBwUbAiEwEgEBGQAREBCzARsAKTAasWAAABEwEhMBGwAgMBKTAxsAIAAAAwGbhCGwEzOBEwAwAAIAAAAAATBTMQEQAAAAAAAAEAAJMFIzABAAEBABAQETAAAQAAMBEwAgEAEBAAAAARAAAAAAACE4UDEBEQABMBKzB3uGMTATswkbCiEQECMHvwVxMBK3DR8OMRARswcbkKEwE7MAGQAhMBKzARsAITByswETADEwEjMBGwAhMBqzARtP4RAQkwcbhH0wV7MBGwA1MBIRARAAATBWswEbACEQEzEAAAABMF6zgQoAIBADAQEbACEwAgMHGwAgEAEBAAAAATAQsQERAAEwErAAAAAJMFazaVsAMTATsQAQACAAAAMBGwAwEAIBAAAAEAAAAwEbAKAwEQEAAAAREBAwAAAAITASMQAAADAAAAEAAAAAEAABAAkAIAAAAwETCGUwF7MBGwA1EBIQAAAAATATswEbACEQAQEAEAAhMBKxARAAIAAAAQEbACAQABMBGwAgEAEBABAAARASsQERACEwErAAAAAJMDKzARsAITATswAAACAAAAMBmwAxMBKxARsAMBAAAwEbACEwEhEAAAAgEBABAAAAATASsQEQACAQAgMBGwAhEBATARMAIAAAAwEbACEwM7MBGwAwEAIAAAAAATBTswEbACEQAQEAEAABMBKxQBAAABAAAQAYACAQAAMBGwAgEAEBAAAAATASMQERACkwULEBEwABMBK3BRsCMTATswAAAAAAAAMBGwAxMBKxARMAMBAQowEbACAQAgAAAAABEAABARoACTBSsQAAACAAAAEBGQABEBKRARsAAAAAAwEbACEyErMBGwAwEAIAAAAAATBSswEbACEwE7EBEgABMhKzIRgAITACgwEaACEQEKMBGSAhEBITARAAITASswEZAC0wMrEhEwAhMBKwA=";
// CP949 0xA1~0xAF 행(특수문자, 일본어 가나 등) 94자씩 15행, 미할당은 \u0000
var _CP949_SYMBOLS = "　、。·‥…¨〃­―∥＼∼‘’“”〔〕〈〉《》「」『』【】±×÷≠≤≥∞∴°′″℃Å￠￡￥♂♀∠⊥⌒∂∇≡≒§※☆★○●◎◇◆□■△▲▽▼→←↑↓↔〓≪≫√∽∝∵∫∬∈∋⊆⊇⊂⊃∪∩∧∨￢⇒⇔∀∃´～ˇ˘˝˚˙¸˛¡¿ː∮∑∏¤℉‰◁◀▷▶♤♠♡♥♧♣⊙◈▣◐◑▒▤▥▨▧▦▩♨☏☎☜☞¶†‡↕↗↙↖↘♭♩♪♬㉿㈜№㏇™㏂㏘℡€®\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000！＂＃＄％＆＇（）＊＋，－．／０１２３４５６７８９：；＜＝＞？＠ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ［￦］＾＿｀ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ｛｜｝￣ㄱㄲㄳㄴㄵㄶㄷㄸㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅃㅄㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣㅤㅥㅦㅧㅨㅩㅪㅫㅬㅭㅮㅯㅰㅱㅲㅳㅴㅵㅶㅷㅸㅹㅺㅻㅼㅽㅾㅿㆀㆁㆂㆃㆄㆅㆆㆇㆈㆉㆊㆋㆌㆍㆎⅰⅱⅲⅳⅴⅵⅶⅷⅸⅹ\u0000\u0000\u0000\u0000\u0000ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ\u0000\u0000\u0000\u0000\u0000\u0000\u0000ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000αβγδεζηθικλμνξοπρστυφχψω\u0000\u0000\u0000\u0000\u0000\u0000─│┌┐┘└├┬┤┴┼━┃┏┓┛┗┣┳┫┻╋┠┯┨┷┿┝┰┥┸╂┒┑┚┙┖┕┎┍┞┟┡┢┦┧┩┪┭┮┱┲┵┶┹┺┽┾╀╁╃╄╅╆╇╈╉╊\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000㎕㎖㎗ℓ㎘㏄㎣㎤㎥㎦㎙㎚㎛㎜㎝㎞㎟㎠㎡㎢㏊㎍㎎㎏㏏㎈㎉㏈㎧㎨㎰㎱㎲㎳㎴㎵㎶㎷㎸㎹㎀㎁㎂㎃㎄㎺㎻㎼㎽㎾㎿㎐㎑㎒㎓㎔Ω㏀㏁㎊㎋㎌㏖㏅㎭㎮㎯㏛㎩㎪㎫㎬㏝㏐㏓㏃㏉㏜㏆\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000ÆÐªĦ\u0000Ĳ\u0000ĿŁØŒºÞŦŊ\u0000㉠㉡㉢㉣㉤㉥㉦㉧㉨㉩㉪㉫㉬㉭㉮㉯㉰㉱㉲㉳㉴㉵㉶㉷㉸㉹㉺㉻ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮½⅓⅔¼¾⅛⅜⅝⅞æđðħıĳĸŀłøœßþŧŋŉ㈀㈁㈂㈃㈄㈅㈆㈇㈈㈉㈊㈋㈌㈍㈎㈏㈐㈑㈒㈓㈔㈕㈖㈗㈘㈙㈚㈛⒜⒝⒞⒟⒠⒡⒢⒣⒤⒥⒦⒧⒨⒩⒪⒫⒬⒭⒮⒯⒰⒱⒲⒳⒴⒵⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽⑾⑿⒀⒁⒂¹²³⁴ⁿ₁₂₃₄ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをん\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000абвгдеёжзийклмнопрстуфхцчшщъыьэюя\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000";

// ── 문자열/인코딩 유틸 ───────────────────────────────────────────────────────

function _nfkc(s) {
  s = String(s == null ? "" : s);
  try { return s.normalize("NFKC"); } catch (e) { return s; }
}

function _unitsToStr(units) {
  let out = "";
  for (let i = 0; i < units.length; i += 4096) out += String.fromCharCode.apply(null, units.slice(i, i + 4096));
  return out;
}

function _isByteString(s) {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 255) return false;
  return true;
}

function _strToBytes(s) {
  const b = new Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

// 엄격한 UTF-8 디코더 (잘못된 시퀀스가 있으면 null)
function _utf8Strict(b, i) {
  const u = [], n = b.length;
  i = i || 0;
  while (i < n) {
    const c = b[i++];
    if (c < 0x80) { u.push(c); continue; }
    let need, cp;
    if (c >= 0xc2 && c <= 0xdf) { need = 1; cp = c & 0x1f; }
    else if (c >= 0xe0 && c <= 0xef) { need = 2; cp = c & 0x0f; }
    else if (c >= 0xf0 && c <= 0xf4) { need = 3; cp = c & 0x07; }
    else return null;
    if (i + need > n) return null;
    for (let k = 0; k < need; k++) {
      const d = b[i++];
      if ((d & 0xc0) !== 0x80) return null;
      cp = (cp << 6) | (d & 0x3f);
    }
    if (need === 2 && (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff))) return null;
    if (need === 3 && (cp < 0x10000 || cp > 0x10ffff)) return null;
    if (cp >= 0x10000) { cp -= 0x10000; u.push(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)); }
    else u.push(cp);
  }
  return _unitsToStr(u);
}

function _utf16(b, start, le) {
  const u = [];
  for (let i = start; i + 1 < b.length; i += 2) u.push(le ? (b[i] | (b[i + 1] << 8)) : ((b[i] << 8) | b[i + 1]));
  return _unitsToStr(u);
}

function _cp949Table() {
  if (_cp949Map) return _cp949Map;
  const bits = b64ToBytes(_CP949_HANGUL_BITS);
  const ksx = [], ext = [];
  for (let i = 0; i < 11172; i++) {
    const code = 0xac00 + i;
    if ((bits[i >> 3] >> (i & 7)) & 1) ksx.push(code); else ext.push(code);
  }
  const map = {};
  let k = 0;
  for (let l = 0xb0; l <= 0xc8; l++) for (let t = 0xa1; t <= 0xfe; t++) map[(l << 8) | t] = ksx[k++];
  let e = 0;
  for (let l = 0x81; l <= 0xc6; l++) {
    for (let t = 0x41; t <= 0xfe && e < ext.length; t++) {
      const ok = t <= 0x5a || (t >= 0x61 && t <= 0x7a) || (t >= 0x81 && (l <= 0xa0 || t <= 0xa0));
      if (ok) map[(l << 8) | t] = ext[e++];
    }
  }
  _cp949Map = map;
  return map;
}

// CP949(EUC-KR 확장) 디코더: 한글 11172자 + 특수문자/가나. 한자는 '?'로 대체됩니다.
function _decodeCp949(b) {
  const T = _cp949Table(), u = [], n = b.length;
  for (let i = 0; i < n; i++) {
    const c = b[i];
    if (c < 0x80) { u.push(c); continue; }
    if (c >= 0x81 && c <= 0xfe && i + 1 < n) {
      const t = b[i + 1];
      let ch = 0;
      if (c >= 0xa1 && c <= 0xaf && t >= 0xa1 && t <= 0xfe) ch = _CP949_SYMBOLS.charCodeAt((c - 0xa1) * 94 + (t - 0xa1)) || 0;
      else ch = T[(c << 8) | t] || 0;
      if (ch) { u.push(ch); i++; continue; }
      if (t >= 0x41) { u.push(0x3f); i++; continue; }
    }
    u.push(0xfffd);
  }
  return _unitsToStr(u);
}

// Mangayomi의 Client는 본문을 문자열로 돌려줍니다.
//  - 문자 코드가 255를 넘는 글자가 있으면 이미 유니코드로 디코딩된 텍스트입니다.
//  - 전부 0~255이면 "바이트당 한 글자" 문자열이므로 BOM / UTF-8 / CP949 순서로 판별합니다.
function _decodeText(body) {
  const s = String(body == null ? "" : body);
  if (!_isByteString(s)) {
    let bad = 0, hang = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c === 0xfffd) bad++;
      else if (c >= 0xac00 && c <= 0xd7a3) hang++;
    }
    return { text: s.replace(/^﻿/, ""), lossy: bad > 0 && bad > hang * 0.02, enc: "unicode" };
  }
  let ascii = true;
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) >= 0x80) { ascii = false; break; }
  if (ascii) return { text: s, lossy: false, enc: "ascii" };
  const b = _strToBytes(s);
  if (b[0] === 0xff && b[1] === 0xfe) return { text: _utf16(b, 2, true), lossy: false, enc: "utf-16le" };
  if (b[0] === 0xfe && b[1] === 0xff) return { text: _utf16(b, 2, false), lossy: false, enc: "utf-16be" };
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) {
    const t = _utf8Strict(b, 3);
    if (t !== null) return { text: t, lossy: false, enc: "utf-8" };
  }
  let even = 0, odd = 0;
  const lim = Math.min(b.length, 4096);
  for (let i = 0; i < lim; i++) if (b[i] === 0) { if (i % 2) odd++; else even++; }
  if (odd > lim * 0.08 && odd > even * 2) return { text: _utf16(b, 0, true), lossy: false, enc: "utf-16le" };
  if (even > lim * 0.08 && even > odd * 2) return { text: _utf16(b, 0, false), lossy: false, enc: "utf-16be" };
  const u8 = _utf8Strict(b, 0);
  if (u8 !== null) return { text: u8, lossy: false, enc: "utf-8" };
  return { text: _decodeCp949(b), lossy: false, enc: "cp949" };
}

function _decodeEntities(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCharCode(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(parseInt(d, 10)); })
    .replace(/&nbsp;/gi, " ").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&apos;/gi, "'").replace(/&amp;/gi, "&");
}

function _stripTags(h) {
  return _decodeEntities(String(h).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

// ── 제목 / 시즌 / 회차 정규화 (MOA normalize.ts 이식) ────────────────────────

var _LN = "0-9A-Za-z\\u00c0-\\u024f\\u3040-\\u30ff\\u3130-\\u318f\\u3400-\\u9fff\\uac00-\\ud7a3";
var _NOT_LN_RX = new RegExp("[^" + _LN + "]", "g");
var _SEASON_RX = /(?:\bS(\d{1,2})(?=E\d|\b)|\bSeason\s*(\d{1,2})\b|\b(\d{1,2})(?:st|nd|rd|th)\s+Season\b|시즌\s*(\d{1,2})|(\d{1,2})\s*기|第\s*(\d{1,2})\s*期|\b(\d{1,2})(?:st|nd|rd|th)\b)/i;
var _SEASON_G_RX = /(?:\bS\d{1,2}\b|\bSeason\s*\d{1,2}\b|\b\d{1,2}(?:st|nd|rd|th)\s+Season\b|시즌\s*\d{1,2}|\d{1,2}\s*기|第\s*\d{1,2}\s*期)/gi;
var _ROMANS = { II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
var _EXPL_EP_RX = /\d+\s*(?:화|話)|\b(?:EP?(?:ISODE)?\s*|S\d+E)\d+/i;
var _AFTER_RX = "(?=$|[^" + _LN + "])";

function _titleKey(s) {
  return _nfkc(s).toLowerCase().replace(_NOT_LN_RX, "");
}

function _parseSeason(raw) {
  const text = _nfkc(raw).replace(/[._]/g, " ");
  const m = _SEASON_RX.exec(text);
  if (m) {
    for (let i = 1; i < m.length; i++) if (m[i]) return Number(m[i]) || undefined;
  }
  const r = /\s(II|III|IV|V|VI|VII|VIII|IX|X)$/i.exec(text.trim());
  return r ? _ROMANS[r[1].toUpperCase()] : undefined;
}

function _normalizeTitle(raw, season) {
  raw = String(raw == null ? "" : raw);
  const parsed = season || _parseSeason(raw) || 1;
  let t = _nfkc(raw).replace(/\.(?:mkv|mp4|avi|webm|ass|srt|smi|vtt)$/i, "");
  t = t.replace(/^\[[^\]]+\]\s*(?=\S)/, "").replace(/\[[^\]]*(?:\d{3,4}p|HEVC|AVC|[A-F\d]{8})[^\]]*\]/gi, "");
  t = t.replace(/[【】「」『』\[\]]/g, " ").replace(/[._]/g, " ");
  t = t.replace(_SEASON_RX, " ").replace(/\bE\d{1,4}(?:\.\d)?\b/gi, " ");
  t = t.replace(/\s(?:II|III|IV|V|VI|VII|VIII|IX|X)$/i, " ");
  t = t.replace(/\s*-\s*\d{1,4}(?:\.\d)?(?:\s.*)?$/, " ").replace(/\s\d{1,4}(?:\.\d)?\s*(?:화|話)\s*$/, " ");
  t = t.replace(/\([^)]*(?:\d{3,4}p|HEVC|WEB|BD|AAC|자막|더빙)[^)]*\)/gi, " ");
  const base = t.replace(/\s+/g, " ").trim() || _nfkc(raw).trim();
  return { base: base, season: parsed };
}

// 회차 번호 추출 (제목에 포함된 숫자/시즌/화질 표기는 회차로 취급하지 않음)

// 게시글 제목에서 회차/자막 표기 등 부가 정보를 제거 (시즌·부제는 유지)

// ── 작품/회차 일치 판정 (MOA blogs.ts 이식, ctx = 매칭 기준 정보) ────────────
// ctx: { title, baseNames[], nameKeys[], baseKeys[], season, offset }







// 파일명이 다른 작품임이 명확하면 false, 확인 불가면 undefined

// ── URL / HTML 유틸 ──────────────────────────────────────────────────────────

function _publicHttpUrl(u) {
  const m = /^https?:\/\/([^\/:?#@]+)(?::(\d+))?(?:[\/?#]|$)/i.exec(String(u || ""));
  if (!m) return false;
  const h = m[1].toLowerCase();
  if (m[2] && m[2] !== "80" && m[2] !== "443") return false;
  if (h === "localhost" || /\.(?:local|localhost|internal)$/.test(h) || h.indexOf(".") < 0) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const p = h.split(".").map(Number);
    if (p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224 || (p[0] === 169 && p[1] === 254) ||
        (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127)) return false;
  }
  return true;
}

function _urlHost(u) { const m = /^https?:\/\/([^\/:?#]+)/i.exec(String(u)); return m ? m[1].toLowerCase() : ""; }
function _urlOrigin(u) { const m = /^(https?:\/\/[^\/?#]+)/i.exec(String(u)); return m ? m[1] : ""; }

function _resolveUrl(href, base) {
  href = _decodeEntities(String(href || "")).trim();
  if (!href || /^(?:javascript|mailto|tel|data):/i.test(href) || href.charAt(0) === "#") return "";
  let out;
  if (/^https?:\/\//i.test(href)) out = href;
  else if (href.indexOf("//") === 0) out = "https:" + href;
  else if (href.charAt(0) === "/") out = _urlOrigin(base) + href;
  else if (href.charAt(0) === "?") out = String(base).replace(/[?#].*$/, "") + href;
  else out = String(base).replace(/[?#].*$/, "").replace(/[^\/]*$/, "") + href;
  out = out.replace(/#.*$/, "");
  return _publicHttpUrl(out) ? out : "";
}

function _safeDecodeURI(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

function _naverPostUrl(raw) {
  const m = /^https?:\/\/(?:m\.)?blog\.naver\.com(\/[^?#]*)?(?:\?([^#]*))?/i.exec(raw);
  if (!m) return raw;
  const path = /^\/([^\/]+)\/(\d+)\/?$/.exec(m[1] || "");
  const q = m[2] || "";
  const id = path ? path[1] : (/(?:^|&)blogId=([^&]+)/.exec(q) || [])[1];
  const no = path ? path[2] : (/(?:^|&)logNo=(\d+)/.exec(q) || [])[1];
  if (id && no) return "https://blog.naver.com/PostView.naver?blogId=" + id + "&logNo=" + no;
  return raw;
}

function _naverBlogId(u) {
  const m = /^https?:\/\/(?:m\.)?blog\.naver\.com(\/[^?#]*)?(?:\?([^#]*))?/i.exec(u);
  if (!m) return "";
  const byQuery = /(?:^|&)blogId=([^&]+)/.exec(m[2] || "");
  if (byQuery) return byQuery[1];
  const seg = (m[1] || "").split("/")[1];
  return seg && seg !== "PostView.naver" && seg !== "PostList.naver" ? seg : "";
}

function _driveDownloadUrl(u) {
  if (!/^https?:\/\/(?:drive\.google\.com|docs\.google\.com|drive\.usercontent\.google\.com)\//i.test(u)) return "";
  const id = (/\/file\/d\/([\w-]+)/.exec(u) || /[?&]id=([\w-]+)/.exec(u) || [])[1];
  if (!id || !/^[\w-]{10,200}$/.test(id)) return "";
  return "https://drive.usercontent.google.com/download?id=" + id + "&export=download&confirm=t";
}

var _FILE_RX = /\.(?:ass|ssa|srt|smi|vtt|zip|7z|rar|tar)(?:[?#\s&]|$)/i;

// 게시글 본문 영역만 잘라서(사이드바/최근글 첨부 오인 방지) 첨부파일 링크를 추출
function _bodyRegion(html) {
  const markers = ["post-body", "tt_article_useless_p_margin", "entry-content", "se-main-container", "postViewArea"];
  let idx = -1;
  markers.forEach(function (m) {
    const i = html.indexOf(m);
    if (i >= 0 && (idx < 0 || i < idx)) idx = i;
  });
  if (idx < 0) return html;
  let end = Math.min(html.length, idx + 400000);
  ["post-footer", "id=\"comments\"", "id='comments'", "</article>", "tt-comment"].forEach(function (m) {
    const j = html.indexOf(m, idx);
    if (j > idx && j < end) end = j;
  });
  return html.slice(idx, end);
}


function _metaTitle(html) {
  let m = /<meta[^>]+property\s*=\s*["']og:title["'][^>]*content\s*=\s*["']([^"']*)["']/i.exec(html) ||
          /<meta[^>]+content\s*=\s*["']([^"']*)["'][^>]*property\s*=\s*["']og:title["']/i.exec(html);
  if (m && m[1].trim()) return _decodeEntities(m[1]).trim();
  m = /<(?:h1|h2|div|span)[^>]+class\s*=\s*["'][^"']*(?:post-title|se-title-text|entry-title)[^"']*["'][^>]*>([\s\S]*?)<\/(?:h1|h2|div|span)>/i.exec(html);
  if (m && _stripTags(m[1])) return _stripTags(m[1]);
  m = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  if (m && _stripTags(m[1])) return _stripTags(m[1]);
  m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return m ? _stripTags(m[1]).replace(/\s*:\s*네이버 블로그\s*$/, "") : "";
}

// 글 목록(검색 결과/피드)에서 제목·회차·시즌이 모두 맞는 글만 골라 우선순위 순으로 반환
// items: [{ url(절대주소), title }]

// HTML(검색 결과 페이지) 또는 RSS/Atom 문자열에서 글 목록 추출

function _parseFeedItems(xml) {
  const items = [];
  const rx = /<(item|entry)\b[\s\S]*?<\/\1>/gi;
  let m;
  const clean = function (s) { return String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim(); };
  while ((m = rx.exec(xml)) !== null) {
    const b = m[0];
    const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(b);
    const l = /<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i.exec(b) ||
              /<link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["']/i.exec(b) ||
              /<link[^>]*>([^<]+)<\/link>/i.exec(b) || /<link[^>]*href=["']([^"']+)["']/i.exec(b);
    if (t && l) items.push({ title: _decodeEntities(clean(t[1])), url: clean(l[1]) });
  }
  return items;
}

// ── 자막 형식 판별 및 WebVTT 변환 ────────────────────────────────────────────

function _detectSubFormat(text) {
  const sample = text.slice(0, 32000).replace(/^﻿/, "");
  if (/<!doctype\s+html|<html\b/i.test(sample)) return null;
  if (/^\s*\[(?:Script Info|Events)\]/im.test(sample) && /^\s*Dialogue\s*:/im.test(text)) return "ass";
  if (/<sami\b/i.test(sample) || /<sync\b[^>]*start\s*=/i.test(text)) return "smi";
  if (/^WEBVTT(?:\s|$)/.test(sample)) return "vtt";
  if (/\d{1,}:\d{2}:\d{2}[.,]\d{1,3}\s*-->/.test(sample)) return "srt";
  return null;
}

function _tsMs(ms) {
  const w = Math.max(0, Math.round(ms));
  const p = function (n, l) { return String(n).padStart(l, "0"); };
  return p(Math.floor(w / 3600000), 2) + ":" + p(Math.floor(w / 60000) % 60, 2) + ":" + p(Math.floor(w / 1000) % 60, 2) + "." + p(w % 1000, 3);
}

function _smiPlain(fragment) {
  return _decodeEntities(String(fragment).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, ""))
    .replace(/ /g, " ").split("\n").map(function (l) { return l.trim(); }).filter(Boolean).join("\n");
}

// SMI(SAMI): 한국어 클래스(KRCC 등)가 있으면 그 문단만 사용
function _parseSmi(text) {
  const stripped = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  const syncs = [];
  const srx = /<sync\b[^>]*\bstart\s*=\s*["']?(\d+)["']?[^>]*>/gi;
  let m;
  while ((m = srx.exec(stripped)) !== null) syncs.push({ start: Number(m[1]), idx: m.index, len: m[0].length });
  const ko = { krcc: 1, kocc: 1, korean: 1, ko: 1 };
  const crx = /\.([\w-]+)\s*\{([^}]+)\}/g;
  while ((m = crx.exec(text)) !== null) {
    if (/lang\s*:\s*ko(?:-kr)?|name\s*:\s*korean/i.test(m[2])) ko[m[1].toLowerCase()] = 1;
  }
  const cues = [];
  for (let i = 0; i < syncs.length; i++) {
    const sy = syncs[i];
    const next = syncs[i + 1];
    const frag = stripped.slice(sy.idx + sy.len, next ? next.idx : stripped.length).replace(/<\/(?:body|sami)>/gi, "");
    const paras = [];
    const prx = /<p\b([^>]*)>([\s\S]*?)(?=<p\b|$)/gi;
    let pm;
    while ((pm = prx.exec(frag)) !== null) paras.push({ attrs: pm[1], body: pm[2] });
    let selected = frag;
    if (paras.length) {
      const kor = paras.filter(function (p) {
        const c = /\bclass\s*=\s*["']?([\w-]+)/i.exec(p.attrs);
        return c && ko[c[1].toLowerCase()];
      });
      selected = (kor.length ? kor : [paras[0]]).map(function (p) { return p.body; }).join("\n");
    }
    const t = _smiPlain(selected);
    const end = next ? next.start : sy.start + 5000;
    if (t && end > sy.start) cues.push({ timing: _tsMs(sy.start) + " --> " + _tsMs(end), text: t });
  }
  return cues;
}

function _renderVtt(cues) {
  const list = [];
  const trx = /^(\d{2}):(\d{2}):(\d{2})\.(\d{3}) --> (\d{2}):(\d{2}):(\d{2})\.(\d{3})$/;
  cues.forEach(function (c, i) {
    const t = trx.exec(String(c.timing || "").trim());
    if (!t) return;
    const s = ((+t[1] * 60 + +t[2]) * 60 + +t[3]) * 1000 + +t[4];
    const e = ((+t[5] * 60 + +t[6]) * 60 + +t[7]) * 1000 + +t[8];
    let text = _decodeEntities(String(c.text || "")).replace(/\{\\[^}]*\}/g, "").replace(/ /g, " ")
      .split("\n").map(function (l) { return l.trim(); }).filter(Boolean).join("\n");
    if (!text || !(e > s)) return;
    text = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    list.push({ s: s, i: i, timing: c.timing.trim(), text: text });
  });
  if (!list.length) throw new Error("유효한 자막 구간이 없습니다.");
  list.sort(function (a, b) { return a.s - b.s || a.i - b.i; });
  let out = "WEBVTT\n\n", prev = "";
  list.forEach(function (c) {
    const sig = c.timing + "\n" + c.text;
    if (sig === prev) return;
    prev = sig;
    out += sig + "\n\n";
  });
  return out.trim() + "\n";
}

// SRT / ASS / SSA / SMI / VTT 텍스트를 WebVTT로 변환 (기존 parseVtt/parseAss 재사용)
// ── ASS 자막 보조 ────────────────────────────────────────────────────────────────
// 글자 자막(VTT)으로 바꿀 때 대사가 아닌 줄(간판·노래 가사·크레딧)을 가려내는 스타일 이름. 제작자마다 이름이 달라 완벽하지는 않다.
var _SIGN_STYLE_RX = /(?:^|[^a-z])(?:signs?|op|ed|opening|ending|songs?|lyrics?|karaoke|romaji|kanji|credits?|staff|eyecatch|logo|titles?|screen)(?:$|[^a-z])|간판|화면|사인|가사|노래|오프닝|엔딩|스태프|크레딧/i;

// ASS 원문을 플레이어에 그대로 넘기기 위해 정리한다: BOM·줄바꿈 정리, 내장 글꼴/그림([Fonts], [Graphics]) 제거
function _assClean(text) {
  var t = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  t = t.replace(/\n\[(?:Fonts|Graphics)\][\s\S]*?(?=\n\[[^\]\n]+\][ \t]*(?:\n|$)|$)/gi, "");
  return t;
}

function _subtitleToVtt(ext, text) {
  const fmt = _detectSubFormat(text);
  if (!fmt) throw new Error("지원하지 않는 자막 형식입니다.");
  let cues;
  if (fmt === "smi") cues = _parseSmi(text);
  else cues = ext.parseVtt(text.replace(/^﻿/, "").replace(/\r\n?/g, "\n"));
  return { format: fmt, vtt: _renderVtt(cues) };
}

// ── 애니시아 HTTP 헬퍼 ───────────────────────────────────────────────────────

function _withTimeout(promise, ms) {
  return Promise.race([promise, _sleep(ms).then(function () { throw new Error("시간 초과 (" + ms + "ms)"); })]);
}

function _errMsg(e) {
  return String(e && e.message ? e.message : e).replace(/[\r\n]+/g, " ").slice(0, 160);
}

function _anHeaders(ext, referer) {
  const h = {
    "User-Agent": ext.ua,
    "Accept": "*/*",
    "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.7,en;q=0.6",
  };
  if (referer) h["Referer"] = referer;
  return h;
}

async function _anGet(S, url, referer) {
  if (S.req >= S.limit) throw new Error("요청 한도 초과");
  if (Date.now() > S.deadline) throw new Error("시간 초과");
  if (!_publicHttpUrl(url)) throw new Error("허용되지 않는 주소");
  S.req++;
  const res = await S.ext.client.get(url, _anHeaders(S.ext, referer));
  if (!res || res.statusCode < 200 || res.statusCode >= 300) {
    throw new Error("HTTP " + (res ? res.statusCode : "?") + " (" + _urlHost(url) + ")");
  }
  return res;
}

function _header(res, name) {
  const h = res && res.headers;
  if (!h) return "";
  for (const k in h) if (String(k).toLowerCase() === name) return String(h[k]);
  return "";
}

function _responseFilename(res, url) {
  const cd = _header(res, "content-disposition");
  let name = "";
  if (cd) {
    const enc = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(cd);
    const reg = /filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/i.exec(cd);
    name = enc ? _safeDecodeURI(enc[1]) : reg ? _safeDecodeURI(String(reg[1] || reg[2] || "").trim()) : "";
    // 헤더가 latin1 바이트로 들어온 UTF-8 파일명 복구
    if (!enc && name && _isByteString(name)) {
      const u = _utf8Strict(_strToBytes(name), 0);
      if (u) name = u;
    }
  }
  if (!name) name = _safeDecodeURI(String(url).replace(/[?#].*$/, "").split("/").pop() || "");
  return name;
}

async function _anJson(S, path) {

  const res = await _anGet(S, ANISSIA_API + path, "");
  const v = JSON.parse(_decodeText(res.body).text);
  if (v && v.code && v.code !== "ok") throw new Error("애니시아 API 오류: " + v.code);
  return v ? v.data : null;
}

async function _anissiaCreators(S, anime, ep) {
  const data = await _anJson(S, "/anime/caption/animeNo/" + anime.animeNo);
  if (!Array.isArray(data)) return [];
  const out = [], seen = {};
  data.forEach(function (it) {
    if (!it || typeof it.name !== "string" || !it.name.trim()) return;
    let site = typeof it.website === "string" ? it.website.trim() : "";
    if (site && !/^https?:\/\//i.test(site) && /^[\w-]+(?:\.[\w-]+)+(?:[\/?#]|$)/.test(site)) site = "https://" + site;
    if (!_publicHttpUrl(site)) return;
    const key = _titleKey(it.name);
    if (seen[key]) return;
    seen[key] = true;
    const latest = String(it.episode == null ? "" : it.episode).trim();
    out.push({ name: it.name.trim(), website: site, latest: latest, isCurrent: Number(latest) === ep, upd: String(it.updDt || "") });
  });
  out.sort(function (a, b) {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return a.upd < b.upd ? 1 : a.upd > b.upd ? -1 : 0;
  });
  return out.slice(0, ANISSIA_MAX_CREATORS);
}


function _ksSim(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const short = a.length <= b.length ? a : b, long = a.length <= b.length ? b : a;
  if (short.length >= 3 && long.indexOf(short) >= 0 && short.length / long.length >= 0.6) return 0.9;
  if (a.length < 2 || b.length < 2) return 0;
  const grams = function (s) { const m = {}; let n = 0; for (let i = 0; i < s.length - 1; i++) { m[s.substr(i, 2)] = (m[s.substr(i, 2)] || 0) + 1; n++; } return { m: m, n: n }; };
  const x = grams(a), y = grams(b);
  let hit = 0;
  Object.keys(x.m).forEach(function (k) { if (y.m[k]) hit += Math.min(x.m[k], y.m[k]); });
  return (2 * hit) / (x.n + y.n);
}


// ── 한국어 검색어 → 영어/로마자 제목 (Miruro 검색은 한국어 제목을 모름) ──────────────
// 애니시아(한국어 제목 ↔ 일본어 원제) → AniList(일본어 원제 → 영어/로마자).
var _koAliasCache = {};

async function _koAliases(ext, query) {
  const ck = _titleKey(query);
  const hit = _koAliasCache[ck];
  if (hit && Date.now() - hit.ts < 60 * 60 * 1000) return hit.list;
  const S = { ext: ext, req: 0, limit: 16, deadline: Date.now() + 9000, log: function () {} };
  const jp = [];
  const addJp = function (n) { n = String(n || "").trim(); if (n && jp.indexOf(n) < 0 && jp.length < 5) jp.push(n); };
  const tasks = [];
  tasks.push((async function () {
    const data = await _anJson(S, "/anime/list/0?q=" + encodeURIComponent(query));
    _anRecords(data && data.content).slice(0, 3).forEach(function (it) { addJp(it.originalSubject); });
  })().catch(function () {}));
  await Promise.all(tasks);
  const out = [];
  const add = function (n) { n = String(n || "").trim(); if (n && out.indexOf(n) < 0) out.push(n); };
  for (let i = 0; i < jp.length && i < 4; i++) {
    try {
      const res = await ext.client.post(ANILIST_API, { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": ext.ua },
        { query: "query($s:String){Page(perPage:3){media(search:$s,type:ANIME,sort:SEARCH_MATCH){id title{romaji english native}}}}", variables: { s: jp[i] } });
      if (!res || res.statusCode < 200 || res.statusCode >= 300) continue;
      const media = JSON.parse(_decodeText(res.body).text).data.Page.media || [];
      media.forEach(function (m) {
        const t = m.title || {};
        // 일본어 원제가 거의 같은 작품만 채택 (엉뚱한 검색 결과 방지)
        if (t.native && _ksSim(_titleKey(t.native), _titleKey(jp[i])) >= 0.85) { add(t.english); add(t.romaji); }
      });
    } catch (e) { /* 다음 후보 */ }
  }
  _koAliasCache[ck] = { ts: Date.now(), list: out };
  return out;
}

// ── 제작자 블로그 글/링크/파일 매칭 (LilacAnime의 실사용 규칙을 QuickJS용으로 이식) ──────────

var _COMM_FONT = /폰트|font/i;
var _COMM_FINAL = /完|終|끝|완결|전체|통합|\b(?:end|fin|complete)\b/i;
var _COMM_CUMULATIVE = /포함|누적|전체|통합/;
var _COMM_EXTRA = /non-?telop|textless|(?:^|[^a-z0-9])(?:NC(?:OP|ED)|PV|CM)(?=$|[^a-z0-9])|tokuten|preview|trailer|논텔롭|예고편|특전/i;
var _SUB_EXT_RX = /\.(?:ass|ssa|srt|vtt|smi)$/i;

function _basename(p) { return String(p).replace(/\\/g, "/").split("/").pop() || ""; }
function _extname(n) { const m = /\.([a-z0-9]+)$/i.exec(n); return m ? m[1].toLowerCase() : ""; }

// "5화", "1~3화", "1, 5화", "EP 5" 등에서 회차 목록/범위 추출 (화·회·편)
function _commEpisodes(text) {
  const value = _nfkc(text == null ? "" : text), list = [], ranges = [];
  const N = "\\d+(?:\\.\\d+)?";
  const rangeRx = new RegExp("(^|[^\\d.])(" + N + ")\\s*(?:화|회|편)?\\s*[~∼〜～–—-]\\s*(" + N + ")\\s*(?:화|회|편)", "g");
  const remaining = value.replace(rangeRx, function (m, pre, a, z) {
    if (Number(a) <= Number(z)) ranges.push([Number(a), Number(z)]);
    return pre + " ";
  });
  const listRx = new RegExp("(^|[^\\d.])((?:" + N + "\\s*[,、&/+·・]\\s*)*" + N + ")\\s*(?:화|회|편)", "g");
  let m;
  while ((m = listRx.exec(remaining)) !== null) {
    m[2].split(/[,、&/+·・]/).forEach(function (x) { list.push(Number(x)); });
  }
  const epRx = new RegExp("\\bep(?:isode)?\\s*\\.?\\s*(" + N + ")(?![\\d.])", "gi");
  while ((m = epRx.exec(value)) !== null) list.push(Number(m[1]));
  const uniq = [];
  list.forEach(function (x) { if (uniq.indexOf(x) < 0) uniq.push(x); });
  return {
    list: uniq, ranges: ranges,
    has: function (e) { e = Number(e); return uniq.indexOf(e) >= 0 || ranges.some(function (r) { return e >= r[0] && e <= r[1]; }); },
    any: uniq.length + ranges.length > 0,
  };
}

// 파일명에서 회차(와 시즌) 추출. 제목 숫자/연도/화질/CRC는 회차로 보지 않음
function _fileEpisode(file) {
  const name = _nfkc(_basename(file)).replace(/\.[a-z0-9]+$/i, "")
    .replace(/\[[0-9a-f]{8}\]/gi, " ")
    .replace(/(^|[^a-z0-9])(?:\d{3,4}[pi]|[xh]\.?26[45]|(?:19|20)\d{2})(?![a-z0-9])/gi, "$1 ")
    .replace(/\d+\s*기/g, " ").replace(/[ ._-]+$/g, "").trim();
  let m = /(?:^|[^a-z0-9])s(\d{1,2})(?:[ ._-]*e|\s+-\s*)(\d+(?:\.\d+)?)/i.exec(name);
  if (m) return { episode: Number(m[2]), season: Number(m[1]) };
  m = /(?:^|[^a-z])(?:episode|ep|e)[ ._-]*(\d+(?:\.\d+)?)(?![\d.])/i.exec(name);
  if (m) return { episode: Number(m[1]), season: null };
  const korean = _commEpisodes(name);
  if (korean.list.length === 1) return { episode: korean.list[0], season: null };
  const tail = name.replace(/\((?:끝|완|完|end|fin)\)/gi, "")
    .replace(/\[[^\]]*\]|\([^)]*\)/g, function (tag) { return /^[[(]\s*\d+(?:\.\d+)?(?:v\d+)?\s*[\])]$/i.test(tag) ? tag : " "; })
    .replace(/\s+/g, " ").trim();
  if (/\b(?:no|vol|volume|part|cour|season|movie|level|lv)[\s.]*\d+$/i.test(tail)) return { episode: null, season: null };
  m = /(?:^|[\s_.\-[\](])(\d+(?:\.\d+)?)(?:v\d+)?[\s\])]*$/i.exec(tail);
  if (m) return { episode: Number(m[1]), season: null };
  m = /(?:^|[\s_.-])(\d+(?:\.\d+)?)(?:v\d+)?_?[A-Z][A-Za-z0-9-]*$/.exec(tail);
  if (m) return { episode: Number(m[1]), season: null };
  m = /[가-힣](\d{2,3})$/.exec(tail);
  return { episode: m ? Number(m[1]) : null, season: null };
}

// 링크 문구가 가리키는 회차 ("3화", "1-12 SubsPlease", "sekamajo 01~02.zip 6.3MB")
function _linkEpisodes(label) {
  const text = _nfkc(label == null ? "" : label).replace(/\d+(?:\.\d+)?\s*[KMG]B\b/gi, " ").trim()
    .replace(/\.(?:zip|7z|rar|ass|ssa|srt|vtt|smi)$/i, "");
  const marked = _commEpisodes(text);
  if (marked.any) return marked;
  const range = /(^|[^\d.a-z])(\d{1,3})\s*[~∼〜～–—-]\s*(\d{1,3})(?![\d.])/i.exec(text);
  if (range && Number(range[2]) < Number(range[3])) return _commEpisodes(Number(range[2]) + "~" + Number(range[3]) + "화");
  const f = _fileEpisode(text).episode;
  return f == null ? _commEpisodes("") : _commEpisodes(f + "화");
}

function _linkSeason(label) {
  const f = /(\d+)\s*기(?![가-힣])|(?:^|[^a-z0-9])s(\d{1,2})(?![\d.])(?!\s*[~∼〜～–—-]\s*\d)|season\s*(\d+)/i.exec(_nfkc(label == null ? "" : label));
  return f ? Number(f[1] || f[2] || f[3]) : null;
}

function _declaredSize(label) {
  const s = /(\d+(?:\.\d+)?)\s*([KMG])B\b/i.exec(String(label));
  return s ? Number(s[1]) * { K: 1e3, M: 1e6, G: 1e9 }[s[2].toUpperCase()] : 0;
}

// 글의 다운로드 링크를 회차 기준 단계(tier)별로 정리: 0=해당 회차 단독, 1=범위 포함, 2=회차 표기 없음
function _planLinks(title, titleEpisodes, anchors, episode, season) {
  if (season) {
    const own = anchors.filter(function (a) { return _linkSeason(a.label) === season; });
    if (own.length && own.length < anchors.length) {
      const named = _planLinks(title, titleEpisodes, own, episode, null);
      if (season > 1) return named;
      const rest = _planLinks(title, titleEpisodes, anchors.filter(function (a) { return _linkSeason(a.label) == null; }), episode, null);
      return { tiers: named.tiers.concat(rest.tiers), fonts: named.fonts.concat(rest.fonts) };
    }
    anchors = anchors.filter(function (a) { const s = _linkSeason(a.label); return (s == null ? season : s) === season; });
  }
  const number = Number(episode), tiers = [[], [], []];
  const fonts = anchors.filter(function (a) { return _COMM_FONT.test(a.label); });
  const titleNames = titleEpisodes.any, titleHas = titleEpisodes.has(number);
  const titleOnly = titleHas && titleEpisodes.list.length === 1 && !titleEpisodes.ranges.length;
  const maxEp = Math.max.apply(null, titleEpisodes.list.concat(titleEpisodes.ranges.map(function (r) { return r[1]; })).concat([0]));
  const lastPost = titleNames && !titleHas && _COMM_FINAL.test(title) && number <= maxEp;
  const laterPost = titleNames && !titleHas && titleEpisodes.list.length === 1 && !titleEpisodes.ranges.length && number < titleEpisodes.list[0];
  const cumulative = function (a) { return laterPost && (_declaredSize(a.label) >= 90e3 || _COMM_CUMULATIVE.test(a.label)); };
  anchors.filter(function (a) { return fonts.indexOf(a) < 0; }).forEach(function (a) {
    const named = _linkEpisodes(a.label);
    if (named.any) {
      if (!named.has(number)) {
        if (titleOnly) tiers[1].push(Object.assign({}, a, { exact: named.list.length === 1 && !named.ranges.length }));
        else if (cumulative(a) && named.list.length === 1 && named.list[0] === titleEpisodes.list[0]) tiers[2].push(Object.assign({}, a, { exact: false }));
        return;
      }
      const alone = named.list.length === 1 && !named.ranges.length;
      tiers[alone ? 0 : 1].push(Object.assign({}, a, { exact: alone }));
    } else if (!titleNames || titleHas || lastPost) tiers[titleOnly ? 0 : 2].push(Object.assign({}, a, { exact: titleOnly }));
    else if (cumulative(a)) tiers[2].push(Object.assign({}, a, { exact: false }));
  });
  return { tiers: tiers.filter(function (t) { return t.length; }), fonts: fonts };
}

// 같은 형태 파일명("A 01 x.smi" … "A 09 x.smi")의 달라지는 숫자를 회차로 인정
function _seriesEpisodes(items) {
  const number = /\d+(?:\.\d+)?/g, groups = {}, found = [];
  items.forEach(function (item) {
    const base = _nfkc(item.name).replace(/\.[a-z0-9]+$/i, ""), key = base.replace(number, "#").toLowerCase();
    (groups[key] = groups[key] || []).push({ item: item, numbers: base.match(number) || [] });
  });
  Object.keys(groups).forEach(function (k) {
    const list = groups[k];
    if (list.length < 2) return;
    const varying = [];
    list[0].numbers.forEach(function (_, idx) {
      const set = {};
      list.forEach(function (e) { set[Number(e.numbers[idx])] = 1; });
      if (Object.keys(set).length > 1) varying.push(idx);
    });
    if (varying.length === 1) list.forEach(function (e) { found.push([e.item, Number(e.numbers[varying[0]])]); });
  });
  return found;
}

function _numberedPool(files, season) {
  const pool = files.filter(function (f) { return !_COMM_EXTRA.test(f.name); })
    .map(function (f) { return Object.assign({}, f, { parsed: _fileEpisode(f.name) }); })
    .filter(function (f) { return !season || !f.parsed.season || f.parsed.season === season; });
  _seriesEpisodes(pool.filter(function (f) { return f.parsed.episode == null; })).forEach(function (p) {
    p[0].parsed = { episode: p[1], season: p[0].parsed.season };
  });
  return pool;
}

function _selectFile(files, o) {
  const pool = _numberedPool(files, o.season || null);
  const quality = function (f) {
    const v = /(?:\d|[ _.-])v(\d+)(?=[ ._\]-]|$)/i.exec(f.name);
    return ({ ass: 50, ssa: 40, srt: 30, vtt: 20, smi: 10 }[_extname(f.name)] || 0) + Math.min(9, v ? Number(v[1]) : 0);
  };
  const marked = function (f) { return o.season ? Number(f.parsed.season === o.season) : -Number((f.parsed.season || 1) > 1); };
  const rank = function (list) {
    return list.slice().sort(function (a, b) { return marked(b) - marked(a) || quality(b) - quality(a) || (b.size || 0) - (a.size || 0); })[0];
  };
  const exact = pool.filter(function (f) { return f.parsed.episode === Number(o.episode); });
  if (exact.length) return rank(exact);
  const unnumbered = pool.filter(function (f) { return f.parsed.episode == null; });
  if (!o.strict || (!o.bundle && Number(o.episode) === 1 && unnumbered.length === pool.length)) return rank(unnumbered);
  return null;
}

function _pickFile(files, o) {
  const found = _selectFile(files, { episode: o.episode, strict: true, bundle: true, season: o.season });
  if (found) return found;
  if (o.exact) {
    const nums = {};
    _numberedPool(files, o.season).forEach(function (f) { nums[String(f.parsed.episode)] = f.parsed.episode; });
    const keys = Object.keys(nums);
    if (keys.length === 1) return _selectFile(files, { episode: nums[keys[0]] == null ? o.episode : nums[keys[0]], season: o.season });
  }
  return _selectFile(files, { episode: o.episode, strict: o.strict, bundle: o.bundle, season: o.season });
}

// ── 제목 비교 ────────────────────────────────────────────────────────────────

function _simpleTitle(v) {
  return _nfkc(String(v == null ? "" : v).toLowerCase()).replace(/\[[^\]]*]|\([^)]*\)/g, " ")
    .replace(/\b(?:subtitle|sub)\b|(?:한글|한국어)?\s*자막/gi, " ").replace(/[^a-z0-9가-힣]+/g, " ").trim();
}
function _hKey(v) {
  const clean = _simpleTitle(v), h = (clean.match(/[가-힣]+/g) || []).join("");
  return h.length >= 2 ? h : clean.replace(/\s+/g, "");
}
function _titleScore(target, candidate) {
  const A = _hKey(target), B = _hKey(candidate);
  if (!A || !B) return 0;
  if (A === B) return 1;
  if (A.indexOf(B) >= 0 || B.indexOf(A) >= 0) return Math.min(A.length, B.length) / Math.max(A.length, B.length);
  const a = [], b = [];
  _simpleTitle(target).split(" ").filter(Boolean).forEach(function (x) { if (a.indexOf(x) < 0) a.push(x); });
  _simpleTitle(candidate).split(" ").filter(Boolean).forEach(function (x) { if (b.indexOf(x) < 0) b.push(x); });
  if (!a.length || !b.length) return 0;
  const found = function (x, list) { return list.some(function (y) { return Math.min(x.length, y.length) >= 2 && (y.indexOf(x) >= 0 || x.indexOf(y) >= 0); }); };
  const missA = a.filter(function (x) { return x.length >= 2 && !found(x, b); });
  const missB = b.filter(function (y) { return y.length >= 2 && !found(y, a); });
  if (missA.length && missB.length) return 0;
  return Math.min((a.length - missA.length) / a.length, (b.length - missB.length) / b.length);
}
function _hangulEdit(first, second) {
  const clean = function (v) { return Array.from(_nfkc(String(v).toLowerCase()).replace(/[^가-힣a-z0-9\u3040-\u30ff\u4e00-\u9fff]/g, "")); };
  const a = clean(first), b = clean(second);
  if (!a.length || !b.length) return { similarity: 0, distance: Infinity };
  if (a.join("") === b.join("")) return { similarity: 1, distance: 0 };
  const jamo = function (c) { const code = c.charCodeAt(0) - 0xac00; return code >= 0 && code < 11172 ? [Math.floor(code / 588), Math.floor(code / 28) % 21, code % 28] : null; };
  const cost = function (x, y) {
    if (x === y) return 0;
    const p = jamo(x), q = jamo(y);
    return p && q ? (p[0] !== q[0] ? 0.4 : 0) + (p[1] !== q[1] ? 0.3 : 0) + (p[2] !== q[2] ? 0.3 : 0) : 1;
  };
  let prev = [];
  for (let i = 0; i <= b.length; i++) prev.push(i);
  for (let i = 0; i < a.length; i++) {
    const cur = [i + 1];
    for (let j = 0; j < b.length; j++) cur[j + 1] = Math.min(prev[j + 1] + 1, cur[j] + 1, prev[j] + cost(a[i], b[j]));
    prev = cur;
  }
  return { similarity: Math.max(0, 1 - prev[b.length] / Math.max(a.length, b.length)), distance: prev[b.length] };
}
function _commScore(target, candidate) {
  const bare = function (v) { return v.replace(/[~〜～][^~〜～]*[~〜～]/g, " ").replace(/\s+/g, " ").trim(); };
  const score = Math.max(_titleScore(target, candidate), _titleScore(bare(target), bare(candidate)));
  const a = _hKey(bare(target)), b = _hKey(bare(candidate));
  const short = a.length < b.length ? a : b, long = short === a ? b : a;
  let best = /^[가-힣]{4,}$/.test(short) && long.indexOf(short) === 0 ? Math.max(score, 0.6) : score;
  const variant = function (v) { return v.replace(/카구야/g, "가구야"); };
  const edit = _hangulEdit(variant(a), variant(b));
  if (edit.similarity >= 0.75 && edit.distance <= 1.5) best = Math.max(best, edit.similarity);
  return best;
}

function _commSeason(text) {
  const value = _nfkc(text == null ? "" : text);
  const m = /(?:season|시즌)\s*(\d+)|(\d+)\s*기(?![가-힣])|(?:^|[^a-z\d])(\d+)(?:st|nd|rd|th)(?:\s*season\b|(?=\s*(?:$|[~\-(:!])))|[가-힣](\d)(?=\s|$)/i.exec(value);
  if (m) return Number(m[1] || m[2] || m[3] || m[4]);
  const roman = /(?:^|\s)(II|III|IV|V|VI)\s*$/i.exec(value.trim()) || /(?:^|[\s가-힣])(II|III|IV|VI|V)(?=\s*[~\-(:])/.exec(value);
  return roman ? { II: 2, III: 3, IV: 4, V: 5, VI: 6 }[roman[1].toUpperCase()] : null;
}
function _commSeasons(text) {
  const listed = [];
  const rx = /(\d+)\s*기(?![가-힣])/g;
  let m;
  const t = _nfkc(text == null ? "" : text);
  while ((m = rx.exec(t)) !== null) if (listed.indexOf(Number(m[1])) < 0) listed.push(Number(m[1]));
  if (listed.length > 1) return listed;
  const s = _commSeason(text);
  return [s == null ? 1 : s];
}
function _commTitle(text) {
  return _nfkc(text == null ? "" : text)
    .replace(/\d+(?:\.\d+)?\s*(?:화|회|편)?\s*[~∼〜～–—\-,、&/+·・]\s*(?=\d)/g, "")
    .replace(/\d+(?:\.\d+)?\s*(?:화|회|편)|\bep(?:isode)?\s*\.?\s*\d+(?:\.\d+)?|\((?:끝|완|完)\)|작업\s*중|블루레이판|자막/gi, " ").trim();
}
// 구형 카이란식 제목 끝 번호("히로아카7 20", "... 12(완)")를 회차로 인정
function _trailingEpisode(title) {
  const t = _nfkc(title == null ? "" : title);
  const m = /\s+(\d{1,3}(?:\.\d+)?)\s*(?:\((?:끝|완|完)\))?\s*(?:자막)?\s*$/i.exec(t);
  if (!m) return null;
  if (/(?:season|시즌|part|파트|vol\.?|제)$/i.test(t.slice(0, m.index))) return null;
  return { text: t.slice(0, m.index) + " ", value: m[1] };
}
function _commPostEpisodes(title) {
  const e = _commEpisodes(title);
  if (e.any) return e;
  const tr = _trailingEpisode(title);
  return tr ? _commEpisodes(tr.value + "화") : e;
}
function _commPostTitle(title) {
  const tr = _trailingEpisode(title);
  return _commTitle(tr ? tr.text : _nfkc(title == null ? "" : title));
}

// ── 글에서 다운로드 링크 / 글 순위 ───────────────────────────────────────────

function _commAnchors(html, base) {
  const out = [], seen = {};
  const rx = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = rx.exec(html)) !== null) {
    const h = /href\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[1]);
    if (!h) continue;
    const href = _resolveUrl(h[1] != null ? h[1] : h[2], base), label = _stripTags(m[2]);
    if (!href || seen[href]) continue;
    const host = _urlHost(href);
    const ok = /drive\.google\.com|docs\.google\.com/i.test(href) || /\.(?:zip|ass|ssa|srt|vtt|smi)(?:$|\?)/i.test(_safeDecodeURI(href)) ||
      /\.(?:ass|ssa|srt|vtt|smi|zip|7z|rar)(?:\s*\(?\d+(?:\.\d+)?\s*[KMG]B\)?)?$/i.test(label) ||
      host === "download.blog.naver.com" || /(?:^|\.)blogfiles\.naver\.net$/.test(host);
    if (ok) { seen[href] = true; out.push({ href: href, label: label }); }
  }
  return out;
}

function _commLinks(post, episode, o) {
  const anchors = _commAnchors(post.html || "", post.url);
  const titleEpisodes = _commPostEpisodes(post.title);
  const plan = function (n) { return _planLinks(post.title, titleEpisodes, anchors, n, o.season); };
  const named = function (f) { return f.tiers.some(function (t) { return t.some(function (l) { return _linkEpisodes(l.label).any; }); }); };
  let number = episode, found = plan(episode);
  if (o.allowOffset && !titleEpisodes.any && !named(found)) {
    for (let i = 0; i < o.offsets.length; i++) {
      const next = episode + Number(o.offsets[i]);
      if (!isFinite(next) || next <= episode) continue;
      const other = plan(next);
      if (named(other)) { number = next; found = other; break; }
    }
  }
  if (!found.tiers.length) return { links: [], episode: number };
  const linkInfo = [];
  found.tiers.forEach(function (tier, index) { tier.forEach(function (l) { linkInfo.push(Object.assign({}, l, { tier: index })); }); });
  found.fonts.forEach(function (l) { linkInfo.push(Object.assign({}, l, { font: true })); });
  const bundle = titleEpisodes.ranges.length > 0 || titleEpisodes.list.length > 1 || found.tiers.some(function (t) {
    return t.some(function (l) { const e = _linkEpisodes(l.label); return e.ranges.length > 0 || e.list.length > 1; });
  });
  const first = found.tiers[0] && found.tiers[0][0];
  return { links: linkInfo.map(function (l) { return l.href; }), linkInfo: linkInfo, episode: number, strict: bundle || !(first && first.exact), bundle: bundle };
}

// 한 블로그의 글 목록을 제목/시즌/회차 기준으로 순위화 (가장 유력한 글이 앞)
function _rankPosts(posts, name, episode, season, offsets) {
  const wanted = _commTitle(name);
  const rank = function (list, nm, number) {
    return list.map(function (p) { return { post: p, score: _commScore(nm, _commPostTitle(p.title)) }; })
      .filter(function (x) { return x.score >= 0.52; })
      .map(function (x) { return Object.assign({ post: x.post, score: x.score, season: season }, _commLinks(x.post, number, { offsets: offsets, allowOffset: season > 1, season: season })); })
      .filter(function (x) { return x.links.length; })
      .sort(function (a, b) { return Math.round((b.score - a.score) * 20) || Number(Boolean(a.strict)) - Number(Boolean(b.strict)); });
  };
  const usable = posts.filter(function (p) { return !/작업\s*중|하차/.test(p.title); });
  const direct = rank(usable.filter(function (p) { return _commSeasons(_commPostTitle(p.title)).indexOf(season) >= 0; }), wanted, episode);
  if (direct.length || season < 2) return direct;
  // 후속 시즌을 1기에서 이어서 번호 매기고 제목에서 시즌을 뺀 제작자: 이전 시즌 회차를 더해 찾음
  const base = _commTitle(wanted.replace(/\s*(?:\d+\s*기(?![가-힣])|season\s*\d+|시즌\s*\d+|\d+(?:st|nd|rd|th)\s*season)/gi, " "));
  const unmarked = usable.filter(function (p) { return _commSeason(_commPostTitle(p.title)) == null; });
  for (let i = 0; i < offsets.length; i++) {
    const number = episode + offsets[i];
    const found = rank(unmarked, base, number).filter(function (x) { return x.episode === number && (_commPostEpisodes(x.post.title).has(number) || !x.strict); });
    if (found.length) return found;
  }
  return [];
}

// ── ZIP / Deflate (QuickJS에는 zlib이 없어 직접 구현) ────────────────────────

var _LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
var _LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
var _DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
var _DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
var _CLORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

function _huff(lengths, n) {
  const count = [], offs = [], symbol = [];
  for (let i = 0; i < 16; i++) count[i] = 0;
  for (let i = 0; i < n; i++) count[lengths[i]]++;
  count[0] = 0;
  offs[1] = 0;
  for (let i = 1; i < 15; i++) offs[i + 1] = offs[i] + count[i];
  for (let i = 0; i < n; i++) if (lengths[i]) symbol[offs[lengths[i]]++] = i;
  return { count: count, symbol: symbol };
}

// s: 바이트 문자열, pos: 압축 데이터 시작 위치. 결과: 바이트 값 배열
function _inflateRaw(s, pos, maxOut) {
  const out = [];
  let bitBuf = 0, bitCnt = 0;
  const bits = function (n) {
    while (bitCnt < n) {
      if (pos >= s.length) throw new Error("압축 데이터가 중간에 끝났습니다.");
      bitBuf |= s.charCodeAt(pos++) << bitCnt;
      bitCnt += 8;
    }
    const v = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCnt -= n;
    return v;
  };
  const decode = function (h) {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len <= 15; len++) {
      code |= bits(1);
      const c = h.count[len];
      if (code - c < first) return h.symbol[index + (code - first)];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    throw new Error("잘못된 허프만 코드");
  };
  const codes = function (lh, dh) {
    for (;;) {
      let sym = decode(lh);
      if (sym < 256) { out.push(sym); if (out.length > maxOut) throw new Error("압축 해제 크기 제한 초과"); continue; }
      if (sym === 256) return;
      sym -= 257;
      if (sym >= 29) throw new Error("잘못된 길이 코드");
      const len = _LBASE[sym] + bits(_LEXT[sym]);
      const ds = decode(dh);
      if (ds >= 30) throw new Error("잘못된 거리 코드");
      const dist = _DBASE[ds] + bits(_DEXT[ds]);
      if (dist > out.length) throw new Error("잘못된 거리");
      for (let i = 0; i < len; i++) out.push(out[out.length - dist]);
      if (out.length > maxOut) throw new Error("압축 해제 크기 제한 초과");
    }
  };
  let fixedL = null, fixedD = null;
  let last;
  do {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      bitBuf = 0; bitCnt = 0;
      const len = s.charCodeAt(pos) | (s.charCodeAt(pos + 1) << 8);
      pos += 4;
      if (pos + len > s.length) throw new Error("저장 블록이 잘렸습니다.");
      for (let i = 0; i < len; i++) out.push(s.charCodeAt(pos + i));
      pos += len;
      if (out.length > maxOut) throw new Error("압축 해제 크기 제한 초과");
    } else if (type === 1) {
      if (!fixedL) {
        const l = [];
        for (let i = 0; i < 144; i++) l[i] = 8;
        for (let i = 144; i < 256; i++) l[i] = 9;
        for (let i = 256; i < 280; i++) l[i] = 7;
        for (let i = 280; i < 288; i++) l[i] = 8;
        fixedL = _huff(l, 288);
        const d = [];
        for (let i = 0; i < 30; i++) d[i] = 5;
        fixedD = _huff(d, 30);
      }
      codes(fixedL, fixedD);
    } else if (type === 2) {
      const nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4;
      const lengths = [];
      for (let i = 0; i < 19; i++) lengths[i] = 0;
      for (let i = 0; i < ncode; i++) lengths[_CLORDER[i]] = bits(3);
      const lencode = _huff(lengths, 19);
      const ls = [];
      let idx = 0;
      while (idx < nlen + ndist) {
        const sym = decode(lencode);
        if (sym < 16) ls[idx++] = sym;
        else {
          let prev = 0, rep;
          if (sym === 16) { if (idx === 0) throw new Error("잘못된 길이 반복"); prev = ls[idx - 1]; rep = 3 + bits(2); }
          else if (sym === 17) rep = 3 + bits(3);
          else rep = 11 + bits(7);
          if (idx + rep > nlen + ndist) throw new Error("잘못된 길이 반복");
          while (rep--) ls[idx++] = prev;
        }
      }
      codes(_huff(ls.slice(0, nlen), nlen), _huff(ls.slice(nlen), ndist));
    } else throw new Error("잘못된 블록 형식");
  } while (!last);
  return out;
}

// ZIP 중앙 디렉터리를 읽어 항목 목록 반환 (이름: UTF-8 플래그가 없으면 UTF-8 → CP949 순서로 판별)
function _zipEntries(s) {
  const n = s.length;
  let eocd = -1;
  for (let i = n - 22; i >= Math.max(0, n - 65557); i--) {
    if (s.charCodeAt(i) === 0x50 && s.charCodeAt(i + 1) === 0x4b && s.charCodeAt(i + 2) === 5 && s.charCodeAt(i + 3) === 6) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("ZIP 구조를 읽지 못했습니다.");
  const u16 = function (p) { return s.charCodeAt(p) | (s.charCodeAt(p + 1) << 8); };
  const u32 = function (p) { return (u16(p) | (u16(p + 2) << 16)) >>> 0; };
  const count = u16(eocd + 10);
  let p = u32(eocd + 16);
  const entries = [];
  for (let k = 0; k < count && k < 2000; k++) {
    if (u32(p) !== 0x02014b50) break;
    const flags = u16(p + 8), method = u16(p + 10), csize = u32(p + 20), usize = u32(p + 24);
    const nl = u16(p + 28), el = u16(p + 30), cl = u16(p + 32), lho = u32(p + 42);
    const bytes = _strToBytes(s.substr(p + 46, nl));
    let name = _utf8Strict(bytes, 0);
    if (name === null) name = (flags & 0x800) ? _decodeCp949(bytes) : _decodeCp949(bytes);
    p += 46 + nl + el + cl;
    if (/\/$/.test(name) || (flags & 1)) continue;
    entries.push({ name: name, method: method, csize: csize, usize: usize, lho: lho });
  }
  const read = function (e) {
    if (e.usize > 3000000) throw new Error("ZIP 항목이 너무 큽니다.");
    if (u32(e.lho) !== 0x04034b50) throw new Error("ZIP 로컬 헤더 오류");
    const start = e.lho + 30 + u16(e.lho + 26) + u16(e.lho + 28);
    if (e.method === 0) return s.substr(start, e.csize);
    if (e.method === 8) return _unitsToStr(_inflateRaw(s, start, 3000000));
    throw new Error("지원하지 않는 ZIP 압축 방식 (" + e.method + ")");
  };
  return entries.map(function (e) { return { name: e.name, size: e.usize, read: function () { return read(e); } }; });
}

// ── 제작자 블로그별 글 목록 ──────────────────────────────────────────────────

var _anBlogCache = {};   // 블로그스팟 글 목록 캐시 (origin -> { ts, posts })

function _naverRef(url) {
  const m = /^https?:\/\/(?:m\.)?blog\.naver\.com(\/[^?#]*)?(?:\?([^#]*))?/i.exec(String(url));
  if (!m) return null;
  const parts = (m[1] || "").split("/").filter(Boolean), q = m[2] || "";
  const qid = (/(?:^|&)blogId=([^&]+)/.exec(q) || [])[1], qno = (/(?:^|&)logNo=(\d+)/.exec(q) || [])[1];
  const blogId = qid || (/\.naver$/i.test(parts[0] || "") ? "" : parts[0] || "");
  if (!blogId) return null;
  return { blogId: blogId, logNo: qno || (/^\d+$/.test(parts[1] || "") ? parts[1] : "") };
}

function _isSpecificPage(url) {
  const rest = String(url).replace(/^https?:\/\/[^\/?#]+/i, "");
  return rest.replace(/[#].*$/, "").length > 1;
}

function _bloggerEntries(json) {
  const out = [];
  ((json && json.feed && json.feed.entry) || []).forEach(function (en) {
    const alt = (en.link || []).filter(function (l) { return l.rel === "alternate"; })[0];
    if (en.title && alt && alt.href) {
      out.push({ title: (en.title.$t || ""), url: alt.href, html: (en.content && en.content.$t) || (en.summary && en.summary.$t) || "" });
    }
  });
  return out;
}

// 블로그스팟: 글 피드(JSON)는 본문 HTML(첨부 링크 포함)까지 담고 있어 글 페이지를 따로 열 필요가 없음
async function _anBloggerPosts(S, origin, subject, force) {
  const cached = _anBlogCache[origin];
  if (!force && cached && Date.now() - cached.ts < 20 * 60 * 1000) return cached.posts;
  const feed = function (qs) {
    return _anGet(S, origin + "/feeds/posts/default?alt=json&max-results=150" + qs, origin + "/", { Accept: "application/json" })
      .then(function (r) { return JSON.parse(_decodeText(r.body).text); });
  };
  const seen = {}, posts = [];
  const add = function (list) { list.forEach(function (p) { if (!seen[p.url]) { seen[p.url] = 1; posts.push(p); } }); };
  // 1) 제목 검색 피드(q) — 지원되지 않으면 최신 150개가 오므로 아래 전체 조회로 이어짐
  try {
    const first = await feed("&q=" + encodeURIComponent(subject));
    const list = _bloggerEntries(first);
    add(list);
    if (list.some(function (p) { return _commScore(subject, _commPostTitle(p.title)) >= 0.52; })) {
      _anBlogCache[origin] = { ts: Date.now(), posts: posts };
      return posts;
    }
  } catch (e) { S.log("블로그스팟 검색 피드 실패: " + _errMsg(e)); }
  // 2) 전체 피드를 최대 4쪽(600개)까지
  const base = await feed("");
  add(_bloggerEntries(base));
  const total = Number(base && base.feed && base.feed["openSearch$totalResults"] && base.feed["openSearch$totalResults"].$t) || 0;
  const starts = [];
  for (let st = 151; st <= total && starts.length < 3; st += 150) starts.push(st);
  const rest = await Promise.all(starts.map(function (st) {
    return feed("&start-index=" + st).then(_bloggerEntries).catch(function (e) { S.log("피드 " + st + "쪽 실패: " + _errMsg(e)); return []; });
  }));
  rest.forEach(add);
  _anBlogCache[origin] = { ts: Date.now(), posts: posts };
  return posts;
}

function _tistoryListed(html) {
  const found = [];
  const walk = function (v) {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      if (v["@type"] === "ListItem" && v.item) {
        const url = v.item["@id"] || v.item.url;
        if (url && v.item.name) found.push([String(url), String(v.item.name)]);
      }
      Object.keys(v).forEach(function (k) { walk(v[k]); });
    }
  };
  const rx = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = rx.exec(html)) !== null) { try { walk(JSON.parse(m[1])); } catch (e) { /* JSON이 아님 */ } }
  return found;
}

async function _anTistoryPosts(S, origin, subject, extra) {
  const posts = {}, order = [];
  const add = function (url, title) {
    url = _resolveUrl(url, origin + "/");
    title = String(title || "").replace(/\s+/g, " ").trim();
    if (url && title && !posts[url]) { posts[url] = { url: url, title: title }; order.push(url); }
  };
  try {
    // 티스토리는 HTML 전용 Accept에 406을 돌려주므로 RSS용 Accept를 사용
    const r = await _anGet(S, origin + "/rss", origin + "/", { Accept: "application/rss+xml,application/xml;q=0.9,*/*;q=0.8" });
    _parseFeedItems(_decodeText(r.body).text).forEach(function (it) { add(it.url, it.title); });
  } catch (e) { S.log("티스토리 RSS 실패: " + _errMsg(e)); }
  const series = subject.replace(/\s*(?:\d+\s*기(?![가-힣])|season\s*\d+|시즌\s*\d+)\s*$/i, "").trim();
  const queries = [];
  [subject, series].concat(extra || []).forEach(function (q) { if (q && queries.indexOf(q) < 0) queries.push(q); });
  const categories = {};
  const wanted = [subject, series];
  for (let qi = 0; qi < queries.length && qi < 3; qi++) {
    try {
      const html = _decodeText((await _anGet(S, origin + "/search/" + encodeURIComponent(queries[qi]), origin + "/")).body).text;
      const rx = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
      let m;
      while ((m = rx.exec(html)) !== null) {
        const h = /href\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[1]);
        if (!h) continue;
        const href = h[1] != null ? h[1] : h[2];
        if (/^(?:https?:\/\/[^\/]+)?\/(?:entry\/(?!post\b)[^\/?#]+|\d+)$/.test(href)) {
          // 결과 카드는 요약문까지 반복하므로 첫 회차 표기까지만 제목으로 사용
          const text = _stripTags(m[2]);
          const cut = /^.*?\d+\s*(?:화|회|편)(?:\s*\((?:끝|완|完)\)|\s*-끝-)?/.exec(text);
          add(href, cut ? cut[0] : text.slice(0, 80));
        } else if (/\/category\//.test(href)) {
          let name = "";
          try { name = decodeURIComponent(href.split("/category/")[1] || "").split("/").pop().split("?")[0]; } catch (e) { continue; }
          const score = Math.max.apply(null, wanted.map(function (t) { return _commScore(_commTitle(t), _commTitle(name)); }));
          if (score >= 0.52) { const abs = _resolveUrl(href.split("?")[0], origin + "/"); if (abs && (categories[abs] || 0) < score) categories[abs] = score; }
        }
      }
    } catch (e) { S.log("티스토리 검색 실패: " + _errMsg(e)); }
  }
  const cats = Object.keys(categories).sort(function (a, b) { return categories[b] - categories[a]; }).slice(0, 2);
  for (let ci = 0; ci < cats.length; ci++) {
    for (let pg = 1; pg <= 3; pg++) {
      try {
        const before = order.length;
        const html = _decodeText((await _anGet(S, pg > 1 ? cats[ci] + "?page=" + pg : cats[ci], origin + "/")).body).text;
        _tistoryListed(html).forEach(function (p) { add(p[0], p[1]); });
        if (order.length === before) break;
      } catch (e) { break; }
    }
  }
  return order.map(function (u) { return posts[u]; });
}

async function _anNaverPosts(S, blogId, subject, extra) {
  const posts = {}, order = [];
  const api = async function (p) {
    const r = await _anGet(S, "https://m.blog.naver.com/api/blogs/" + encodeURIComponent(blogId) + p, "https://m.blog.naver.com/" + blogId, { Accept: "application/json" });
    return JSON.parse(_decodeText(r.body).text);
  };
  const add = function (item) {
    const logNo = String((item && item.logNo) || "");
    const title = _stripTags(String((item && (item.title || item.titleWithInspectMessage)) || ""));
    if (logNo && title && !posts[logNo]) {
      posts[logNo] = { url: "https://blog.naver.com/PostView.naver?blogId=" + encodeURIComponent(blogId) + "&logNo=" + logNo, logNo: logNo, title: title };
      order.push(logNo);
    }
  };
  try {
    const r = await api("/post-list?categoryNo=0&itemCount=30&page=1");
    ((r && r.result && r.result.items) || []).forEach(add);
  } catch (e) { S.log("네이버 글 목록 실패: " + _errMsg(e)); }
  const series = subject.replace(/\s*(?:\d+\s*기(?![가-힣])|season\s*\d+|시즌\s*\d+)\s*$/i, "").trim();
  const queries = [];
  [subject, series].concat(extra || []).forEach(function (q) { if (q && queries.indexOf(q) < 0) queries.push(q); });
  for (let qi = 0; qi < queries.length && qi < 3; qi++) {
    for (let page = 1; page <= 3; page++) {
      try {
        const r = await api("/search/post?query=" + encodeURIComponent(queries[qi]) + "&page=" + page);
        const result = r && r.result, list = (result && result.list) || [];
        list.forEach(add);
        if (!list.length || page * list.length >= Number((result && result.totalCount) || 0)) break;
      } catch (e) { S.log("네이버 검색 실패: " + _errMsg(e)); break; }
    }
  }
  return order.map(function (k) { return posts[k]; });
}

// 네이버 글: 첨부파일은 본문 스크립트의 aPostFiles에 있음 → 링크 HTML로 바꿔 다른 글과 같은 방식으로 처리
async function _anNaverPost(S, blogId, logNo) {
  const url = "https://blog.naver.com/PostView.naver?blogId=" + encodeURIComponent(blogId) + "&logNo=" + encodeURIComponent(logNo);
  const page = _decodeText((await _anGet(S, url, "https://blog.naver.com/" + blogId)).body).text;
  const esc = function (v) { return String(v || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  const files = [];
  const rx = /aPostFiles\[\d+\] = JSON\.parse\('(.*?)'\.replace/g;
  let m;
  while ((m = rx.exec(page)) !== null) {
    const raw = m[1].replace(/\\'/g, "");
    let list = null;
    try { list = JSON.parse(raw); }
    catch (e) { try { list = JSON.parse(raw.replace(/\\"/g, '"').replace(/\\\\/g, "\\")); } catch (e2) { list = null; } }   // 스크립트 문자열 이스케이프 형태도 허용
    if (Array.isArray(list)) list.forEach(function (f) { files.push(f); });
  }
  const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(page);
  const pageTitle = t ? _stripTags(t[1]).replace(/\s*:\s*네이버\s*블로그\s*$/, "").trim() : "";
  const html = files.filter(function (f) { return f && f.encodedAttachFileUrl; })
    .map(function (f) { return '<a href="' + esc(f.encodedAttachFileUrl) + '">' + esc(f.encodedAttachFileName) + "</a>"; }).join("");
  return { url: url, pageTitle: pageTitle, html: html };
}

// 제작자 닉네임: 링크된 글 제목이 공식 제목과 다르면(예: "츠레카노 12") 그 이름도 검색/매칭에 사용
function _anNickname(pageTitle, subject) {
  const title = String(pageTitle || "");
  const head = /^(.*?\S)\s*\d+\s*(?:화|회|편)/.exec(title);
  const name = (head ? head[1] : title).replace(/\d+\s*(?:화|회|편)?|\((?:끝|완|完)\)|完|자막|-끝-/g, " ").replace(/\s+/g, " ").trim();
  return name.length >= 2 && _commScore(_commTitle(subject), name) < 0.52 ? name : "";
}

// ── 구글 드라이브 폴더 (공개 폴더의 embeddedfolderview 목록 사용) ───────────────

function _driveFolderId(u) {
  const m = /^https?:\/\/drive\.google\.com\/(?:drive\/(?:u\/\d+\/)?folders\/|embeddedfolderview\?id=|drive\/folders\/|open\?id=)([\w-]{10,200})/i.exec(String(u));
  if (m && !/\/file\//.test(u)) return m[1];
  return /^https?:\/\/drive\.google\.com\/.*[?&]id=([\w-]{10,200})/i.test(u) && /folderview/.test(u) ? /[?&]id=([\w-]+)/.exec(u)[1] : "";
}

async function _anDriveEntries(S, id) {
  const html = _decodeText((await _anGet(S, "https://drive.google.com/embeddedfolderview?id=" + encodeURIComponent(id), "https://drive.google.com/")).body).text;
  const out = [];
  const rx = /<div[^>]*class="flip-entry"[^>]*id="entry-([\w-]+)"[^>]*>([\s\S]*?)(?=<div[^>]*class="flip-entry"|<\/body>|$)/g;
  let m;
  while ((m = rx.exec(html)) !== null) {
    const title = /class="flip-entry-title"[^>]*>([\s\S]*?)<\/div>/.exec(m[2]);
    const href = /<a[^>]*href="([^"]*)"/.exec(m[2]);
    const name = title ? _stripTags(title[1]).trim() : "";
    if (name) out.push({ id: m[1], name: name, folder: !!(href && /\/folders\//.test(href[1])) });
  }
  return out;
}

// 작품 이름이 붙은 하위 폴더를 따라 내려가며(최대 약 16회 목록 조회) 자막 파일이 있는 폴더를 찾음
async function _anDriveFolderFiles(S, rootId, title) {
  const wanted = _commTitle(title);
  const named = function (e) { return _commScore(wanted, _commTitle(e.name)) >= 0.52; };
  let queue = [{ id: rootId, depth: 0, match: false, path: [] }];
  const seen = {};
  for (let listings = 0; queue.length && listings < 16;) {
    queue.sort(function (a, b) {
      for (let i = 0; i < Math.max(a.path.length, b.path.length); i++) { const x = a.path[i] == null ? -1 : a.path[i], y = b.path[i] == null ? -1 : b.path[i]; if (x !== y) return y - x; }
      return a.depth - b.depth;
    });
    const batch = queue.splice(0, 4).filter(function (it) { return !seen[it.id]; });
    batch.forEach(function (it) { seen[it.id] = 1; });
    listings += batch.length;
    const listed = await Promise.all(batch.map(function (it) { return _anDriveEntries(S, it.id).catch(function () { return []; }); }));
    let own = null;
    for (let i = 0; i < batch.length; i++) {
      const it = batch[i], entries = listed[i];
      const files = entries.filter(function (e) { return !e.folder; }), folders = entries.filter(function (e) { return e.folder; });
      if (files.some(function (e) { return /\.(?:ass|ssa|srt|vtt|smi|zip|7z|rar)$/i.test(e.name); }) && (it.depth === 0 || it.match)) return files;
      const titled = folders.filter(named);
      if (titled.length && !own) own = titled.map(function (e) { return { id: e.id, depth: it.depth + 1, match: true, path: it.path }; });
      if (it.depth < 5) folders.filter(function (e) { return titled.indexOf(e) < 0; }).forEach(function (e) {
        queue.push({ id: e.id, depth: it.depth + 1, match: it.match, path: it.path.concat([Number((/\d+/.exec(e.name) || [])[0]) || 0]) });
      });
    }
    if (own) queue = own;
  }
  return [];
}

async function _anDriveFolder(S, folderId) {
  const A = S.A;
  const entries = await _anDriveFolderFiles(S, folderId, A.subject);
  if (!entries.length) return [];
  const picked = _pickFile(entries, { episode: A.ep, exact: false, strict: true, bundle: false, season: A.fileSeason });
  const targets = picked ? [picked] : entries.filter(function (e) { return /\.(?:zip|7z|rar)$/i.test(e.name) && _fileEpisode(e.name).episode == null; }).slice(0, 2);
  const files = [];
  for (let i = 0; i < targets.length; i++) {
    try { files.push.apply(files, await _anDownload(S, { href: "https://drive.google.com/file/d/" + targets[i].id + "/view", label: targets[i].name }, "")); }
    catch (e) { S.log("드라이브 파일 실패: " + _errMsg(e)); }
  }
  // 드라이브 파일은 주소에 이름이 없으므로 목록의 파일 이름을 사용
  files.forEach(function (f, i) { if (files.length === 1 && targets.length === 1 && !_SUB_EXT_RX.test(f.name)) f.name = targets[0].name; });
  return files;
}

// ── 다운로드 / 압축 해제 / 변환 ──────────────────────────────────────────────

async function _anDownload(S, link, referer) {
  const folderId = _driveFolderId(link.href);
  if (folderId && S.A) return _anDriveFolder(S, folderId);
  const drive = _driveDownloadUrl(link.href);
  let res;
  try { res = await _anGet(S, drive || link.href, drive ? "" : referer); }
  catch (e) {
    if (!drive) throw e;
    res = await _anGet(S, "https://docs.google.com/uc?export=download&id=" + /id=([\w-]+)/.exec(drive)[1] + "&confirm=t", "");
  }
  let raw = String(res.body == null ? "" : res.body);
  // 큰 파일은 "바이러스 검사 경고" 페이지가 오며, 그 안의 폼이 실제 다운로드 주소
  if (raw.charAt(0) === "<" && /virus scan warning|download-form/i.test(raw.slice(0, 4096))) {
    const form = /<form[^>]*id=["']download-form["'][^>]*action=["']([^"']+)["']/i.exec(raw);
    if (form) {
      let next = _resolveUrl(form[1], "https://drive.usercontent.google.com/");
      const rx = /<input[^>]*name=["']([^"']+)["'][^>]*value=["']([^"']*)["']/gi;
      let m, qs = [];
      while ((m = rx.exec(raw)) !== null) qs.push(encodeURIComponent(m[1]) + "=" + encodeURIComponent(_decodeEntities(m[2])));
      if (next) { next += (next.indexOf("?") >= 0 ? "&" : "?") + qs.join("&"); res = await _anGet(S, next, ""); raw = String(res.body == null ? "" : res.body); }
    }
  }
  if (raw.length < 16) return [];
  if (raw.length > 12000000) throw new Error("파일이 너무 큽니다.");
  if (/^PK/.test(raw)) {
    return _zipEntries(raw).filter(function (e) { return _SUB_EXT_RX.test(_basename(e.name)); })
      .map(function (e) { return { name: _basename(e.name), size: e.size, read: e.read }; });
  }
  if (/^Rar!/.test(raw) || raw.indexOf("7z¼¯'\u001c") === 0) {
    S.log("7z/RAR 압축 파일은 지원하지 않아 건너뜀: " + (link.label || "").slice(0, 40));
    return [];
  }
  // 단일 파일: 서버가 알려준 이름 → 주소 → 링크 문구 순으로 파일 이름 결정 (티스토리는 주소가 tfile.smi)
  let name = _responseFilename(res, link.href);
  const label = String(link.label || "").replace(/\s*\d+(?:\.\d+)?\s*[KMG]B\s*$/i, "").trim();
  if (!_SUB_EXT_RX.test(name) || /^t?file\./i.test(name)) { if (_SUB_EXT_RX.test(label)) name = label; }
  if (!name) name = label || "subtitle";
  return [{ name: name, size: raw.length, read: function () { return raw; } }];
}

function _anConvertFile(S, file) {
  const dec = _decodeText(file.read());
  if (dec.lossy) throw new Error("자막 인코딩이 손상되어 읽을 수 없음 (" + file.name + ")");
  if (!/[가-힣]/.test(dec.text)) throw new Error("한국어 본문이 아님 (" + file.name + ")");
  const conv = _subtitleToVtt(S.ext, dec.text);
  return { vtt: conv.vtt, filename: file.name, format: conv.format, encoding: dec.enc, raw: conv.format === "ass" ? _assClean(dec.text) : "" };
}

// 순위가 매겨진 글 하나의 링크를 단계별로 내려받아 해당 회차 파일을 고름
async function _anDownloadMatch(S, match, fileSeason) {
  const info = match.linkInfo || match.links.map(function (h) { return { href: h, label: "", tier: 0 }; });
  const tiers = [];
  info.filter(function (l) { return !l.font; }).forEach(function (l) { if (tiers.indexOf(l.tier) < 0) tiers.push(l.tier); });
  tiers.sort(function (a, b) { return a - b; });
  for (let ti = 0; ti < tiers.length; ti++) {
    const links = info.filter(function (l) { return !l.font && l.tier === tiers[ti]; });
    const files = [];
    for (let li = 0; li < links.length; li++) {
      if (Date.now() > S.deadline) throw new Error("시간 초과");
      try { files.push.apply(files, await _anDownload(S, links[li], match.post.url)); }
      catch (e) { S.log("다운로드 실패: " + _errMsg(e)); }
    }
    const exact = links.every(function (l) { return l.exact; });
    const picked = _pickFile(files, {
      episode: match.episode, exact: exact,
      strict: (exact || !match.linkInfo) ? match.strict : true,
      bundle: match.bundle, season: fileSeason,
    });
    if (picked) {
      const r = _anConvertFile(S, picked);
      r.sourceUrl = match.post.url;
      r.postTitle = match.post.title;
      return r;
    }
  }
  return null;
}

// ── 제작자 1명의 블로그에서 해당 작품·시즌·회차 자막 찾기 ─────────────────────

async function _anCollect(S, creator, A) {
  const site = creator.website, host = _urlHost(site), origin = _urlOrigin(site);
  const subject = A.subject, ep = A.ep;
  const naver = _naverRef(site);
  const rankAll = function (posts, name) { return _rankPosts(posts, name, ep, A.season, A.offsets); };
  const tryMatches = async function (matches, label) {
    for (let i = 0; i < matches.length && i < 5; i++) {
      if (Date.now() > S.deadline) break;
      try {
        const r = await _anDownloadMatch(S, matches[i], A.fileSeason);
        if (r) return r;
      } catch (e) { S.log(creator.name + " (" + label + ") 실패: " + _errMsg(e)); }
    }
    return null;
  };

  S.A = A;
  if (_driveFolderId(site)) {
    try {
      const files = await _anDownload(S, { href: site, label: "" }, site);
      const picked = _pickFile(files, { episode: ep, exact: false, strict: true, bundle: false, season: A.fileSeason });
      if (picked) { const r = _anConvertFile(S, picked); r.sourceUrl = site; return r; }
      S.log(creator.name + ": 드라이브 폴더에서 " + ep + "화 파일을 찾지 못함");
    } catch (e) { S.log(creator.name + " 드라이브 폴더 실패: " + _errMsg(e)); }
    return null;
  }
  // 직접 파일 주소가 등록된 경우
  if (_driveDownloadUrl(site) || /\.(?:ass|ssa|srt|smi|vtt|zip)(?:[?#]|$)/i.test(_safeDecodeURI(site))) {
    try {
      const files = await _anDownload(S, { href: site, label: "" }, site);
      const picked = _pickFile(files, { episode: ep, exact: creator.isCurrent, strict: !creator.isCurrent, bundle: false, season: A.fileSeason });
      if (picked) { const r = _anConvertFile(S, picked); r.sourceUrl = site; return r; }
    } catch (e) { S.log(creator.name + " 직접 파일 실패: " + _errMsg(e)); }
  }

  // 애니시아가 연결한 글: 제작자가 제목을 다르게 써도 이 작품의 글이므로 공식 제목으로 순위화
  let linked = null;
  try {
    if (naver) {
      if (naver.logNo) {
        const p = await _anNaverPost(S, naver.blogId, naver.logNo);
        linked = { url: p.url, pageTitle: p.pageTitle, html: p.html, title: (subject + " " + p.pageTitle).trim() };
      }
    } else if (_isSpecificPage(site)) {
      const html = _decodeText((await _anGet(S, site, origin + "/")).body).text;
      const pageTitle = _metaTitle(html).replace(/\s*[-|:]\s*[^-|:]*$/, "").trim();
      linked = { url: site, pageTitle: pageTitle, html: _bodyRegion(html), title: (subject + " " + pageTitle).trim() };
    }
  } catch (e) { S.log(creator.name + " 연결된 글 실패: " + _errMsg(e)); }
  if (linked) {
    const lt = _commPostTitle(linked.pageTitle);
    const ls = _commSeason(lt);
    if (ls != null && _commSeasons(lt).indexOf(A.season) < 0) linked = null;
  }

  // 1) 블로그스팟
  if (/\.blogspot\.com$/.test(host)) {
    for (let round = 0; round < 2; round++) {
      let posts;
      try { posts = await _anBloggerPosts(S, origin, subject, round === 1); }
      catch (e) { S.log(creator.name + " 피드 실패: " + _errMsg(e)); break; }
      const all = posts.concat(linked ? [linked] : []);
      const matches = rankAll(all, subject);
      const r = await tryMatches(matches, "블로그스팟");
      if (r) return r;
      if (round === 0 && _anBlogCache[origin] && Date.now() - _anBlogCache[origin].ts > 60 * 1000) continue;
      break;
    }
    S.log(creator.name + ": 블로그스팟에서 일치하는 회차 글/첨부 없음");
    return null;
  }

  // 2) 티스토리 / 네이버: 목록(제목만)에서 후보를 좁힌 뒤 글을 열어 첨부 확인
  if (/\.tistory\.com$/.test(host) || naver) {
    const nickname = _anNickname(linked ? linked.pageTitle : "", subject);
    const nicknames = nickname ? [nickname, nickname.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim()].filter(Boolean) : [];
    let listed = [];
    try { listed = naver ? await _anNaverPosts(S, naver.blogId, subject, nicknames) : await _anTistoryPosts(S, origin, subject, nicknames); }
    catch (e) { S.log(creator.name + " 글 목록 실패: " + _errMsg(e)); }
    const nickEp = function (title) {
      const at = title.indexOf(nickname);
      const num = at < 0 ? null : (/^\s*(\d{1,3})(?!\d)/.exec(title.slice(at + nickname.length)) || [])[1];
      return num ? subject + " " + Number(num) + "화" : null;
    };
    listed = listed.map(function (p) {
      const renamed = nickname && p.title.indexOf(nickname) >= 0 && _commScore(_commTitle(subject), _commPostTitle(p.title)) < 0.52 ? nickEp(p.title) : null;
      return renamed ? Object.assign({}, p, { title: renamed }) : p;
    });
    const base = function (v) { return _commTitle(v).replace(/\s*(?:\d+\s*기|season\s*\d+|시즌\s*\d+)\s*$/i, ""); };
    const numbered = function (p) {
      const t = _commPostTitle(p.title), eps = _commPostEpisodes(p.title), ps = _commSeason(t);
      return (_commSeasons(t).indexOf(A.season) >= 0 && eps.has(ep)) || (A.season > 1 && ps == null && A.offsets.some(function (o) { return eps.has(ep + o); }));
    };
    const likely = listed.filter(function (p) { return numbered(p) && _commScore(base(subject), _commPostTitle(p.title)) >= 0.52; }).slice(0, 4);
    await Promise.all(likely.map(async function (p) {
      try {
        if (naver) p.html = (await _anNaverPost(S, naver.blogId, p.logNo)).html;
        else p.html = _bodyRegion(_decodeText((await _anGet(S, p.url, origin + "/")).body).text);
      } catch (e) { p.html = ""; }
    }));
    const posts = likely.filter(function (p) { return p.html; }).concat(linked && !likely.some(function (p) { return p.url === linked.url; }) ? [linked] : []);
    const r = await tryMatches(rankAll(posts, subject), naver ? "네이버" : "티스토리");
    if (r) return r;
    if (/\.tistory\.com$/.test(host)) S.log(creator.name + ": 다운로드 링크 없음 (이미지에 자막을 담는 WinPNG 방식이면 지원하지 않음)");
    else S.log(creator.name + ": 일치하는 회차 글/첨부 없음");
    return null;
  }

  // 3) 그 밖의 사이트: 애니시아가 연결한 글만 확인
  if (linked) {
    const r = await tryMatches(rankAll([linked], subject), "연결 글");
    if (r) return r;
  }
  S.log(creator.name + ": 지원하지 않는 사이트이거나 일치하는 글 없음 (" + host + ")");
  return null;
}

// AniList 선행작 체인에서 이전 시즌 회차 수 (후속 시즌을 이어서 번호 매기는 제작자 대응)
var _prequelCache = {};
async function _prequelOffsets(ext, anilistId) {
  if (_prequelCache[anilistId]) return _prequelCache[anilistId];
  const counts = [], seen = {};
  let current = Number(anilistId);
  for (let depth = 0; depth < 8 && current; depth++) {
    if (seen[current]) break;
    seen[current] = 1;
    const res = await ext.client.post(ANILIST_API,
      { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": ext.ua },
      { query: "query($id:Int){Media(id:$id,type:ANIME){relations{edges{relationType node{id format episodes}}}}}", variables: { id: current } });
    if (!res || res.statusCode < 200 || res.statusCode >= 300) throw new Error("AniList HTTP " + (res ? res.statusCode : "?"));
    const edges = JSON.parse(_decodeText(res.body).text).data.Media.relations.edges || [];
    const pre = edges.filter(function (e) { return e.relationType === "PREQUEL" && ["TV", "TV_SHORT", "ONA"].indexOf(e.node && e.node.format) >= 0 && e.node.episodes; })[0];
    if (!pre || seen[Number(pre.node.id)]) break;
    const c = Number(pre.node.episodes);
    if (!isFinite(c) || c <= 0) break;
    counts.push(c);
    current = Number(pre.node.id);
  }
  const sum = counts.reduce(function (a, b) { return a + b; }, 0);
  const out = [];
  [counts[0], sum].forEach(function (v) { if (v > 0 && out.indexOf(v) < 0) out.push(v); });
  _prequelCache[anilistId] = out;
  return out;
}

// ── AniList / 애니시아 작품 조회 ─────────────────────────────────────────────

async function _anilistInfo(ext, id) {
  if (_anilistInfoCache[id]) return _anilistInfoCache[id];
  const res = await ext.client.post(
    ANILIST_API,
    { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": ext.ua },
    {
      query: "query($id:Int){Media(id:$id,type:ANIME){id format title{romaji english native} synonyms startDate{year month day} seasonYear episodes}}",
      variables: { id: Number(id) },
    }
  );
  if (!res || res.statusCode < 200 || res.statusCode >= 300) throw new Error("AniList HTTP " + (res ? res.statusCode : "?"));
  const media = JSON.parse(_decodeText(res.body).text).data.Media;
  if (!media) return null;
  _anilistInfoCache[id] = media;
  return media;
}

function _anRecords(v) {
  if (!Array.isArray(v)) return [];
  return v.filter(function (x) { return x && typeof x.animeNo === "number" && Math.floor(x.animeNo) === x.animeNo && typeof x.subject === "string" && x.subject; })
    .map(function (x) {
      return { animeNo: x.animeNo, subject: x.subject, originalSubject: typeof x.originalSubject === "string" ? x.originalSubject : "",
        startDate: typeof x.startDate === "string" ? x.startDate : "", genres: typeof x.genres === "string" ? x.genres : "" };
    });
}

function _anStartMs(info) {
  const d = info && info.startDate;
  return d && d.year ? Date.UTC(d.year, (d.month || 1) - 1, d.day || 1) : NaN;
}

// 1) 시즌까지 일치하고 후보가 1개뿐인 엄격 매칭  2) 제목 유사도(≥0.52) 최고점, 동점이면 방영일이 가장 가까운 작품
async function _anissiaFindAnime(S, info, log) {
  const t = info.title || {};
  const titles = [t.native, t.english, t.romaji].filter(function (x) { return x && String(x).trim(); });
  const names = titles.concat((info.synonyms || []).filter(function (x) { return typeof x === "string" && x.trim(); }));
  let season;
  titles.forEach(function (x) { if (season === undefined) season = _parseSeason(x); });
  season = season || 1;
  const baseKeys = names.map(function (n) { return _titleKey(_normalizeTitle(n).base); });
  const fullKeys = names.map(_titleKey);
  const identity = function (raw) {
    const clean = /(?:\d+\s*기|第\s*\d+\s*期)/.test(raw) ? raw.replace(/\s*「[^」]*」\s*$/, "") : raw;
    return _normalizeTitle(clean);
  };
  const startMs = _anStartMs(info);
  const strict = function (items) {
    const bySeason = items.filter(function (it) {
      if (identity(it.subject).season !== season) return false;
      return [it.subject, it.originalSubject].filter(Boolean).some(function (n) { return baseKeys.indexOf(_titleKey(identity(n).base)) >= 0; });
    });
    if (bySeason.length === 1) return bySeason[0];
    const exact = items.filter(function (it) { return it.originalSubject && fullKeys.indexOf(_titleKey(it.originalSubject)) >= 0; });
    return exact.length === 1 ? exact[0] : undefined;
  };
  const itemSeason = function (it) {
    const s = _commSeason(it.subject);
    if (s != null) return s;
    const m = /[가-힣]\s+([2-9])$/.exec(it.subject);
    return m ? Number(m[1]) : 1;
  };
  const wanted = names.map(_commTitle).filter(Boolean);
  const loose = function (items) {
    const scored = items.filter(function (it) { return itemSeason(it) === season && !/극장판|movie|OVA|특별편/i.test(it.subject) || (itemSeason(it) === season && /OVA|극장판/.test(it.subject) && /MOVIE/.test(info.format || "")); })
      .map(function (it) {
        const cands = [it.subject, it.originalSubject].filter(Boolean).map(_commTitle);
        let best = 0;
        wanted.forEach(function (w) { cands.forEach(function (c) { best = Math.max(best, _commScore(w, c)); }); });
        return { it: it, score: best };
      }).filter(function (x) { return x.score >= 0.52; });
    if (!scored.length) return undefined;
    const top = Math.max.apply(null, scored.map(function (x) { return x.score; }));
    const near = scored.filter(function (x) { return top - x.score < 0.03; });
    if (near.length === 1) return near[0].it;
    if (isFinite(startMs)) {
      const withDate = near.map(function (x) { return { it: x.it, d: Math.abs(Date.parse(String(x.it.startDate).slice(0, 10)) - startMs) }; })
        .filter(function (x) { return isFinite(x.d) && x.d < 35 * 86400000; }).sort(function (a, b) { return a.d - b.d; });
      if (withDate.length) return withDate[0].it;
    }
    return undefined;
  };
  const queries = [];
  const addQ = function (raw) {
    const q = _nfkc(raw).replace(_NOT_LN_RX_SPACE, " ").replace(/\s+/g, " ").trim();
    if (q.length >= 2 && queries.indexOf(q) < 0) queries.push(q);
  };
  names.forEach(function (n) { addQ(_normalizeTitle(n).base); });
  names.forEach(function (n) { const b = _nfkc(_normalizeTitle(n).base).replace(_NOT_LN_RX_SPACE, " ").replace(/\s+/g, " ").trim(); if (/[가-힣]/.test(b) && b.indexOf(" ") > 0) addQ(b.split(" ").slice(0, 2).join(" ")); });
  const seen = {}, pool = [];
  let answered = false;
  for (let qi = 0; qi < queries.length && qi < 6; qi++) {
    for (let page = 0; page < 3; page++) {
      let data;
      try { data = await _anJson(S, "/anime/list/" + page + "?q=" + encodeURIComponent(queries[qi])); answered = true; }
      catch (e) { log("애니시아 검색 실패: " + _errMsg(e)); break; }
      const items = _anRecords(data && data.content);
      items.forEach(function (it) { if (!seen[it.animeNo]) { seen[it.animeNo] = 1; pool.push(it); } });
      const found = strict(items);
      if (found) return { anime: found, season: season, names: names, how: "엄격" };
      if (!data || data.last !== false) break;
    }
  }
  if (!answered) throw new Error("애니시아 검색 응답 없음");
  const fb = strict(pool) || loose(pool);
  return { anime: fb || null, season: season, names: names, how: fb ? "유사도" : "" };
}
var _NOT_LN_RX_SPACE = new RegExp("[^" + _LN + "\\s]", "g");

// 전체 흐름: AniList → 애니시아 작품 → 제작자 → 블로그 글 → 자막 파일 → WebVTT
async function _anissiaRun(ext, anilistId, ep, logs) {
  const log = function (m) { logs.push(String(m)); };
  const deadline = Date.now() + ANISSIA_BUDGET_MS - 500;
  const meta = { ext: ext, req: 0, limit: 30, deadline: deadline, log: log };

  let info;
  try { info = await _anilistInfo(ext, anilistId); }
  catch (e) { log("AniList 조회 실패: " + _errMsg(e)); return { track: null, definitive: false }; }
  if (!info) { log("AniList 작품 정보 없음 (ID " + anilistId + ")"); return { track: null, definitive: true }; }

  let found;
  try { found = await _anissiaFindAnime(meta, info, log); }
  catch (e) { log("애니시아 작품 검색 실패: " + _errMsg(e)); return { track: null, definitive: false }; }
  if (!found.anime) {
    log("애니시아에서 작품을 확정하지 못함 (시즌 " + found.season + ", 제목 불일치 또는 후보 여러 개)");
    return { track: null, definitive: true };
  }
  const anime = found.anime;
  log("작품 매칭(" + found.how + "): " + anime.subject + " (animeNo " + anime.animeNo + ", " + found.season + "기, " + ep + "화)");

  // 후속 시즌: 이전 시즌 회차 수를 병렬로 조회 (이어서 번호를 매기는 제작자 대응). 실패해도 무시.
  const offsetsTask = found.season > 1
    ? _prequelOffsets(ext, anilistId).catch(function (e) { log("선행작 조회 실패: " + _errMsg(e)); return []; })
    : Promise.resolve([]);
  // 먼저 찾는 쪽이 이긴다: 애니시아 제작자 조회와, 애니시아를 거치지 않는 직접 확인(Kairan, Csora)을 동시에 시작한다.
  // 직접 확인은 애니시아에 제작자가 등록되지 않았거나 목록 뒤쪽에 있어도 바로 블로그에서 찾는다.
  const extraList = ANISSIA_EXTRA_BLOGS.map(function (x) {
    return { name: x.name, website: x.website, latest: "", isCurrent: false, upd: "", extra: true };
  });
  const extraHosts = extraList.map(function (x) { return _urlHost(x.website); });

  const state = { hit: null, failed: false };
  let resolveHit = function () {};
  const hitPromise = new Promise(function (resolve) { resolveHit = resolve; });
  const setHit = function (h) { if (!state.hit) { state.hit = h; resolveHit(); } };

  const directTask = (async function () {
    if (!extraList.length) return;
    let offsets = [];
    try { offsets = await offsetsTask; } catch (e) { offsets = []; }
    const A = { subject: anime.subject, ep: ep, season: found.season, fileSeason: found.season, offsets: offsets };
    await Promise.all(extraList.map(async function (c) {
      if (state.hit || Date.now() >= deadline) return;
      const S = { ext: ext, req: 0, limit: ANISSIA_REQ_LIMIT, deadline: deadline, log: log };
      try {
        const r = await _anCollect(S, c, A);
        if (r) setHit({ r: r, creator: c });
      } catch (e) { state.failed = true; log(c.name + " 직접 조회 실패: " + _errMsg(e)); }
    }));
  })().catch(function (e) { state.failed = true; log("직접 조회 오류: " + _errMsg(e)); });

  const viaAnissia = (async function () {
    let creators;
    try { creators = await _anissiaCreators(meta, anime, ep); }
    catch (e) { log("제작자 조회 실패: " + _errMsg(e)); state.failed = true; return; }
    if (!creators.length) { log("등록된 자막 제작자 없음"); return; }
    // 블로그 홈 주소로 등록된 Kairan/Csora 는 직접 확인과 겹치므로 건너뛴다.
    // (특정 글 주소로 연결된 경우는 그 글 정보를 쓸 수 있으므로 그대로 둔다.)
    creators = creators.filter(function (c) {
      return !(extraHosts.indexOf(_urlHost(c.website)) >= 0 && !_isSpecificPage(c.website));
    });
    if (!creators.length) return;
    let offsets = [];
    try { offsets = await offsetsTask; } catch (e) { offsets = []; }
    const A = { subject: anime.subject, ep: ep, season: found.season, fileSeason: found.season, offsets: offsets };

    let idx = 0;
    const worker = async function () {
      while (!state.hit && idx < creators.length && Date.now() < deadline) {
        const c = creators[idx++];
        const S = { ext: ext, req: 0, limit: ANISSIA_REQ_LIMIT, deadline: deadline, log: log };
        try {
          const r = await _anCollect(S, c, A);
          if (r) setHit({ r: r, creator: c });
        } catch (e) { state.failed = true; log(c.name + " 실패: " + _errMsg(e)); }
      }
    };
    const workers = [];
    for (let k = 0; k < Math.min(ANISSIA_CONCURRENCY, creators.length); k++) workers.push(worker());
    await Promise.all(workers);
  })().catch(function (e) { state.failed = true; log("애니시아 조회 오류: " + _errMsg(e)); });

  // 어느 쪽이든 자막을 찾으면 다른 쪽을 기다리지 않고 바로 돌아간다.
  await Promise.race([hitPromise, Promise.all([directTask, viaAnissia])]);

  const hit = state.hit;
  if (!hit) return { track: null, definitive: !state.failed && Date.now() < deadline };
  log("자막 사용: " + hit.creator.name + (hit.creator.extra ? " (직접)" : "") + " / " + hit.r.filename + " (" + hit.r.format + ", " + hit.r.encoding + ")");
  const label = hit.creator.extra ? "한국어 (" + hit.creator.name + ")" : "한국어 (애니시아 · " + hit.creator.name + ")";
  const result = { track: { file: hit.r.vtt, label: label }, definitive: true };
  if (hit.r.raw) result.assTrack = { file: hit.r.raw, label: label + " [ASS]" };   // ASS 원본 트랙 (설정에서 켰을 때만 사용)
  return result;
}

// ── 공통 보조 (설정 키 접두어, 자막 해시) ─────────────────────────────────────────
// 번역 결과는 앱 안에 영구 저장하지 않는다. 같은 실행 중에는 메모리에만 보관하고, 오래 보관하려면 아래 자막 서버를 쓴다.
var TC_PFX = "anikoto";
var _subRejected = {};            // 자막 주소 -> { n: 거부된 문장 수, reason }

// 원문 자막 내용의 해시: 자막 주소가 바뀌어도 같은 자막이면 같은 키가 되어 서버 번역과 번역 작업을 공유한다.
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

// ── 자막 서버 (선택): 번역 결과를 내 서버에 올리고, 같은 자막을 열 때 서버에서 먼저 받아 온다 ─────────────
// 주소를 비워 두면 사용하지 않는다. 서버에는 자막 내용의 해시와 번역된 문장만 오가며, API 키는 보내지 않는다.
//   GET  {서버}/translations/{해시}  → 200 { "v":1, "n":고유문장수, "tr":[번역...] } 또는 404
//   POST {서버}/translations/{해시}  ← { "v":1, "n":..., "name":"제목 N화", "tr":[...] }  (빈 칸은 "" 로 두며 서버가 합쳐서 보관)
var _srvAsked = {};   // 해시 -> 마지막으로 서버에 물어본 시각
var _srvSent = {};    // 해시 -> 서버에 올린(또는 서버에 있던) 번역 문장 수
var _srvHit = {};     // 자막 주소 -> 서버에서 받은 번역으로 완성했는지

function _srvConf(ext) {
  try {
    var u = String(ext.getPreference(TC_PFX + "_sub_server") || "").trim().replace(/\/+$/, "");
    if (!/^https?:\/\/[^\s\/]+/i.test(u)) return null;
    return { url: u, token: String(ext.getPreference(TC_PFX + "_sub_server_token") || "").trim() };
  } catch (e) { return null; }
}

// 번역을 서버에 올릴지 (설정, 기본 켬). 끄면 서버에서 받아 오기만 한다.
function _srvSaveOn(ext) {
  return _prefBool(ext, TC_PFX + "_sub_server_save", true);
}
function _srvHeaders(conf) {
  var h = { "Content-Type": "application/json", "Accept": "application/json" };
  if (conf.token) h["Authorization"] = "Bearer " + conf.token;
  return h;
}

async function _srvLoad(ext, conf, hash, n, waitMs) {
  try {
    var res = await Promise.race([ext.client.get(conf.url + "/translations/" + hash, _srvHeaders(conf)), _sleep(waitMs || 4000).then(function () { return null; })]);
    if (!res || res.statusCode !== 200) return null;
    var d = JSON.parse(res.body || "{}");
    if (!d || d.v !== 1 || d.n !== n || !Array.isArray(d.tr) || d.tr.length !== n) return null;
    for (var i = 0; i < n; i++) if (typeof d.tr[i] !== "string") return null;
    return d.tr;
  } catch (e) { return null; }
}

function _srvSave(ext, conf, hash, name, n, arr) {
  try {
    Promise.race([ext.client.post(conf.url + "/translations/" + hash, _srvHeaders(conf), { v: 1, n: n, name: String(name || "").slice(0, 80), tr: arr }), _sleep(20000)])
      .catch(function () { /* 서버 저장 실패는 번역과 재생에 영향을 주지 않는다 */ });
  } catch (e) { /* 무시 */ }
}

// ── Jimaku (일본어 자막, jimaku.cc) ───────────────────────────────────────────
// 한국어 자막이 없을 때, 사이트의 영어 자막 대신 Jimaku 의 일본어 자막을 Gemini 로 번역한다.
// API 키 없이 쓰는 공개 페이지만 사용한다: 메인 페이지에 작품 목록(AniList ID 포함)이 있고, 작품 페이지에 파일 목록이 있다.
// 사이트 영어 자막과 시간대를 비교해 같은 영상용인지 확인하고, 시간이 어긋나 있으면 맞춘다 (맞지 않으면 쓰지 않는다).
var JIMAKU_WEB = "https://jimaku.cc";
var JIMAKU_EXT = { ass: 100, ssa: 96, srt: 90, vtt: 86 };      // 선호 형식 (높을수록 우선)
var _JA_RX = /[぀-ヿ㐀-鿿]/;
var _jimakuIndex = { time: 0, map: {} };                       // AniList ID -> Jimaku 작품 번호 (메인 페이지, 6시간 보관)
var _jimakuIndexJob = null;
var _jimakuCand = {};                                          // "id|화" -> { at, p }  후보 파일 목록
var _jimakuRes = {};                                           // "id|화|영어자막" -> { at, p, ok }  확인이 끝난 일본어 자막

function _jimakuOn(ext) {
  return _prefBool(ext, TC_PFX + "_jimaku", true);
}
function _jimakuHeaders(ext, ref) {
  return { "User-Agent": ext.ua, "Referer": ref || (JIMAKU_WEB + "/"), "Accept": "text/html,application/xhtml+xml,*/*" };
}

// class="entry" 이고 data-extra 속성이 있는 div 를 모두 찾는다 (속성 순서와 따옴표 종류에 상관없이)
function _jimakuTags(html) {
  const out = [];
  const rx = /<div\b[^>]*>/gi;
  let m;
  while ((m = rx.exec(html)) !== null) {
    const tag = m[0];
    if (tag.indexOf("data-extra") < 0 || !/class\s*=\s*["'][^"']*\bentry\b/i.test(tag)) continue;
    const a = /data-extra\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (!a) continue;
    let extra = null;
    try { extra = JSON.parse(_decodeEntities(a[1] != null ? a[1] : a[2])); } catch (e) { extra = null; }
    out.push({ index: m.index, end: m.index + tag.length, extra: extra });
  }
  return out;
}

function _jimakuParseIndex(html) {
  const map = {};
  const tags = _jimakuTags(html);
  for (let i = 0; i < tags.length; i++) {
    const ex = tags[i].extra;
    const id = Number(ex && ex.anilist_id);
    if (!id || map[id]) continue;
    const limit = Math.min(tags[i + 1] ? tags[i + 1].index : tags[i].end + 4000, tags[i].end + 4000);
    const em = /\/entry\/(\d+)/.exec(html.slice(tags[i].end, limit));
    if (em) map[id] = em[1];
  }
  return map;
}

async function _jimakuGetHtml(ext, url, ref) {
  const res = await ext.client.get(url, _jimakuHeaders(ext, ref));
  if (!res || res.statusCode < 200 || res.statusCode >= 300) throw new Error("Jimaku HTTP " + (res ? res.statusCode : "?"));
  return String(res.body == null ? "" : res.body);
}

async function _jimakuEntryId(ext, anilistId) {
  const age = Date.now() - _jimakuIndex.time;
  if (!_jimakuIndex.time || age > 6 * 3600 * 1000 || (!_jimakuIndex.map[anilistId] && age > 10 * 60 * 1000)) {
    if (!_jimakuIndexJob) {
      _jimakuIndexJob = (async function () {
        const map = _jimakuParseIndex(await _jimakuGetHtml(ext, JIMAKU_WEB + "/"));
        if (Object.keys(map).length) _jimakuIndex = { time: Date.now(), map: map };
      })().then(function () { _jimakuIndexJob = null; }, function (e) { _jimakuIndexJob = null; throw e; });
    }
    try { await _withTimeout(_jimakuIndexJob, 25000); } catch (e) { if (!_jimakuIndex.time) throw e; }
  }
  return _jimakuIndex.map[anilistId] || null;
}

async function _jimakuFiles(ext, entry) {
  const pageUrl = JIMAKU_WEB + "/entry/" + entry;
  const html = await _jimakuGetHtml(ext, pageUrl, JIMAKU_WEB + "/");
  const files = [], seen = {};
  const add = function (name, href, size) {
    href = String(href || "").trim();
    if (!href) return;
    name = String(name || "").trim();
    if (!name) { try { name = decodeURIComponent(href.split("?")[0].split("/").pop()); } catch (e) { name = ""; } }
    const e = name.split(".").pop().toLowerCase();
    if (!name || !JIMAKU_EXT[e] || seen[name]) return;
    seen[name] = 1;
    files.push({ name: name, url: _resolveUrl(href, pageUrl), size: Number(size) || 0, entry: String(entry) });
  };
  _jimakuTags(html).forEach(function (t) { const ex = t.extra || {}; add(ex.name, ex.url, ex.size); });
  if (!files.length) {
    const rx = /href\s*=\s*["']([^"']*\/entry\/\d+\/download\/[^"']+)["']/gi;
    let m;
    while ((m = rx.exec(html)) !== null) add("", _decodeEntities(m[1]), 0);
  }
  return files;
}

// 파일 이름이 이 회차의 것인지 점수로 판단 (0: 아님). S01E05 > E05/EP05 > 5화/第5話 > 숫자만. 범위("01-12")는 낮은 점수.
function _jimakuEpScore(name, ep) {
  const lower = String(name || "").toLowerCase(), n = String(Number(ep));
  const range = /(?:^|[^a-z0-9])(?:s\d{1,2})?e?p?0*(\d{1,3})\s*[-~〜–—]\s*(?:s\d{1,2})?e?p?0*(\d{1,3})(?:[^0-9]|$)/.exec(lower);
  if (range && Number(range[1]) < Number(range[2]) && Number(range[2]) <= 300) {
    return Number(ep) >= Number(range[1]) && Number(ep) <= Number(range[2]) ? 45 : 0;
  }
  const sxe = /(?:^|[^a-z0-9])s\d{1,2}e0*(\d{1,3})(?:[^0-9]|$)/.exec(lower);
  if (sxe) return Number(sxe[1]) === Number(ep) ? 65 : 0;
  if (new RegExp("(?:^|[^a-z0-9])(?:ep|episode|e)0*" + n + "(?:[^0-9]|$)").test(lower)) return 58;
  if (new RegExp("(?:^|[^a-z0-9])0*" + n + "\\s*(?:화|회|편|話|話)").test(lower) || new RegExp("第\\s*0*" + n + "\\s*話").test(lower)) return 55;
  return new RegExp("(?:^|[^a-z0-9])0*" + n + "(?:[^a-z0-9]|$)").test(lower) ? 50 : 0;
}
function _jimakuPick(files, ep) {
  const usable = files.filter(function (f) { return !/\.(?:en|eng|english)\.[a-z]+$/i.test(f.name); });
  // 영화·단편처럼 회차 표시가 전혀 없는 작품은 1화로 취급
  const movieLike = Number(ep) === 1 && !usable.some(function (f) { return _jimakuEpScore(f.name, 1) > 0 || _jimakuEpScore(f.name, 2) > 0; });
  const q = function (f) {
    const lower = f.name.toLowerCase();
    return JIMAKU_EXT[lower.split(".").pop()] + (/\.ja\b|\bjp\b|japanese/.test(lower) ? 4 : 0) - (lower.indexOf("furigana") >= 0 ? 10 : 0);
  };
  return usable.map(function (f) { return { f: f, s: movieLike ? 1 : _jimakuEpScore(f.name, ep) }; })
    .filter(function (x) { return x.s > 0; })
    .sort(function (a, b) { return (b.s + q(b.f)) - (a.s + q(a.f)) || (b.f.size - a.f.size); })
    .slice(0, 4).map(function (x) { return x.f; });
}

// 1단계: 이 작품·회차의 후보 파일 목록 (오류는 저장하지 않고, "없음"은 10분 저장)
function _jimakuCandidates(ext, anilistId, ep) {
  const key = anilistId + "|" + ep;
  const hit = _jimakuCand[key];
  if (hit && Date.now() - hit.at < (hit.p.__ok ? 1800000 : 600000)) return hit.p;
  const p = (async function () {
    const entry = await _jimakuEntryId(ext, anilistId);
    if (!entry) return [];
    return _jimakuPick(await _jimakuFiles(ext, entry), ep);
  })();
  p.__ok = false;
  p.then(function (list) { p.__ok = list.length > 0; }, function () { if (_jimakuCand[key] && _jimakuCand[key].p === p) delete _jimakuCand[key]; });
  _jimakuCand[key] = { at: Date.now(), p: p };
  const keys = Object.keys(_jimakuCand);
  if (keys.length > 30) delete _jimakuCand[keys[0]];
  return p;
}

function _tmSec(ts) {
  const m = /(\d+):(\d{2}):(\d{2})[.,](\d{1,3})/.exec(String(ts || ""));
  return m ? (+m[1] * 3600 + +m[2] * 60 + +m[3] + +String(m[4]).padEnd(3, "0") / 1000) : null;
}
function _fmtSec(sec) {
  let ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000); ms -= h * 3600000;
  const mi = Math.floor(ms / 60000); ms -= mi * 60000;
  const s = Math.floor(ms / 1000); ms -= s * 1000;
  return String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0") + ":" + String(s).padStart(2, "0") + "." + String(ms).padStart(3, "0");
}
function _cueStarts(cues) {
  const out = [];
  cues.forEach(function (c) { const t = _tmSec(String(c.timing || "").split("-->")[0]); if (t != null) out.push(t); });
  return out.sort(function (a, b) { return a - b; });
}
function _median(a) { const b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[Math.floor(b.length / 2)] : 0; }

// 일본어 자막(jp)을 영어 자막(en) 시간대에 맞춘다. 같은 영상용이면 이동할 초(0 가능)를, 맞지 않으면 null 을 돌려준다.
// 일본어 각 줄의 시작 시각과 ±20초 안의 영어 줄 시작 시각의 차이를 모두 세어, 가장 많이 겹치는 차이를 어긋남으로 본다.
function _jimakuAlign(jpCues, enCues) {
  const en = _cueStarts(enCues), jp = _cueStarts(jpCues);
  if (en.length < 10 || jp.length < 10) return 0;                 // 비교할 수 없으면 확인하지 않고 그대로 사용
  const step = Math.max(1, Math.floor(jp.length / 400));
  const sample = [];
  for (let i = 0; i < jp.length; i += step) sample.push(jp[i]);
  const total = sample.length, BIN = 0.2, RANGE = 20;
  const lowerBound = function (x) { let lo = 0, hi = en.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (en[mid] < x) lo = mid + 1; else hi = mid; } return lo; };
  const peakOf = function (list) {
    const votes = {};
    list.forEach(function (s) {
      for (let k = lowerBound(s - RANGE); k < en.length && en[k] <= s + RANGE; k++) {
        const b = Math.round((en[k] - s) / BIN);
        votes[b] = (votes[b] || 0) + 1;
      }
    });
    let bestB = null, bestV = -1;
    Object.keys(votes).forEach(function (key) {
      const b = +key, v = (votes[b - 1] || 0) + votes[b] + (votes[b + 1] || 0);
      if (v > bestV || (v === bestV && Math.abs(b) < Math.abs(bestB))) { bestV = v; bestB = b; }
    });
    return bestB === null ? null : bestB * BIN;
  };
  const guess0 = peakOf(sample);
  if (guess0 === null) return null;
  const bestB = guess0 / BIN;
  const guess = bestB * BIN, near = [];
  sample.forEach(function (s, idx) {
    const k = lowerBound(s + guess);
    let best = en[Math.min(k, en.length - 1)];
    if (k > 0 && Math.abs(en[k - 1] - (s + guess)) < Math.abs(best - (s + guess))) best = en[k - 1];
    const d = best - s;
    if (Math.abs(d - guess) <= 0.8) near.push({ at: idx, d: d });
  });
  if (near.length < total * 0.4) return null;                      // 같은 영상의 자막으로 보기 어려움
  const m = _median(near.map(function (x) { return x.d; }));
  // 앞·중간·뒤 구간이 각각 같은 어긋남을 가리키는지 확인한다 (다른 컷/재생 속도면 어긋남이 점점 커진다)
  const third = Math.floor(total / 3);
  if (third >= 8) {
    for (let k = 0; k < 3; k++) {
      const p = peakOf(sample.slice(k * third, k === 2 ? total : (k + 1) * third));
      if (p === null || Math.abs(p - m) > 1.0) return null;
    }
  }
  return Math.abs(m) >= 0.15 ? m : 0;
}

// 2단계: 후보 파일을 내려받아 일본어 본문·시간대를 확인하고, 맞으면 시간을 보정한 WebVTT 를 돌려준다 (없으면 null)
async function _jimakuResolveRun(ext, anilistId, ep, enUrl, enHeaders) {
  const cands = await _jimakuCandidates(ext, anilistId, ep);
  if (!cands.length) return null;
  let enCues = null;
  if (enUrl) {
    try {
      if (enUrl.indexOf("-->") >= 0) enCues = ext.parseVtt(enUrl);      // 이미 받아 둔 자막 내용
      else {
        const r = await ext.client.get(enUrl, ext.headers);
        if (r && r.statusCode >= 200 && r.statusCode < 300) enCues = ext.parseVtt(String(r.body || "").replace(/^\uFEFF/, ""));
      }
    } catch (e) { enCues = null; }
  }
  for (let i = 0; i < cands.length; i++) {
    const f = cands[i];
    try {
      const res = await ext.client.get(f.url, _jimakuHeaders(ext, JIMAKU_WEB + "/entry/" + f.entry));
      if (!res || res.statusCode < 200 || res.statusCode >= 300) continue;
      const raw = String(res.body == null ? "" : res.body);
      if (raw.length < 200 || raw.length > 3000000 || /^PK/.test(raw)) continue;
      const dec = _decodeText(raw);
      if (dec.lossy || !_JA_RX.test(dec.text)) continue;          // 일본어가 아니거나 인코딩이 맞지 않음
      let cues = ext.parseVtt(_subtitleToVtt(ext, dec.text).vtt);
      if (cues.length < 20) continue;
      const ja = cues.filter(function (c) { return _JA_RX.test(c.text); }).length;
      if (ja < cues.length * 0.5) continue;
      const off = enCues ? _jimakuAlign(cues, enCues) : 0;
      if (off === null) continue;                                  // 이 영상과 시간대가 맞지 않음
      if (off !== 0) {
        cues = cues.map(function (c) {
          const p = String(c.timing).split("-->");
          const a = _tmSec(p[0]), b = _tmSec(p[1]);
          return a == null || b == null ? c : { timing: _fmtSec(a + off) + " --> " + _fmtSec(b + off), text: c.text };
        });
      }
      return { key: "jimaku:" + f.url, name: f.name, vtt: _renderVtt(cues), offset: off, verified: !!(enCues && enCues.length >= 10) };
    } catch (e) { /* 다음 후보 */ }
  }
  return null;
}

// 일본어 자막용 설명 줄 제거: ♪ 줄, 줄 전체가 짧은 괄호 라벨인 경우（ため息）【SE】, 줄 앞의 짧은 괄호 라벨
function _dropCaptionLinesJa(text) {
  const out = [];
  const lines = String(text).split("\n");
  for (let li = 0; li < lines.length; li++) {
    let v = lines[li].trim();
    if (!v) continue;
    if (/[♪♫♬♩]/.test(v)) continue;
    if (/^[（(【［\[〈《≪<]([^）)】］\]〉》≫>。、！？!?…]{1,14})[）)】］\]〉》≫>]$/.test(v)) continue;
    v = v.replace(/^[（(【［\[]([^）)】］\]\n。、！？!?…]{1,10})[）)】］\]]\s*/, "").trim();
    if (!_JA_RX.test(v) && !/[A-Za-z0-9]/.test(v)) continue;
    out.push(v);
  }
  return out.join("\n");
}

var _malToAnilist = {};
const GENRE_KO = {
  "Action": "액션", "Adventure": "모험", "Comedy": "코미디", "Drama": "드라마", "Ecchi": "에치", "Fantasy": "판타지",
  "Horror": "공포", "Mahou Shoujo": "마법소녀", "Mecha": "메카", "Music": "음악", "Mystery": "미스터리",
  "Psychological": "심리", "Romance": "로맨스", "Sci-Fi": "SF", "Slice of Life": "일상", "Sports": "스포츠",
  "Supernatural": "초자연", "Suspense": "서스펜스", "Thriller": "스릴러",
  "Isekai": "이세계", "School": "학원", "Shounen": "소년", "Shoujo": "소녀", "Seinen": "청년", "Josei": "여성", "Harem": "하렘",
  "Historical": "역사", "Military": "밀리터리", "Martial Arts": "무술", "Super Power": "초능력", "Demons": "악마", "Magic": "마법",
  "Game": "게임", "Parody": "패러디", "Samurai": "사무라이", "Space": "우주", "Vampire": "뱀파이어", "Kids": "아동", "Police": "경찰",
};

class DefaultExtension extends MProvider {
  constructor() {
    super();
    this.client = new Client();
  }

  get ua() {
    return "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36";
  }

  get headers() {
    return {
      "User-Agent": this.ua,
      "Referer": this.source.baseUrl + "/",
    };
  }

  async fetchDoc(path) {
    var url = path.startsWith("http") ? path : this.source.baseUrl + path;
    var res = await this.client.get(url, this.headers);
    return new Document(res.body || "");
  }

  parseList(doc) {
    var list = [];
    var items = doc.select("#list-items .item");
    if (items.length === 0) items = doc.select(".item");
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var nameEl = item.selectFirst(".name");
      if (!nameEl) continue;
      var href = nameEl.attr("href") || "";
      if (!href) {
        var pa = item.selectFirst(".ani a, .poster a");
        if (pa) href = pa.attr("href") || "";
      }
      if (!href) href = item.attr("href") || "";
      if (!href) continue;
      var link = href.startsWith("http") ? href : this.source.baseUrl + href;
      var name = (nameEl.text || nameEl.attr("data-jp") || "").trim();
      if (!name) continue;
      var img = item.selectFirst("img");
      var imageUrl = img ? (img.attr("src") || img.attr("data-src") || "") : "";
      list.push({ name: name, imageUrl: imageUrl, link: link });
    }
    return list;
  }

  hasNextPage(doc) {
    var pagi = doc.selectFirst(".pagination");
    if (!pagi) return false;
    var t = pagi.text || "";
    return t.indexOf("›") >= 0 || t.indexOf("»") >= 0;
  }

  get supportsLatest() {
    return true;
  }

  async getPopular(page) {
    var doc = await this.fetchDoc("/most-viewed?page=" + page);
    return { list: this.parseList(doc), hasNextPage: this.hasNextPage(doc) };
  }

  async getLatestUpdates(page) {
    var doc = await this.fetchDoc("/filter?sort=recently_updated&page=" + page);
    return { list: this.parseList(doc), hasNextPage: this.hasNextPage(doc) };
  }

  async search(query, page, filters) {
    try {
      var doc = await this.fetchDoc("/filter?keyword=" + encodeURIComponent(query) + "&page=" + page);
      return { list: this.parseList(doc), hasNextPage: this.hasNextPage(doc) };
    } catch (e) {
      return { list: [], hasNextPage: false };
    }
  }

  extractSlug(url) {
    var path = url.replace(/^https?:\/\/[^\/]+/, "");
    var m = path.match(/\/(?:watch|anime)\/([^\/\?#]+)/);
    return m ? m[1] : "";
  }

  statusCode(text) {
    var t = (text || "").toLowerCase();
    if (t.includes("finished") || t.includes("completed")) return 1;
    if (t.includes("not yet") || t.includes("upcoming")) return 4;
    if (t.includes("airing") || t.includes("ongoing") || t.includes("releasing")) return 0;
    return 5;
  }

  async getDetail(url) {
    var slug = this.extractSlug(url);
    if (!slug) throw new Error("URL에서 슬러그를 추출할 수 없습니다: " + url);

    var watchUrl = this.source.baseUrl + "/watch/" + slug;
    var res = await this.client.get(watchUrl, this.headers);
    var html = res.body || "";
    var doc = new Document(html);

    var name = "";
    var h1 = doc.selectFirst("h1");
    if (h1) name = h1.text.trim();
    if (!name) {
      var ogTitle = doc.selectFirst("meta[property='og:title']");
      if (ogTitle) {
        name = (ogTitle.attr("content") || "")
          .replace(/^Watch\s+/i, "")
          .replace(/\s+Episode.*$/i, "")
          .trim();
      }
    }

    var imageUrl = "";
    var imgs = doc.select("img");
    for (var i = 0; i < imgs.length; i++) {
      var src = imgs[i].attr("src") || "";
      if (src.indexOf("anipixcdn") >= 0 || src.indexOf("chiaki.site") >= 0) {
        imageUrl = src;
        break;
      }
    }
    if (!imageUrl) {
      var ogImg = doc.selectFirst("meta[property='og:image']");
      if (ogImg) imageUrl = ogImg.attr("content") || "";
    }

    var description = "";
    var synEl = doc.selectFirst(".synopsis, .synopsis-full, .series-blurb__full");
    if (synEl) description = synEl.text.trim();
    if (!description) {
      var descMeta = doc.selectFirst("meta[name='description']");
      if (descMeta) description = descMeta.attr("content") || "";
    }

    var genre = [];
    var status = 5;
    var author = "";
    var metaSpans = doc.select(".info span");
    for (var i = 0; i < metaSpans.length; i++) {
      var t = (metaSpans[i].text || "").trim();
      if (!t) continue;
      if (status === 5) {
        var code = this.statusCode(t);
        if (code !== 5) status = code;
      }
      if (t.indexOf(",") >= 0 && genre.length === 0) {
        var gParts = t.split(",");
        var cleaned = [];
        for (var p = 0; p < gParts.length; p++) {
          var g = gParts[p].trim();
          if (g && g.length > 1 && g.length < 40) cleaned.push(g);
        }
        if (cleaned.length > 1) genre = cleaned;
      }
    }

    var metaRows = doc.select(".media-meta-grid .meta-row");
    for (var r = 0; r < metaRows.length; r++) {
      var labelEl = metaRows[r].selectFirst(".meta-label");
      var valueEl = metaRows[r].selectFirst(".meta-value");
      if (!labelEl || !valueEl) continue;
      var label = (labelEl.text || "").replace(":", "").trim().toLowerCase();
      var value = (valueEl.text || "").trim();
      if (label === "status") status = this.statusCode(value);
      if (label === "studios") author = value;
      if (label === "genre" && value) {
        genre = value.split(",").map(function (part) { return part.trim(); }).filter(Boolean);
      }
    }

    var animeId = "";
    var watchMain = doc.selectFirst("#watch-main");
    if (watchMain) animeId = watchMain.attr("data-id") || "";
    if (!animeId) {
      var idMatch = html.match(/id="watch-main"[^>]*data-id="(\d+)"/);
      if (!idMatch) idMatch = html.match(/data-id="(\d+)"[^>]*id="watch-main"/);
      if (idMatch) animeId = idMatch[1];
    }

    var chapters = [];
    if (animeId) {
      var epRes;
      try {
        epRes = await this.client.get(
          this.source.baseUrl + "/ajax/episode/list/" + animeId + "?vrf=",
          {
            "User-Agent": this.ua,
            "Referer": watchUrl + "/",
            "X-Requested-With": "XMLHttpRequest",
            "Accept": "application/json, text/javascript, */*; q=0.01",
          }
        );
      } catch (e) {}

      if (epRes && epRes.body) {
        var epData;
        try { epData = JSON.parse(epRes.body); } catch (e) {}

        if (epData && epData.status === 200 && epData.result) {
          var epDoc = new Document(epData.result);
          var epEls = epDoc.select("a[data-num][data-mal][data-timestamp]");
          var animeMALId = epEls.length > 0 ? (epEls[0].attr("data-mal") || "") : "";

          var showThumbs = false;
          try { showThumbs = new SharedPreferences().get("anikoto_pref_ep_thumbnails"); } catch (e) {}
          var thumbMap = {};
          if (showThumbs && animeMALId) {
            try {
              var azRes = await this.client.get(
                "https://api.ani.zip/mappings?mal_id=" + animeMALId,
                { "User-Agent": this.ua, "Accept": "application/json" }
              );
              if (azRes.statusCode === 200 && azRes.body) {
                var azJson = JSON.parse(azRes.body);
                if (azJson.episodes) {
                  var epKeys = Object.keys(azJson.episodes);
                  for (var ek = 0; ek < epKeys.length; ek++) {
                    var epImg = azJson.episodes[epKeys[ek]].image;
                    if (epImg) thumbMap[epKeys[ek]] = epImg;
                  }
                }
              }
            } catch (e) {}
          }

          var seenEpNums = {};
          for (var j = 0; j < epEls.length; j++) {
            var ep = epEls[j];
            var epNum = ep.attr("data-num") || "";
            var malId = ep.attr("data-mal") || "";
            var timestamp = ep.attr("data-timestamp") || "";
            var ids = ep.attr("data-ids") || "";
            if (!epNum || !malId || !timestamp) continue;
            if (seenEpNums[epNum]) continue;
            seenEpNums[epNum] = true;

            var rawText = (ep.text || "").trim().replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ");
            var titlePart = rawText.replace(new RegExp("^" + epNum + "\\s*"), "").trim();
            var label = epNum + "화";
            if (titlePart) label += ": " + titlePart;

            var hasSub = ep.attr("data-sub") === "1";
            var hasDub = ep.attr("data-dub") === "1";
            var badge = hasSub && hasDub ? "자막 · 더빙" : hasSub ? "자막" : hasDub ? "더빙" : "";

            chapters.push({
              name: label,
              url: slug + "||" + epNum + "||" + malId + "||" + timestamp + "||" + ids,
              thumbnailUrl: thumbMap[epNum] || "",
              scanlator: badge,
            });
          }
          chapters.reverse();
        }
      }
    }

    return {
      name: name,
      imageUrl: imageUrl,
      description: description,
      author: author,
      genre: genre.map((g) => GENRE_KO[g] || g),
      status: status,
      link: this.source.baseUrl + "/watch/" + slug,
      chapters: chapters,
    };
  }

  get cdnHeaders() {
    return this.headers;
  }

  getPreference(key) {
    return new SharedPreferences().get(key);
  }

  _b64dec(s) {
    var t = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    s = s.replace(/[^A-Za-z0-9+/]/g, "");
    var out = "", i = 0;
    while (i < s.length) {
      var a = t.indexOf(s[i++]), b = t.indexOf(s[i++]);
      var c = t.indexOf(s[i++]), d = t.indexOf(s[i++]);
      if (a < 0 || b < 0) break;
      out += String.fromCharCode((a << 2) | (b >> 4));
      if (c >= 0) out += String.fromCharCode(((b & 15) << 4) | (c >> 2));
      if (d >= 0) out += String.fromCharCode(((c & 3) << 6) | d);
    }
    return out;
  }

  _bytesOf(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
    return out;
  }

  _sha256(bytes) {
    var K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
      0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
      0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
      0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
      0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
      0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
      0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
      0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
      0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    var H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    var msg = bytes.slice();
    var bitLen = msg.length * 8;
    msg.push(0x80);
    while (msg.length % 64 !== 56) msg.push(0);
    msg.push(0, 0, 0, 0);
    msg.push((bitLen >>> 24) & 0xff, (bitLen >>> 16) & 0xff, (bitLen >>> 8) & 0xff, bitLen & 0xff);

    var rotr = function (x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; };
    var w = new Array(64);
    for (var off = 0; off < msg.length; off += 64) {
      for (var t = 0; t < 16; t++) {
        w[t] = ((msg[off + t * 4] << 24) | (msg[off + t * 4 + 1] << 16) |
                (msg[off + t * 4 + 2] << 8) | msg[off + t * 4 + 3]) >>> 0;
      }
      for (t = 16; t < 64; t++) {
        var s0 = (rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3)) >>> 0;
        var s1 = (rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10)) >>> 0;
        w[t] = (((w[t - 16] + s0) >>> 0) + ((w[t - 7] + s1) >>> 0)) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3];
      var e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        var ch = ((e & f) ^ (~e & g)) >>> 0;
        var temp1 = (((((h + S1) >>> 0) + ch) >>> 0) + ((K[t] + w[t]) >>> 0)) >>> 0;
        var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e;
        e = (d + temp1) >>> 0;
        d = c; c = b; b = a;
        a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = [];
    for (var i = 0; i < 8; i++) {
      out.push((H[i] >>> 24) & 0xff, (H[i] >>> 16) & 0xff, (H[i] >>> 8) & 0xff, H[i] & 0xff);
    }
    return out;
  }

  _hmacSha256(keyStr, msgStr) {
    var key = this._bytesOf(keyStr);
    if (key.length > 64) key = this._sha256(key);
    while (key.length < 64) key.push(0);
    var ipad = [], opad = [];
    for (var i = 0; i < 64; i++) { ipad.push(key[i] ^ 0x36); opad.push(key[i] ^ 0x5c); }
    var inner = this._sha256(ipad.concat(this._bytesOf(msgStr)));
    return this._sha256(opad.concat(inner));
  }

  _aesTables() {
    if (this._aesT) return this._aesT;
    var sbox = new Array(256);
    var inv = new Array(256);
    var p = 1, q = 1;
    do {
      p = (p ^ (p << 1) ^ (p & 0x80 ? 0x1b : 0)) & 0xff;
      q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xff;
      if (q & 0x80) q ^= 0x09;
      var x = (q ^ ((q << 1) | (q >>> 7)) ^ ((q << 2) | (q >>> 6)) ^
        ((q << 3) | (q >>> 5)) ^ ((q << 4) | (q >>> 4))) & 0xff;
      sbox[p] = x ^ 0x63;
    } while (p !== 1);
    sbox[0] = 0x63;
    for (var i = 0; i < 256; i++) inv[sbox[i]] = i;
    this._aesT = { sbox: sbox, inv: inv };
    return this._aesT;
  }

  _gmul(a, b) {
    var r = 0;
    for (var i = 0; i < 8; i++) {
      if (b & 1) r ^= a;
      var hi = a & 0x80;
      a = (a << 1) & 0xff;
      if (hi) a ^= 0x1b;
      b >>= 1;
    }
    return r & 0xff;
  }

  _expandKey(key) {
    var T = this._aesTables();
    var rcon = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];
    var nk = key.length / 4;
    var rounds = nk + 6;
    var w = [];
    for (var i = 0; i < nk; i++) {
      w.push([key[4 * i], key[4 * i + 1], key[4 * i + 2], key[4 * i + 3]]);
    }
    for (i = nk; i < 4 * (rounds + 1); i++) {
      var t = w[i - 1].slice();
      if (i % nk === 0) {
        t.push(t.shift());
        t = t.map(function (b) { return T.sbox[b]; });
        t[0] ^= rcon[i / nk - 1];
      } else if (nk > 6 && i % nk === 4) {
        t = t.map(function (b) { return T.sbox[b]; });
      }
      var prev = w[i - nk];
      w.push(t.map(function (b, j) { return b ^ prev[j]; }));
    }
    return { w: w, rounds: rounds };
  }

  _invShiftRows(s) {
    for (var r = 1; r < 4; r++) {
      var row = [s[r], s[4 + r], s[8 + r], s[12 + r]];
      for (var c = 0; c < 4; c++) s[c * 4 + r] = row[(c - r + 4) % 4];
    }
  }

  _invMixColumns(s) {
    for (var c = 0; c < 4; c++) {
      var a0 = s[c * 4], a1 = s[c * 4 + 1], a2 = s[c * 4 + 2], a3 = s[c * 4 + 3];
      s[c * 4] = this._gmul(a0, 14) ^ this._gmul(a1, 11) ^ this._gmul(a2, 13) ^ this._gmul(a3, 9);
      s[c * 4 + 1] = this._gmul(a0, 9) ^ this._gmul(a1, 14) ^ this._gmul(a2, 11) ^ this._gmul(a3, 13);
      s[c * 4 + 2] = this._gmul(a0, 13) ^ this._gmul(a1, 9) ^ this._gmul(a2, 14) ^ this._gmul(a3, 11);
      s[c * 4 + 3] = this._gmul(a0, 11) ^ this._gmul(a1, 13) ^ this._gmul(a2, 9) ^ this._gmul(a3, 14);
    }
  }

  _decryptBlock(block, sched) {
    var T = this._aesTables();
    var w = sched.w;
    var s = block.slice();
    var addRound = function (round) {
      for (var c = 0; c < 4; c++) {
        for (var r = 0; r < 4; r++) s[c * 4 + r] ^= w[round * 4 + c][r];
      }
    };
    addRound(sched.rounds);
    for (var round = sched.rounds - 1; round >= 1; round--) {
      this._invShiftRows(s);
      for (var i = 0; i < 16; i++) s[i] = T.inv[s[i]];
      addRound(round);
      this._invMixColumns(s);
    }
    this._invShiftRows(s);
    for (var j = 0; j < 16; j++) s[j] = T.inv[s[j]];
    addRound(0);
    return s;
  }

  _aesCbcDecrypt(cipher, key, iv) {
    var sched = this._expandKey(key);
    var out = [];
    var prev = iv.slice();
    for (var off = 0; off + 16 <= cipher.length; off += 16) {
      var block = cipher.slice(off, off + 16);
      var plain = this._decryptBlock(block, sched);
      for (var i = 0; i < 16; i++) out.push(plain[i] ^ prev[i]);
      prev = block;
    }
    var pad = out[out.length - 1];
    if (pad >= 1 && pad <= 16 && out.length >= pad) {
      var ok = true;
      for (var k = out.length - pad; k < out.length; k++) if (out[k] !== pad) ok = false;
      if (ok) out = out.slice(0, out.length - pad);
    }
    return out;
  }

  _b64urlEncode(bytes) {
    var t = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    var out = "", i = 0, n = bytes.length;
    while (i < n) {
      var a = bytes[i++];
      out += t[a >> 2];
      if (i === n) { out += t[(a & 3) << 4]; break; }
      var b = bytes[i++];
      out += t[((a & 3) << 4) | (b >> 4)];
      if (i === n) { out += t[(b & 15) << 2]; break; }
      var c = bytes[i++];
      out += t[((b & 15) << 2) | (c >> 6)];
      out += t[c & 63];
    }
    return out;
  }

  _b64urlDecodeBytes(str) {
    return this._bytesOf(this._b64dec(String(str).replace(/-/g, "+").replace(/_/g, "/")));
  }

  _decodeEncSources(enc) {
    try {
      var key = this._bytesOf(MEGAPLAY_ENC_KEY);
      while (key.length < 32) key.push(0);
      var iv = this._bytesOf(MEGAPLAY_ENC_IV);
      while (iv.length < 16) iv.push(0);
      var plain = this._aesCbcDecrypt(this._b64urlDecodeBytes(enc), key.slice(0, 32), iv.slice(0, 16));
      var text = "";
      for (var i = 0; i < plain.length; i++) text += String.fromCharCode(plain[i]);
      var data = JSON.parse(text);
      if (typeof data === "string") return data;
      if (data && data.file) return data.file;
      if (Array.isArray(data) && data.length) return data[0].file || data[0].url || "";
      if (data && data.sources) {
        if (typeof data.sources === "string") return data.sources;
        if (data.sources.file) return data.sources.file;
        if (Array.isArray(data.sources) && data.sources.length) return data.sources[0].file || "";
      }
    } catch (e) {}
    return "";
  }

  _signCdnUrl(url) {
    if (!url || /[?&]token=/.test(url)) return url;
    var m = String(url).match(/\/([a-f0-9]{32})\/([a-f0-9]{32})\//i);
    if (!m) return url;
    var path = m[1].toLowerCase() + "/" + m[2].toLowerCase();
    var msg = (Math.floor(Date.now() / 1000) + MEGAPLAY_TOKEN_TTL) + "|" + path;
    var token = this._b64urlEncode(this._bytesOf(msg)) + "." +
                this._b64urlEncode(this._hmacSha256(MEGAPLAY_CDN_SECRET, msg));
    return url + (url.indexOf("?") >= 0 ? "&" : "?") + "token=" + token;
  }

  proxyBase() {
    var on = false;
    try { on = new SharedPreferences().get("anikoto_pref_proxy_enabled"); } catch (e) {}
    if (on !== true) return "";
    var raw = "";
    try { raw = String(new SharedPreferences().get("anikoto_pref_proxy_url") || "").trim(); } catch (e) {}
    if (!raw) raw = DEFAULT_PROXY;
    if (!/^https?:\/\/[^/\s]+/.test(raw)) return "";
    return raw.replace(/\/+$/, "");
  }

  _applyDownloadAlias(streams) {
    var good = function (st) {
      var ref = st.headers && st.headers.Referer ? String(st.headers.Referer) : "";
      return /vidplay/i.test(String(st.quality || "")) || ref.indexOf("vidtube") >= 0;
    };
    var any = false;
    for (var i = 0; i < streams.length; i++) if (good(streams[i])) { any = true; break; }
    for (var j = 0; j < streams.length; j++) {
      var u = streams[j].originalUrl;
      if (!u || (any && !good(streams[j]))) continue;
      if (/\.(m3u8|m3u)$/i.test(u)) continue;
      streams[j].originalUrl = u + (u.indexOf("?") >= 0 ? "&" : "?") + "x=.m3u8";
    }
    return streams;
  }

  _emitStreams(streams, playlists, m3u8, audioLabel, hdrs, subtitles, proxyReferer) {
    var proxy = playlists.wrapped ? this.proxyBase() : "";
    for (var p = 0; proxy && p < playlists.length; p++) {
      var pl = playlists[p];
      var proxyUrl = proxy + "/m3u8?url=" + encodeURIComponent(pl.url) +
                     "&referer=" + encodeURIComponent(proxyReferer);
      streams.push({
        url: proxyUrl,
        originalUrl: proxyUrl,
        quality: (pl.label ? pl.label + " - " : "") + audioLabel + " ⟨고정됨⟩",
        headers: { "User-Agent": this.ua },
        subtitles: subtitles,
      });
    }
    for (var v = 0; v < playlists.length; v++) {
      streams.push({
        url: playlists[v].url,
        originalUrl: playlists[v].originalUrl || m3u8,
        quality: (playlists[v].label ? playlists[v].label + " - " : "") + audioLabel,
        headers: hdrs,
        subtitles: subtitles,
      });
    }
  }

  _markWrapped(list) {
    list.wrapped = true;
    return list;
  }

  _isWrappedCdnUrl(url) {
    var hosts = ["nekostream.site", "norami.top", "kotocdn.site", "ibyteimg.com", "byteimg.com", "ipstatp.com"];
    for (var i = 0; i < hosts.length; i++) {
      if ((url || "").indexOf(hosts[i]) >= 0) return true;
    }
    return false;
  }

  _vttTsToSrt(ts) {
    var dotIdx = ts.lastIndexOf(".");
    var ms = ts.substring(dotIdx + 1);
    var parts = ts.substring(0, dotIdx).split(":");
    while (parts.length < 3) parts.unshift("00");
    return parts.join(":") + "," + ms;
  }

  _vttToSrt(vtt) {
    var lines = vtt.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    var srt = "", cueNum = 1, i = 0;
    while (i < lines.length && lines[i].trim() !== "") i++;
    while (i < lines.length) {
      while (i < lines.length && lines[i].trim() === "") i++;
      if (i >= lines.length) break;
      var line = lines[i];
      if (/^(NOTE|STYLE|REGION)\b/.test(line)) {
        while (i < lines.length && lines[i].trim() !== "") i++;
        continue;
      }
      if (line.indexOf("-->") < 0) { i++; if (i >= lines.length) break; line = lines[i]; }
      if (line.indexOf("-->") < 0) { i++; continue; }
      var m = line.match(/([\d:]+\.\d{3})\s*-->\s*([\d:]+\.\d{3})/);
      if (!m) { i++; continue; }
      var start = this._vttTsToSrt(m[1]), end = this._vttTsToSrt(m[2]);
      i++;
      var textLines = [];
      while (i < lines.length && lines[i].trim() !== "") {
        textLines.push(lines[i].replace(/<[\d:]+\.\d{3}>/g, ""));
        i++;
      }
      if (textLines.length > 0) {
        srt += cueNum + "\n" + start + " --> " + end + "\n" + textLines.join("\n") + "\n\n";
        cueNum++;
      }
    }
    return srt || vtt;
  }

  async _inlineSubtitles(tracks, referer) {
    if (!Array.isArray(tracks)) return [];
    var subtitles = [];
    for (var t = 0; t < tracks.length; t++) {
      var track = tracks[t];
      if (!track || !track.file || track.kind === "thumbnails") continue;
      try {
        var res = await this.client.get(track.file, { "User-Agent": this.ua, "Referer": referer });
        var body = (res.body || "").replace(/^\s+/, "");
        if (body.indexOf("WEBVTT") !== 0) continue;
        subtitles.push({ file: this._vttToSrt(body), label: track.label || "알 수 없음" });
      } catch (e) {}
    }
    return subtitles;
  }

  async _trackSubtitles(tracks, referer) {
    if (this._trackSubs && this._trackSubs.length) return this._trackSubs;
    var subtitles = await this._inlineSubtitles(tracks, referer);
    if (subtitles.length) this._trackSubs = subtitles;
    return subtitles;
  }

  async _resolveStreams(linkId, audioLabel, isExtra) {
    var embedUrl = "";
    try {
      var serverRes = await this.client.get(
        this.source.baseUrl + "/ajax/server?get=" + encodeURIComponent(linkId),
        { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/", "X-Requested-With": "XMLHttpRequest", "Accept": "application/json, text/javascript, */*; q=0.01" }
      );
      var serverData;
      try { serverData = JSON.parse(serverRes.body); } catch (e) { return []; }
      if (!serverData || !serverData.result) return [];
      if (typeof serverData.result === "string") embedUrl = serverData.result;
      else if (serverData.result.url) embedUrl = serverData.result.url;
      else if (serverData.result.link) embedUrl = serverData.result.link;
    } catch (e) { return []; }
    if (!embedUrl) return [];

    var gsM = embedUrl.match(/\/stream\/s-\d+\/(\d+)\/(sub|dub)/);
    if (gsM) {
      return await this._extractGetSourcesStreams(embedUrl, gsM[1], audioLabel, isExtra);
    }
    if (embedUrl.indexOf("vidtube.site/stream/") >= 0) {
      return await this._extractVidtubeStreams(embedUrl, audioLabel, isExtra);
    }
    if (embedUrl.includes(".m3u8") || embedUrl.includes(".mp4")) {
      return [{ url: embedUrl, originalUrl: embedUrl, quality: audioLabel, headers: { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/" }, subtitles: [] }];
    }
    var hi = embedUrl.indexOf("#");
    if (hi >= 0) {
      var dec = this._b64dec(embedUrl.substring(hi + 1));
      if (dec && (dec.includes(".m3u8") || dec.includes(".mp4"))) {
        var om = embedUrl.match(/^(https?:\/\/[^/]+)/);
        return [{ url: dec, originalUrl: dec, quality: audioLabel, headers: { "User-Agent": this.ua, "Referer": om ? om[1] + "/" : this.source.baseUrl + "/" }, subtitles: [] }];
      }
    }
    return [];
  }

  async _extractGetSourcesStreams(embedUrl, streamId, audioLabel, isExtra) {
    var streams = [];
    try {
      var hostM = embedUrl.match(/^(https?:\/\/[^/]+)/);
      if (!hostM) return streams;
      var apiHost = hostM[1];

      var getSrcId = streamId;
      try {
        var pageRes = await this.client.get(embedUrl, { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/" });
        var pageBody = pageRes.body || "";
        var pageIdM = pageBody.match(/data-id="(\d+)"/) || pageBody.match(/<title>File (\d+)/i);
        if (pageIdM) getSrcId = pageIdM[1];
      } catch (e) {}

      var srcRes = await this.client.get(
        apiHost + "/stream/getSources?id=" + getSrcId,
        { "User-Agent": this.ua, "Referer": apiHost + "/", "X-Requested-With": "XMLHttpRequest", "Accept": "application/json" }
      );
      var srcData;
      try { srcData = JSON.parse(srcRes.body); } catch (e) { return streams; }
      var m3u8 = "";
      if (srcData.sources) {
        if (typeof srcData.sources === "string") m3u8 = srcData.sources;
        else if (srcData.sources.file) m3u8 = srcData.sources.file;
        else if (Array.isArray(srcData.sources) && srcData.sources.length) m3u8 = srcData.sources[0].file || srcData.sources[0].url || "";
      }
      if (!m3u8 && srcData.enc) m3u8 = this._decodeEncSources(srcData.enc);
      if (!m3u8) return streams;
      if (this._alreadyResolved(m3u8)) return streams;
      m3u8 = this._signCdnUrl(m3u8);
      var hdrs = { "User-Agent": this.ua, "Referer": apiHost + "/" };
      var subtitles = await this._trackSubtitles(srcData.tracks, apiHost + "/");
      var variants = await this._resolveHlsVariants(m3u8, hdrs, isExtra);
      if (variants === null) return streams;
      var playlists = variants;
      if (!playlists.length) {
        playlists = [{ url: m3u8, label: "" }];
        playlists.wrapped = variants.wrapped;
      }
      this._emitStreams(streams, playlists, m3u8, audioLabel, hdrs, subtitles, apiHost + "/");
    } catch (e) {}
    return streams;
  }

  async _extractVidtubeStreams(embedUrl, audioLabel, isExtra) {
    var streams = [];
    try {
      var res = await this.client.get(embedUrl, { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/" });
      var html = res.body || "";
      var idM = html.match(/getSourcesNew\?id=(\d+)/) || html.match(/<title>File (\d+)/i);
      if (!idM) return streams;
      var fileId = idM[1];
      var typeM = embedUrl.match(/\/(sub|dub)(?:[?#]|$)/);
      var type = typeM ? typeM[1] : "sub";

      var srcRes = await this.client.get(
        "https://vidtube.site/stream/getSourcesNew?id=" + fileId + "&type=" + type,
        { "User-Agent": this.ua, "Referer": "https://vidtube.site/", "X-Requested-With": "XMLHttpRequest", "Accept": "application/json, text/javascript, */*; q=0.01" }
      );
      var srcData;
      try { srcData = JSON.parse(srcRes.body); } catch (e) { return streams; }

      var m3u8 = "";
      if (srcData.sources) {
        if (typeof srcData.sources === "string") m3u8 = srcData.sources;
        else if (srcData.sources.file) m3u8 = srcData.sources.file;
        else if (Array.isArray(srcData.sources) && srcData.sources.length) m3u8 = srcData.sources[0].file || srcData.sources[0].url || "";
      }
      if (!m3u8 && srcData.enc) m3u8 = this._decodeEncSources(srcData.enc);
      if (!m3u8) return streams;
      if (this._alreadyResolved(m3u8)) return streams;
      m3u8 = this._signCdnUrl(m3u8);
      var subtitles = await this._trackSubtitles(srcData.tracks, "https://vidtube.site/");
      var hdrs = { "User-Agent": this.ua, "Referer": "https://vidtube.site/" };
      var variants = await this._resolveHlsVariants(m3u8, hdrs, isExtra);
      if (variants === null) return streams;
      var playlists = variants;
      if (!playlists.length) {
        playlists = [{ url: m3u8, label: "" }];
        playlists.wrapped = variants.wrapped;
      }
      this._emitStreams(streams, playlists, m3u8, audioLabel, hdrs, subtitles, "https://vidtube.site/");
    } catch (e) {}
    return streams;
  }

  get AD_SEGMENT_HOSTS() {
    return ["ibyteimg.com", "byteimg.com", "doubleclick.net", "googlesyndication.com"];
  }

  _isAdHost(domain) {
    var adHosts = this.AD_SEGMENT_HOSTS;
    for (var i = 0; i < adHosts.length; i++) if (domain === adHosts[i]) return true;
    return false;
  }

  _rootDomain(host) {
    var parts = (host || "").toLowerCase().split(".");
    return parts.length >= 2 ? parts.slice(-2).join(".") : (host || "").toLowerCase();
  }

  _playlistIsPoisoned(body, playlistUrl) {
    var hostM = (playlistUrl || "").match(/^https?:\/\/([^/]+)/);
    if (!hostM) return false;
    var ownRoot = this._rootDomain(hostM[1]);
    var lines = String(body).split("\n");
    var segs = [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line.indexOf("#EXTINF:") !== 0) continue;
      var dur = parseFloat(line.slice(8)) || 0;
      var uri = "";
      for (var j = i + 1; j < lines.length; j++) {
        var cand = lines[j].trim();
        if (!cand || cand.charAt(0) === "#") continue;
        uri = cand;
        break;
      }
      if (!uri) continue;
      var dom = ownRoot;
      if (uri.indexOf("http") === 0) {
        var segHostM = uri.match(/^https?:\/\/([^/]+)/);
        if (segHostM) dom = this._rootDomain(segHostM[1]);
      }
      segs.push({ dur: dur, dom: dom });
    }
    if (segs.length === 0) return false;

    var byDom = {};
    for (var k = 0; k < segs.length; k++) {
      if (!byDom[segs[k].dom]) byDom[segs[k].dom] = 0;
      byDom[segs[k].dom] += segs[k].dur;
    }
    var contentDom = null;
    if (byDom[ownRoot]) {
      contentDom = ownRoot;
    } else if (!this._isAdHost(segs[0].dom)) {
      contentDom = segs[0].dom;
    } else {
      var best = -1;
      for (var d in byDom) {
        if (!this._isAdHost(d) && byDom[d] > best) { best = byDom[d]; contentDom = d; }
      }
    }
    if (contentDom === null) return true;

    var realSec = 0, foreignSec = 0;
    for (var k2 = 0; k2 < segs.length; k2++) {
      var foreign = segs[k2].dom !== contentDom || this._isAdHost(segs[k2].dom);
      if (foreign) foreignSec += segs[k2].dur; else realSec += segs[k2].dur;
    }

    var total = realSec + foreignSec;
    if (total <= 0) return false;
    if (realSec >= 300) return false;
    return (foreignSec / total) > 0.5;
  }

  _playlistNeedsFix(body, url, checkPoison) {
    return !!(checkPoison && this._playlistIsPoisoned(body, url));
  }

  async _preparePlaylists(variants, headers, isExtra) {
    var out = [];
    var anyFix = false;
    for (var i = 0; i < variants.length; i++) {
      var body = "";
      try { body = (await this.client.get(variants[i].url, headers)).body || ""; } catch (e) {}
      if (body.indexOf("#EXTM3U") < 0) { out.push(variants[i]); continue; }
      if (this._playlistNeedsFix(body, variants[i].url, i === 0 && !isExtra)) anyFix = true;
      out.push(variants[i]);
    }
    if (anyFix) this._markWrapped(out);
    return out;
  }

  async _resolveHlsVariants(masterUrl, headers, isExtra) {
    var isNeko = this._isWrappedCdnUrl(masterUrl);
    try {
      var res = await this.client.get(masterUrl, headers);
      var body = res.body || "";
      if (body.indexOf("#EXTM3U") < 0) return null;
      if (body.indexOf("#EXT-X-STREAM-INF") < 0) {
        if (isNeko) {
          return this._markWrapped([{ url: masterUrl, label: "자동" }]);
        }
        return this._playlistNeedsFix(body, masterUrl, !isExtra) ? this._markWrapped([]) : [];
      }
      var lastSlash = masterUrl.lastIndexOf("/");
      var baseDir = lastSlash > 0 ? masterUrl.substring(0, lastSlash + 1) : masterUrl;
      var lines = body.split("\n");
      var variants = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (line.indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
        var resM = line.match(/RESOLUTION=\d+x(\d+)/);
        var bwM  = line.match(/BANDWIDTH=(\d+)/);
        var label = resM ? resM[1] + "p" : (bwM ? Math.round(parseInt(bwM[1]) / 1000) + "kbps" : "자동");
        for (var j = i + 1; j < lines.length; j++) {
          var u = lines[j].trim();
          if (!u || u.charAt(0) === "#") continue;
          variants.push({ url: u.indexOf("http") === 0 ? u : baseDir + u, label: label });
          break;
        }
      }
      variants.sort(function(a, b) { return (parseInt(b.label) || 0) - (parseInt(a.label) || 0); });

      if (isNeko) {
        return this._markWrapped(variants);
      }

      return await this._preparePlaylists(variants, headers, isExtra);
    } catch (e) {}
    return null;
  }

  async _fetchEpMeta(slug, epNum) {
    try {
      var res = await this.client.get(this.source.baseUrl + "/watch/" + slug, this.headers);
      var html = res.body || "";
      var doc = new Document(html);
      var animeId = "";
      var watchMain = doc.selectFirst("#watch-main");
      if (watchMain) animeId = watchMain.attr("data-id") || "";
      if (!animeId) {
        var m = html.match(/data-id="(\d+)"/);
        if (m) animeId = m[1];
      }
      if (!animeId) return null;

      var epRes = await this.client.get(
        this.source.baseUrl + "/ajax/episode/list/" + animeId + "?vrf=",
        { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/watch/" + slug + "/", "X-Requested-With": "XMLHttpRequest", "Accept": "application/json, text/javascript, */*; q=0.01" }
      );
      var epData;
      try { epData = JSON.parse(epRes.body); } catch (e) { return null; }
      if (!epData || !epData.result) return null;

      var epDoc = new Document(epData.result);
      var epEls = epDoc.select("a[data-num]");
      for (var i = 0; i < epEls.length; i++) {
        if (epEls[i].attr("data-num") === epNum) {
          return {
            malId: epEls[i].attr("data-mal") || "",
            timestamp: epEls[i].attr("data-timestamp") || "",
            ids: epEls[i].attr("data-ids") || "",
          };
        }
      }
    } catch (e) {}
    return null;
  }

  get ENOUGH_HOSTS() { return 2; }
  get ENOUGH_RESOLUTIONS() { return 2; }
  get MAX_RESOLVED_PER_TYPE() { return 3; }
  get MAX_SERVERS_PER_TYPE() { return 6; }
  get EXTRA_WALK_BUDGET_MS() { return 4000; }

  _alreadyResolved(m3u8) {
    if (!this._seenSources) return false;
    if (this._seenSources[m3u8]) return true;
    this._seenSources[m3u8] = true;
    return false;
  }

  _streamHeight(stream) {
    var m = String(stream && stream.quality || "").match(/^(\d+)p/);
    return m ? parseInt(m[1]) : 0;
  }

  _mergeStreams(existing, incoming) {
    var seen = {};
    for (var i = 0; i < existing.length; i++) seen[existing[i].url] = true;
    for (var j = 0; j < incoming.length; j++) {
      if (seen[incoming[j].url]) continue;
      seen[incoming[j].url] = true;
      existing.push(incoming[j]);
    }
    return existing;
  }

  _distinctHosts(streams) {
    var seen = {}, n = 0;
    for (var i = 0; i < streams.length; i++) {
      var m = String(streams[i].url || "").match(/^https?:\/\/([^/]+)/);
      var host = m ? m[1] : "";
      if (seen[host]) continue;
      seen[host] = true;
      n++;
    }
    return n;
  }

  _ladderIsComplete(streams, enabled) {
    var wantHosts = (enabled && enabled.length > 1) ? this.ENOUGH_HOSTS : 1;
    return this._distinctHosts(streams) >= wantHosts &&
           this._distinctResolutions(streams) >= this.ENOUGH_RESOLUTIONS;
  }

  _distinctResolutions(streams) {
    var seen = {}, n = 0;
    for (var i = 0; i < streams.length; i++) {
      var h = this._streamHeight(streams[i]);
      if (seen[h]) continue;
      seen[h] = true;
      n++;
    }
    return n;
  }

  _serverName(stream) {
    var q = String(stream && stream.quality || "");
    var body = q.indexOf(" - ") >= 0 ? q.slice(q.indexOf(" - ") + 3) : q;
    var b = body.indexOf(" [");
    return (b >= 0 ? body.slice(0, b) : body).trim().toLowerCase();
  }

  _applyPlaybackPrefs(streams, serverPref, qualityPref) {
    var wantH  = parseInt(qualityPref) || 0;
    var wantSv = (serverPref && serverPref !== "auto") ? serverPref : "";
    if ((!wantH && !wantSv) || streams.length < 2) return streams;
    var both = [], svOnly = [], qOnly = [], rest = [];
    for (var i = 0; i < streams.length; i++) {
      var svOk = wantSv ? this._serverName(streams[i]).indexOf(wantSv) === 0 : false;
      var qOk  = wantH ? this._streamHeight(streams[i]) === wantH : false;
      if (svOk && qOk)      both.push(streams[i]);
      else if (svOk)        svOnly.push(streams[i]);
      else if (qOk)         qOnly.push(streams[i]);
      else                  rest.push(streams[i]);
    }
    return both.concat(svOnly, qOnly, rest);
  }

  get KNOWN_SERVERS() { return ["vidplay", "hd", "vidstream", "vidcloud"]; }

  _serverGroup(name) {
    var n = String(name || "").trim().toLowerCase();
    var known = this.KNOWN_SERVERS;
    for (var i = 0; i < known.length; i++) if (n.indexOf(known[i]) === 0) return known[i];
    return "";
  }

  _enabledServers() {
    var enabled;
    try { enabled = new SharedPreferences().get("anikoto_pref_servers"); } catch (e) {}
    if (!enabled || !enabled.length) enabled = ["vidplay"];
    var picked = [];
    var known = this.KNOWN_SERVERS;
    for (var i = 0; i < known.length; i++) {
      if (enabled.indexOf(known[i]) >= 0) picked.push(known[i]);
    }
    return picked.length ? picked : ["vidplay"];
  }

  _tierServers(serverEls, enabled) {
    var chosen = [], rest = [], seenSvIds = {};
    for (var i = 0; i < serverEls.length; i++) {
      var el = serverEls[i];
      var svId = el.attr("data-sv-id") || ("srv_" + i);
      if (seenSvIds[svId]) continue;
      seenSvIds[svId] = true;
      var linkId = el.attr("data-link-id") || "";
      if (!linkId) continue;
      var name = (el.text || "").trim().slice(0, 20) || "서버" + (i + 1);
      var entry = { linkId: linkId, name: name, group: this._serverGroup(name) };
      if (entry.group && enabled.indexOf(entry.group) >= 0) chosen.push(entry);
      else rest.push(entry);
    }
    chosen.sort(function (a, b) {
      return enabled.indexOf(a.group) - enabled.indexOf(b.group);
    });
    return [chosen, rest];
  }

  async _walkServers(entries, audioLabel, collected, enabled) {
    var resolvedCount = 0, walked = 0;
    var walkStart = Date.now();
    for (var i = 0; i < entries.length; i++) {
      var before = collected.length;
      var label = entries[i].name + (audioLabel ? " [" + audioLabel + "]" : "");
      var resolved = await this._resolveStreams(entries[i].linkId, label, before > 0);
      collected = this._mergeStreams(collected, resolved);
      walked++;
      if (collected.length > before) resolvedCount++;
      if (collected.length === 0) continue;
      if (this._ladderIsComplete(collected, enabled)) break;
      if (resolvedCount >= this.MAX_RESOLVED_PER_TYPE) break;
      if (walked >= this.MAX_SERVERS_PER_TYPE) break;
      if (Date.now() - walkStart > this.EXTRA_WALK_BUDGET_MS) break;
    }
    return collected;
  }

  async _fetchServerListStreams(ids, resolveTypes) {
    var empty = { sub: [], dub: [] };
    if (!ids) return empty;
    var wantSub = !resolveTypes || resolveTypes.sub !== false;
    var wantDub = !resolveTypes || resolveTypes.dub !== false;
    var enabled = this._enabledServers();
    try {
      var res = await this.client.get(
        this.source.baseUrl + "/ajax/server/list?servers=" + ids,
        { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/", "X-Requested-With": "XMLHttpRequest", "Accept": "application/json, text/javascript, */*; q=0.01" }
      );
      var html = res.body || "";
      try { var parsed = JSON.parse(html); if (parsed && typeof parsed.result === "string") html = parsed.result; } catch (e) {}

      var doc = new Document(html);
      var subStreams = [], dubStreams = [];

      var typeEls = doc.select(".type[data-type]");
      if (typeEls.length > 0) {
        for (var t = 0; t < typeEls.length; t++) {
          var typeEl = typeEls[t];
          var dataType = typeEl.attr("data-type") || "";
          var isDub = dataType === "dub";
          if (!isDub && (!wantSub || subStreams.length > 0)) continue;
          if (isDub && (!wantDub || dubStreams.length > 0)) continue;
          var audioLabel = isDub ? "더빙" : "자막";
          var tiers = this._tierServers(typeEl.select("li[data-link-id]"), enabled);
          var collected = [];
          this._seenSources = {};
          this._trackSubs = null;
          collected = await this._walkServers(tiers[0], audioLabel, collected, enabled);
          if (collected.length === 0) {
            collected = await this._walkServers(tiers[1], audioLabel, collected, enabled);
          }
          if (isDub) dubStreams = dubStreams.concat(collected);
          else       subStreams = subStreams.concat(collected);
        }
        return { sub: subStreams, dub: dubStreams };
      }

      var flatTiers = this._tierServers(doc.select("li[data-link-id]"), enabled);
      this._seenSources = {};
      this._trackSubs = null;
      subStreams = await this._walkServers(flatTiers[0], "", subStreams, enabled);
      if (subStreams.length === 0) {
        subStreams = await this._walkServers(flatTiers[1], "", subStreams, enabled);
      }
      return { sub: subStreams, dub: [] };
    } catch (e) {}
    return empty;
  }

  async getVideoListBase(url) {
    var parts = url.split("||");
    var slug = parts[0] || "";
    var epNum = parts[1] || "1";
    var malId = parts[2] || "";
    var timestamp = parts[3] || "";
    var ids = parts[4] || "";

    if (!malId || !timestamp) {
      var meta = await this._fetchEpMeta(slug, epNum);
      if (meta) {
        malId = meta.malId || malId;
        timestamp = meta.timestamp || timestamp;
        ids = meta.ids || ids;
      }
      if (!malId || !timestamp) return [];
    }

    var serverPref = "megaplay";
    try { serverPref = new SharedPreferences().get("anikoto_pref_server") || "megaplay"; } catch (e) {}
    var audioPref = "sub_dub";
    try { audioPref = new SharedPreferences().get("anikoto_pref_audio") || "sub_dub"; } catch (e) {}
    var qualityPref = "auto";
    try { qualityPref = new SharedPreferences().get("anikoto_pref_quality") || "auto"; } catch (e) {}
    var serverOrder = this._enabledServers()[0];

    this._seenSources = {};
    var subStreams = [], dubStreams = [];

    if (serverPref !== "mapper") {
      var m2 = await this._fetchEpMeta(slug, epNum);
      if (m2 && m2.ids) ids = m2.ids;
      if (!ids) return [];
      var resolveTypes = { sub: audioPref !== "dub", dub: audioPref !== "sub" };
      var listResult = await this._fetchServerListStreams(ids, resolveTypes);
      subStreams = subStreams.concat(listResult.sub);
      dubStreams = dubStreams.concat(listResult.dub);
    }

    if (serverPref === "mapper") {
      var mapRes;
      try {
        mapRes = await this.client.get(
          "https://mapper.nekostream.site/api/mal/" + malId + "/" + epNum + "/" + timestamp,
          { "User-Agent": this.ua, "Referer": this.source.baseUrl + "/", "Accept": "application/json" }
        );
      } catch (e) {}
      if (mapRes) {
        var mapData;
        try { mapData = JSON.parse(mapRes.body); } catch (e) {}
        if (mapData) {
          var kiwi = mapData["Kiwi-Stream-"] || {};
          var subLinkId = kiwi.sub && kiwi.sub.url ? kiwi.sub.url : "";
          var dubLinkId = kiwi.dub && kiwi.dub.url ? kiwi.dub.url : "";
          if (subLinkId) { this._seenSources = {}; this._trackSubs = null; var ks = await this._resolveStreams(subLinkId, "자막 [Kiwi-Stream]"); subStreams = subStreams.concat(ks); }
          if (dubLinkId) { this._seenSources = {}; this._trackSubs = null; var kd = await this._resolveStreams(dubLinkId, "더빙 [Kiwi-Stream]"); dubStreams = dubStreams.concat(kd); }
        }
      }
    }

    subStreams = this._applyPlaybackPrefs(subStreams, serverOrder, qualityPref);
    dubStreams = this._applyPlaybackPrefs(dubStreams, serverOrder, qualityPref);

    var ordered;
    if (audioPref === "dub_sub") ordered = dubStreams.concat(subStreams);
    else if (audioPref === "sub") ordered = subStreams;
    else if (audioPref === "dub") ordered = dubStreams;
    else ordered = subStreams.concat(dubStreams);
    return this._applyDownloadAlias(ordered);
  }

  // MAL ID -> AniList ID (애니시아·Jimaku 검색 키에 필요)
  async anilistIdFromMal(malId) {
    const id = Number(malId);
    if (!id) return 0;
    if (_malToAnilist[id]) return _malToAnilist[id];
    try {
      const res = await this.client.post(ANILIST_API,
        { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": this.ua },
        { query: "query($id:Int){Media(idMal:$id,type:ANIME){id}}", variables: { id: id } });
      if (!res || res.statusCode < 200 || res.statusCode >= 300) return 0;
      const found = Number(JSON.parse(res.body).data.Media.id) || 0;
      if (found) _malToAnilist[id] = found;
      return found;
    } catch (e) { return 0; }
  }

  // 다음 화의 자막 (스트림을 해석해야 자막 내용을 얻을 수 있다)
  async getSubtitleSources(slug, num) {
    const meta = await this._fetchEpMeta(slug, String(num));
    if (!meta || !meta.ids) return [];
    const list = await this._fetchServerListStreams(meta.ids, { sub: true, dub: false });
    return list.sub;
  }

  // 영상 목록에 한국어 자막을 붙인다. 우선순위: 애니시아 > 사이트 한국어 > Gemini 번역(Jimaku 일본어 또는 영어)
  async getVideoList(url) {
    const parts = String(url).split("||");
    const slug = parts[0] || "", epNum = parts[1] || "1";
    const mode = this.anissiaMode();
    const t0 = Date.now();
    // AniList ID 확인과 애니시아 검색은 스트림 추출과 동시에 진행한다.
    const keyTask = (async () => {
      let malId = parts[2] || "";
      if (!malId) { const meta = await this._fetchEpMeta(slug, epNum); malId = meta ? meta.malId : ""; }
      const id = await this.anilistIdFromMal(malId);
      return id ? id + "|" + epNum : "";
    })().catch(function () { return ""; });
    const anTask = mode === "off" ? null : keyTask.then((k) => (k ? this.getAnissiaResult(k) : null)).catch(function () { return null; });
    const streams = await this.getVideoListBase(url);
    if (!streams || streams.length === 0) return streams;
    let akey = "";
    try { akey = await _withTimeout(keyTask, 5000); } catch (e) { akey = ""; }
    this._tcKey = akey;
    // Jimaku 후보를 미리 찾아 둔다
    try { if (this.geminiEnabled() && this.getGeminiApiKey() && streams.some((st) => this.koreanSubtitles(st.subtitles || []).length === 0)) this.jimakuWarm(akey); } catch (e) { /* 무시 */ }

    // Mangayomi는 40초 안에 응답이 없으면 재생 실패로 처리하므로 남은 시간만큼만(최대 10초) 기다린다.
    let found = null;
    if (anTask) {
      const waitMs = Math.max(300, Math.min(10000, 28000 - (Date.now() - t0)));
      try { found = await Promise.race([anTask, _sleep(waitMs).then(function () { return null; })]); } catch (e) { found = null; }
    }
    const anissiaTrack = found && found.track ? found.track : null;
    const assTrack = found && found.assTrack ? found.assTrack : null;   // ASS 원본 트랙
    const debugTracks = mode === "on" && found && !anissiaTrack ? [this.anissiaDebugTrack(found.log)] : [];
    const apiKey = this.geminiEnabled() ? this.getGeminiApiKey() : "";
    // 앱 제한시간(약 40초) 안에 끝나도록, 지금까지 쓴 시간을 뺀 나머지를 번역 시간으로 사용
    const geminiBudget = Math.max(4000, Math.min(GEMINI_BUDGET_MS, 35000 - (Date.now() - t0)));

    const byUrl = {};
    const out = [];
    // Jimaku 확인은 한 번만 기다리고(서버가 여러 개여도 같은 회차), 번역 트랙은 모두 시작한 뒤 한꺼번에 기다린다.
    // 서버마다 차례로 기다리면 40초를 넘을 수 있다.
    let jimDone = false, jimVal = null;
    const pending = [];
    for (const st of streams) {
      const subs = st.subtitles || [];
      const ko = this.koreanSubtitles(subs);
      const rest = subs.filter((s) => ko.indexOf(s) < 0);

      // 1순위: 애니시아 한국어 (이 경우 Gemini 번역은 실행하지 않음)
      if (anissiaTrack) {
        out.push(Object.assign({}, st, { subtitles: this.orderSubs(assTrack ? [assTrack, anissiaTrack] : [anissiaTrack], ko, rest) }));
        continue;
      }
      // 2순위: Miruro 스트림이 제공하는 한국어 (Gemini 번역 불필요)
      if (ko.length > 0) {
        out.push(Object.assign({}, st, { subtitles: ko.concat(rest, debugTracks) }));
        continue;
      }
      // 3~4순위: 외국어 자막만 있으면 기존 Gemini 번역 트랙을 맨 앞에 추가
      const eng = apiKey ? this.pickEnglishSubtitle(subs) : null;
      let jim = null;
      if (apiKey) {
        if (!jimDone) {
          jimDone = true;
          try { jimVal = await _withTimeout(this.jimakuFor(akey, eng ? eng.file : ""), Math.max(2000, Math.min(12000, 30000 - (Date.now() - t0)))); } catch (e) { jimVal = null; }
        }
        jim = jimVal;
      }
      if (!eng && !jim) {
        out.push(debugTracks.length ? Object.assign({}, st, { subtitles: subs.concat(debugTracks) }) : st);
        continue;
      }
      const srcKey = jim ? jim.key : "en:" + _tcHash(eng.file);
      if (!byUrl[srcKey]) byUrl[srcKey] = this.buildKoreanTrack(srcKey, apiKey, Math.max(4000, Math.min(GEMINI_BUDGET_MS, 35000 - (Date.now() - t0))), jim, eng ? eng.file : "");
      pending.push({ idx: out.length, srcKey: srcKey, st: st, subs: subs });
      out.push(null);
    }
    for (const p of pending) {
      const track = await byUrl[p.srcKey];
      const st = p.st, subs = p.subs;
      out[p.idx] = Object.assign({}, st, { subtitles: this.orderSubs([track], subs, debugTracks) });
    }
    // 다음 회차의 애니시아 자막을 뒤에서 미리 찾아 캐시에 둔다 (Gemini 번역은 하지 않음)
    try { this.prefetchNextAnissia(akey, mode, slug); } catch (e) { /* 미리 찾기 실패는 무시 */ }
    return out.map((s) => Object.assign({}, s, { subtitles: (s.subtitles || []).map((t) => this.toSrtTrack(t)) }));
  }

  // 번역·애니시아 자막(WebVTT 내용)을 SRT 로 바꾼다. ASS 원본과 이미 SRT 인 자막은 그대로.
  toSrtTrack(t) {
    const f = String((t && t.file) || "");
    return f.indexOf("WEBVTT") === 0 ? Object.assign({}, t, { file: this._vttToSrt(f) }) : t;
  }

  // 다음 회차(현재 + 1)의 애니시아 검색만 미리 실행한다. 기다리지 않고, 오류는 모두 무시한다.
  // 현재 회차 검색이 진행 중이면 끝난 뒤에 시작한다.
  prefetchNextAnissia(akey, mode, slug) {
    const anOff = mode === "off";   // 한국어 자막 검색을 끈 경우에도 Gemini 미리 번역은 따로 동작
    const parts = String(akey || "").split("|");
    const ep = Number(parts[1]);
    if (!parts[0] || !isFinite(ep)) return;
    const nextKey = parts[0] + "|" + (ep + 1);
    const self = this;
    (async function () {
      if (!anOff) {
        try { await self.getAnissiaResult(akey); } catch (e) { /* 무시 */ }
        try { await _sleep(1500); } catch (e) { /* 무시 */ }
      }
      let nextRes = anOff ? { track: null } : null;
      if (!anOff) { try { nextRes = await self.getAnissiaResult(nextKey); } catch (e) { /* 무시 */ } }
      try { await self.prefetchNextGemini(nextKey, nextRes, slug); } catch (e) { /* 무시 */ }
    })().catch(function () { /* 무시 */ });
  }

  // 다음 회차의 영어 자막을 뒤에서 Gemini로 미리 번역한다 (기다리지 않음, 오류는 모두 무시).
  //  - 다음 화에서 애니시아/Kairan/Csora 한국어 자막을 찾았거나, 스트림에 한국어 자막이 있으면 하지 않는다.
  //  - 현재 화 번역이 아직 돌고 있으면 끝난 뒤에 시작하고, 429 쉬는 중이면 하지 않는다.
  //  - 번역은 기존 방식대로 뒤에서 이어지고, 저장(앱/서버)되어 다음 화를 열 때 바로 쓰인다.
  async prefetchNextGemini(nextKey, nextRes, slug) {
    if (!_prefBool(this, TC_PFX + "_gemini_prefetch", true) || !this.geminiEnabled()) return;
    if (!nextRes || nextRes.track) return;                      // 검색 실패(불확실)거나 한국어 자막이 있으면 번역하지 않음
    const apiKey = this.getGeminiApiKey();
    if (!apiKey) return;
    const parts = String(nextKey || "").split("|");
    const id = Number(parts[0]), num = Number(parts[1]);
    if (!id || !num) return;
    const done = (this._pfDone = this._pfDone || {});
    if (done[nextKey]) return;
    done[nextKey] = true;
    try {
      for (let i = 0; i < 150 && Object.keys(_subTransJobs).length; i++) await _sleep(2000);
      if (Date.now() < _geminiCoolUntil) { delete done[nextKey]; return; }
      const streams = await this.getSubtitleSources(slug, num);
      if (!streams.length) return;                              // 다음 화 없음
      let eng = null;
      for (const st of streams) {
        const subs = st.subtitles || [];
        if (this.koreanSubtitles(subs).length > 0) return;     // 스트림이 한국어를 제공함
        if (!eng) {
          eng = this.pickEnglishSubtitle(subs);
                  }
      }
      const jim = await this.jimakuFor(nextKey, eng ? eng.file : "");   // Jimaku 일본어 자막이 있으면 그것을 번역
      if (!eng && !jim) return;
      await this.translateSubtitleToVtt(jim ? jim.key : "en:" + _tcHash(eng.file), apiKey, 3000, this.tcLabel(nextKey), jim ? { original: jim.vtt, lang: "ja" } : { original: eng.file });
    } catch (e) {
      delete done[nextKey];
    }
  }

  // ── 한국어 자막 (애니시아 · Jimaku · Gemini · 자막 서버) ─────────────────────

  // 첫 번째 트랙을 기본 자막으로 지정하고 나머지의 기본 표시는 해제 (복사본 사용, 원본 불변)
  orderSubs(first, a, b) {
    const out = [];
    first.forEach((s, i) => out.push(Object.assign({}, s, { default: i === 0 })));
    (a || []).concat(b || []).forEach((s) => out.push(Object.assign({}, s, { default: false })));
    return out;
  }

  getGeminiApiKey() {
    try {
      return String(this.getPreference(GEMINI_PREF_KEY) || "").trim();
    } catch (e) {
      return "";
    }
  }

  anissiaMode() {
    return _prefBool(this, "anikoto_anissia_mode", true) ? "on" : "off";
  }

  async getAnissiaResult(url) {
    const empty = { track: null, log: [] };
    try {
      const parts = String(url || "").split("|");
      const anilistId = parts[0];
      const ep = Number(parts[1]);
      if (!anilistId || !isFinite(ep)) return empty;
      if (this.anissiaMode() === "off") return empty;
      const key = anilistId + "|" + ep;
      const hit = _anissiaCache[key];
      if (hit && Date.now() - hit.ts < (hit.result.track ? ANISSIA_OK_TTL : ANISSIA_MISS_TTL)) return hit.result;
      if (_anissiaPending[key]) return await _anissiaPending[key];

      const log = [];
      const task = (async () => {
        let out = { track: null, definitive: false };
        try {
          out = await _withTimeout(_anissiaRun(this, anilistId, ep, log), ANISSIA_BUDGET_MS);
        } catch (e) {
          log.push("애니시아 검색 중단: " + _errMsg(e));
        }
        const result = { track: out.track || null, assTrack: out.assTrack || null, log: log };
        if (result.track || out.definitive) _anissiaCache[key] = { ts: Date.now(), result: result };
        return result;
      })();
      _anissiaPending[key] = task;
      try { return await task; } finally { delete _anissiaPending[key]; }
    } catch (e) {
      return empty;
    }
  }

  anissiaDebugTrack(log) {
    const lines = (log || []).slice(-6).map((l) => String(l).replace(/[\r\n]+/g, " ").replace(/-->/g, "→").slice(0, 110));
    if (lines.length === 0) lines.push("검색 기록 없음");
    return {
      file: "WEBVTT\n\n00:00:01.000 --> 00:00:10.000\n[애니시아 진단] 자막을 찾지 못했습니다\n" + lines.join("\n") + "\n",
      label: "애니시아 진단",
    };
  }

  geminiEnabled() {
    return _prefBool(this, "anikoto_gemini_mode", true);
  }

  koreanSubtitles(subs) {
    return (subs || []).filter((s) => /korean|한국어|한글|hangul|^ko\b|\(ko\)/i.test(String(s.label || "")));
  }

  // Jimaku 일본어 자막 찾기: 결과를 저장해 두고 같은 요청은 합친다. 실패/없음이면 null (영어 자막으로 진행)
  jimakuFor(akey, engFile) {
    try {
      if (!_jimakuOn(this)) return Promise.resolve(null);
      const parts = String(akey || "").split("|");
      const id = Number(parts[0]), ep = Number(parts[1]);
      if (!id || !isFinite(ep)) return Promise.resolve(null);
      const key = id + "|" + ep + "|" + (engFile ? _tcHash(engFile) : "");
      const hit = _jimakuRes[key];
      if (hit && Date.now() - hit.at < (hit.ok ? 1800000 : 600000)) return hit.p;
      const entry = { at: Date.now(), p: null, ok: false };
      const hdr = null;
      entry.p = _jimakuResolveRun(this, id, ep, engFile, hdr).then(
        function (r) { entry.ok = !!r; return r; },
        function (e) { if (_jimakuRes[key] === entry) delete _jimakuRes[key]; return null; });
      _jimakuRes[key] = entry;
      const keys = Object.keys(_jimakuRes);
      if (keys.length > 8) delete _jimakuRes[keys[0]];
      return entry.p;
    } catch (e) { return Promise.resolve(null); }
  }
  jimakuWarm(akey) {
    try {
      if (!_jimakuOn(this)) return;
      const parts = String(akey || "").split("|");
      const id = Number(parts[0]), ep = Number(parts[1]);
      if (id && isFinite(ep)) _jimakuCandidates(this, id, ep).catch(function () { /* 무시 */ });
    } catch (e) { /* 무시 */ }
  }

  pickEnglishSubtitle(subs) {
    const eng = (subs || []).filter((s) => /^english\b/i.test(String(s.label || "")));
    if (eng.length === 0) return null;
    const full = eng.filter((s) => !/\bsigns?\b/i.test(s.label) && !/episode\s*name/i.test(s.label));
    return (full[0] || eng[0]);
  }

  tcLabel(key) {
    try {
      const p = String(key || this._tcKey || "").split("|");
      const inf = _anilistInfoCache[p[0]];
      const nm = inf && inf.title ? (inf.title.english || inf.title.romaji || inf.title.native || "") : "";
      return (nm || ("AniList #" + p[0])) + (p[1] ? " " + p[1] + "화" : "");
    } catch (e) { return ""; }
  }

  async buildKoreanTrack(subUrl, apiKey, budgetMs, jim, engText) {
    try {
      const vtt = await this.translateSubtitleToVtt(subUrl, apiKey, budgetMs, undefined, jim ? { original: jim.vtt, lang: "ja" } : { original: engText });
      return { file: vtt, label: "한국어 (Gemini 번역" + (jim ? " · Jimaku" : "") + (_srvHit[subUrl] ? " · 서버본" : "") + ")" };
    } catch (error) {
      const message = String(error && error.message ? error.message : error)
        .replace(/[\r\n]/g, " ")
        .slice(0, 250);
      return {
        file: "WEBVTT\n\n00:00:01.000 --> 00:00:08.000\n[Gemini 번역 오류]\n" + message + "\n",
        label: "한국어 번역 오류",
      };
    }
  }

  normalizeTiming(timing) {
    const m = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/.exec(String(timing || ""));
    if (!m) return String(timing || "");
    const f = (h, mi, sec, ms) =>
      String(h || 0).padStart(2, "0") + ":" + String(mi).padStart(2, "0") + ":" + sec + "." + String(ms).padEnd(3, "0");
    return f(m[1], m[2], m[3], m[4]) + " --> " + f(m[5], m[6], m[7], m[8]);
  }

  parseAss(source) {
    const lines = source.split("\n");
    let order = ["layer", "start", "end", "style", "name", "marginl", "marginr", "marginv", "effect", "text"];
    const fmt = lines.find((l) => /^\s*Format\s*:\s*Layer/i.test(l) || /^\s*Format\s*:\s*Marked/i.test(l));
    if (fmt) order = fmt.replace(/^\s*Format\s*:\s*/i, "").split(",").map((x) => x.trim().toLowerCase());
    const iStart = order.indexOf("start"), iEnd = order.indexOf("end"), iText = order.indexOf("text");
    if (iStart < 0 || iEnd < 0 || iText < 0) return [];
    const iStyle = order.indexOf("style"), iEffect = order.indexOf("effect");

    const toVtt = (t) => {
      const m = /(\d+):(\d{2}):(\d{2})[.,](\d{1,3})/.exec(String(t || ""));
      if (!m) return null;
      const frac = m[4].length === 3 ? m[4] : String(Number(m[4]) * 10).padStart(3, "0");
      return String(m[1]).padStart(2, "0") + ":" + m[2] + ":" + m[3] + "." + frac;
    };

    const cues = [];
    for (const line of lines) {
      const mm = /^\s*Dialogue\s*:\s*(.*)$/.exec(line);
      if (!mm) continue;
      const fields = mm[1].split(",");
      if (fields.length <= iText) continue;
      const start = toVtt(fields[iStart]), end = toVtt(fields[iEnd]);
      if (!start || !end) continue;
      let text = fields.slice(iText).join(",");
      if (/\\p[1-9]/.test(text)) continue; // 벡터 그리기 줄 제외
      // 간판·노래 가사·크레딧처럼 대사가 아닌 줄 제외 (스타일 이름/효과 필드로 판단)
      const style = iStyle >= 0 ? String(fields[iStyle] || "").trim() : "";
      const effect = iEffect >= 0 ? String(fields[iEffect] || "").trim() : "";
      if ((style && _SIGN_STYLE_RX.test(style)) || /^(?:banner|scroll)/i.test(effect)) continue;
      text = text
        .replace(/\{[^}]*\}/g, "")
        .replace(/\\N/g, "\n")
        .replace(/\\n/g, " ")
        .replace(/\\h/g, " ")
        .trim();
      if (!text) continue;
      cues.push({ timing: start + " --> " + end, text: text, _t: start });
    }
    cues.sort((a, b) => (a._t < b._t ? -1 : a._t > b._t ? 1 : 0));
    return cues.map((c) => ({ timing: c.timing, text: c.text }));
  }

  parseVtt(vtt) {
    const source = String(vtt || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    if (!source.includes("-->") && /^\s*Dialogue\s*:/m.test(source)) return this.parseAss(source);
    const cues = [];
    for (const block of source.split(/\n{2,}/)) {
      const lines = block.split("\n");
      const timeIndex = lines.findIndex((line) => line.includes("-->"));
      if (timeIndex < 0) continue;
      const content = lines.slice(timeIndex + 1).join("\n").replace(/<[^>]+>/g, "").trim();
      if (!content) continue;
      cues.push({ timing: this.normalizeTiming(lines[timeIndex].trim()), text: content });
    }
    return cues;
  }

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
    const raw = String(responseText || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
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
    const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent";
    const input = JSON.stringify(texts.map(function (t, i) { return { i: i, t: t }; }));
    const schema = {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { i: { type: "INTEGER" }, t: { type: "STRING" } }, required: ["i", "t"] },
    };
    const thinking = /^gemini-2\.5/.test(GEMINI_MODEL) ? { thinkingBudget: 0 } : { thinkingLevel: "low" };
    // 모델이 거부(HTTP 400)하면 더 단순한 설정으로 넘어가고, 받아 준 설정은 기억한다.
    const configs = [
      { responseMimeType: "application/json", responseSchema: schema, temperature: 0.3, thinkingConfig: thinking },
      { responseMimeType: "application/json", responseSchema: schema, temperature: 0.3 },
      { responseMimeType: "application/json", temperature: 0.3 },
    ];
    const headers = {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "x-goog-api-key": apiKey,
    };

    let lastError = new Error("Gemini 번역 실패");
    let cfg = Math.min(_geminiCfgOk, configs.length - 1);
    for (let attempt = 0; attempt < (attempts || 3); attempt++) {
      if (attempt > 0) await _sleep(1500 * attempt);
      try {
        // 주의: Mangayomi가 객체 body를 직접 JSON으로 인코딩하므로 문자열로 바꾸지 않는다.
        const body = {
          systemInstruction: { parts: [{ text: GEMINI_SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: input }] }],
          generationConfig: configs[cfg],
        };
        const response = await this.client.post(endpoint, headers, body);
        const status = response.statusCode;
        if (status < 200 || status >= 300) {
          let message = "";
          try {
            message = JSON.parse(response.body || "{}").error.message || "";
          } catch (e) {}
          const err = new Error(("Gemini API 오류 (HTTP " + status + ") " + message).trim());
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
            if (info.retryAfter > 25) {   // 오래 기다려야 하면 지금 재시도해도 소용없다
              err.stopNow = true;
              throw err;
            }
            lastError = err;
            if (info.retryAfter && attempt + 1 < (attempts || 3)) await _sleep((info.retryAfter + 1) * 1000);
            continue;
          }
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
        const cand = data && data.candidates && data.candidates[0];
        const parts = (cand && cand.content && cand.content.parts) || [];
        const resultText = parts.filter(function (p) { return !p.thought; }).map(function (p) { return String(p.text || ""); }).join("\n");
        if (!resultText) {
          const reason = (data && data.promptFeedback && data.promptFeedback.blockReason) ||
            (cand && cand.finishReason) || "응답 내용 없음";
          const ce = new Error("Gemini 번역 결과가 비어 있습니다: " + reason);
          ce.content = true;
          throw ce;
        }

        const translations = this.parseIndexedTranslations(resultText, texts.length);
        const got = translations.filter(function (x) { return !!x; }).length;
        // 빠진 줄이 있으면 자막이 비므로 재시도 (번역 거부 등으로 계속 실패하면 쪼개기가 처리)
        if (got !== texts.length) {
          lastError = new Error("번역 줄 수 불일치 (" + got + "/" + texts.length + ")");
          lastError.content = true;
          continue;
        }
        _geminiCfgOk = cfg;
        return translations;
      } catch (e) {
        if (e && (e.fatal || e.stopNow)) throw e;
        lastError = e;
      }
    }
    throw lastError;
  }

  async translateSubtitleToVtt(subtitleUrl, apiKey, budgetMs, nameOverride, opts) {
    const pre = opts && opts.original ? String(opts.original) : null;      // Jimaku 처럼 이미 받아 둔 원문 (다운로드 생략)
    const lang = opts && opts.lang === "ja" ? "ja" : "en";
    const srcRx = lang === "ja" ? _JA_RX : /[A-Za-z]/;
    let response = pre !== null ? { statusCode: 200, body: pre } : await this.client.get(subtitleUrl, this.headers);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new Error("영어 자막 다운로드 실패 (HTTP " + response.statusCode + ")");
    }

    const original = String(response.body || "").replace(/^\uFEFF/, "");
    if (!original.trim()) throw new Error("영어 자막 파일이 비어 있습니다.");

    const cues = this.parseVtt(original);
    if (!cues.length) {
      const head = original.slice(0, 90).replace(/\s+/g, " ");
      throw new Error("자막 구간을 찾지 못했습니다. 받은 내용: " + head);
    }

    // 같은 문장이 반복되는 자막(가라오케/타이포 효과 줄 등)은 한 번만 번역하고, 영문자가 없는 줄(♪ 등)은 번역하지 않음
    const units = [], unitOf = {}, cueUnit = [], eff = [];
    for (let i = 0; i < cues.length; i++) {
      const tx = lang === "ja" ? _dropCaptionLinesJa(cues[i].text) : _dropCaptionLines(cues[i].text);
      eff.push(tx);
      if (!tx) { cueUnit.push(-2); continue; }                       // 통째로 제거되는 줄
      if (!srcRx.test(tx)) { cueUnit.push(-1); continue; }
      if (unitOf[tx] === undefined) { unitOf[tx] = units.length; units.push(tx); }
      cueUnit.push(unitOf[tx]);
    }
    if (!units.length) throw new Error("번역할 영어 대사가 없습니다.");
    const tcHash = _tcHash(original + "\n#drop1");
    const cache = _subTransCache[tcHash] || (_subTransCache[tcHash] = {});
    const tcName = nameOverride || this.tcLabel();
    let tcFull = false;
    const srv = _srvConf(this);
    const srvSave = !!srv && _srvSaveOn(this);   // 서버 주소가 있고 '번역을 서버에 저장'이 켜져 있을 때만 올린다
    let srvT0 = 0;
    const tcPersist = () => {
      if (!srvSave) return;
      const arr = units.map(function (_, i) { return cache[i] || ""; });
      const d = arr.filter(function (x) { return !!x; }).length;
      if (d && d > (_srvSent[tcHash] || 0)) { _srvSent[tcHash] = d; _srvSave(this, srv, tcHash, tcName, units.length, arr); }
    };
    // 서버에 같은 자막의 번역이 있으면 먼저 받아 온다 (이 앱에 없는 문장만 채움). 1분에 한 번만 물어본다.
    if (srv && !_subTransJobs[tcHash] && !tcFull && Date.now() - (_srvAsked[tcHash] || 0) > 60000) {
      _srvAsked[tcHash] = Date.now();
      // 서버가 느려도 40초 제한을 넘지 않도록, 기다리는 시간을 제한하고 번역 시간 예산에서 뺀다.
      srvT0 = Date.now();
      const remote = await _srvLoad(this, srv, tcHash, units.length, Math.min(4000, Math.max(1500, Math.floor((Number(budgetMs) || GEMINI_BUDGET_MS) * 0.4))));
      if (remote) {
        let got = 0;
        for (let i = 0; i < remote.length; i++) if (remote[i]) { got++; if (!cache[i]) cache[i] = remote[i]; }
        _srvSent[tcHash] = Math.max(_srvSent[tcHash] || 0, got);
        tcFull = units.every(function (_, i) { return !!cache[i]; });
      }
    }
    const budget = Math.max(3000, (Number(budgetMs) || GEMINI_BUDGET_MS) - (srvT0 ? Date.now() - srvT0 : 0));

    let job = _subTransJobs[tcHash];
    if (!job) {
      const pending = [];
      for (let i = 0; i < units.length; i += GEMINI_BATCH) {
        let complete = true;
        for (let j = i; j < Math.min(i + GEMINI_BATCH, units.length); j++) {
          if (!cache[j]) { complete = false; break; }
        }
        if (!complete) pending.push(i);
      }
      if (pending.length && Date.now() < _geminiCoolUntil && !Object.keys(cache).length) {
        throw new Error(_geminiCoolDaily ? "Gemini 무료 사용량을 오늘 다 쓴 것 같습니다(429). 한 시간 뒤나 내일 다시 열어 주세요." : "Gemini 요청 한도(429)에 걸려 잠시 쉬는 중입니다. 1~2분 뒤 다시 열어 주세요.");
      }
      if (pending.length && Date.now() >= _geminiCoolUntil) {
        const bgDeadline = Date.now() + GEMINI_BG_MS;
        job = { state: { next: 0, lastError: null, fatalError: null, extra: 24 } };
        const st = job.state;
        const worker = async () => {
          while (st.next < pending.length && Date.now() < bgDeadline && !st.fatalError && !st.stop) {
            const start = pending[st.next++];
            const batch = units.slice(start, start + GEMINI_BATCH);
            try {
              await this.translateWithSplit(batch, start, apiKey, cache, st, 0, tcHash);
            } catch (e) {
              st.lastError = e;
              if (e && e.fatal) st.fatalError = e;
              // 요청 한도(429)에 걸리면 이 번역을 멈추고 잠시 쉼 (계속 두드리면 한도만 더 소진됨)
              if (/HTTP 429|quota|rate.?limit/i.test(String(e && e.message))) {
                st.stop = true;
                _geminiCoolUntil = Date.now() + (e.daily ? 3600000 : (e.retryAfter ? Math.min(Math.max(e.retryAfter + 2, 10), 300) * 1000 : 90000));
                _geminiCoolDaily = !!e.daily;
              }
            }
          }
        };
        const workers = [];
        for (let k = 0; k < Math.min(GEMINI_CONCURRENCY, pending.length); k++) workers.push(worker());
        st.running = true;
        job.promise = Promise.all(workers).then(() => { st.running = false; delete _subTransJobs[tcHash]; tcPersist(); });
        _subTransJobs[tcHash] = job;
      }
    }
    // 앱 제한시간 안에서는 budget 만큼만 기다리고, 남은 번역은 뒤에서 계속 진행 (다시 열면 완성본 사용)
    let fatalError = null, lastError = null;
    if (job) {
      await Promise.race([job.promise, _sleep(budget)]);
      fatalError = job.state.fatalError;
      lastError = job.state.lastError;
    }

    if (fatalError) throw fatalError;

    let done = 0;
    for (let i = 0; i < units.length; i++) if (cache[i]) done++;
    tcPersist();
    _srvHit[subtitleUrl] = tcFull;
    if (done === 0) throw lastError || new Error("번역된 자막이 없습니다. 잠시 후 다시 시도하세요.");

    let vtt = "WEBVTT\n\n";
    if (done < units.length) {
      vtt += "00:00:00.500 --> 00:00:04.000\n";
      vtt += "[Gemini 번역 " + done + "/" + units.length + "문장 - 나머지는 영어, 뒤에서 계속 번역 중이니 잠시 후 다시 열면 완성]\n\n";
    } else if (_subRejected[tcHash] && _subRejected[tcHash].n > 0) {
      vtt += "00:00:00.500 --> 00:00:04.000\n";
      vtt += "[Gemini가 번역을 거부한 " + _subRejected[tcHash].n + "문장은 영어로 표시됩니다 (" + _subRejected[tcHash].reason + ")]\n\n";
    }
    for (let i = 0; i < cues.length; i++) {
      const u = cueUnit[i];
      if (u === -2) continue;
      vtt += cues[i].timing + "\n" + ((u >= 0 && cache[u]) || eff[i]) + "\n\n";
    }
    return vtt.trim() + "\n";
  }

  getFilterList() {
    return [];
  }

  getSourcePreferences() {
    return [
      {
        key: "anikoto_pref_server",
        listPreference: {
          title: "스트리밍 소스",
          summary: "서버 목록은 AniKoto 서버(VidPlay / MegaPlay HD / Vidstream / VidCloud)를 순회하며 스트림을 병합하여 화질과 CDN 선택지를 넓혀줍니다. 버퍼링이 심한 경우 다른 서버를 선택해 보세요. Kiwi-Stream은 구버전 방식이며 작동하지 않을 수 있습니다.",
          valueIndex: 0,
          entries: [
            "서버 목록 (MegaPlay / VidPlay)",
            "Kiwi-Stream (매퍼) [구버전]",
          ],
          entryValues: ["list", "mapper"],
        },
      },
      {
        key: "anikoto_pref_ep_thumbnails",
        switchPreferenceCompat: {
          title: "에피소드 썸네일 표시",
          summary: "ani.zip에서 에피소드별 썸네일을 불러옵니다. 애니메이션 상세 정보를 열 때 네트워크 요청이 1회 추가됩니다.",
          value: false,
        },
      },
      {
        key: "anikoto_pref_servers",
        multiSelectListPreference: {
          title: "서버 선택",
          summary: "기본값은 VidPlay 전용입니다. VidPlay의 CDN은 재생 속도가 매우 빠른 반면, MegaPlay 등은 느릴 수 있습니다. 체크를 늘리면 화질 선택지가 넓어지지만 시작 로딩이 다소 느려질 수 있습니다.",
          values:      ["vidplay"],
          entries:     ["VidPlay (빠른 CDN 권장)", "MegaPlay HD (자주 끊김)", "Vidstream (자주 끊김)", "VidCloud"],
          entryValues: ["vidplay", "hd", "vidstream", "vidcloud"],
        },
      },
      {
        key: "anikoto_pref_proxy_enabled",
        checkBoxPreference: {
          title: "윈도우/안드로이드 재생 오류 수정",
          summary: "영상이 무한 로딩되거나 재생되지 않을 때 켭니다. 일반적인 경우에는 필요 없으며, 세그먼트를 PNG 이미지로 숨기거나 광고가 포함된 스트림을 교정할 때 사용합니다. iOS에서는 필요하지 않습니다.",
          value: false,
        },
      },
      {
        key: "anikoto_pref_proxy_url",
        editTextPreference: {
          title: "프록시 주소 (고급 설정)",
          summary: "기본값이 입력되어 있습니다. 로컬 PC가 아닌 다른 곳에서 프록시를 구동하는 경우에만 변경하세요.",
          value: DEFAULT_PROXY,
          dialogTitle: "프록시 주소",
          dialogMessage: "AniKoto 서버 중 일부는 비디오 세그먼트를 PNG 이미지로 위장하여 전송하므로 윈도우/안드로이드에서 바로 재생되지 않을 수 있습니다(iOS는 정상 재생). 기본값은 이 PC에서 실행 중인 프록시를 가리킵니다.",
        },
      },
      {
        key: "anikoto_pref_quality",
        listPreference: {
          title: "선호 화질",
          summary: "해당 화질이 존재할 경우 우선적으로 재생합니다. 모든 화질 선택지는 목록에 유지되며, '자동'은 서버 기본 순서(고화질 우선)를 따릅니다.",
          valueIndex: 0,
          entries: [
            "자동 (사용 가능한 최고 화질)",
            "1080p",
            "720p",
            "480p",
            "360p",
          ],
          entryValues: ["auto", "1080", "720", "480", "360"],
        },
      },
      {
        key: "anikoto_pref_audio",
        listPreference: {
          title: "선호 오디오",
          summary: "재생 순서를 선택합니다. 둘 다 선택된 경우 첫 번째 트랙이 자동 재생되며, 두 번째 트랙은 플레이어에서 백업으로 전환할 수 있습니다.",
          valueIndex: 0,
          entries: [
            "자막 우선 (자막 재생, 더빙 백업)",
            "더빙 우선 (더빙 재생, 자막 백업)",
            "자막 전용",
            "더빙 전용",
          ],
          entryValues: ["sub_dub", "dub_sub", "sub", "dub"],
        },
      },
      {
        key: "anikoto_anissia_mode",
        checkBoxPreference: {
          title: "애니시아·Kairan·Csora 자막",
          summary: "애니시아와 Kairan·Csora를 동시에 찾아 먼저 찾은 자막을 사용합니다. 못 찾으면 애니시아 진단을 표시합니다.",
          value: true,
        },
      },
      {
        key: TC_PFX + "_jimaku",
        checkBoxPreference: {
          title: "Jimaku 자막",
          summary: "Jimaku에서 자막을 가져옵니다. 영어 자막을 번역하는 것보다 품질이 좋은 경우가 많습니다.",
          value: true,
        },
      },
      {
        key: "anikoto_gemini_api_key",
        editTextPreference: {
          title: "Gemini API Key",
          summary: "Google AI Studio에서 발급한 Gemini API Key를 입력하세요.",
          value: "",
          dialogTitle: "Gemini API Key",
          dialogMessage: "Gemini API Key를 입력하세요.",
        },
      },
      {
        key: "anikoto_gemini_mode",
        checkBoxPreference: {
          title: "Gemini 한국어 번역",
          summary: "자막을 한국어로 번역합니다.",
          value: true,
        },
      },
      {
        key: TC_PFX + "_gemini_prefetch",
        checkBoxPreference: {
          title: "다음 화 미리 번역",
          summary: "다음 화를 미리 번역합니다.",
          value: true,
        },
      },
      {
        key: TC_PFX + "_sub_server",
        editTextPreference: {
          title: "자막 서버 주소",
          summary: "자막 저장할 서버 주소입니다.",
          value: "",
          dialogTitle: "자막 서버 주소",
          dialogMessage: "http:// 또는 https:// 로 시작하는 서버 주소를 입력하세요",
        },
      },
      {
        key: TC_PFX + "_sub_server_token",
        editTextPreference: {
          title: "자막 서버 토큰 (선택)",
          summary: "서버가 인증을 요구할 때만 입력합니다.",
          value: "",
          dialogTitle: "자막 서버 토큰",
          dialogMessage: "서버에 설정한 토큰을 입력하세요.",
        },
      },
      {
        key: TC_PFX + "_sub_server_save",
        checkBoxPreference: {
          title: "자막을 서버에 저장",
          summary: "번역한 자막을 서버에 저장하고, 서버에서 가져 옵니다.",
          value: true,
        },
      },
    ];
  }
}
