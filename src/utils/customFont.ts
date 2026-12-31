export type FontPresetId =
  | "solaimanlipi"
  | "notosans"
  | "hindsiliguri"
  | "notoserif"
  | "kalpurush"
  | "nikosh"
  | "mina"
  | "atma"
  | "galada"
  | "sutonnymj"
  | "custom";

export interface FontSettings {
  defaultFont: FontPresetId;
  customFontName: string;
  customFontDataUrl?: string | null;
  customFontFileName?: string | null;
  fontSchemaVersion?: number;
}

export const FONT_STORAGE_KEY = "ishkool_font_settings";
export const FONT_UPDATED_EVENT = "ishkool:font-updated";
const CURRENT_FONT_SCHEMA_VERSION = 2;

export const UNICODE_BENGALI_STACK =
  "'SolaimanLipi', 'Noto Sans Bengali', 'Hind Siliguri', sans-serif";

export const DEFAULT_FONT_SETTINGS: FontSettings = {
  defaultFont: "solaimanlipi",
  customFontName: "",
  customFontDataUrl: null,
  customFontFileName: null,
  fontSchemaVersion: CURRENT_FONT_SCHEMA_VERSION,
};

export const FONT_PRESET_OPTIONS: Array<{
  id: FontPresetId;
  label: string;
  previewStack: string;
}> = [
  {
    id: "solaimanlipi",
    label: "SolaimanLipi / Noto Sans (ডিফল্ট Unicode)",
    previewStack: UNICODE_BENGALI_STACK,
  },
  {
    id: "notosans",
    label: "Noto Sans Bengali (ক্লিন Unicode)",
    previewStack: "'Noto Sans Bengali', 'Hind Siliguri', sans-serif",
  },
  {
    id: "hindsiliguri",
    label: "Hind Siliguri (মডার্ন স্যান্স)",
    previewStack: "'Hind Siliguri', 'Noto Sans Bengali', sans-serif",
  },
  {
    id: "notoserif",
    label: "Noto Serif Bengali (ক্লাসিক সেরিফ)",
    previewStack: "'Noto Serif Bengali', 'Georgia', serif",
  },
  {
    id: "kalpurush",
    label: "Kalpurush (কালপুরুষ Unicode)",
    previewStack: "'Kalpurush', 'Noto Serif Bengali', 'SolaimanLipi', serif",
  },
  {
    id: "nikosh",
    label: "Nikosh (নিকোশ সরকারি Unicode)",
    previewStack: "'Nikosh', 'NikoshBAN', 'Noto Serif Bengali', 'SolaimanLipi', serif",
  },
  {
    id: "mina",
    label: "Mina (মিনা)",
    previewStack: "'Mina', 'Hind Siliguri', sans-serif",
  },
  {
    id: "atma",
    label: "Atma (হ্যান্ডরাইটিং)",
    previewStack: "'Atma', 'Hind Siliguri', cursive, sans-serif",
  },
  {
    id: "galada",
    label: "Galada (ডেকোরেটিভ)",
    previewStack: "'Galada', 'Noto Serif Bengali', cursive, sans-serif",
  },
  {
    id: "sutonnymj",
    label: "SutonnyMJ (Bijoy ANSI — ইউনিকোড লেখায় ভাঙতে পারে)",
    previewStack: "'SutonnyMJ', 'SutonnyOMJ', 'Noto Sans Bengali', sans-serif",
  },
  {
    id: "custom",
    label: "কাস্টম ফন্ট (নিজস্ব ফন্ট)",
    previewStack: UNICODE_BENGALI_STACK,
  },
];

const CUSTOM_FONT_STYLE_ID = "ishkool-custom-font-face";
const UPLOADED_FONT_ALIAS = "IshkoolCustomFont";

export function loadFontSettings(): FontSettings {
  try {
    const raw = localStorage.getItem(FONT_STORAGE_KEY);
    if (!raw) return DEFAULT_FONT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<FontSettings>;

    // One-time migration: old saved default "sutonnymj" broke Unicode i/ii/iii, —, ×, m/s²
    const needsMigration =
      (parsed.fontSchemaVersion || 1) < CURRENT_FONT_SCHEMA_VERSION &&
      parsed.defaultFont === "sutonnymj";

    const normalized: FontSettings = {
      defaultFont: needsMigration
        ? "solaimanlipi"
        : parsed.defaultFont || "solaimanlipi",
      customFontName: typeof parsed.customFontName === "string" ? parsed.customFontName : "",
      customFontDataUrl: parsed.customFontDataUrl || null,
      customFontFileName: parsed.customFontFileName || null,
      fontSchemaVersion: CURRENT_FONT_SCHEMA_VERSION,
    };

    if (needsMigration) {
      localStorage.setItem(FONT_STORAGE_KEY, JSON.stringify(normalized));
    }

    return normalized;
  } catch {
    return DEFAULT_FONT_SETTINGS;
  }
}

export function saveFontSettings(settings: FontSettings): void {
  const stamped: FontSettings = {
    ...settings,
    fontSchemaVersion: CURRENT_FONT_SCHEMA_VERSION,
  };
  try {
    localStorage.setItem(FONT_STORAGE_KEY, JSON.stringify(stamped));
  } catch (err) {
    console.warn("Failed to persist font settings to localStorage:", err);
  }
  registerCustomFont(stamped);
  window.dispatchEvent(new CustomEvent<FontSettings>(FONT_UPDATED_EVENT, { detail: stamped }));
}

function getFontFormat(fileName?: string | null, dataUrl?: string | null): string {
  const ref = `${fileName || ""} ${dataUrl || ""}`.toLowerCase();
  if (ref.includes("woff2")) return "woff2";
  if (ref.includes("woff")) return "woff";
  if (ref.includes("otf") || ref.includes("opentype")) return "opentype";
  return "truetype";
}

export function registerCustomFont(settings: FontSettings): void {
  if (typeof document === "undefined") return;
  const existing = document.getElementById(CUSTOM_FONT_STYLE_ID);

  if (!settings.customFontDataUrl) {
    if (existing) existing.remove();
    return;
  }

  const format = getFontFormat(settings.customFontFileName, settings.customFontDataUrl);
  const safeName =
    (settings.customFontName || UPLOADED_FONT_ALIAS).replace(/['"\\]/g, "").trim() ||
    UPLOADED_FONT_ALIAS;
  const css = `
    @font-face {
      font-family: '${UPLOADED_FONT_ALIAS}';
      src: url('${settings.customFontDataUrl}') format('${format}');
      font-display: swap;
    }
    @font-face {
      font-family: '${safeName}';
      src: url('${settings.customFontDataUrl}') format('${format}');
      font-display: swap;
    }
  `;

  if (existing) {
    existing.textContent = css;
  } else {
    const styleEl = document.createElement("style");
    styleEl.id = CUSTOM_FONT_STYLE_ID;
    styleEl.textContent = css;
    document.head.appendChild(styleEl);
  }
}

export function resolveCustomFontFamily(settings: FontSettings): string {
  const typedName = settings.customFontName?.replace(/['"\\]/g, "").trim();
  const parts: string[] = [];
  if (settings.customFontDataUrl) {
    parts.push(`'${UPLOADED_FONT_ALIAS}'`);
  }
  if (typedName) {
    parts.push(`'${typedName}'`);
  }
  parts.push("'SolaimanLipi'", "'Noto Sans Bengali'", "'Hind Siliguri'", "sans-serif");
  return parts.join(", ");
}

export function resolveFontCssStack(fontId: string | undefined, settings?: FontSettings): string {
  const activeSettings = settings || loadFontSettings();
  const key = (fontId || activeSettings.defaultFont || "solaimanlipi").toLowerCase();

  if (key === "custom") return resolveCustomFontFamily(activeSettings);
  if (key === "solaimanlipi" || key === "default" || key === "bangla") {
    return UNICODE_BENGALI_STACK;
  }
  if (key === "notosans" || key === "noto sans bengali") {
    return "'Noto Sans Bengali', 'SolaimanLipi', 'Hind Siliguri', sans-serif";
  }
  if (key === "hindsiliguri" || key === "sans" || key === "hind siliguri") {
    return "'Hind Siliguri', 'Noto Sans Bengali', sans-serif";
  }
  if (key === "notoserif" || key === "serif" || key === "noto serif bengali") {
    return "'Noto Serif Bengali', 'Georgia', serif";
  }
  if (key === "kalpurush") {
    return "'Kalpurush', 'Noto Serif Bengali', 'SolaimanLipi', serif";
  }
  if (key === "nikosh") {
    return "'Nikosh', 'NikoshBAN', 'Noto Serif Bengali', 'SolaimanLipi', serif";
  }
  if (key === "plus jakarta sans") return "'Plus Jakarta Sans', 'Hind Siliguri', sans-serif";
  if (key === "mina") return "'Mina', 'Hind Siliguri', sans-serif";
  if (key === "atma") return "'Atma', 'Hind Siliguri', cursive, sans-serif";
  if (key === "galada") return "'Galada', 'Noto Serif Bengali', cursive, sans-serif";
  if (key === "sutonnymj") {
    return "'SutonnyMJ', 'SutonnyOMJ', 'Noto Sans Bengali', 'Hind Siliguri', sans-serif";
  }
  if (key === "english") return "'Inter', 'Plus Jakarta Sans', sans-serif";
  if (key === "mono") return "'Fira Code', 'JetBrains Mono', monospace";

  return `'${fontId?.replace(/['"\\]/g, "").trim()}', 'SolaimanLipi', 'Noto Sans Bengali', 'Hind Siliguri', sans-serif`;
}
