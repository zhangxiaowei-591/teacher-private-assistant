"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";

import { useI18n } from "@/core/i18n/hooks";
import { cn } from "@/lib/utils";

import { AuroraText } from "../ui/aurora-text";

let waved = false;

export function Welcome({
  className,
  hint,
  mode,
}: {
  className?: string;
  hint?: string;
  mode?: "ultra" | "pro" | "thinking" | "flash";
}) {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const isUltra = useMemo(() => mode === "ultra", [mode]);
  const colors = useMemo(() => {
    if (isUltra) {
      return ["#efefbb", "#e9c665", "#e3a812"];
    }
    return ["var(--color-foreground)"];
  }, [isUltra]);
  useEffect(() => {
    waved = true;
  }, []);
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col items-center justify-center gap-3 px-4 pt-2 pb-0 text-center sm:px-8",
        className,
      )}
    >
      <div className="text-3xl leading-tight font-bold sm:text-4xl">
        {searchParams.get("mode") === "skill" ? (
          `✨ ${t.welcome.createYourOwnSkill} ✨`
        ) : (
          <div className="flex flex-col items-center gap-2">
            <AuroraText colors={colors}>{t.welcome.greeting}</AuroraText>
          </div>
        )}
      </div>
      {searchParams.get("mode") === "skill" ? (
        <div className="text-muted-foreground max-w-2xl text-sm leading-6">
          {t.welcome.createYourOwnSkillDescription.includes("\n") ? (
            <pre className="font-sans whitespace-pre-wrap">
              {t.welcome.createYourOwnSkillDescription}
            </pre>
          ) : (
            <p>{t.welcome.createYourOwnSkillDescription}</p>
          )}
        </div>
      ) : t.welcome.description ? (
        <div className="text-muted-foreground max-w-2xl text-sm leading-6">
          {t.welcome.description.includes("\n") ? (
            <pre className="font-sans whitespace-pre-wrap">
              {t.welcome.description}
            </pre>
          ) : (
            <p>{t.welcome.description}</p>
          )}
        </div>
      ) : null}
      {searchParams.get("mode") !== "skill" && (
        <TeacherDigitalHuman
          className={cn(!waved ? "animate-fade-in" : "")}
          hint={hint ?? t.welcome.digitalHumanHint}
          isUltra={isUltra}
        />
      )}
    </div>
  );
}

function TeacherDigitalHuman({
  className,
  hint,
  isUltra,
}: {
  className?: string;
  hint: string;
  isUltra: boolean;
}) {
  return (
    <div
      className={cn(
        "relative h-32 w-full max-w-2xl overflow-visible sm:h-38",
        className,
      )}
      aria-hidden="true"
    >
      <div className="absolute top-2 left-[56%] z-20 max-w-64 rounded-2xl rounded-bl-sm bg-[#7c5cf1] px-4 py-3 text-left text-xs leading-5 font-medium text-white shadow-md sm:left-[58%]">
        {hint}
      </div>

      <svg
        className="absolute right-1/2 bottom-0 z-10 h-32 w-40 translate-x-1/2 sm:h-38 sm:w-48"
        viewBox="0 0 220 190"
        role="img"
      >
        <defs>
          <linearGradient id="teacher-coat" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#ede9fe" />
          </linearGradient>
          <linearGradient id="teacher-accent" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor={isUltra ? "#e9c665" : "#8b6df6"} />
            <stop offset="100%" stopColor={isUltra ? "#e3a812" : "#5b7cfa"} />
          </linearGradient>
        </defs>
        <path
          d="M69 166c6-29 25-45 42-45s37 16 43 45c-17 12-67 12-85 0Z"
          fill="url(#teacher-coat)"
          stroke="#ded8ee"
          strokeWidth="4"
        />
        <path
          d="M91 126h39l-7 54H98l-7-54Z"
          fill="url(#teacher-accent)"
          opacity="0.95"
        />
        <path
          d="M86 132c-24 5-41-6-47-23"
          fill="none"
          stroke="#d8d0e7"
          strokeLinecap="round"
          strokeWidth="13"
        />
        <path
          d="M137 132c19 5 35-3 43-17"
          fill="none"
          stroke="#d8d0e7"
          strokeLinecap="round"
          strokeWidth="13"
        />
        <path
          d="M52 101c-1-9-7-16-13-19"
          fill="none"
          stroke="#111"
          strokeLinecap="round"
          strokeWidth="5"
        />
        <path
          d="M168 108c8-9 17-12 27-10"
          fill="none"
          stroke="#111"
          strokeLinecap="round"
          strokeWidth="5"
        />
        <ellipse cx="111" cy="80" fill="#f4eefc" rx="55" ry="48" />
        <path
          d="M59 75c11-25 27-39 52-39 26 0 45 14 53 39-13-10-25-13-53-13-27 0-40 3-52 13Z"
          fill="#1f1f24"
        />
        <path d="M68 45 53 18l32 13Z" fill="#1f1f24" />
        <path d="M154 45 169 18l-32 13Z" fill="#1f1f24" />
        <circle cx="91" cy="78" r="16" fill="#fff" />
        <circle cx="132" cy="78" r="16" fill="#fff" />
        <circle cx="95" cy="80" r="8" fill="#111" />
        <circle cx="128" cy="80" r="8" fill="#111" />
        <path
          d="M105 98c4 6 12 6 16 0"
          fill="none"
          stroke="#111"
          strokeLinecap="round"
          strokeWidth="5"
        />
        <path
          d="M81 62c8-2 14-1 21 2M122 64c8-3 15-3 22 0"
          fill="none"
          stroke="#efe9ff"
          strokeLinecap="round"
          strokeWidth="8"
        />
        <rect
          x="94"
          y="142"
          width="34"
          height="27"
          rx="7"
          fill="#fff"
          opacity="0.92"
        />
        <path
          d="M103 154h16M103 161h12"
          stroke="#1f1f24"
          strokeLinecap="round"
          strokeWidth="3"
        />
      </svg>
    </div>
  );
}
