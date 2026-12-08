const attr = (t, e) => String(t?.attr(e) || "").trim(),
  text = (t) => String(t?.text || "").trim(),
  utf8 = (t) => {
    if (!t) return "";
    if (/[\uac00-\ud7a3]/.test(t)) return t;
    try {
      return decodeURIComponent(escape(t));
    } catch (e) {
      try {
        return decodeURIComponent(t);
      } catch (err) {
        return t;
      }
    }
  };

class DefaultExtension extends MProvider {
  constructor() {
    super();
    this._memPref = {};
  }

  get supportsLatest() {
    return true;
  }

  get sourceKey() {
    return String(this.source?.id || "default");
  }

  pref(t) {
    try {
      const sp = new SharedPreferences();
      let val;
      if (typeof sp.getString === "function") {
        val = sp.getString(t, "");
      }
      if ((val === null || val === undefined || val === "") && typeof sp.get === "function") {
        val = sp.get(t);
      }
      if (val !== null && val !== undefined && String(val).trim() !== "") {
        return String(val).trim();
      }
    } catch (e) {}
    return Object.prototype.hasOwnProperty.call(this._memPref, t) ? String(this._memPref[t] ?? "").trim() : "";
  }

  setPref(t, val) {
    const str = String(val ?? "");
    this._memPref[t] = str;
    try {
      const sp = new SharedPreferences();
      if (typeof sp.setString === "function") {
        sp.setString(t, str);
      }
      if (typeof sp.set === "function") {
        sp.set(t, str);
      }
    } catch (e) {}
  }

  _decodeSavedCat(raw, fallback) {
    if (raw === undefined || raw === null || raw === "") return fallback;
    if (raw === "__ALL__") return "";
    return raw;
  }

  _encodeSavedCat(cat) {
    return cat === "" ? "__ALL__" : String(cat);
  }

  get params() {
    const sourceId = Number(this.source?.id);

    let mapped = {
      board: "somisoft",
      category: "",
      popularCategory: "",
      categories: [
        ["", "전체"],
        ["dmXhWHD_fpPMT7WB-R3Pyb", "동인"],
        ["a68zpi8rFxRkr58kDe7jCb", "야짤"]
      ]
    };

    if (sourceId === 16283411) {
      mapped = {
        board: "somisoft",
        category: "",
        popularCategory: "",
        categories: [
          ["", "전체"],
          ["dmXhWHD_fpPMT7WB-R3Pyb", "동인"],
          ["a68zpi8rFxRkr58kDe7jCb", "야짤"]
        ]
      };
    } else if (sourceId === 24389802) {
      mapped = {
        board: "trickal1557",
        category: "",
        popularCategory: "",
        categories: [
          ["", "전체"],
          ["bTeK6XoT9sRAz938hRTkab", "작품"],
          ["an4TiddUSCOJ9_YWrVZAab", "요청 번역본"]
        ]
      };
    } else if (sourceId === 83418683) {
      mapped = {
        board: "individual",
        category: "",
        popularCategory: "",
        categories: [
          ["", "전체"],
          ["dQ6qVQ3qTvIZD4nKw-UAab", "동인(신)"],
          ["b-A6llERfpMqP-dS7nB5Sb", "동양(구)"],
          ["dZtlVxLcquH-v_oqlLB5Sb", "단행"],
          ["bukO7--JVHNZf5KJBkCP0b", "CG"],
          ["dFD2-FuvY5HJTZ9kNg9Aab", "AIGennerrated"],
          ["cRGYRbyigHIx57plhHR6eb", "구매보급"],
          ["cYi0VRKW2TMO983U-nB5Sb", "구매보급(다함께번역)"]
        ]
      };
    } else if (sourceId === 49270178) {
      mapped = {
        board: "mechatrans",
        category: "",
        popularCategory: "",
        categories: [
          ["", "전체"],
          ["bujaYWT4PlHpb0329fTkab", "동인_창작(26.09~)"],
          ["cZwYdPVAx5MGf63icYpPCb", "동인_팬픽"],
          ["daM2Y7xTV2JeTWRHzMm6ab", "상업_연재(26.08~)"],
          ["cbkGjcJ1uvLZb42yoYpPCb", "상업_단행"],
          ["c5_JU5Qi_uTyj714gYpPCb", "CG, 일러스트"],
          ["dvrSTgUy3mVMP1IOA3A58b", "보충_종합"],
          ["ctfBatChOKG0b-h4EYpPCb", "기타 작품"],
          ["dnz71yseUiUJPZlGY3A58b", "동인_창작(26.04~26.09)"],
          ["bLDVYJ1UPyGtz-4h_YpPCb", "동인_창작(25.06~26.04)"],
          ["aLSLt5AcH1Iof83ykYpPCb", "상업_연재(25.06~26.08)"]
        ]
      };
    } else if (sourceId === 45937021) {
      mapped = {
        board: "toiletpaper45",
        category: "",
        popularCategory: "",
        categories: [
          ["", "전체"],
          ["a-uYYWJIqzR7D0LHuFlQib", "동인"],
          ["b-A6llERfpMqP-dS7nB5Sb", "시리즈"],
          ["toiletpaper45?category=brgJ1asIgbK2n_hk5Pnkib", "로리"],
          ["dOFieslNl1QdH8tUSDlQib", "TS"],
          ["dtLXa_rXyUH4544Almmkib", "이상성욕"],
          ["cE6nlAtGVmP0r4oa4KlQib", "짤"],
          ["daru1s2RjURPP_I_Benkib", "취향 짤"],
          ["cA4rOE9uUyR3DZTKjYpkib", "버튜버"]
        ]
      };
    } else if (sourceId === 86153710) {
      mapped = {
        board: "qwerrewq",
        category: "",
        popularCategory: "",
        categories: [
          ["", "전체"],
          ["atCAYEjdHXV6vXwUG5XQeb", "동인"],
          ["aZn5dmqyrJR5v5ybwB9keb", "순애"],
          ["dWMdooER1GTO945ZwHYAeb", "근친"],
          ["cTnlBXEXziT1fZhW46XQeb", "NTR"],
          ["blb2i4hSwsT3j8X7q0Z6eb", "상식개변(최면)"]
        ]
      };
    } else if (sourceId === 16283401) {
      mapped = {
        board: "lolita",
        category: "",
        popularCategory: "",
        categories: [
          ["", "전체"],
          ["dMUO_mkr_0M197FdeoE5Wb", "일반"],
          ["cIgVZ8ye_xLuX86NSCnjWb", "짤"],
          ["b35FOjZyNVUt1XGSmiE5Wb", "영상"],
          ["aJd_j2omqbGm969bCDnjWb", "AI"],
          ["ccB1lDDxurTTr0nCCDnjWb", "이상성욕/호불호"]
        ]
      };
    } else if (sourceId === 19374012) {
      mapped = {
        board: "nymphet",
        category: "",
        popularCategory: "",
        categories: [
          ["", "전체"],
          ["bZ_NVw32Z1OF5l8UTki3Ot", "일반"],
          ["brHt1miPcQR1v_ouM71PGb", "일러"],
          ["d-Twk5x39AJFfWo0wZ35yb", "창작"],
          ["a__eUZ8m0_SlD7uhxE4Pyb", "야짤"],
          ["bcy-RoFubmVnDZGNBE4Pyb", "이상성욕"],
          ["bIIvFx5RCsMDj7SYk51PGb", "AI"],
          ["cQWgS7_dbiNPf8uAs61PGb", "동인"]
        ]
      };      
    }

    const category = this._decodeSavedCat(this.pref(`category_${this.sourceKey}`), mapped.category);
    const popularCategory = this._decodeSavedCat(this.pref(`popularCategory_${this.sourceKey}`), mapped.popularCategory);

    const savedPopBest = this.pref(`popularBest_${this.sourceKey}`);
    const popularBest = savedPopBest === "0" ? false : true;

    const savedLatestBest = this.pref(`latestBest_${this.sourceKey}`);
    const latestBest = savedLatestBest === "1" ? true : false;

    const categories = Array.isArray(mapped.categories) ? mapped.categories : [];

    return {
      board: mapped.board,
      category,
      popularCategory,
      popularBest,
      latestBest,
      categories
    };
  }

  get board() {
    const { board: t } = this.params;
    if (!t || !/^[A-Za-z0-9_-]+$/.test(t)) {
      throw new Error("게시판 ID가 없습니다. 설정 또는 ID를 확인하세요.");
    }
    return `/s/${t}`;
  }

  validateCategory(t) {
    const val = String(t ?? "").trim();
    if (val === "") return "";
    if (!/^[A-Za-z0-9_-]+$/.test(val)) {
      throw new Error("카테고리 ID가 없습니다. 설정 또는 ID를 확인하세요.");
    }
    return val;
  }

  _categoryLabel(catValue) {
    const found = (this.params.categories || []).find(([id]) => String(id) === String(catValue));
    return found ? found[1] : (catValue || "전체");
  }

  _readFilterValue(filters, type, fallbackValue) {
    if (!filters) return fallbackValue;
    const list = Array.isArray(filters) ? filters : Object.values(filters);
    const filter = list.find((f) => {
      if (!f) return false;
      if (type === "mode") return f.type === "mode" || f.name === "목록";
      if (type === "category") return f.type === "category" || f.name === "카테고리";
      if (type === "tabSave") return f.type === "tabSave" || f.name === "인기/최신 탭 저장";
      return f.type === type || f.name === type;
    });
    if (!filter) return fallbackValue;

    const state = filter.state;
    const vals = filter.values;

    if (Array.isArray(vals) && vals.length) {
      const idx = typeof state === "number" ? state : Number(state);
      if (Number.isInteger(idx) && idx >= 0 && idx < vals.length) {
        const item = vals[idx];
        if (item && typeof item === "object" && "value" in item) {
          return String(item.value ?? "");
        }
        return String(item ?? "");
      }
      if (typeof state === "string" && state !== "") {
        const matchedObj = vals.find((v) => v && typeof v === "object" && (v.name === state || v.value === state));
        if (matchedObj) return String(matchedObj.value ?? "");
        if (vals.includes(state)) return state;
      }
    }

    if (state && typeof state === "object" && "value" in state) {
      return String(state.value ?? "");
    }
    return fallbackValue;
  }

  getFilterList() {
    const cats = this.params.categories || [];
    const list = [
      {
        type_name: "SelectFilter",
        type: "mode",
        name: "목록",
        state: 0,
        values: [
          { type_name: "SelectOption", name: "최신 (전체글)", value: "0" },
          { type_name: "SelectOption", name: "인기 (개념글)", value: "1" }
        ]
      }
    ];
    if (cats.length) {
      list.push({
        type_name: "SelectFilter",
        type: "category",
        name: "카테고리",
        state: 0,
        values: cats.map(([val, label]) => ({
          type_name: "SelectOption",
          name: String(label),
          value: String(val)
        }))
      });
      list.push({
        type_name: "SelectFilter",
        type: "tabSave",
        name: "인기/최신 탭 저장",
        state: 0,
        values: [
          { type_name: "SelectOption", name: "저장하지 않음", value: "0" },
          { type_name: "SelectOption", name: "선택한 탭을 인기 탭에 저장", value: "1" },
          { type_name: "SelectOption", name: "선택한 탭을 최신 탭에 저장", value: "2" },
          { type_name: "SelectOption", name: "인기 탭 기본값 복원", value: "3" },
          { type_name: "SelectOption", name: "최신 탭 기본값 복원", value: "4" },
          { type_name: "SelectOption", name: "두 탭 모두 기본값 복원", value: "5" }
        ]
      });
    }
    return list;
  }

  getHeaders() {
    return { "User-Agent": "Mozilla/5.0", Referer: "https://kone.gg/" };
  }

  postPath(t) {
    const e = String(t)
      .replace(/&amp;/g, "&")
      .replace(/^https:\/\/kone\.gg(?=\/)/, "")
      .split(/[?#]/)[0];
    if (!/^\/s\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(e)) throw new Error("Kone 게시글 주소가 아닙니다.");
    return e;
  }

  imageUrl(t) {
    const e = attr(t, "src");
    return /^https:\/\/[^\s\\]+$/.test(e) ? e : "";
  }

  async document(t) {
    const e = this._client || (this._client = new Client({ timeout: 20, connectTimeout: 5 })),
      r = await e.get(this.source.baseUrl + t, this.getHeaders());
    if (200 !== r.statusCode) throw new Error(`Kone 요청에 실패했습니다 (HTTP ${r.statusCode}).`);
    if (/<title>\s*Just a moment|id=["']cf-chl/i.test(r.body))
      throw new Error("WebView에서 사이트 인증을 완료한 후 다시 시도해 주세요.");
    return new Document(utf8(r.body).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")).body;
  }

  async list(t, e = "", r, fixedCategory = null, fixedPopular = null) {
    if (!Number.isSafeInteger(t) || t < 1) throw new Error("올바른 페이지 번호가 아닙니다.");
    const s = this.board,
      fallbackCat = fixedCategory !== null ? fixedCategory : this.params.category,
      rawCat = fixedCategory !== null ? fixedCategory : this._readFilterValue(r, "category", fallbackCat),
      i = this.validateCategory(rawCat),
      isBest = fixedPopular !== null ? fixedPopular : this._readFilterValue(r, "mode", "0") === "1";

    const n = String(e || "").trim().slice(0, 128);
    let notice = "";

    if (fixedCategory === null && t === 1 && r) {
      const action = this._readFilterValue(r, "tabSave", "0");
      const label = this._categoryLabel(i);
      const modeLabel = isBest ? "인기(개념글)" : "최신(전체글)";

      if (action === "1") {
        this.setPref(`popularCategory_${this.sourceKey}`, this._encodeSavedCat(i));
        this.setPref(`popularBest_${this.sourceKey}`, isBest ? "1" : "0");
        notice = `[인기 탭 저장] ${label} · ${modeLabel}`;
      } else if (action === "2") {
        this.setPref(`category_${this.sourceKey}`, this._encodeSavedCat(i));
        this.setPref(`latestBest_${this.sourceKey}`, isBest ? "1" : "0");
        notice = `[최신 탭 저장] ${label} · ${modeLabel}`;
      } else if (action === "3") {
        this.setPref(`popularCategory_${this.sourceKey}`, "");
        this.setPref(`popularBest_${this.sourceKey}`, "");
        notice = `[인기 탭 기본값 복원]`;
      } else if (action === "4") {
        this.setPref(`category_${this.sourceKey}`, "");
        this.setPref(`latestBest_${this.sourceKey}`, "");
        notice = `[최신 탭 기본값 복원]`;
      } else if (action === "5") {
        this.setPref(`popularCategory_${this.sourceKey}`, "");
        this.setPref(`popularBest_${this.sourceKey}`, "");
        this.setPref(`category_${this.sourceKey}`, "");
        this.setPref(`latestBest_${this.sourceKey}`, "");
        notice = `[모두 기본값 복원]`;
      } else if (!n) {
        this.setPref(`latestBest_${this.sourceKey}`, isBest ? "1" : "0");
      }
    }

    const queryParts = [];
    if (i) queryParts.push(`category=${i}`);
    if (isBest) queryParts.push("mode=hot");
    queryParts.push(`p=${t}`);
    if (n) queryParts.push(`q=${encodeURIComponent(n)}`);

    const o = await this.document(`${s}?${queryParts.join("&")}`),
      c = new Map();

    if (notice) {
      c.set("__notice__", { name: notice, link: `${s}/notice`, imageUrl: "" });
    }

    const rawArticles = o.select('a[class*="group/article"]');
    for (const item of rawArticles) {
      if (item.selectFirst(".lucide-pin")?.className) continue;
      const title = attr(item.selectFirst("div[title]"), "title");
      if (!title) continue;
      let link;
      try {
        link = this.postPath(attr(item, "href"));
      } catch (err) {
        continue;
      }
      if (!link.startsWith(s + "/")) continue;

      const matchedImg = item.select("img").find((imgEl) => attr(imgEl, "alt") === title) || item.selectFirst("img");
      const img = this.imageUrl(matchedImg);
      if (!img) continue;

      c.has(link) || c.set(link, { name: title, link, imageUrl: img });
    }

    const l =
      rawArticles.length > 0 &&
      o.select("a[href]").some((aEl) => {
        const href = attr(aEl, "href").replace(/&amp;/g, "&");
        const hasCat = i ? href.includes(`category=${i}`) : true;
        const hasHot = isBest ? href.includes("mode=hot") : true;
        return hasCat && hasHot && new RegExp(`[?&]p=${t + 1}(?:&|$)`).test(href);
      });

    return { list: [...c.values()], hasNextPage: l };
  }

  getPopular(t) {
    return this.list(t, "", null, this.params.popularCategory, this.params.popularBest);
  }

  getLatestUpdates(t) {
    return this.list(t, "", null, this.params.category, this.params.latestBest);
  }

  search(t, e, r) {
    return this.list(e, t, r, null, null);
  }

  images(t) {
    return [...new Set(t.select(".article-prose .image-view-wrapper img").map((t) => this.imageUrl(t)).filter(Boolean))];
  }

  async getDetail(t) {
    const e = this.postPath(t),
      r = await this.document(e),
      s = text(r.selectFirst("header h1"));
    if (!s) throw new Error("게시글을 찾을 수 없습니다. 삭제 또는 접근 제한 여부를 확인해 주세요.");
    return {
      name: s,
      link: e,
      imageUrl: this.images(r)[0] || "",
      status: 1,
      author: attr(r.selectFirst('header a[aria-label][href^="/u/"]'), "aria-label"),
      description: text(r.selectFirst(".article-prose")).slice(0, 1e3),
      chapters: [{ name: s, url: e }],
    };
  }

  async getPageList(t) {
    const e = this.images(await this.document(this.postPath(t)));
    if (!e.length) throw new Error("게시글 본문에 표시할 이미지가 없습니다.");
    return e.map((t) => ({ url: t, headers: this.getHeaders() }));
  }
}
