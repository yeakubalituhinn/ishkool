// @ts-ignore
import html2pdf from "html2pdf.js";

// Pure JS mathematical converter from OKLCH to sRGB (fallback for environments without native oklch parsing)
function oklchToRgb(l: number, c: number, h: number): [number, number, number] {
  const hRad = (h * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_lms = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_lms = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_lms = l - 0.0894841775 * a - 1.291485548 * b;

  const l_cube = l_lms * l_lms * l_lms;
  const m_cube = m_lms * m_lms * m_lms;
  const s_cube = s_lms * s_lms * s_lms;

  const r_lin = +4.0767416621 * l_cube - 3.3077115913 * m_cube + 0.2309699292 * s_cube;
  const g_lin = -1.2684380046 * l_cube + 2.6097574011 * m_cube - 0.3413193965 * s_cube;
  const b_lin = -0.0041960863 * l_cube - 0.7034186147 * m_cube + 1.707614701 * s_cube;

  const gamma = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    if (clamped <= 0.0031308) return clamped * 12.92;
    return 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  };

  const r = Math.min(255, Math.max(0, Math.round(gamma(r_lin) * 255)));
  const g = Math.min(255, Math.max(0, Math.round(gamma(g_lin) * 255)));
  const bSrgb = Math.min(255, Math.max(0, Math.round(gamma(b_lin) * 255)));
  return [r, g, bSrgb];
}

export function parseOklchString(str: string): string {
  const oklchRegex = /oklch\(\s*([0-9.]+%?)\s+([0-9.]+)\s+([0-9.]+|none)(?:\s*\/\s*([0-9.]+%?))?\s*\)/gi;
  return str.replace(oklchRegex, (match, lStr, cStr, hStr, aStr) => {
    try {
      const l = lStr.endsWith("%") ? parseFloat(lStr) / 100 : parseFloat(lStr);
      const c = parseFloat(cStr);
      const h = hStr === "none" ? 0 : parseFloat(hStr);
      const [r, g, b] = oklchToRgb(l, c, h);
      if (aStr) {
        const a = aStr.endsWith("%") ? parseFloat(aStr) / 100 : parseFloat(aStr);
        return `rgba(${r}, ${g}, ${b}, ${a})`;
      }
      return `rgb(${r}, ${g}, ${b})`;
    } catch {
      return match;
    }
  });
}

function hasUnsupportedColorFn(str: string): boolean {
  return /oklch\(|oklab\(|color-mix\(/i.test(str);
}

// Convert oklch / oklab / color-mix expressions to standard rgb/rgba via a canvas/style probe
function createColorSanitizer(rawGetComputedStyle: typeof window.getComputedStyle) {
  const cache = new Map<string, string>();
  const probe = document.createElement("span");
  probe.style.display = "none";
  document.body.appendChild(probe);

  const resolveExpr = (expr: string): string => {
    if (cache.has(expr)) return cache.get(expr)!;
    let resolved = expr;

    if (/^oklch\(/i.test(expr)) {
      const parsed = parseOklchString(expr);
      if (parsed !== expr && /^rgba?\(/i.test(parsed)) {
        cache.set(expr, parsed);
        return parsed;
      }
    }

    try {
      probe.style.color = "";
      probe.style.color = expr;
      const computed = rawGetComputedStyle.call(window, probe).color;
      if (computed && /^rgba?\(/i.test(computed)) {
        resolved = computed;
      } else {
        resolved = "transparent";
      }
    } catch {
      resolved = "transparent";
    }

    cache.set(expr, resolved);
    return resolved;
  };

  // Strip @supports (color: color-mix(...)) blocks so Tailwind v4's built-in hex/rgba fallback rules win cleanly
  const stripColorMixSupports = (css: string): string => {
    const marker = /@supports\s*\([^)]*color-mix\([^)]*\)[^)]*\)\s*\{/gi;
    let out = "";
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = marker.exec(css)) !== null) {
      out += css.slice(lastIndex, match.index);
      let depth = 1;
      let i = marker.lastIndex;
      while (i < css.length && depth > 0) {
        if (css[i] === "{") depth++;
        else if (css[i] === "}") depth--;
        i++;
      }
      lastIndex = i;
      marker.lastIndex = i;
    }

    out += css.slice(lastIndex);
    return out;
  };

  // Replace nested color functions safely from innermost or balanced parens
  const sanitizeString = (input: string): string => {
    if (!input || !hasUnsupportedColorFn(input)) return input;
    if (input.includes("@supports") && /color-mix\(/i.test(input)) {
      input = stripColorMixSupports(input);
    }
    if (input.includes("oklch(")) {
      input = parseOklchString(input);
    }
    if (!hasUnsupportedColorFn(input)) return input;

    // Balanced-paren scanner for remaining oklab(...) / color-mix(...) / oklch(...)
    const fnStart = /(oklch|oklab|color-mix)\(/i;
    let result = input;
    let guard = 0;
    while (fnStart.test(result) && guard++ < 60) {
      const match = fnStart.exec(result);
      if (!match) break;
      const startIdx = match.index;
      let depth = 0;
      let endIdx = -1;
      for (let i = startIdx; i < result.length; i++) {
        if (result[i] === "(") depth++;
        else if (result[i] === ")") {
          depth--;
          if (depth === 0) {
            endIdx = i;
            break;
          }
        }
      }
      if (endIdx === -1) break;
      const expr = result.slice(startIdx, endIdx + 1);
      const replacement = resolveExpr(expr);
      result = result.slice(0, startIdx) + replacement + result.slice(endIdx + 1);
    }
    return result;
  };

  const cleanup = () => {
    if (probe.parentNode) probe.parentNode.removeChild(probe);
  };

  return { sanitizeString, cleanup };
}

function sanitizeStylesheets(sanitizeString: (s: string) => string): () => void {
  const tempStyleElements: HTMLStyleElement[] = [];
  const disabledSheets: CSSStyleSheet[] = [];

  try {
    const sheets = Array.from(document.styleSheets);
    for (const sheet of sheets) {
      try {
        let cssText = "";
        try {
          const rules = sheet.cssRules || (sheet as any).rules;
          if (rules) {
            cssText = Array.from(rules)
              .map((r: any) => r.cssText)
              .join("\n");
          }
        } catch {
          if (sheet.ownerNode) {
            cssText = sheet.ownerNode.textContent || "";
          }
        }

        if (cssText && hasUnsupportedColorFn(cssText)) {
          const converted = sanitizeString(cssText);
          const newStyle = document.createElement("style");
          newStyle.textContent = converted;
          newStyle.setAttribute("data-sanitized-pdf", "true");
          document.head.appendChild(newStyle);
          tempStyleElements.push(newStyle);
          sheet.disabled = true;
          disabledSheets.push(sheet);
        }
      } catch {
        // ignore unreadable stylesheet
      }
    }
  } catch {
    // ignore top-level sheet enumeration issue
  }

  return () => {
    tempStyleElements.forEach((el) => el.remove());
    disabledSheets.forEach((sheet) => {
      try {
        sheet.disabled = false;
      } catch {
        // ignore
      }
    });
  };
}

/**
 * html2canvas breaks catastrophically on CSS `column-count >= 2` (collapsing text into 1-char strips
 * and mis-painting backgrounds across columns). Inside the detached PDF clone only, convert
 * multi-column containers into balanced side-by-side flex columns with the same gap & divider rule.
 */
function convertMultiColumnForCanvas(clone: HTMLElement) {
  const candidates = Array.from(clone.querySelectorAll<HTMLElement>("[data-pdf-columns]"));
  for (const container of candidates) {
    const colCount = Math.max(1, parseInt(container.getAttribute("data-pdf-columns") || "1", 10) || 1);
    if (colCount < 2) continue;

    const gapPx = Math.max(0, parseInt(container.getAttribute("data-pdf-column-gap") || "20", 10) || 20);
    const hasRule = container.getAttribute("data-pdf-column-rule") === "1";

    // Flatten sections into atomic blocks while keeping each section header attached to its first item
    const units: HTMLElement[] = [];
    const directChildren = Array.from(container.children) as HTMLElement[];

    for (const child of directChildren) {
      if (child.getAttribute("data-pdf-section") === "true") {
        const inner = Array.from(child.children) as HTMLElement[];
        for (let i = 0; i < inner.length; i++) {
          const item = inner[i];
          if (item.getAttribute("data-pdf-section-header") === "true" && i + 1 < inner.length) {
            const pair = document.createElement("div");
            pair.style.breakInside = "avoid";
            pair.style.pageBreakInside = "avoid";
            pair.appendChild(item.cloneNode(true));
            pair.appendChild(inner[i + 1].cloneNode(true));
            units.push(pair);
            i += 1;
          } else {
            const cloned = item.cloneNode(true) as HTMLElement;
            cloned.style.breakInside = "avoid";
            cloned.style.pageBreakInside = "avoid";
            units.push(cloned);
          }
        }
      } else {
        units.push(child.cloneNode(true) as HTMLElement);
      }
    }

    if (units.length === 0) continue;

    // Preserve text styles (lineHeight, fontSize, etc.) and replace CSS multi-column with flex columns
    container.style.columnCount = "";
    container.style.columnGap = "";
    container.style.columnRule = "none";
    container.style.display = "flex";
    container.style.flexDirection = "row";
    container.style.alignItems = "flex-start";
    container.style.gap = `${gapPx}px`;
    container.style.width = "100%";
    container.style.boxSizing = "border-box";
    container.innerHTML = "";

    const columns: HTMLDivElement[] = [];
    for (let c = 0; c < colCount; c++) {
      const colEl = document.createElement("div");
      colEl.style.flex = "1 1 0%";
      colEl.style.minWidth = "0";
      colEl.style.width = `${100 / colCount}%`;
      colEl.style.boxSizing = "border-box";
      if (hasRule && c < colCount - 1) {
        colEl.style.borderRight = "1px solid #9ca3af";
        colEl.style.paddingRight = `${Math.round(gapPx / 2)}px`;
      }
      if (hasRule && c > 0) {
        colEl.style.paddingLeft = `${Math.round(gapPx / 2)}px`;
      }
      columns.push(colEl);
      container.appendChild(colEl);
    }

    if (hasRule) {
      container.style.gap = "0px";
    }

    // First distribute by measured text weight (balanced lengths prevent lopsided columns)
    const totalWeight = units.reduce((acc, el) => acc + Math.max(80, (el.textContent || "").length), 0);
    const targetPerCol = totalWeight / colCount;
    let currentCol = 0;
    let currentWeight = 0;

    units.forEach((unit, idx) => {
      const weight = Math.max(80, (unit.textContent || "").length);
      if (
        currentCol < colCount - 1 &&
        currentWeight > 0 &&
        currentWeight + weight * 0.5 > targetPerCol &&
        idx < units.length
      ) {
        currentCol += 1;
        currentWeight = 0;
      }
      columns[currentCol].appendChild(unit);
      currentWeight += weight;
    });
  }
}

function walkAndSanitizeInlineStyles(el: HTMLElement, sanitizeString: (s: string) => string) {
  try {
    const styleAttr = el.getAttribute("style");
    if (styleAttr && hasUnsupportedColorFn(styleAttr)) {
      el.setAttribute("style", sanitizeString(styleAttr));
    }
  } catch {
    // ignore SVG/non-HTML edge cases
  }
  for (let i = 0; i < el.children.length; i++) {
    walkAndSanitizeInlineStyles(el.children[i] as HTMLElement, sanitizeString);
  }
}

export function getPaperPixelDimensions(
  paperFormat: "a4" | "letter" | "legal" | "a5" = "a4",
  orientation: "portrait" | "landscape" = "portrait"
): { widthPx: number; heightPx: number; widthMm: number; heightMm: number } {
  const sizes = {
    a4: { widthPx: 794, heightPx: 1123, widthMm: 210, heightMm: 297 },
    letter: { widthPx: 816, heightPx: 1056, widthMm: 215.9, heightMm: 279.4 },
    legal: { widthPx: 816, heightPx: 1344, widthMm: 215.9, heightMm: 355.6 },
    a5: { widthPx: 559, heightPx: 794, widthMm: 148, heightMm: 210 },
  };
  const base = sizes[paperFormat] || sizes.a4;
  return orientation === "landscape"
    ? {
        widthPx: base.heightPx,
        heightPx: base.widthPx,
        widthMm: base.heightMm,
        heightMm: base.widthMm,
      }
    : base;
}

export interface SafePdfExportOptions {
  element: HTMLElement;
  filename: string;
  orientation?: "portrait" | "landscape";
  paperFormat?: "a4" | "letter" | "legal" | "a5";
  prepareClone?: (clone: HTMLElement) => void;
  pagebreak?: any;
  exactPageCount?: number;
}

export async function exportElementToPdf({
  element,
  filename,
  orientation = "portrait",
  paperFormat = "a4",
  prepareClone,
  pagebreak,
  exactPageCount,
}: SafePdfExportOptions): Promise<void> {
  const originalGetComputedStyle = window.getComputedStyle;
  const colorSanitizer = createColorSanitizer(originalGetComputedStyle);
  let restoreStyles: (() => void) | null = null;
  let exportHost: HTMLDivElement | null = null;

  try {
    restoreStyles = sanitizeStylesheets(colorSanitizer.sanitizeString);

    // Safe Proxy: pass `target` (NOT `receiver`) to Reflect.get to avoid "Illegal invocation" on native CSSStyleDeclaration getters
    window.getComputedStyle = function (elt: Element, pseudoElt?: string | null) {
      const style = originalGetComputedStyle.call(window, elt, pseudoElt);
      return new Proxy(style, {
        get(target, prop) {
          if (prop === "getPropertyValue") {
            return (propertyName: string) => {
              const raw = target.getPropertyValue(propertyName);
              if (typeof raw === "string" && hasUnsupportedColorFn(raw)) {
                return colorSanitizer.sanitizeString(raw);
              }
              return raw;
            };
          }
          const val = Reflect.get(target, prop, target);
          if (typeof val === "string" && hasUnsupportedColorFn(val)) {
            return colorSanitizer.sanitizeString(val);
          }
          if (typeof val === "function") {
            return val.bind(target);
          }
          return val;
        },
      });
    };

    const paperDims = getPaperPixelDimensions(paperFormat, orientation);
    const cloneWidth = `${paperDims.widthPx}px`;

    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.position = "relative";
    clone.style.top = "0";
    clone.style.left = "0";
    clone.style.width = cloneWidth;
    clone.style.maxWidth = cloneWidth;
    clone.style.boxShadow = "none";
    clone.style.border = "none";
    clone.style.margin = "0";
    clone.style.gap = "0";
    clone.style.rowGap = "0";
    clone.style.transform = "none";
    clone.style.background = "#ffffff";
    clone.style.color = "#000000";

    // Remove interactive / hidden-in-print controls
    clone.querySelectorAll(".print\\:hidden, .no-print, button").forEach((el) => el.remove());

    // Strip spacing on per-page wrappers so multi-page PDF has zero phantom offsets
    clone.querySelectorAll<HTMLElement>("[data-page-wrapper]").forEach((wrap) => {
      wrap.style.margin = "0";
      wrap.style.padding = "0";
    });

    // Strip preview card border & shadow from inner sheets so no stray bottom line prints in PDF
    const sheets = clone.querySelectorAll<HTMLElement>(".question-paper-sheet");
    sheets.forEach((sheet, idx) => {
      sheet.style.border = "none";
      sheet.style.boxShadow = "none";
      sheet.style.borderRadius = "0";
      sheet.style.backgroundColor = "#ffffff";
      sheet.style.color = "#0f172a";
      sheet.style.margin = "0";
      sheet.style.width = cloneWidth;
      sheet.style.maxWidth = cloneWidth;
      sheet.style.boxSizing = "border-box";
      if (sheets.length > 1) {
        // Each preview sheet corresponds to one exact physical PDF page
        sheet.style.height = `${paperDims.heightPx - 2}px`;
        sheet.style.minHeight = `${paperDims.heightPx - 2}px`;
        sheet.style.maxHeight = `${paperDims.heightPx - 2}px`;
        sheet.style.overflow = "hidden";
        if (idx < sheets.length - 1) {
          sheet.style.pageBreakAfter = "always";
          sheet.style.breakAfter = "page";
        } else {
          sheet.style.pageBreakAfter = "avoid";
          sheet.style.breakAfter = "avoid";
        }
      } else if (exactPageCount === 1) {
        // Guard against 1-2px sub-pixel overflow creating an empty trailing PDF page
        sheet.style.maxHeight = `${paperDims.heightPx - 2}px`;
        sheet.style.overflow = "hidden";
      }
    });

    if (prepareClone) {
      prepareClone(clone);
    }

    // Convert CSS multi-column layouts into html2canvas-safe side-by-side flex columns
    convertMultiColumnForCanvas(clone);

    walkAndSanitizeInlineStyles(clone, colorSanitizer.sanitizeString);

    exportHost = document.createElement("div");
    exportHost.style.position = "fixed";
    exportHost.style.left = "-10000px";
    exportHost.style.top = "0";
    exportHost.style.width = cloneWidth;
    exportHost.style.background = "#ffffff";
    exportHost.style.zIndex = "-1";
    exportHost.style.pointerEvents = "none";
    exportHost.appendChild(clone);
    document.body.appendChild(exportHost);

    // Give fonts/layout one frame to settle
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

    const html2pdfFn = typeof html2pdf === "function" ? html2pdf : (html2pdf as any)?.default;
    if (typeof html2pdfFn !== "function") {
      throw new Error("html2pdf is not resolved as a function");
    }

    const options: any = {
      margin: 0,
      filename,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        letterRendering: false,
        logging: false,
        backgroundColor: "#ffffff",
        width: paperDims.widthPx,
        windowWidth: paperDims.widthPx,
        scrollX: 0,
        scrollY: 0,
      },
      jsPDF: { unit: "mm", format: paperFormat, orientation },
      pagebreak: pagebreak || { mode: ["css", "legacy"] },
    };

    if (exactPageCount === 1) {
      clone.style.maxHeight = `${paperDims.heightPx}px`;
      clone.style.overflow = "hidden";
    }

    const worker = html2pdfFn().from(clone).set(options);
    if (exactPageCount && exactPageCount > 0) {
      await worker
        .toPdf()
        .get("pdf")
        .then((pdf: any) => {
          const total = typeof pdf?.internal?.getNumberOfPages === "function"
            ? pdf.internal.getNumberOfPages()
            : 0;
          for (let p = total; p > exactPageCount; p--) {
            pdf.deletePage(p);
          }
        })
        .save();
    } else {
      await worker.save();
    }
  } finally {
    window.getComputedStyle = originalGetComputedStyle;
    if (exportHost && exportHost.parentNode) {
      exportHost.parentNode.removeChild(exportHost);
    }
    if (restoreStyles) restoreStyles();
    colorSanitizer.cleanup();
  }
}
