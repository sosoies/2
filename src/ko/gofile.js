const mangayomiSources = [
    {
        "name": "Gofile",
        "lang": "ko",
        "baseUrl": "https://gofile.io",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=https://gofile.io",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.0.0",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/ko/gofile.js",
    },
];

const STORE_LINKS = "gofile_saved_links";
const STORE_ADD_N = "gofile_add_n";
const STORE_REN_N = "gofile_ren_n";
const STORE_REM_N = "gofile_rem_n";
const STORE_BATCH = "gofile_last_batch";
const STORE_INFO = "gofile_folder_info";
const STORE_TOKEN = "gofile_token";
const STORE_FILES = "gofile_folder_files";
const STORE_BK_HOST = "gofile_bunkr_host";
const STORE_BK_BAD = "gofile_bunkr_bad";
const DEFAULT_REMOTE_URL = "";
const BAD_TTL = 24 * 3600000;

const BUNKR_HOSTS = ["bunkr.cr", "bunkr.si", "bunkr.fi", "bunkr.ph", "bunkr.ws", "bunkr.site", "bunkr.pk"];
const BUNKR_SEARCH_HOST = "bunkrsearch.link";
const VIDEO_EXT = /\.(mp4|mkv|webm|mov|m4v|m4a|avi|ts|m3u8)$/i;
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const VERSION = "1.48.0";

function listScript() {
    return `(function () {
    var last = -1, same = 0, ticks = 0;
    var timer = setInterval(function () {
        ticks++;
        var rows = document.querySelectorAll('.fm-row[data-type]');
        if (rows.length && rows.length === last) same++; else same = 0;
        last = rows.length;
        var body = document.body ? document.body.innerText : '';
        var count = parseInt((body.match(/(\\d+)\\s+items?\\b/i) || [])[1], 10);
        var complete = rows.length && count > 0 && rows.length >= count;
        var stop = !rows.length && ticks >= 6 && /not found|unreachable|password|expired|deleted|removed/i.test(body);
        var vid = document.querySelector('video');
        var vsrc = vid ? (vid.currentSrc || vid.src || ((vid.querySelector('source') || {}).src) || '') : '';
        var single = !rows.length && /gofile\\.io\\/download\\//.test(vsrc);
        if (!(complete || single || same >= 3 || stop || ticks > 50)) return;
        clearInterval(timer);
        var out = { title: document.title, cookie: document.cookie, text: body.slice(0, 300), rows: [] };
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i], p = r.querySelector('p'), img = r.querySelector('img');
            out.rows.push({ id: r.getAttribute('data-id'), type: r.getAttribute('data-type'), name: p ? p.textContent.trim() : '', img: img ? img.src : '' });
        }
        if (single) {
            var fname = decodeURIComponent(vsrc.split('?')[0].split('/').pop());
            out.rows.push({ id: 'single', type: 'file', name: fname, img: vid.poster || vsrc.replace(/[^\\/]+$/, '') });
        }
        window.flutter_inappwebview.callHandler('setResponse', JSON.stringify(out));
    }, 500);
})();`;
}

function gofileReadScript(code) {
    return `(function () {
    var done = false, domStarted = false;
    var CODE = ${JSON.stringify(code)};
    var marks = ['start'];
    function mark(s) { if (marks.length < 14 && marks[marks.length - 1] !== s) marks.push(s); }
    function send(o) { if (done) return; done = true; o = o || {}; if (!o.t) o.t = marks.join(','); try { window.flutter_inappwebview.callHandler('setResponse', JSON.stringify(o)); } catch (e) {} }
    function later(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function fetchJson(url, opts, ms) {
        return new Promise(function (resolve, reject) {
            var finished = false;
            var timer = setTimeout(function () { if (finished) return; finished = true; reject(new Error('timeout')); }, ms || 9000);
            function finish(err, val) {
                if (finished) return;
                finished = true;
                clearTimeout(timer);
                if (err) reject(err); else resolve(val);
            }
            try {
                fetch(url, opts).then(function (res) {
                    res.text().then(function (t) {
                        var j = null;
                        try { j = JSON.parse(t); } catch (e2) {}
                        finish(null, { status: res.status, json: j || {} });
                    }, function () { finish(new Error('body')); });
                }, function (e3) { finish(e3 || new Error('fetch')); });
            } catch (e4) { finish(e4); }
        });
    }
    function tokenNow() {
        try {
            var raw = localStorage.getItem('gofile.accounts');
            if (raw) {
                var p = JSON.parse(raw), accs = p && p.accounts;
                if (accs) {
                    if (p.activeId && accs[p.activeId] && accs[p.activeId].token) return accs[p.activeId].token;
                    var k = Object.keys(accs);
                    for (var i = 0; i < k.length; i++) if (accs[k[i]] && accs[k[i]].token) return accs[k[i]].token;
                }
            }
        } catch (e) {}
        return (document.cookie.match(/accountToken=([^;]+)/) || [])[1] || '';
    }
    function makeToken(left) {
        var token = tokenNow();
        if (token) { mark('token'); return Promise.resolve(token); }
        if (left <= 0) {
            mark('new-token');
            return fetchJson('https://api.gofile.io/accounts', { method: 'POST' }, 9000).then(function (r) {
                var tok = (r.json && r.json.data && r.json.data.token) || '';
                mark(tok ? 'token' : 'no-token');
                return tok;
            }, function () { mark('no-token'); return ''; });
        }
        return later(300).then(function () { return makeToken(left - 1); });
    }
    function getWT(token, left) {
        var gen = globalThis.generateWT;
        if (typeof gen === 'function') {
            try { mark('wt'); return Promise.resolve(gen(token)); } catch (e) { return Promise.reject(e); }
        }
        if (left <= 0) { mark('no-wt'); return Promise.reject(new Error('no wt')); }
        return later(200).then(function () { return getWT(token, left - 1); });
    }
    function pack(all, state, token) {
        var rows = [], ak = Object.keys(all);
        for (var b = 0; b < ak.length; b++) {
            var it = all[ak[b]] || {};
            rows.push({ id: it.id, type: it.type, name: it.name || '', img: it.thumbnail || '', dl: it.link || '' });
        }
        var text = '';
        if (state.gate === 'password') text = 'password';
        else if (state.gate === 'closed') text = 'closed';
        else if (state.gate === 'expired') text = 'expired';
        else if (state.notFound) text = 'not found';
        mark(text ? ('gate-' + text.replace(' ', '-')) : 'api-ok');
        return { title: state.title || document.title, cookie: document.cookie, token: token, text: text, rows: rows, via: 'api' };
    }
    function loadPages(token, wt, page, all, state) {
        if (page > 40 || state.stop) return Promise.resolve(pack(all, state, token));
        var q = 'page=' + page + '&pageSize=100&sortField=name&sortDirection=1';
        var url = 'https://api.gofile.io/contents/' + encodeURIComponent(CODE) + '?' + q;
        var headers = { 'Authorization': 'Bearer ' + token, 'X-Website-Token': wt, 'X-BL': (navigator.language || '') };
        function attempt(n) {
            if (page === 1 && n === 0) mark('fetch1');
            return fetchJson(url, { headers: headers }, 9000).then(function (r) {
                var j = r.json || {};
                var st = String(j.status || '');
                if (r.status === 429 || st === 'error-rateLimit') {
                    if (n >= 2) { state.stop = true; return pack(all, state, token); }
                    return later(1200).then(function () { return attempt(n + 1); });
                }
                if (r.status === 401 || st === 'error-notPremium') return Promise.reject(new Error('wt'));
                if (/error-not(found|content)/i.test(st) || r.status === 404) { state.notFound = true; state.stop = true; return pack(all, state, token); }
                var d = j.data;
                if (!d || typeof d !== 'object' || !d.type) {
                    if (page === 1) return Promise.reject(new Error('no data'));
                    return pack(all, state, token);
                }
                state.title = d.name || state.title;
                if (d.canAccess === false) {
                    state.gate = d.password ? 'password' : (d.public === false ? 'closed' : (d.expire ? 'expired' : 'closed'));
                    state.stop = true;
                    return pack(all, state, token);
                }
                if (d.type === 'file') { all[d.id || 'file'] = d; return pack(all, state, token); }
                var ch = d.children || {};
                var ks = Object.keys(ch);
                for (var a = 0; a < ks.length; a++) all[ks[a]] = ch[ks[a]];
                var total = (d.childrenCount != null) ? d.childrenCount : Object.keys(all).length;
                var meta = j.metadata || {};
                if (!ks.length || Object.keys(all).length >= total || meta.hasNextPage === false) return pack(all, state, token);
                return loadPages(token, wt, page + 1, all, state);
            });
        }
        return attempt(0);
    }
    function viaApi() {
        return makeToken(10).then(function (token) {
            if (!token) return Promise.reject(new Error('no token'));
            return getWT(token, 20).then(function (wt) {
                return loadPages(token, wt, 1, {}, { title: '', gate: '', notFound: false, stop: false });
            });
        });
    }
    function viaDom() {
        if (domStarted || done) return;
        domStarted = true;
        mark('dom-start');
        var last = -1, same = 0, ticks = 0;
        var timer = setInterval(function () {
            ticks++;
            var rows = document.querySelectorAll('.fm-row[data-type]');
            if (rows.length && rows.length === last) same++; else same = 0;
            last = rows.length;
            var body = document.body ? document.body.innerText : '';
            var count = parseInt((body.match(/(\\d+)\\s+items?\\b/i) || [])[1], 10);
            var complete = rows.length && count > 0 && rows.length >= count;
            var marked = /not found|unreachable|password|expired|deleted|removed/i.test(body);
            var stop = !rows.length && ticks >= 6 && marked;
            var vid = document.querySelector('video');
            var vsrc = vid ? (vid.currentSrc || vid.src || ((vid.querySelector('source') || {}).src) || '') : '';
            var single = !rows.length && /gofile\\.io\\/download\\//.test(vsrc);
            if (!(complete || single || same >= 3 || stop || ticks > 50)) return;
            clearInterval(timer);
            var text = '';
            if (!rows.length && !single) {
                if (/password/i.test(body)) text = 'password';
                else if (/expired/i.test(body)) text = 'expired';
                else if (/not found|deleted|removed/i.test(body)) text = 'not found';
                else text = body.slice(0, 300);
            }
            var out = { title: document.title, cookie: document.cookie, text: text, rows: [], via: 'dom' };
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i], p = r.querySelector('p'), img = r.querySelector('img');
                out.rows.push({ id: r.getAttribute('data-id'), type: r.getAttribute('data-type'), name: p ? p.textContent.trim() : '', img: img ? img.src : '' });
            }
            if (single) { var fname = decodeURIComponent(vsrc.split('?')[0].split('/').pop()); out.rows.push({ id: 'single', type: 'file', name: fname, img: vid.poster || vsrc.replace(/[^\\/]+$/, ''), dl: vsrc }); }
            send(out);
        }, 500);
    }
    var apiSettled = false;
    var apiTimer = setTimeout(function () { if (!apiSettled) viaDom(); }, 15000);
    viaApi().then(function (o) {
        apiSettled = true;
        clearTimeout(apiTimer);
        if (done) return;
        if (o && ((o.rows && o.rows.length) || o.text)) send(o);
        else viaDom();
    }, function () {
        apiSettled = true;
        clearTimeout(apiTimer);
        if (!done) viaDom();
    });
    setTimeout(function () { send({ title: document.title || '', cookie: document.cookie || '', text: '', rows: [], via: 'dom' }); }, 48000);
})();`;
}

function bunkrAlbumScript() {
    return `(function () {
    var done = false;
    function send(out) { if (done) return; done = true; try { window.flutter_inappwebview.callHandler('setResponse', JSON.stringify(out)); } catch (e) {} }
    function fromList(f) { var o = { title: document.title, files: [] }; for (var i = 0; i < f.length; i++) { var x = f[i] || {}; o.files.push({ original: x.original, slug: x.slug, type: x.type, thumbnail: x.thumbnail }); } return o; }
    function fromHtml(html) {
        var o = { title: (html.match(/<title>([^<]*)<\\/title>/i) || [])[1] || document.title, files: [] };
        var re = /original:\\s*"((?:[^"\\\\]|\\\\.)*)"\\s*,\\s*slug:\\s*"([^"]+)"\\s*,\\s*type:\\s*"([^"]+)"[\\s\\S]*?thumbnail:\\s*"([^"]+)"/g, m;
        while ((m = re.exec(html))) { if (m[3].indexOf('video/') !== 0) continue; o.files.push({ original: m[1], slug: m[2], type: m[3], thumbnail: m[4] }); }
        return o;
    }
    setTimeout(function () { if (!done) send({ title: document.title, files: [] }); }, 42000);
    var tries = 0;
    var timer = setInterval(function () {
        tries++;
        if (window.albumFiles && window.albumFiles.length) { clearInterval(timer); send(fromList(window.albumFiles)); return; }
        var body = document.body ? document.body.innerText : '';
        var ready = /\\/f\\//.test(document.documentElement.innerHTML) || /been deleted|been removed|does not exist|not found/i.test(body);
        if (!(ready || tries > 20)) return;
        clearInterval(timer);
        fetch(location.pathname + '?advanced=1', { credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } })
            .then(function (r) { return r.text(); })
            .then(function (html) { send(fromHtml(html)); })
            .catch(function () { send({ title: document.title, files: [] }); });
    }, 500);
})();`;
}

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
        this._playCache = {};
    }

    readStore(key) {
        try { return String(new SharedPreferences().getString(key, "") || ""); } catch (e) { return ""; }
    }

    writeStore(key, value) {
        try { new SharedPreferences().setString(key, value); } catch (e) {}
    }

    readJson(key, fallback) {
        try {
            var v = this.readStore(key);
            if (!v) return fallback;
            var parsed = JSON.parse(v);
            if (typeof parsed === "string") {
                try { parsed = JSON.parse(parsed); } catch (eInner) {}
            }
            return parsed != null ? parsed : fallback;
        } catch (e) {
            return fallback;
        }
    }

    setting(key) {
        try { return new SharedPreferences().get(key); } catch (e) { return null; }
    }

    remoteStoreUrl() {
        var url = String(DEFAULT_REMOTE_URL || "").trim();
        return /^https?:\/\//i.test(url) ? url.replace(/\/+$/, "") : "";
    }

    async fetchRemoteJson(pathOrQuery) {
        var base = this.remoteStoreUrl();
        if (!base) return null;
        var target = pathOrQuery
            ? (base + (pathOrQuery.indexOf("/") === 0 || pathOrQuery.indexOf("?") === 0 ? pathOrQuery : "/" + pathOrQuery))
            : base;
        try {
            var res = await this.withTimeout(
                this.client.get(target, { "User-Agent": UA, "Accept": "application/json" }),
                7000
            );
            if (!res || res.statusCode !== 200 || !res.body) return null;
            return JSON.parse(String(res.body));
        } catch (e) {
            return null;
        }
    }

    codeOf(text) {
        var s = String(text || "").trim();
        var m = s.match(/gofile\.io\/d\/([A-Za-z0-9]+)/i);
        if (m) return m[1];
        return /^[A-Za-z0-9]{4,}$/.test(s) ? s : "";
    }

    bunkrCode(text) {
        var m = String(text || "").match(/(bunkr+\.[a-z]{2,})\/([afvi])\/([A-Za-z0-9]+)/i);
        if (!m) return "";
        return "bk~" + (m[2].toLowerCase() === "a" ? "a" : "f") + "~" + m[3];
    }

    normCode(code) {
        return this.isBunkr(code) ? String(code).split("~").slice(0, 3).join("~") : code;
    }

    isBunkr(code) {
        return String(code).indexOf("bk~") === 0;
    }

    bunkrParts(code) {
        var p = String(code).split("~");
        return { kind: p[1], id: p[2], host: p[3] || this.readStore(STORE_BK_HOST) || "bunkr.si" };
    }

    linkCode(text) {
        return this.bunkrCode(text) || this.codeOf(text);
    }

    linkUrl(code) {
        if (!this.isBunkr(code)) return "https://gofile.io/d/" + code;
        var b = this.bunkrParts(code);
        return "https://" + b.host + "/" + b.kind + "/" + b.id;
    }

    shortLink(code) {
        return this.linkUrl(code).replace(/^https:\/\//, "");
    }

    cardPath(code) {
        return (this.isBunkr(code) ? "/bk/" : "/d/") + code;
    }

    absHttp(u) {
        var s = String(u || "").trim();
        if (/^https?:\/\//i.test(s)) return s;
        if (s.indexOf("//") === 0) return "https:" + s;
        return "";
    }

    _hash(str) {
        var h = 0;
        for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
        return (h >>> 0).toString(36);
    }

    addKey() {
        return "gofile_add_" + (parseInt(this.readStore(STORE_ADD_N), 10) || 0);
    }

    lastBatch(links) {
        var codes = this.readJson(STORE_BATCH, []);
        var present = {};
        for (var i = 0; i < links.length; i++) present[links[i].code] = links[i];
        var out = [];
        for (var j = 0; j < codes.length; j++) if (present[codes[j]]) out.push(present[codes[j]]);
        if (!out.length && links.length) out = [links[links.length - 1]];
        return out;
    }

    renameKey(links) {
        var batch = this.lastBatch(links);
        var sig = batch.map(function (l) { return l.code + (l.name ? "n" : ""); }).join(",");
        return "gofile_lastname_" + (parseInt(this.readStore(STORE_REN_N), 10) || 0) + "_" + this._hash(sig);
    }

    removeKey(links) {
        var h = 0, str = links.map(function (l) { return l.code + "=" + (l.name || ""); }).join("|");
        for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
        return "gofile_remove_" + (parseInt(this.readStore(STORE_REM_N), 10) || 0) + "_" + (h >>> 0).toString(36);
    }

    parseLinks(text) {
        var out = [];
        var line = String(text || "").trim();
        if (!line) return out;
        var links = line.match(/(?:https?:\/\/)?(?:www\.)?(?:gofile\.io\/d\/[A-Za-z0-9]+|bunkr+\.[a-z]{2,}\/[afvi]\/[A-Za-z0-9]+)/gi) || [];
        if (links.length > 1) {
            var common = line;
            for (var j = 0; j < links.length; j++) common = common.replace(links[j], " ");
            common = common.replace(/^[\s|:;,\-–—]+|[\s|:;,\-–—]+$/g, "").slice(0, 60);
            for (var i = 0; i < links.length; i++) out.push({ code: this.linkCode(links[i]), name: common });
            return out;
        }
        var code, rest;
        if (links.length === 1) {
            code = this.linkCode(links[0]);
            rest = line.replace(links[0], " ");
        } else {
            var first = line.split(/[\s|]+/)[0];
            code = this.linkCode(first);
            rest = line.slice(first.length);
        }
        if (code) out.push({ code: code, name: rest.replace(/^[\s|:\-–—]+|[\s|:\-–—]+$/g, "").slice(0, 60) });
        return out;
    }

    savedLinks() {
        var memo = this._linksMemo;
        if (memo && Date.now() - memo.at < 1500) return memo.list.slice();
        if (this._syncing) return this.readJson(STORE_LINKS, []);
        this._syncing = true;
        try { return this.syncLinks(); } finally { this._syncing = false; }
    }

    syncLinks() {
        var links = this.readJson(STORE_LINKS, []);
        if (!Array.isArray(links)) links = [];
        var changed = false;

        if (!links.length) {
            links.push({ code: "9zi9Hl", name: "" });
            changed = true;
        }

        var push = function (l) {
            if (!l.code) return;
            for (var i = 0; i < links.length; i++) {
                if (links[i].code === l.code) {
                    var old = links.splice(i, 1)[0];
                    l.name = l.name || old.name;
                    break;
                }
            }
            links.push(l);
            changed = true;
        };
        var marked = links.length ? this.setting(this.removeKey(links)) : null;
        if (marked && marked.length) {
            links = links.filter(function (l) { return marked.indexOf(l.code) === -1; });
            changed = true;
            this.writeStore(STORE_REM_N, String((parseInt(this.readStore(STORE_REM_N), 10) || 0) + 1));
        }
        var renKey = this.renameKey(links);
        var added = this.parseLinks(this.setting(this.addKey()));
        if (added.length) {
            added.forEach(push);
            this.writeStore(STORE_ADD_N, String((parseInt(this.readStore(STORE_ADD_N), 10) || 0) + 1));
            this.writeStore(STORE_BATCH, JSON.stringify(added.map(function (a) { return a.code; })));
        }
        var newName = links.length ? String(this.setting(renKey) || "").trim() : "";
        if (newName) {
            var value = newName === "-" ? "" : newName.replace(/^[\s|]+|[\s|]+$/g, "").slice(0, 60);
            var batch = this.lastBatch(links);
            for (var bi = 0; bi < batch.length; bi++) {
                batch[bi].name = value === this.shortLink(batch[bi].code) ? "" : value;
            }
            changed = true;
            this.writeStore(STORE_REN_N, String((parseInt(this.readStore(STORE_REN_N), 10) || 0) + 1));
        }
        if (changed) this.writeStore(STORE_LINKS, JSON.stringify(links));
        this._linksMemo = { at: Date.now(), list: links };
        return links.slice();
    }

    infoMap() {
        return this.readJson(STORE_INFO, {});
    }

    filesMap() {
        return this.readJson(STORE_FILES, {});
    }

    customName(code) {
        var links = this.savedLinks();
        for (var i = 0; i < links.length; i++) if (links[i].code === code) return links[i].name;
        return "";
    }

    coverOf(code) {
        var info = this.infoMap()[code] || {};
        if (/^http/.test(info.image || "")) return info.image;
        var f = this.filesMap()[code];
        var img = f && f.files && f.files.length ? f.files[0].img : "";
        return /^http/.test(img || "") ? img : "";
    }

    card(code, name) {
        var info = this.infoMap()[code] || {};
        return { name: name || this.customName(code) || info.name || this.shortLink(code), imageUrl: this.coverOf(code), link: this.cardPath(code) };
    }

    decodeHtml(t) {
        return String(t || "").replace(/&quot;/g, '"').replace(/&#0*39;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
    }

    timerOk() {
        if (this._timerOk != null) return this._timerOk;
        if (typeof setTimeout !== "function") { this._timerOk = false; return false; }
        var sync = false, id;
        try { id = setTimeout(function () { sync = true; }, 0); } catch (e) { this._timerOk = false; return false; }
        if (sync) { this._timerOk = false; return false; }
        if (typeof clearTimeout === "function") { try { clearTimeout(id); } catch (e2) {} }
        this._timerOk = true;
        return true;
    }

    sleep(ms) {
        if (!this.timerOk()) return Promise.resolve();
        return new Promise(function (r) { try { setTimeout(r, ms); } catch (e) { r(); } });
    }

    withTimeout(p, ms) {
        var waited = Promise.resolve(p);
        if (!this.timerOk()) return waited;
        var t, armed = false;
        var guard = new Promise(function (_, rej) {
            try { t = setTimeout(function () { rej(new Error("timeout")); }, ms); armed = true; } catch (e) {}
        });
        if (!armed) return waited;
        var clear = function () { if (typeof clearTimeout === "function") { try { clearTimeout(t); } catch (e) {} } };
        return Promise.race([waited, guard]).then(function (v) { clear(); return v; }, function (e) { clear(); throw e; });
    }

    async bunkrPage(path, host) {
        var bad = this.readJson(STORE_BK_BAD, {}), now = Date.now();
        this._soft = null;
        var order = [this.readStore(STORE_BK_HOST), host].concat(BUNKR_HOSTS).filter(function (h, i, a) { return h && a.indexOf(h) === i; });
        var fresh = order.filter(function (h) { return !(bad[h] && now - bad[h] < BAD_TTL); });
        order = fresh.concat(order.filter(function (h) { return fresh.indexOf(h) === -1; }));
        var tried = [];
        for (var i = 0; i < order.length; i++) {
            var res = null, ourTimeout = false;
            try { res = await this.withTimeout(this.client.get("https://" + order[i] + path, { "User-Agent": UA }), 9000); } catch (e) { ourTimeout = (e && e.message) === "timeout"; }
            if (ourTimeout) { tried.push(order[i] + " 타임아웃"); continue; }
            var html = String((res && res.body) || "");
            var status = res ? res.statusCode : 0;
            var usable = /theItem|original:\s*"|jsCDN/i.test(html);
            var looks = /<title>/i.test(html) && (/\|\s*Bunkr\s*<\/title>/i.test(html) || /bunkr/i.test(html.slice(0, 8000)));
            if (status === 200 && usable) {
                this.writeStore(STORE_BK_HOST, order[i]);
                if (bad[order[i]]) { delete bad[order[i]]; this.writeStore(STORE_BK_BAD, JSON.stringify(bad)); }
                var finalUrl = res.request && res.request.url ? String(res.request.url) : "";
                var finalHost = (finalUrl.match(/^https?:\/\/([^/]+)/i) || [])[1] || order[i];
                return { html: html, host: finalHost, status: 200, headers: (res && res.headers) || {}, finalUrl: finalUrl };
            }
            if (status === 404 && looks) return { html: html, host: order[i], status: 404 };
            if (status === 200 && looks && !usable) {
                tried.push(order[i] + " 항목 없음");
                if (!this._soft) this._soft = { html: html, host: order[i], status: 200, headers: (res && res.headers) || {}, finalUrl: (res.request && res.request.url) ? String(res.request.url) : "" };
                continue;
            }
            bad[order[i]] = Date.now();
            this.writeStore(STORE_BK_BAD, JSON.stringify(bad));
            tried.push(order[i] + " " + (status || "응답 없음"));
        }
        if (this._soft) { var soft = this._soft; this._soft = null; soft.tried = tried; return soft; }
        return { html: "", host: host, status: 0, tried: tried };
    }

    bunkrTime(text) {
        var m = String(text || "").match(/(\d{2}):(\d{2}):(\d{2})\s+(\d{2})\/(\d{2})\/(\d{4})/);
        if (m) return Date.UTC(+m[6], +m[5] - 1, +m[4], +m[1], +m[2], +m[3]);
        var d = String(text || "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
        return d ? Date.UTC(+d[3], +d[2] - 1, +d[1]) : 0;
    }

    cookieFrom(headers) {
        var raw = headers && (headers["set-cookie"] || headers["Set-Cookie"]) || "";
        if (raw && typeof raw !== "string") raw = raw.join ? raw.join(",") : String(raw);
        var parts = String(raw).split(/,(?=\s*[^;,\s]+=)/), bits = [];
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i].split(";")[0].trim();
            if (p.indexOf("=") > 0) bits.push(p);
        }
        return bits.join("; ");
    }

    collectBunkrFiles(html, host, files, seen) {
        var parts = String(html).split(/class="relative group\/item theItem"/).slice(1);
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i];
            var slug = (p.match(/href="\/f\/([^"?#]+)"/) || [])[1];
            var name = this.decodeHtml((p.match(/class="truncate theName[^"]*">([^<]+)</) || [])[1] || (p.match(/title="([^"]+)"/) || [])[1] || "");
            if (!slug || seen[slug] || !VIDEO_EXT.test(name)) continue;
            seen[slug] = 1;
            var when = this.bunkrTime((p.match(/theDate">([^<]+)</) || [])[1] || "");
            files.push({ n: name, img: this.absHttp((p.match(/class="grid-images_box-img"[^>]*?src="([^"]+)"/) || p.match(/src="([^"]+)"[^>]*class="grid-images_box-img"/) || [])[1] || ""), bf: slug, bh: host, t: when });
        }
    }

    async readBunkrAlbumWebview(b, host) {
        if (typeof evaluateJavascriptViaWebview !== "function") return null;
        var h = host || this.readStore(STORE_BK_HOST) || "bunkr.si";
        var raw;
        try { raw = await evaluateJavascriptViaWebview("https://" + h + "/a/" + b.id, {}, [bunkrAlbumScript()], 45); } catch (e) { return null; }
        var data = null;
        try { data = JSON.parse(raw || "null"); } catch (e) {}
        if (!data) return null;
        var out = [], seen = {}, arr = data.files || [];
        for (var i = 0; i < arr.length; i++) {
            var x = arr[i] || {};
            if (!x.slug || seen[x.slug] || String(x.type || "").indexOf("video/") !== 0) continue;
            seen[x.slug] = 1;
            out.push({ n: this.decodeHtml(x.original || "video.mp4"), img: x.thumbnail || "", bf: x.slug, bh: h });
        }
        return { title: this.decodeHtml(String(data.title || "").replace(/\s*\|\s*Bunkr\s*$/i, "")), files: out };
    }

    async bunkrAdvancedHttp(host, id) {
        var res = null, out = [], seen = {};
        try { res = await this.client.get("https://" + host + "/a/" + id + "?advanced=1", { "User-Agent": UA }); } catch (e) { return out; }
        if (!res || res.statusCode !== 200) return out;
        var re = /original:\s*"((?:[^"\\]|\\.)*)"\s*,\s*slug:\s*"([^"]+)"\s*,\s*type:\s*"([^"]+)"[\s\S]*?thumbnail:\s*"([^"]+)"/g, m, html = String(res.body || "");
        while ((m = re.exec(html))) {
            if (m[3].indexOf("video/") !== 0 || seen[m[2]]) continue;
            seen[m[2]] = 1;
            var when = this.bunkrTime((m[0].match(/timestamp:\s*"([^"]*)"/) || [])[1] || "");
            out.push({ n: this.decodeHtml(m[1].replace(/\\(.)/g, "$1")), img: m[4].replace(/\\\//g, "/"), bf: m[2], bh: host, t: when });
        }
        return out;
    }

    async bunkrAlbumPage(host, id, pg) {
        var res = null;
        try { res = await this.withTimeout(this.client.get("https://" + host + "/a/" + id + "?page=" + pg, { "User-Agent": UA }), 9000); } catch (e) {}
        if (res && res.statusCode === 200 && /theItem/.test(String(res.body || ""))) return String(res.body);
        return null;
    }

    async readBunkr(code) {
        var b = this.bunkrParts(code);
        var reqPath = "/" + b.kind + "/" + b.id;
        var page = await this.bunkrPage(reqPath, b.host);
        if (!page.status && b.kind !== "a") return { rows: [], text: "bunkr-blocked " + (page.tried || []).join(", "), waited: true };
        var html = page.html;
        var files = [];
        var title = this.decodeHtml((html.match(/<title>([^<]*)<\/title>/i) || [])[1] || "").replace(/\s*\|\s*Bunkr\s*$/i, "");
        if (b.kind === "a") {
            var seen = {}, self = this;
            this.collectBunkrFiles(html, page.host, files, seen);
            if (!files.length && page.status !== 404) {
                await this.sleep(1000);
                var headers = { "User-Agent": UA, "Referer": "https://" + (page.host || b.host) + "/" };
                var cookie = this.cookieFrom(page.headers);
                if (cookie) headers.Cookie = cookie;
                var again = null;
                try { again = await this.client.get("https://" + (page.host || b.host) + reqPath, headers); } catch (e) {}
                var html2 = String((again && again.body) || "");
                if (again && (again.statusCode === 200 || again.statusCode === 404) && (/theItem|original:\s*"/i.test(html2) || again.statusCode === 404)) {
                    var hop = again.request && again.request.url ? String(again.request.url) : "";
                    page.host = (hop.match(/^https?:\/\/([^/]+)/i) || [])[1] || page.host;
                    page.status = again.statusCode;
                    page.headers = again.headers || {};
                    html = html2;
                    this.collectBunkrFiles(html, page.host, files, seen);
                }
            }
            if (!files.length && page.status !== 404) {
                var skip = page.host || "";
                for (var hi = 0; hi < BUNKR_HOSTS.length && !files.length; hi++) {
                    if (BUNKR_HOSTS[hi] === skip) continue;
                    var alt = null;
                    try { alt = await this.client.get("https://" + BUNKR_HOSTS[hi] + reqPath, { "User-Agent": UA }); } catch (e2) {}
                    var htmlA = String((alt && alt.body) || "");
                    if (!alt || alt.statusCode === 404) { if (alt && alt.statusCode === 404) page.status = 404; continue; }
                    if (!/theItem|original:\s*"/i.test(htmlA)) continue;
                    page.host = BUNKR_HOSTS[hi];
                    page.status = alt.statusCode;
                    html = htmlA;
                    this.collectBunkrFiles(html, page.host, files, seen);
                }
            }
            var expMax = 1, pmx = html.match(/[?&]page=(\d+)/g) || [];
            for (var xi = 0; xi < pmx.length; xi++) { var xn = parseInt(pmx[xi].replace(/\D/g, ""), 10) || 1; if (xn > expMax) expMax = xn; }
            var maxPg = Math.min(expMax > 1 ? expMax : 1, 20);
            var pages = [];
            for (var pg = 2; pg <= maxPg; pg++) pages.push(pg);
            for (var bi = 0; bi < pages.length; bi += 3) {
                var slice = pages.slice(bi, bi + 3);
                var bodies = await Promise.all(slice.map(function (n) { return self.bunkrAlbumPage(page.host, b.id, n); }));
                for (var bj = 0; bj < bodies.length; bj++) {
                    if (bodies[bj] != null) this.collectBunkrFiles(bodies[bj], page.host, files, seen);
                }
            }
            if (!files.length && page.status !== 404) {
                files = await this.bunkrAdvancedHttp(page.host || b.host, b.id);
                if (!files.length && !this._noWebview) {
                    var wv = await this.readBunkrAlbumWebview(b, page.host || b.host);
                    if (wv === null) this._noWebview = true;
                    if (wv && wv.files.length) { if (wv.title) title = wv.title; files = wv.files; }
                }
            }
        } else {
            var og = this.absHttp((html.match(/property="og:image" content="([^"]+)"/) || [])[1] || "");
            if (VIDEO_EXT.test(title)) {
                files.push({ n: title, img: og, bf: b.id, bh: page.host });
                title = this.episodeName(title);
            }
        }
        var notFound = page.status === 404;
        if (notFound) title = this.shortLink(code) + " (찾을 수 없음)";
        if (!files.length && !notFound && b.kind === "a") return { rows: [], title: title || "", text: "bunkr-blocked " + (page.host || ""), waited: true };
        var fm = this.filesMap();
        fm[code] = { title: title || this.shortLink(code), files: files, folders: 0, at: Date.now() };
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        var map = this.infoMap();
        map[code] = { name: fm[code].title, image: files.length ? files[0].img : "" };
        this.writeStore(STORE_INFO, JSON.stringify(map));
        return { rows: files, title: fm[code].title, text: notFound ? "not found" : "", waited: true };
    }

    async readWebFolder(code, script, kind) {
        var old = kind === "old";
        if (typeof evaluateJavascriptViaWebview !== "function") {
            throw new Error("Gofile: 확장 웹뷰를 지원하는 Mangayomi 0.9.96 이상 버전이 필요합니다.");
        }
        var raw = await evaluateJavascriptViaWebview("https://gofile.io/d/" + code, {}, [script], old ? 40 : 55);
        if (raw == null || raw === "") return null;
        var data = typeof raw === "object" ? raw : JSON.parse(String(raw));
        if (!data || typeof data !== "object") return null;
        var token = data.token || (String(data.cookie || "").match(/accountToken=([^;]+)/) || [])[1] || "";
        if (token) this.writeStore(STORE_TOKEN, token);
        return data;
    }

    async readOne(code) {
        if (this.isBunkr(code)) return this.readBunkr(code);
        var data = null;
        try { data = await this.readWebFolder(code, gofileReadScript(code), "new"); } catch (e) { data = null; }
        if (!data) {
            try { data = await this.readWebFolder(code, listScript(), "old"); } catch (e2) { return null; }
        }
        if (!data) return null;
        var rows = data.rows || [];
        var notFound = !rows.length && /not found/i.test(String(data.text || ""));
        if (!rows.length && !notFound) return data;
        var title = notFound ? "Gofile " + code + " (찾을 수 없음)" : String(data.title || "").replace(/\s*·\s*Gofile\s*$/i, "").trim() || code;
        if (VIDEO_EXT.test(title)) title = this.episodeName(title);
        var files = rows.filter(function (r) { return r.type === "file" && VIDEO_EXT.test(r.name || ""); })
            .map(function (r) { return { n: r.name, img: r.img, dl: r.dl || "" }; });
        var fm = this.filesMap();
        fm[code] = { title: title, files: files, folders: rows.filter(function (r) { return r.type === "folder"; }).length, at: Date.now() };
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        var map = this.infoMap();
        var old = map[code] || {};
        var thumb = files.length && files[0].img ? files[0].img : "";
        map[code] = { name: title, image: thumb || (/^http/.test(old.image || "") ? old.image : "") };
        this.writeStore(STORE_INFO, JSON.stringify(map));
        return data;
    }

    async bunkrSearch(q, page, kind) {
        page = page || 1;
        var url = "https://" + BUNKR_SEARCH_HOST + "/api/search?q=" + encodeURIComponent(q) + "&page=" + page;
        var down = "Bunkr 검색 사이트(bunkrsearch.link)가 응답하지 않습니다.";
        var res;
        try { res = await this.client.get(url, { "User-Agent": UA }); } catch (e) { throw new Error(down); }
        if (!res || res.statusCode !== 200) throw new Error(down);
        var data = null;
        try { data = JSON.parse(String(res.body || "")); } catch (e) { throw new Error(down); }
        if (!data || !data.results) throw new Error(down);
        if (!data.results.length) return { list: [], hasNextPage: false };
        var self = this, info = this.infoMap(), dirty = false, list = [];
        if (kind !== "video" && page === 1) this._albSeen = {};
        var seen = kind !== "video" ? (this._albSeen || (this._albSeen = {})) : {};
        data.results.forEach(function (r) {
            var isVideo = r.ext === "Video" || /^video\//.test(String(r.mime || ""));
            if (!isVideo) return;
            var code, name, thumb = self.absHttp(r.thumbnail);
            if (kind === "video") {
                if (!r.slug) return;
                code = "bk~f~" + r.slug;
                name = self.episodeName(r.original || r.name || r.slug);
            } else {
                var aslug = r.album_slug;
                if (!aslug || seen[aslug]) return;
                seen[aslug] = 1;
                code = "bk~a~" + aslug;
                name = r.album_name || aslug;
            }
            if (!info[code] || info[code].name !== name || (thumb && info[code].image !== thumb)) {
                info[code] = { name: name, image: thumb };
                dirty = true;
            }
            list.push({ name: name, imageUrl: thumb, link: self.cardPath(code) });
        });
        if (dirty) this.writeStore(STORE_INFO, JSON.stringify(info));
        var size = data.results.length;
        var pages = data.total ? Math.max(1, Math.ceil(data.total / Math.max(size, 1))) : page;
        return { list: list, hasNextPage: page < pages && size > 0 };
    }

    async getPopular(page) {
        if (page > 1) return { list: [], hasNextPage: false };
        var links = this.savedLinks().slice().reverse(), self = this;
        return { list: links.map(function (l) { return self.card(l.code, l.name); }), hasNextPage: false };
    }

    async getLatestUpdates(page) {
        return this.getPopular(page);
    }

    async search(query, page, filters) {
        var q = String(query == null ? "" : query).trim();
        if (!q) q = this.selectValue(filters, "추천 검색어");
        var code = this.linkCode(q);
        if (code) return { list: [this.card(code)], hasNextPage: false };
        var mode = this.searchMode(filters);
        if (q) {
            if (mode === "gofile") {
                var links = this.savedLinks().filter(function (l) {
                    return l.code.toLowerCase().indexOf(q.toLowerCase()) !== -1 || String(l.name || "").toLowerCase().indexOf(q.toLowerCase()) !== -1;
                });
                var self = this;
                return { list: links.map(function (l) { return self.card(l.code, l.name); }), hasNextPage: false };
            }
            return this.bunkrSearch(q, page || 1, mode === "video" ? "video" : "album");
        }
        if ((page || 1) > 1) return { list: [], hasNextPage: false };
        var allSaved = this.savedLinks().slice().reverse(), self2 = this;
        return { list: allSaved.map(function (l) { return self2.card(l.code, l.name); }), hasNextPage: false };
    }

    episodeName(name) {
        var n = String(name || "")
            .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
            .replace(/\.[A-Za-z0-9]{2,4}$/, "")
            .replace(/\s+/g, " ")
            .replace(/^[\s.:;\-–—|>]+/, "")
            .trim();
        if (n.length > 42) n = n.slice(0, 39) + "...";
        return n || "비디오";
    }

    episodeLabel(num, name) {
        return String(num) + " - " + this.episodeName(name);
    }

    chapterFields(name, url, thumb, ms) {
        var n = String(name || "비디오").replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "").replace(/\s+/g, " ").trim();
        if (n.length > 56) n = n.slice(0, 53) + "...";
        var img = this.absHttp(thumb);
        var when = ms > 0 ? ms : Date.now();
        return {
            name: n || "비디오",
            url: String(url || ""),
            dateUpload: String(when),
            scanlator: "",
            thumbnailUrl: img || "",
        };
    }

    async getDetail(url) {
        var raw = String(url || "");
        var bk = raw.match(/\/bk\/(bk~[^?#\/]+)/);
        var code = bk ? this.normCode(decodeURIComponent(bk[1])) : (this.linkCode(raw) || this.codeOf(raw.replace(/^\/d\//, "")));
        if (!code) throw new Error("Gofile: 유효하지 않은 링크입니다.");
        var d = await this.readOne(code);
        var fm = this.filesMap();
        var f = fm[code] || { title: this.shortLink(code), files: [], folders: 0 };
        var mapped = f.files;
        if ((!mapped || !mapped.length) && d && Array.isArray(d.rows) && d.rows.length) {
            mapped = [];
            for (var mi = 0; mi < d.rows.length; mi++) {
                var rr = d.rows[mi] || {};
                if (rr.type && rr.type !== "file") continue;
                if (rr.name && rr.type === "file" && !VIDEO_EXT.test(rr.name)) continue;
                mapped.push({ n: rr.name || rr.n || "video.mp4", img: rr.img || "", dl: rr.dl || "" });
            }
        }
        var chapters = [], seenUrl = {};
        for (var j = 0; j < (mapped || []).length; j++) {
            var v = mapped[j];
            var epName = this.episodeLabel(chapters.length + 1, v.n);
            var epUrl = "";
            if (v.bf) {
                epUrl = "bunkr:https://" + v.bh + "/f/" + encodeURIComponent(v.bf);
            } else if (v.dl) {
                epUrl = v.dl;
            } else {
                var base = /^https?:\/\/[^/]+\.gofile\.io\/download\/web\/[^/]+\//.test(v.img || "") ? v.img.replace(/[^/]+$/, "") : "";
                if (!base) continue;
                epUrl = base + encodeURIComponent(v.n);
            }
            if (!epUrl || seenUrl[epUrl]) continue;
            seenUrl[epUrl] = 1;
            var when = v.t > 0 ? v.t : Date.now() - chapters.length * 1000;
            chapters.push(this.chapterFields(epName, epUrl, v.img, when));
        }
        chapters.reverse();
        return {
            name: this.customName(code) || f.title || this.shortLink(code),
            link: this.cardPath(code),
            imageUrl: this.coverOf(code),
            description: this.linkUrl(code) + "\n\nGofile " + VERSION,
            genre: [],
            status: 1,
            chapters: chapters,
        };
    }

async bunkrVideo(page) {
        var hit = this._playCache[page];
        if (hit && Date.now() - hit.at < 120000) return hit.list;
        var m = String(page).match(/^https?:\/\/([^/]+)(\/.*)$/);
        var host = m ? m[1] : (this.readStore(STORE_BK_HOST) || "bunkr.si");
        var got = m ? await this.bunkrPage(m[2], m[1]) : { html: "" };
        if (!got.status) throw new Error("기기에서 Bunkr가 응답하지 않습니다.");
        var html = got.html;
        var unq = function (v) { return String(v || "").replace(/\\\//g, "/"); };
        var cdn = unq((html.match(/var\s+jsCDN\s*=\s*"([^"]+)"/) || [])[1]);
        var signer = unq((html.match(/var\s+signUrl\s*=\s*"([^"]+)"/) || [])[1]);
        if (!cdn) throw new Error("Bunkr: 파일을 이용할 수 없습니다.");
        var out = cdn;
        if (signer) {
            var path = decodeURIComponent(cdn.replace(/^https?:\/\/[^/]+/, "").split("?")[0]);
            var sres = await this.client.get(signer + "?path=" + encodeURIComponent(path), {
                "User-Agent": UA,
                "Referer": "https://" + host + "/",
            });
            var sig = null;
            try { sig = JSON.parse(sres.body); } catch (e) {}
            if (!sig || !sig.token) throw new Error("Bunkr: 비디오 재생 권한을 가져오지 못했습니다.");
            out = cdn + (cdn.indexOf("?") === -1 ? "?" : "&") + "token=" + encodeURIComponent(sig.token) + "&ex=" + encodeURIComponent(sig.ex);
        }
        var ext = ((cdn.split("?")[0].match(/\.([A-Za-z0-9]+)$/) || [])[1] || "video").toUpperCase();
        var list = [{
            url: out,
            originalUrl: out,
            quality: "Bunkr · " + ext,
            headers: {
                "User-Agent": UA,
                "Referer": "https://" + host + "/",
            },
        }];
        this._playCache[page] = { at: Date.now(), list: list };
        return list;
    }

    async getVideoList(url) {
        var file = String(url || "");
        if (file.indexOf("bunkr:") === 0) return this.bunkrVideo(file.slice(6));
        var token = this.readStore(STORE_TOKEN);
        if (!token) throw new Error("Gofile: 폴더 상세 화면을 다시 열어 주세요(세션 권한 필요).");
        var name = decodeURIComponent(file.split("/").pop() || "");
        return [{
            url: file,
            originalUrl: file,
            quality: "Gofile · " + ((name.match(/\.([A-Za-z0-9]+)$/) || [])[1] || "video").toUpperCase(),
            headers: { "Cookie": "accountToken=" + token, "Referer": "https://gofile.io/" },
        }];
    }

    selectValue(filters, name) {
        try {
            for (var i = 0; i < (filters || []).length; i++) {
                var f = filters[i];
                if (f && f.type_name === "SelectFilter" && f.name === name && f.values && typeof f.state === "number") {
                    var v = f.values[f.state];
                    return v && v.value ? v.value : "";
                }
            }
        } catch (e) {}
        return "";
    }

    searchMode(filters) {
        var v = this.selectValue(filters, "검색 대상");
        if (v === "album" || v === "video" || v === "gofile") return v;
        return "album";
    }

    getFilterList() {
        return [
            {
                type_name: "SelectFilter",
                name: "검색 대상",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Bunkr 앨범", value: "album" },
                    { type_name: "SelectOption", name: "Bunkr 비디오", value: "video" },
                    { type_name: "SelectOption", name: "Gofile", value: "gofile" },
                ],
            },
            {
                type_name: "SelectFilter",
                name: "추천 검색어",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "— 선택 안 함 —", value: "" },
                ],
            },
            { type_name: "HeaderFilter", name: "Gofile 또는 Bunkr 링크를 붙여넣거나 검색어를 입력해 탐색합니다." },
        ];
    }

    getSourcePreferences() {
        var self = this;
        if (!this._syncing) {
            this._linksMemo = null;
            try { this.savedLinks(); } catch (e) {}
        }
        var links = this.readJson(STORE_LINKS, []);
        var pInfo = this.infoMap(), pFm = this.filesMap();
        var niceOf = function (code) {
            var t = (pInfo[code] && pInfo[code].name) || (pFm[code] && pFm[code].title) || "";
            if (t && !/\(찾을 수 없음\)/.test(t)) return t;
            return self.shortLink(code);
        };
        var prefs = [{
            key: this.addKey(),
            editTextPreference: {
                title: "➕ 링크 저장: 링크를 붙여넣고 | 뒤에 이름 입력",
                summary: "Gofile 또는 Bunkr 링크를 입력하고, 원할 경우 | 뒤에 이름을 적으세요(예: 링크 | 이름).",
                value: "",
                dialogTitle: "링크 저장",
                dialogMessage: "Gofile 또는 Bunkr 링크 뒤에 세로 막대(|)와 항목 이름(선택)을 입력하세요. 예: https://gofile.io/d/XXXX | 내 비디오",
            },
        }];
        if (links.length) {
            var batch = this.lastBatch(links);
            var one = batch.length === 1 ? batch[0] : null;
            var batchName = batch[0] && batch[0].name ? batch[0].name : "";
            var forWhat = one
                ? (one.name ? one.name + " — " : "") + this.shortLink(one.code) + (one.name ? "" : " (이름 없음)")
                : "방금 추가된 링크 " + batch.length + "개" + (batchName ? " — " + batchName : " (이름 없음)");
            prefs.push({
                key: this.renameKey(links),
                editTextPreference: {
                    title: (one ? " 마지막 링크 항목 이름" : " 방금 저장한 링크 묶음 이름") + " (- 입력 시 이름 삭제)",
                    summary: "대상: " + forWhat,
                    value: "",
                    dialogTitle: one ? "마지막 링크 항목 이름" : "방금 저장한 링크 " + batch.length + "개의 항목 이름",
                    dialogMessage: (one
                        ? self.shortLink(one.code) + " 항목의 이름을 입력하세요."
                        : "함께 저장한 링크 " + batch.length + "개를 하나의 모음으로 묶을 이름을 입력하세요.") + " 이름을 지우려면 - 를 입력하세요.",
                },
            });
            var view = links.slice().reverse();
            prefs.push({
                key: this.removeKey(links),
                multiSelectListPreference: {
                    title: "링크 제거: 선택 후 확인",
                    summary: "제거할 링크를 선택하고 확인을 누르세요. 선택 없이 확인해도 삭제되지 않습니다.",
                    entries: view.map(function (l) { return l.name || niceOf(l.code); }),
                    entryValues: view.map(function (l) { return l.code; }),
                    values: [],
                },
            });
        }
        return prefs;
    }
}
