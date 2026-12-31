import React from "react";
import { toBanglaNum } from "../data/banglaQuestions";

export type WatermarkMode = "text" | "logo" | "both";

export interface WatermarkConfig {
  enabled: boolean;
  mode: WatermarkMode;
  text: string;
  opacity: number; // 3 - 30 (%)
  size: number; // 24 - 120 (px)
  angle: number; // -60 to 60 (deg)
  color: string; // hex
  repeat: boolean;
}

export const WATERMARK_COLORS = [
  { label: "কালো", value: "#0f172a" },
  { label: "টিল", value: "#0d9488" },
  { label: "এমেরাল্ড", value: "#065f46" },
  { label: "ইন্ডিগো", value: "#3730a3" },
  { label: "ক্রিমসন", value: "#9f1239" },
];

export const DEFAULT_WATERMARK_CONFIG: WatermarkConfig = {
  enabled: false,
  mode: "text",
  text: "",
  opacity: 8,
  size: 56,
  angle: -35,
  color: "#0f172a",
  repeat: false,
};

interface OverlayProps {
  config: WatermarkConfig;
  fallbackText: string;
  schoolLogo?: string | null;
}

export default function PaperWatermarkOverlay({
  config,
  fallbackText,
  schoolLogo,
}: OverlayProps) {
  if (!config.enabled) return null;

  const displayText = (config.text || "").trim() || fallbackText || "ইশকুল";
  const hasLogo = Boolean(schoolLogo);
  const showLogo = hasLogo && (config.mode === "logo" || config.mode === "both");
  const showText = config.mode === "text" || config.mode === "both" || !hasLogo;
  const opacityVal = Math.max(0.02, Math.min(0.4, config.opacity / 100));
  const safeSize = Math.max(20, Math.min(140, config.size));
  const safeAngle = Math.max(-75, Math.min(75, config.angle));

  const renderMark = (scale = 1) => (
    <div
      className="flex flex-col items-center justify-center gap-1.5 text-center"
      style={{
        transform: `rotate(${safeAngle}deg)`,
        opacity: opacityVal,
        color: config.color || "#0f172a",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {showLogo && schoolLogo && (
        <img
          src={schoolLogo}
          alt=""
          aria-hidden="true"
          className="object-contain"
          style={{
            width: `${Math.round(safeSize * 1.4 * scale)}px`,
            height: `${Math.round(safeSize * 1.4 * scale)}px`,
            filter: config.color === "#0f172a" ? "grayscale(100%)" : undefined,
          }}
          referrerPolicy="no-referrer"
        />
      )}
      {showText && (
        <span
          className="font-black tracking-wide leading-tight whitespace-nowrap"
          style={{
            fontSize: `${Math.round(safeSize * scale)}px`,
          }}
        >
          {displayText}
        </span>
      )}
    </div>
  );

  if (config.repeat) {
    const tiles = Array.from({ length: 12 });
    return (
      <div
        aria-hidden="true"
        data-watermark="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0 grid grid-cols-2 sm:grid-cols-3 place-items-center p-6 gap-y-16 gap-x-6"
      >
        {tiles.map((_, idx) => (
          <div key={idx} className="flex items-center justify-center">
            {renderMark(0.42)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      data-watermark="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0 flex items-center justify-center p-6"
    >
      {renderMark(1)}
    </div>
  );
}

interface ControlsProps {
  config: WatermarkConfig;
  fallbackText: string;
  schoolLogo?: string | null;
  onChange: (patch: Partial<WatermarkConfig>) => void;
}

export function WatermarkControlsPanel({
  config,
  fallbackText,
  schoolLogo,
  onChange,
}: ControlsProps) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2.5 text-[11px]">
      {/* ধরন নির্বাচন */}
      <div className="space-y-1">
        <span className="font-bold text-slate-600 block">জলছাপের ধরন</span>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              ["text", "টেক্সট"],
              ["logo", "লোগো"],
              ["both", "উভয়"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChange({ mode, enabled: true })}
              className={`py-1 rounded-lg border font-bold transition cursor-pointer ${
                config.mode === mode
                  ? "bg-teal-600 text-white border-teal-600"
                  : "bg-white text-slate-700 border-slate-200 hover:border-teal-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {(config.mode === "logo" || config.mode === "both") && !schoolLogo && (
          <p className="text-[10px] text-amber-700 font-medium">
            লোগো আপলোড করা না থাকায় প্রতিষ্ঠানের নাম দেখানো হবে।
          </p>
        )}
      </div>

      {/* কাস্টম টেক্সট */}
      {(config.mode === "text" || config.mode === "both") && (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="font-bold text-slate-600">জলছাপ টেক্সট</label>
            {config.text && (
              <button
                type="button"
                onClick={() => onChange({ text: "" })}
                className="text-[10px] text-teal-700 font-bold hover:underline cursor-pointer"
              >
                প্রতিষ্ঠানের নাম
              </button>
            )}
          </div>
          <input
            value={config.text}
            onChange={(e) => onChange({ text: e.target.value, enabled: true })}
            placeholder={fallbackText || "প্রতিষ্ঠানের নাম"}
            maxLength={80}
            className="w-full border border-slate-200 focus:border-teal-500 focus:outline-none rounded-lg px-2 py-1.5 bg-white text-slate-800 font-medium"
          />
        </div>
      )}

      {/* স্বচ্ছতা (Opacity) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between font-semibold text-slate-600">
          <span>স্বচ্ছতা</span>
          <span className="font-bold text-slate-800">{toBanglaNum(config.opacity)}%</span>
        </div>
        <input
          type="range"
          min={3}
          max={30}
          value={config.opacity}
          onChange={(e) => onChange({ opacity: Number(e.target.value), enabled: true })}
          className="w-full accent-teal-600"
        />
      </div>

      {/* আকার (Size) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between font-semibold text-slate-600">
          <span>আকার</span>
          <span className="font-bold text-slate-800">{toBanglaNum(config.size)}px</span>
        </div>
        <input
          type="range"
          min={24}
          max={120}
          step={2}
          value={config.size}
          onChange={(e) => onChange({ size: Number(e.target.value), enabled: true })}
          className="w-full accent-teal-600"
        />
      </div>

      {/* ঘূর্ণন কোণ (Angle) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between font-semibold text-slate-600">
          <span>ঘূর্ণন কোণ</span>
          <span className="font-bold text-slate-800">{toBanglaNum(config.angle)}°</span>
        </div>
        <input
          type="range"
          min={-60}
          max={60}
          step={5}
          value={config.angle}
          onChange={(e) => onChange({ angle: Number(e.target.value), enabled: true })}
          className="w-full accent-teal-600"
        />
      </div>

      {/* রঙ */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-slate-600">রঙ</span>
        <div className="flex items-center gap-1.5">
          {WATERMARK_COLORS.map((swatch) => (
            <button
              key={swatch.value}
              type="button"
              title={swatch.label}
              onClick={() => onChange({ color: swatch.value, enabled: true })}
              className={`w-5 h-5 rounded-full border cursor-pointer transition ${
                config.color === swatch.value
                  ? "border-teal-600 ring-2 ring-teal-200 scale-110"
                  : "border-slate-300"
              }`}
              style={{ backgroundColor: swatch.value }}
            />
          ))}
        </div>
      </div>

      {/* পুনরাবৃত্ত প্যাটার্ন (Tiled Repeat) */}
      <label className="flex items-center justify-between pt-1 border-t border-slate-200/80 cursor-pointer">
        <span className="font-semibold text-slate-700">পুনরাবৃত্ত প্যাটার্ন (পুরো পৃষ্ঠায়)</span>
        <input
          type="checkbox"
          checked={config.repeat}
          onChange={(e) => onChange({ repeat: e.target.checked, enabled: true })}
          className="w-4 h-4 accent-teal-600"
        />
      </label>
    </div>
  );
}
