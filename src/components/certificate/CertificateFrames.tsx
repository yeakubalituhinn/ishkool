import React from "react";
import type { FrameStyleId } from "../../types/certificate";

/**
 * Bangladesh Government Emblem (clean stylized vector matching official seal)
 */
export function BangladeshGovEmblem({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="বাংলাদেশ সরকার প্রতীক">
      <circle cx="50" cy="50" r="46" fill="#006a4e" stroke="#b45309" strokeWidth="3.5" />
      <circle cx="50" cy="50" r="39" fill="#006a4e" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="3 2" />
      <circle cx="50" cy="50" r="31" fill="#f42a41" />
      <polygon
        points="50,24 62,40 76,34 68,52 78,66 60,64 50,76 40,64 22,66 32,52 24,34 38,40"
        fill="#facc15"
        opacity="0.92"
      />
      <circle cx="50" cy="50" r="11" fill="#006a4e" stroke="#facc15" strokeWidth="2" />
      <circle cx="50" cy="50" r="5.5" fill="#facc15" />
    </svg>
  );
}

/**
 * Primary Education Directorate (DPE) stylized emblem
 */
export function DpeEmblem({ size = 44, watermark = false }: { size?: number; watermark?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-label="প্রাথমিক শিক্ষা অধিদপ্তর প্রতীক"
    >
      <circle
        cx="60"
        cy="60"
        r="55"
        fill={watermark ? "#fdf2f8" : "#fff7ed"}
        stroke={watermark ? "#be185d" : "#059669"}
        strokeWidth="3.5"
      />
      <circle
        cx="60"
        cy="60"
        r="46"
        fill="none"
        stroke={watermark ? "#db2777" : "#ec4899"}
        strokeWidth="2"
      />
      {/* Stylized sun & rays */}
      <circle cx="60" cy="36" r="11" fill={watermark ? "#f472b6" : "#f59e0b"} opacity="0.9" />
      {/* Two stylized children reading */}
      <circle cx="46" cy="52" r="7" fill={watermark ? "#be185d" : "#1e3a8a"} />
      <circle cx="74" cy="52" r="7" fill={watermark ? "#be185d" : "#be123c"} />
      <path
        d="M32 82 C36 64 56 64 59 82 Z"
        fill={watermark ? "#db2777" : "#0284c7"}
        opacity="0.9"
      />
      <path
        d="M61 82 C64 64 84 64 88 82 Z"
        fill={watermark ? "#be185d" : "#059669"}
        opacity="0.9"
      />
      {/* Open book at bottom */}
      <path
        d="M34 86 Q60 79 86 86 L86 95 Q60 88 34 95 Z"
        fill={watermark ? "#9d174d" : "#0f5c63"}
      />
      <line x1="60" y1="82" x2="60" y2="91" stroke="#fff" strokeWidth="1.5" />
      {watermark && (
        <text
          x="60"
          y="22"
          textAnchor="middle"
          fontSize="9"
          fontWeight="700"
          fill="#9d174d"
        >
          সবার জন্য মানসম্মত শিক্ষা
        </text>
      )}
      {watermark && (
        <text
          x="60"
          y="108"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="700"
          fill="#9d174d"
        >
          প্রাথমিক শিক্ষা অধিদপ্তর
        </text>
      )}
    </svg>
  );
}

/**
 * Secondary & Higher Education Directorate (DSHE) stylized emblem
 */
export function DsheEmblem({ size = 44, watermark = false }: { size?: number; watermark?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-label="মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর প্রতীক"
    >
      <circle
        cx="60"
        cy="60"
        r="55"
        fill={watermark ? "#eff6ff" : "#e0f2fe"}
        stroke={watermark ? "#1d4ed8" : "#0369a1"}
        strokeWidth="3.5"
      />
      <circle
        cx="60"
        cy="60"
        r="46"
        fill="none"
        stroke={watermark ? "#2563eb" : "#0284c7"}
        strokeWidth="1.8"
      />
      <polygon
        points="60,18 90,34 60,48 30,34"
        fill={watermark ? "#1d4ed8" : "#0c4a6e"}
      />
      <rect x="44" y="48" width="32" height="30" rx="4" fill={watermark ? "#3b82f6" : "#0284c7"} opacity="0.22" stroke={watermark ? "#1e40af" : "#0369a1"} strokeWidth="2" />
      <path d="M60 44 L60 76" stroke={watermark ? "#1e3a8a" : "#0c4a6e"} strokeWidth="2.5" />
      <path d="M35 84 Q60 75 85 84 L85 93 Q60 85 35 93 Z" fill={watermark ? "#1e40af" : "#0f4c5c"} />
      <text
        x="60"
        y="108"
        textAnchor="middle"
        fontSize="8"
        fontWeight="700"
        fill={watermark ? "#1e3a8a" : "#0c4a6e"}
      >
        শিক্ষা শক্তি প্রগতি
      </text>
    </svg>
  );
}

/**
 * Repeats decorative SVG shapes cleanly along all 4 edges of the certificate frame.
 */
function GuillocheBorder({
  w,
  h,
  primary,
  secondary,
  style = "scallop",
}: {
  w: number;
  h: number;
  primary: string;
  secondary: string;
  style?: "scallop" | "dotwave" | "chevron" | "laurel" | "beads" | "stitch" | "arch" | "alpona";
}) {
  const pad = 12;
  const xCount = Math.floor((w - pad * 2) / 18);
  const yCount = Math.floor((h - pad * 2) / 18);
  const stepX = (w - pad * 2) / xCount;
  const stepY = (h - pad * 2) / yCount;

  const nodes: React.ReactNode[] = [];

  if (style === "scallop" || style === "dotwave") {
    for (let i = 0; i <= xCount; i++) {
      const cx = pad + i * stepX;
      nodes.push(
        <g key={`t-${i}`}>
          <circle cx={cx} cy={pad} r={5.5} fill={primary} />
          <circle cx={cx} cy={pad} r={3.1} fill="#fff" />
          <circle cx={cx} cy={pad} r={1.3} fill={style === "dotwave" ? secondary : primary} />
          <circle cx={cx} cy={h - pad} r={5.5} fill={primary} />
          <circle cx={cx} cy={h - pad} r={3.1} fill="#fff" />
          <circle cx={cx} cy={h - pad} r={1.3} fill={style === "dotwave" ? secondary : primary} />
        </g>
      );
    }
    for (let j = 1; j < yCount; j++) {
      const cy = pad + j * stepY;
      nodes.push(
        <g key={`l-${j}`}>
          <circle cx={pad} cy={cy} r={5.5} fill={primary} />
          <circle cx={pad} cy={cy} r={3.1} fill="#fff" />
          <circle cx={pad} cy={cy} r={1.3} fill={style === "dotwave" ? secondary : primary} />
          <circle cx={w - pad} cy={cy} r={5.5} fill={primary} />
          <circle cx={w - pad} cy={cy} r={3.1} fill="#fff" />
          <circle cx={w - pad} cy={cy} r={1.3} fill={style === "dotwave" ? secondary : primary} />
        </g>
      );
    }
    return (
      <>
        <rect x={6} y={6} width={w - 12} height={h - 12} fill="none" stroke={primary} strokeWidth="2.5" rx="3" />
        <rect x={18} y={18} width={w - 36} height={h - 36} fill="none" stroke={primary} strokeWidth="1.4" rx="2" />
        <rect x={22} y={22} width={w - 44} height={h - 44} fill="none" stroke={secondary} strokeWidth="0.8" opacity="0.55" rx="1" />
        {nodes}
      </>
    );
  }

  if (style === "alpona") {
    for (let i = 0; i <= xCount; i++) {
      const cx = pad + i * stepX;
      nodes.push(
        <g key={`at-${i}`}>
          <circle cx={cx} cy={pad} r={6} fill={primary} />
          <circle cx={cx} cy={pad} r={2.1} fill="#ffffff" />
          <circle cx={cx + stepX / 2} cy={pad + 1} r={1.4} fill={secondary} opacity={i < xCount ? 1 : 0} />
          <circle cx={cx} cy={h - pad} r={6} fill={primary} />
          <circle cx={cx} cy={h - pad} r={2.1} fill="#ffffff" />
          <circle cx={cx + stepX / 2} cy={h - pad - 1} r={1.4} fill={secondary} opacity={i < xCount ? 1 : 0} />
        </g>
      );
    }
    for (let j = 1; j < yCount; j++) {
      const cy = pad + j * stepY;
      nodes.push(
        <g key={`al-${j}`}>
          <circle cx={pad} cy={cy} r={6} fill={primary} />
          <circle cx={pad} cy={cy} r={2.1} fill="#ffffff" />
          <circle cx={w - pad} cy={cy} r={6} fill={primary} />
          <circle cx={w - pad} cy={cy} r={2.1} fill="#ffffff" />
        </g>
      );
    }
    return (
      <>
        <rect x={7} y={7} width={w - 14} height={h - 14} fill="none" stroke={primary} strokeWidth="3.5" rx="18" />
        <rect x={19} y={19} width={w - 38} height={h - 38} fill="none" stroke={primary} strokeWidth="1.5" rx="12" />
        {nodes}
        {/* Ornate corner rosettes */}
        {[
          [22, 22],
          [w - 22, 22],
          [22, h - 22],
          [w - 22, h - 22],
        ].map(([cx, cy], idx) => (
          <g key={`cr-${idx}`}>
            <circle cx={cx} cy={cy} r={16} fill="#ffffff" stroke={primary} strokeWidth="2.2" />
            <circle cx={cx} cy={cy} r={10} fill="none" stroke={secondary} strokeWidth="1.3" />
            <circle cx={cx} cy={cy} r={4} fill={primary} />
          </g>
        ))}
      </>
    );
  }

  if (style === "chevron") {
    const cxN = Math.floor((w - 26) / 22);
    const cyN = Math.floor((h - 26) / 22);
    const sx = (w - 26) / cxN;
    const sy = (h - 26) / cyN;
    for (let i = 0; i < cxN; i++) {
      const x = 13 + i * sx + sx / 2;
      nodes.push(
        <g key={`cv-t-${i}`} fill={secondary}>
          <path d={`M ${x - 6} 11 L ${x} 7 L ${x + 6} 11 L ${x} 13 Z`} />
          <path d={`M ${x - 6} ${h - 11} L ${x} ${h - 7} L ${x + 6} ${h - 11} L ${x} ${h - 13} Z`} />
        </g>
      );
    }
    for (let j = 0; j < cyN; j++) {
      const y = 13 + j * sy + sy / 2;
      nodes.push(
        <g key={`cv-l-${j}`} fill={primary}>
          <path d={`M 11 ${y - 6} L 7 ${y} L 11 ${y + 6} L 13 ${y} Z`} />
          <path d={`M ${w - 11} ${y - 6} L ${w - 7} ${y} L ${w - 11} ${y + 6} L ${w - 13} ${y} Z`} />
        </g>
      );
    }
    return (
      <>
        <rect x={5} y={5} width={w - 10} height={h - 10} fill="none" stroke={primary} strokeWidth="2" />
        <rect x={16} y={16} width={w - 32} height={h - 32} fill="none" stroke={secondary} strokeWidth="1.6" />
        <rect x={20} y={20} width={w - 40} height={h - 40} fill="none" stroke={primary} strokeWidth="0.9" />
        {nodes}
      </>
    );
  }

  if (style === "laurel") {
    const lCount = Math.floor((h - 56) / 24);
    const bCount = Math.floor((w - 64) / 26);
    for (let j = 0; j < lCount; j++) {
      const y = 34 + j * 24;
      nodes.push(
        <g key={`lr-${j}`}>
          <ellipse cx={16} cy={y} rx={6.5} ry={3.2} transform={`rotate(-35 16 ${y})`} fill={secondary} opacity="0.92" />
          <ellipse cx={23} cy={y + 8} rx={6.5} ry={3.2} transform={`rotate(35 23 ${y + 8})`} fill={secondary} opacity="0.82" />
          <ellipse cx={w - 16} cy={y} rx={6.5} ry={3.2} transform={`rotate(35 ${w - 16} ${y})`} fill={secondary} opacity="0.92" />
          <ellipse cx={w - 23} cy={y + 8} rx={6.5} ry={3.2} transform={`rotate(-35 ${w - 23} ${y + 8})`} fill={secondary} opacity="0.82" />
        </g>
      );
    }
    for (let i = 0; i < bCount; i++) {
      const x = 36 + i * 26;
      if (Math.abs(x - w / 2) > 36) {
        nodes.push(
          <g key={`lb-${i}`}>
            <ellipse cx={x} cy={h - 17} rx={6.5} ry={3} transform={`rotate(-22 ${x} ${h - 17})`} fill={secondary} opacity="0.92" />
            <ellipse cx={x + 11} cy={h - 17} rx={6.5} ry={3} transform={`rotate(22 ${x + 11} ${h - 17})`} fill={secondary} opacity="0.8" />
          </g>
        );
      }
    }
    return (
      <>
        <rect x={8} y={8} width={w - 16} height={h - 16} fill="none" stroke={primary} strokeWidth="2.8" />
        <rect x={13} y={13} width={w - 26} height={h - 26} fill="none" stroke={secondary} strokeWidth="1.2" />
        {nodes}
        {/* Top 3 golden stars */}
        <g fill={secondary} transform={`translate(${w / 2}, 22)`}>
          <text x="-22" y="6" textAnchor="middle" fontSize="13">★</text>
          <text x="0" y="7" textAnchor="middle" fontSize="18">★</text>
          <text x="22" y="6" textAnchor="middle" fontSize="13">★</text>
        </g>
        {/* Top corner stars */}
        <text x="24" y="30" textAnchor="middle" fontSize="16" fill={secondary}>★</text>
        <text x={w - 24} y="30" textAnchor="middle" fontSize="16" fill={secondary}>★</text>
        {/* Bottom navy bow */}
        <g transform={`translate(${w / 2}, ${h - 16})`}>
          <path d="M-24 -6 L0 0 L-24 8 Q-18 0 -24 -6 Z" fill={primary} />
          <path d="M24 -6 L0 0 L24 8 Q18 0 24 -6 Z" fill={primary} />
          <path d="M-5 2 L-14 14 L-6 14 L0 5 L6 14 L14 14 L5 2 Z" fill={primary} />
          <circle cx="0" cy="0" r="4.5" fill={secondary} />
        </g>
      </>
    );
  }

  if (style === "beads") {
    const bx = Math.floor((w - 24) / 14);
    const by = Math.floor((h - 24) / 14);
    for (let i = 0; i <= bx; i++) {
      const x = 12 + i * ((w - 24) / bx);
      nodes.push(<circle key={`bt-${i}`} cx={x} cy={12} r={2.8} fill={secondary} />);
      nodes.push(<circle key={`bb-${i}`} cx={x} cy={h - 12} r={2.8} fill={secondary} />);
    }
    for (let j = 1; j < by; j++) {
      const y = 12 + j * ((h - 24) / by);
      nodes.push(<circle key={`bl-${j}`} cx={12} cy={y} r={2.8} fill={secondary} />);
      nodes.push(<circle key={`br-${j}`} cx={w - 12} cy={y} r={2.8} fill={secondary} />);
    }
    return (
      <>
        <rect x={6} y={6} width={w - 12} height={h - 12} fill="none" stroke={primary} strokeWidth="2.8" />
        <rect x={18} y={18} width={w - 36} height={h - 36} fill="none" stroke={primary} strokeWidth="1.2" />
        {nodes}
      </>
    );
  }

  if (style === "stitch") {
    return (
      <>
        <rect x={6} y={6} width={w - 12} height={h - 12} fill="none" stroke={primary} strokeWidth="2.5" rx="4" />
        <rect x={13} y={13} width={w - 26} height={h - 26} fill="none" stroke={secondary} strokeWidth="2" strokeDasharray="8 5" rx="2" />
        <rect x={20} y={20} width={w - 40} height={h - 40} fill="none" stroke={primary} strokeWidth="1" rx="2" />
        {[
          [13, 13],
          [w - 13, 13],
          [13, h - 13],
          [w - 13, h - 13],
        ].map(([cx, cy], idx) => (
          <polygon
            key={idx}
            points={`${cx},${cy - 8} ${cx + 8},${cy} ${cx},${cy + 8} ${cx - 8},${cy}`}
            fill={primary}
          />
        ))}
      </>
    );
  }

  return (
    <>
      <rect x={8} y={8} width={w - 16} height={h - 16} fill="none" stroke={primary} strokeWidth="2.5" />
      <rect x={16} y={16} width={w - 32} height={h - 32} fill="none" stroke={secondary} strokeWidth="1.2" />
    </>
  );
}

/**
 * Full-bleed decorative SVG frame overlay placed inside the main certificate area.
 */
export function CertificateFrameOverlay({
  frameId,
  primaryColor,
  secondaryColor,
}: {
  frameId: FrameStyleId;
  primaryColor: string;
  secondaryColor: string;
}) {
  if (frameId === "none") return null;

  // Logical coordinate system for crisp aspect scaling
  const w = 740;
  const h = 580;

  let content: React.ReactNode = null;

  switch (frameId) {
    case "prathomik":
      content = <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="scallop" />;
      break;
    case "madhyamik":
      content = <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="dotwave" />;
      break;
    case "charpotro":
      content = (
        <>
          <rect x={8} y={8} width={w - 16} height={h - 16} fill="none" stroke={primaryColor} strokeWidth="2.5" />
          <rect x={14} y={14} width={w - 28} height={h - 28} fill="none" stroke={primaryColor} strokeWidth="1.1" />
          <rect x={18} y={18} width={w - 36} height={h - 36} fill="none" stroke={secondaryColor} strokeWidth="0.7" opacity="0.6" />
        </>
      );
      break;
    case "proshongsa":
      content = <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="laurel" />;
      break;
    case "alpona_sonod":
    case "shapla_sonod":
      content = <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="alpona" />;
      break;
    case "alpona":
      content = <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="alpona" />;
      break;
    case "rajmukut":
      content = (
        <>
          <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="beads" />
          {/* Top royal crown */}
          <g transform={`translate(${w / 2}, 15)`} fill={secondaryColor}>
            <path d="M-16 8 L-13 -4 L-5 3 L0 -7 L5 3 L13 -4 L16 8 Z" stroke={primaryColor} strokeWidth="1" />
          </g>
          {/* Bottom open book emblem */}
          <g transform={`translate(${w / 2}, ${h - 16})`}>
            <path d="M-15 -3 Q-7 -8 0 -3 Q7 -8 15 -3 L15 6 Q7 1 0 6 Q-7 1 -15 6 Z" fill={secondaryColor} stroke={primaryColor} strokeWidth="1" />
            <line x1="0" y1="-3" x2="0" y2="6" stroke="#fff" strokeWidth="1" />
          </g>
        </>
      );
      break;
    case "dhaner_shish":
    case "joymalya":
      content = <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="chevron" />;
      break;
    case "swarnamala":
    case "swarnalata":
      content = <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="beads" />;
      break;
    case "nokshikantha":
    case "jamdani":
    case "shitalpati":
      content = <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="stitch" />;
      break;
    case "royal_navy":
      content = (
        <>
          <rect x={8} y={8} width={w - 16} height={h - 16} fill="none" stroke={primaryColor} strokeWidth="3.2" />
          <rect x={15} y={15} width={w - 30} height={h - 30} fill="none" stroke={secondaryColor} strokeWidth="1.4" />
          {[
            [15, 15],
            [w - 15, 15],
            [15, h - 15],
            [w - 15, h - 15],
          ].map(([cx, cy], idx) => (
            <path
              key={idx}
              d={`M ${cx} ${cy - 7} L ${cx + 7} ${cy} L ${cx} ${cy + 7} L ${cx - 7} ${cy} Z`}
              fill={secondaryColor}
            />
          ))}
        </>
      );
      break;
    case "emerald":
      content = (
        <>
          <rect x={8} y={8} width={w - 16} height={h - 16} fill="none" stroke={primaryColor} strokeWidth="3" />
          <rect x={15} y={15} width={w - 30} height={h - 30} fill="none" stroke={secondaryColor} strokeWidth="1.8" />
          <rect x={20} y={20} width={w - 40} height={h - 40} fill="none" stroke={primaryColor} strokeWidth="0.8" />
        </>
      );
      break;
    case "ekush":
      content = (
        <>
          <rect x={8} y={8} width={w - 16} height={h - 16} fill="none" stroke={primaryColor} strokeWidth="4" />
          <rect x={16} y={16} width={w - 32} height={h - 32} fill="none" stroke={primaryColor} strokeWidth="1.4" />
          <rect x={20} y={20} width={w - 40} height={h - 40} fill="none" stroke={secondaryColor} strokeWidth="1" strokeDasharray="16 6" />
        </>
      );
      break;
    case "smritisoudho":
    case "poddar_dheu":
    case "madhabilata":
    case "shapla":
      content = <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="dotwave" />;
      break;
    case "chhapa_kagoj":
      content = (
        <>
          <rect x={10} y={10} width={w - 20} height={h - 20} fill="none" stroke={primaryColor} strokeWidth="1.5" opacity="0.55" />
          <rect x={16} y={16} width={w - 32} height={h - 32} fill="none" stroke={secondaryColor} strokeWidth="1" strokeDasharray="4 4" opacity="0.7" />
        </>
      );
      break;
    default:
      content = <GuillocheBorder w={w} h={h} primary={primaryColor} secondary={secondaryColor} style="scallop" />;
  }

  return (
    <svg
      className="pointer-events-none absolute inset-0 w-full h-full"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {content}
    </svg>
  );
}

/**
 * Compact thumbnail SVG rendered in the Design tab's 3-column Frame Picker.
 */
export function FrameThumbnailPreview({
  frameId,
  primary,
  secondary,
  bg,
}: {
  frameId: FrameStyleId;
  primary: string;
  secondary: string;
  bg: string;
}) {
  return (
    <div
      className="relative w-full h-14 rounded-lg overflow-hidden border border-slate-200/80 flex items-center justify-center"
      style={{ backgroundColor: bg }}
    >
      <CertificateFrameOverlay
        frameId={frameId}
        primaryColor={primary}
        secondaryColor={secondary}
      />
      <div
        className="w-7 h-1.5 rounded-full relative z-10"
        style={{ backgroundColor: primary }}
      />
    </div>
  );
}
