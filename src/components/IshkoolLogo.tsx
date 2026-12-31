import React from "react";

export default function IshkoolLogo({
  size = "md",
  dark = false,
}: {
  size?: "sm" | "md" | "lg";
  dark?: boolean;
}) {
  const iconBox =
    size === "sm" ? "w-8 h-8" : size === "lg" ? "w-12 h-12" : "w-10 h-10";
  const textSize =
    size === "sm" ? "text-xl" : size === "lg" ? "text-3xl" : "text-2xl";

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`${iconBox} rounded-xl bg-gradient-to-br from-teal-500 via-teal-600 to-emerald-600 flex items-center justify-center shadow-md shadow-teal-600/25 text-white shrink-0`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={size === "sm" ? "w-5 h-5" : "w-6 h-6"}
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2 10l10-5 10 5-10 5-10-5z" />
          <path d="M6 12v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" />
          <path d="M22 10v6" />
        </svg>
      </div>
      <div className="leading-tight text-left">
        <div className="flex items-center gap-1.5">
          <span
            className={`${textSize} font-extrabold tracking-tight ${
              dark
                ? "text-white"
                : "bg-gradient-to-r from-slate-900 via-teal-800 to-emerald-700 bg-clip-text text-transparent"
            }`}
          >
            ইশকুল
          </span>
          {size === "lg" && (
            <span className="text-[10px] font-bold uppercase tracking-wider bg-teal-50 text-teal-700 border border-teal-200 px-1.5 py-0.5 rounded-md">
              Ishkool
            </span>
          )}
        </div>
        {size !== "sm" && (
          <p className={`text-[10px] font-medium ${dark ? "text-slate-400" : "text-slate-500"}`}>
            স্মার্ট প্রশ্নব্যাংক ও OMR সিস্টেম
          </p>
        )}
      </div>
    </div>
  );
}
