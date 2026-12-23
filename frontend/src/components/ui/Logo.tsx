import React from "react";
import Link from "next/link";
import { LEGAL_CONFIG } from "../../config/legal";

interface LogoProps {
  variant?: "horizontal" | "mark" | "inverted" | "monochrome";
  size?: "sm" | "md" | "lg";
  withSlogan?: boolean;
  className?: string;
  asLink?: boolean;
}

export function LogoMark({
  variant = "horizontal",
  className = "w-9 h-9",
}: {
  variant?: "horizontal" | "mark" | "inverted" | "monochrome";
  className?: string;
}) {
  const isDark = variant === "inverted";
  const strokeColor = isDark ? "#FFFFFF" : "#241A12";
  const secondaryStroke = isDark ? "#D3C3AA" : "#8C7F6D";
  const accentColor = isDark ? "#D9A14A" : "#BF5730";

  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={`Символ выкройки ${LEGAL_CONFIG.brandName}: контур лекала, пунктир, игла и нить`}
    >
      {/* 1. Bodice pattern piece outline (Контур детали выкройки) */}
      <path
        d="M 32 24 C 36 21 44 20 50 20 C 56 20 64 21 68 24 L 66 32 C 60 35 56 42 58 50 C 60 58 64 64 68 76 C 58 79 42 79 32 76 C 36 64 40 58 42 50 C 44 42 40 35 34 32 Z"
        stroke={strokeColor}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 2. Dotted seamline markup (Пунктирная линия разметки припуска) */}
      <path
        d="M 37 32 C 40 30 45 29 50 29 C 55 29 60 30 63 32 L 61 38 C 56 42 53 47 54 53 C 55 60 59 65 62 72 C 55 74 45 74 38 72 C 41 65 45 60 46 53 C 47 47 44 42 39 38 Z"
        stroke={secondaryStroke}
        strokeWidth="1.2"
        strokeDasharray="2.5 2.5"
        strokeLinecap="round"
      />

      {/* 3. Flowing thread (Нить, проходящая сквозь ткань и ушко) */}
      <path
        d="M 18 68 C 26 72 34 70 38 64 C 44 55 42 38 48 30 C 53 23 64 22 72 26 C 80 30 84 42 79 52 C 74 62 62 70 52 75 C 44 79 36 82 28 80 C 22 78 18 72 22 66 C 26 60 38 60 46 64"
        stroke={accentColor}
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* 4. Sewing needle (Игла с ушком) diagonally piercing through */}
      <path
        d="M 75 18 L 41 82"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Needle eye (Ушко иглы) */}
      <ellipse
        cx="72.5"
        cy="22.5"
        rx="1.2"
        ry="3.2"
        transform="rotate(-28 72.5 22.5)"
        fill={isDark ? "#241A12" : "#FFFFFF"}
        stroke={strokeColor}
        strokeWidth="1"
      />
    </svg>
  );
}

export function Logo({
  variant = "horizontal",
  size = "md",
  withSlogan = false,
  className = "",
  asLink = true,
}: LogoProps) {
  const isDark = variant === "inverted";
  const textColor = isDark ? "text-white" : "text-brand-chocolate";
  const sloganColor = isDark ? "text-white/80" : "text-brand-chocolate/80";

  // Sizing definitions matching Brandbook requirements (min ~150px)
  const sizeMap = {
    sm: {
      mark: "w-7 h-7 sm:w-8 sm:h-8",
      title: "text-lg",
      slogan: "text-sm",
    },
    md: {
      mark: "w-8 h-8 sm:w-10 sm:h-10",
      title: "text-lg sm:text-[1.375rem]",
      slogan: "text-sm",
    },
    lg: {
      mark: "w-12 h-12 sm:w-16 sm:h-16",
      title: "text-2xl sm:text-3xl",
      slogan: "text-sm",
    },
  };

  const currentSize = sizeMap[size];

  if (variant === "mark") {
    const markContent = (
      <div className={`inline-flex items-center justify-center ${className}`}>
        <LogoMark variant={variant} className={currentSize.mark} />
      </div>
    );
    if (!asLink) return markContent;
    return (
      <Link href="/" aria-label={`${LEGAL_CONFIG.brandName} — Главная`} className="inline-flex">
        {markContent}
      </Link>
    );
  }

  const content = (
    <div className={`flex items-center space-x-2.5 group select-none ${className}`}>
      {/* Icon Mark */}
      <div className="shrink-0 transition-transform group-hover:scale-105 duration-300">
        <LogoMark variant={variant} className={currentSize.mark} />
      </div>

      <div className="flex flex-col justify-center">
        <span className={`font-display font-extrabold leading-none tracking-tight whitespace-nowrap ${textColor} ${currentSize.title}`}>
          {LEGAL_CONFIG.brandName}
        </span>
        {withSlogan && (
          <span className={`mt-1.5 leading-tight ${sloganColor} ${currentSize.slogan}`}>Твоя идея. Твоя форма.</span>
        )}
      </div>
    </div>
  );

  if (!asLink) return content;

  return (
    <Link href="/" aria-label={`${LEGAL_CONFIG.brandName} — Главная страница`} className="inline-flex py-1">
      {content}
    </Link>
  );
}
