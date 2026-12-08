const mangayomiSources = [
  {
    id: 1934160752,
    name: "hentaidb.xyz",
    lang: "ko",
    baseUrl: "https://hentaidb.xyz",
    version: "1.0.4",
    isNsfw: true,
    hasCloudflare: true,
    itemType: 1,
    isManga: false,
  },
];

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function extractCatJson(jsText) {
  const marker = jsText.indexOf("self.CAT");
  if (marker === -1) throw new Error("self.CAT을 찾지 못했습니다.");
  const start = jsText.indexOf("{", marker);
  if (start === -1) throw new Error("self.CAT 객체 시작을 찾지 못했습니다.");

  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < jsText.length; i++) {
    const ch = jsText[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\") {
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) {
        return JSON.parse(jsText.slice(start, i + 1));
      }
    }
  }
  throw new Error("self.CAT JSON 파싱에 실패했습니다.");
}

function getBaseDir(row) {
  if (row && row.a) {
    const clean = String(row.a).split("?")[0];
    const idx = clean.lastIndexOf("/");
    if (idx > 0) return clean.slice(0, idx);
  }
  return `/v/5/${row.s}`;
}

class DefaultExtension extends MProvider {
  get supportsLatest() {
    return true;
  }

  get client() {
    return (
      this._client ||
      (this._client = new Client({ timeout: 20, connectTimeout: 8 }))
    );
  }

  buildHeaders(url) {
    const base = String(this.source.baseUrl || "").replace(/\/+$/, "");
    const target = String(url || "");
    const isScript = /\.js(?:\?|$)/i.test(target);
    const isMedia = /\.(?:mp4|m3u8|ts|webp|jpe?g|png)(?:\?|$)/i.test(target);

    if (isMedia) {
      return {
        "User-Agent": USER_AGENT,
        "Referer": `${base}/`,
      };
    }

    return {
      "User-Agent": USER_AGENT,
      "Accept": isScript
        ? "*/*"
        : "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
      "Referer": `${base}/`,
      "Sec-Fetch-Site": "same-origin",
      "Sec-Fetch-Mode": isScript ? "no-cors" : "navigate",
      "Sec-Fetch-Dest": isScript ? "script" : "document",
    };
  }

  absolute(path) {
    const base = String(this.source.baseUrl || "").replace(/\/+$/, "");
    const raw = String(path || "").trim();
    if (!raw) return `${base}/`;
    if (/^https?:\/\//.test(raw)) return raw;
    const cleanPath = raw.replace(/^\/+/, "");
    return cleanPath ? `${base}/${cleanPath}` : `${base}/`;
  }

  async getText(url) {
    const targetUrl = this.absolute(url);
    const res = await this.client.get(targetUrl, this.buildHeaders(targetUrl));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`요청 실패 (HTTP ${res.statusCode}): ${targetUrl}`);
    }
    return String(res.body || "");
  }

  async fetchCatalog() {
    if (this._catCache) return this._catCache;

    let catPath = "/cat-hQ10syk3PHEZegp3.js";
    try {
      const jsText = await this.getText(catPath);
      this._catCache = extractCatJson(jsText);
      return this._catCache;
    } catch (firstErr) {
      try {
        const indexHtml = await this.getText("/");
        const catMatch = /data-cat="([^"]+)"/.exec(indexHtml);
        if (catMatch && catMatch[1]) {
          catPath = catMatch[1];
        }
        const jsText = await this.getText(catPath);
        this._catCache = extractCatJson(jsText);
        return this._catCache;
      } catch (_) {
        throw firstErr;
      }
    }
  }

  mapRowToItem(row) {
    const baseDir = getBaseDir(row);
    const epCount = Number(row.e) || 1;
    return {
      name: String(row.t || row.s || "").trim(),
      link: JSON.stringify({
        slug: row.s,
        baseDir,
        epCount,
      }),
      imageUrl: this.absolute(row.a),
    };
  }

  async getPopular(page) {
    if (!Number.isSafeInteger(page) || page < 1) {
      throw new Error("올바른 페이지 번호가 아닙니다.");
    }
    const cat = await this.fetchCatalog();
    const rows = Array.isArray(cat.rows) ? cat.rows : [];
    const pageSize = 30;
    const start = (page - 1) * pageSize;

    return {
      list: rows.slice(start, start + pageSize).map((r) => this.mapRowToItem(r)),
      hasNextPage: start + pageSize < rows.length,
    };
  }

  async getLatestUpdates(page) {
    if (!Number.isSafeInteger(page) || page < 1) {
      throw new Error("올바른 페이지 번호가 아닙니다.");
    }
    const cat = await this.fetchCatalog();
    const rows = Array.isArray(cat.rows) ? cat.rows.slice() : [];
    rows.sort((a, b) => (Number(b.y) || 0) - (Number(a.y) || 0));

    const pageSize = 30;
    const start = (page - 1) * pageSize;

    return {
      list: rows.slice(start, start + pageSize).map((r) => this.mapRowToItem(r)),
      hasNextPage: start + pageSize < rows.length,
    };
  }

  async search(query, page, filters) {
    const q = String(query || "").trim().toLowerCase();
    const cat = await this.fetchCatalog();
    const rows = Array.isArray(cat.rows) ? cat.rows : [];

    const filtered = q
      ? rows.filter(
          (r) =>
            String(r.t || "").toLowerCase().includes(q) ||
            String(r.s || "").toLowerCase().includes(q) ||
            String(r.k || "").toLowerCase().includes(q)
        )
      : rows;

    const pageSize = 30;
    const start = (page - 1) * pageSize;

    return {
      list: filtered.slice(start, start + pageSize).map((r) => this.mapRowToItem(r)),
      hasNextPage: start + pageSize < filtered.length,
    };
  }

  async getDetail(url) {
    const info = typeof url === "string" ? JSON.parse(url) : url;
    const cat = await this.fetchCatalog();
    const rows = Array.isArray(cat.rows) ? cat.rows : [];
    const row = rows.find((r) => r.s === info.slug) || {};

    const baseDir = getBaseDir(row.s ? row : info);
    const epCount = Number(row.e) || Number(info.epCount) || 1;
    const tags = Array.isArray(row.g)
      ? row.g.map((idx) => cat.tags?.[idx]).filter(Boolean)
      : [];
    const studio =
      row.st !== undefined && cat.studios ? cat.studios[row.st] || "" : "";

    const chapters = Array.from({ length: epCount }, (_, idx) => {
      const epNum = idx + 1;
      const padded = String(epNum).padStart(2, "0");
      return {
        name: `Episode ${epNum}`,
        url: JSON.stringify({
          baseDir,
          ep: padded,
          slug: row.s || info.slug,
        }),
        dateUpload: null,
      };
    }).reverse();

    return {
      name: String(row.t || info.slug || "").trim(),
      link: info.slug || row.s || "",
      imageUrl: this.absolute(row.a),
      description: [
        row.y ? `연도: ${row.y}` : "",
        studio ? `제작사: ${studio}` : "",
      ]
        .filter(Boolean)
        .join(" | "),
      author: studio,
      genre: tags,
      status: 5,
      chapters,
    };
  }

  async getVideoList(url) {
    const epInfo = typeof url === "string" ? JSON.parse(url) : url;
    const base = String(this.source.baseUrl || "").replace(/\/+$/, "");
    const cleanDir = String(epInfo.baseDir || "").replace(/^\/+|\/+$/g, "");
    const videoUrl = `${base}/${cleanDir}/ep${epInfo.ep}-1080p.mp4`;

    return [
      {
        url: videoUrl,
        originalUrl: videoUrl,
        quality: "1080p",
        headers: this.buildHeaders(videoUrl),
        subtitles: [],
      },
    ];
  }
}
