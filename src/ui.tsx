import { useEffect, useRef } from "react";
import { drawBlockIcon, NAMES, PLACEABLE } from "./game/blocks";
import type { Stats } from "./game/engine";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */
const FA = "۰۱۲۳۴۵۶۷۸۹";
export function fa(v: number | string): string {
  return String(v).replace(/[0-9]/g, (d) => FA[+d]);
}

export interface Toast {
  id: number;
  text: string;
  kind: "mine" | "place" | "info";
}

/* ------------------------------------------------------------------ */
/* tiny inline SVG icons (themed, no emoji)                            */
/* ------------------------------------------------------------------ */
export function SunIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <rect x="8" y="8" width="8" height="8" />
      <rect x="11" y="2" width="2" height="4" />
      <rect x="11" y="18" width="2" height="4" />
      <rect x="2" y="11" width="4" height="2" />
      <rect x="18" y="11" width="4" height="2" />
      <rect x="4.5" y="4.5" width="3" height="3" transform="rotate(45 6 6)" />
      <rect x="16.5" y="16.5" width="3" height="3" transform="rotate(45 18 18)" />
      <rect x="16.5" y="4.5" width="3" height="3" transform="rotate(45 18 6)" />
      <rect x="4.5" y="16.5" width="3" height="3" transform="rotate(45 6 18)" />
    </svg>
  );
}
export function MoonIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M15 3a9 9 0 1 0 6 15.7A10 10 0 0 1 15 3z" />
    </svg>
  );
}
export function PickIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M3 21l7.5-7.5 1.6 1.6L4.6 22.6 3 21z" />
      <path d="M9 6c4-2.5 9-2.5 12 0-1.2-.3-2.6-.4-4-.2l-1.8 2.4-3.4 3.4L9.5 9.8 9 6z" />
      <path d="M14.5 4.5l3 3-1.4 1.4-3-3 1.4-1.4z" />
    </svg>
  );
}
export function CubeIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 2l9 5v10l-9 5-9-5V7l9-5zm0 2.3L5.5 8 12 11.6 18.5 8 12 4.3zM5 9.4v6.8l6 3.3v-6.8L5 9.4zm8 10.1l6-3.3V9.4l-6 3.3v6.8z" />
    </svg>
  );
}
export function PlayIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M6 4l14 8-14 8V4z" />
    </svg>
  );
}
export function WorldIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.4">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3.5 3 14 0 18M12 3c-3 3.5-3 14 0 18" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* block icon canvas                                                   */
/* ------------------------------------------------------------------ */
export function BlockIcon({ id, size = 40 }: { id: number; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawBlockIcon(ref.current, id, size * 2);
  }, [id, size]);
  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* key cap                                                             */
/* ------------------------------------------------------------------ */
export function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[1.9rem] px-1.5 py-0.5 bg-black/70 border-2 border-white/25 text-white/90 font-display text-sm leading-none shadow-[0_3px_0_#000]">
      {children}
    </kbd>
  );
}

const CONTROLS: [React.ReactNode, string][] = [
  [
    <span key="m" className="flex gap-1" dir="ltr">
      <Key>W</Key>
      <Key>A</Key>
      <Key>S</Key>
      <Key>D</Key>
    </span>,
    "حرکت",
  ],
  [<Key key="j">Space</Key>, "پرش / شنا در آب"],
  [<Key key="sh">Shift</Key>, "دویدن"],
  [<Key key="ms">ماوس</Key>, "نگاه کردن به اطراف"],
  [<Key key="l">کلیک چپ</Key>, "کندن بلوک (نگه‌دار)"],
  [<Key key="r">کلیک راست</Key>, "قرار دادن بلوک"],
  [
    <span key="d" className="flex gap-1">
      <Key>۱–۹</Key>
      <Key>اسکرول</Key>
    </span>,
    "انتخاب بلوک",
  ],
  [<Key key="e">Esc</Key>, "توقف بازی"],
];

export function ControlsPanel({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`grid gap-x-6 gap-y-2.5 ${compact ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
      {CONTROLS.map(([keys, label], i) => (
        <div key={i} className="flex items-center justify-between gap-3">
          <span className="text-white/80 text-sm font-medium">{label}</span>
          {keys}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* logo                                                                */
/* ------------------------------------------------------------------ */
export function Logo({ big = true }: { big?: boolean }) {
  return (
    <div className="logo-float inline-block">
      <h1
        className={`font-display text-white leading-none ${big ? "text-7xl md:text-8xl" : "text-4xl"}`}
        style={{
          textShadow:
            "0 3px 0 #3c7a1c, 0 6px 0 #25500f, 0 10px 0 rgba(0,0,0,.55), 0 16px 30px rgba(0,0,0,.6)",
        }}
      >
        ماینکرافت
      </h1>
      <div
        className={`font-display text-amber-mc mt-1 ${big ? "text-2xl" : "text-lg"}`}
        style={{ textShadow: "0 2px 0 rgba(0,0,0,.7)" }}
      >
        جهان بلوکی — نسخهٔ وب
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* start screen                                                        */
/* ------------------------------------------------------------------ */
export function StartScreen({ onStart }: { onStart: () => void }) {
  return (
    <div className="absolute inset-0 z-30 fade-in flex flex-col justify-between overflow-hidden"
      style={{
        background:
          "linear-gradient(180deg, rgba(4,7,14,.78) 0%, rgba(4,7,14,.22) 34%, rgba(4,7,14,.3) 62%, rgba(4,7,14,.82) 100%)",
      }}
    >
      {/* top */}
      <div className="flex items-start justify-between p-6 md:p-10">
        <div className="pop-in">
          <Logo />
        </div>
        <div className="hidden md:flex flex-col items-end gap-2 pop-in" style={{ animationDelay: "120ms" }}>
          <span className="panel-mc px-3 py-1.5 text-amber-mc font-display text-lg">
            نسخهٔ وب — ساخت و کند بی‌پایان
          </span>
          <span className="text-white/50 text-xs font-body digit" dir="ltr">
            v1.0 — WebGL / Three.js
          </span>
        </div>
      </div>

      {/* bottom cluster */}
      <div className="p-6 md:p-10 flex flex-col lg:flex-row items-stretch lg:items-end gap-5">
        <div className="panel-mc p-6 md:p-7 flex flex-col gap-5 max-w-md pop-in" style={{ animationDelay: "200ms" }}>
          <p className="text-white/85 leading-7 text-[15px]">
            پا به یک جهان تصادفی بلوکی بگذار؛ با کلنگِ مجازی‌ات بلوک‌ها را بکن،
            انبار کن و هر چه در ذهن داری بساز — از کلبهٔ چوبی تا قلعهٔ آجری.
            روز و شب می‌گذرد، ابرها حرکت می‌کنند و زمین زیر پایت زنده است.
          </p>
          <button className="btn-mc btn-green key-hint text-2xl" onClick={onStart}>
            <PlayIcon className="w-6 h-6" />
            شروع بازی
          </button>
          <p className="text-white/45 text-xs leading-5">
            برای کنترل ماوس، نشانگر قفل می‌شود — هر وقت خواستی با{" "}
            <span className="text-white/80">Esc</span> بیرون بیا.
          </p>
        </div>

        <div className="panel-mc p-6 flex-1 max-w-xl pop-in" style={{ animationDelay: "300ms" }}>
          <h2 className="font-display text-amber-mc text-2xl mb-4" style={{ textShadow: "0 2px 0 #000" }}>
            راهنمای کنترل
          </h2>
          <ControlsPanel />
        </div>
      </div>

      <div className="dirt-strip h-5 w-full border-t-4 border-black/70" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* pause screen                                                        */
/* ------------------------------------------------------------------ */
export function PauseScreen({
  stats,
  onResume,
  onNewWorld,
}: {
  stats: Stats;
  onResume: () => void;
  onNewWorld: () => void;
}) {
  return (
    <div className="absolute inset-0 z-30 bg-black/60 fade-in flex items-center justify-center p-4">
      <div className="panel-mc p-7 md:p-9 w-full max-w-lg pop-in">
        <h2
          className="font-display text-5xl text-white mb-1"
          style={{ textShadow: "0 3px 0 #25500f, 0 6px 0 rgba(0,0,0,.5)" }}
        >
          توقف بازی
        </h2>
        <p className="text-white/55 text-sm mb-6">جهان منتظر توست…</p>

        <div className="grid grid-cols-3 gap-3 mb-7">
          <div className="bg-black/45 border-2 border-white/10 p-3 text-center">
            <div className="font-display text-3xl text-moss-hi digit">{fa(stats.mined)}</div>
            <div className="text-white/60 text-xs mt-1">بلوک کنده</div>
          </div>
          <div className="bg-black/45 border-2 border-white/10 p-3 text-center">
            <div className="font-display text-3xl text-amber-mc digit">{fa(stats.placed)}</div>
            <div className="text-white/60 text-xs mt-1">بلوک کار گذاشته</div>
          </div>
          <div className="bg-black/45 border-2 border-white/10 p-3 text-center">
            <div className="font-display text-3xl text-white digit">{fa(stats.day)}</div>
            <div className="text-white/60 text-xs mt-1">روز سپری‌شده</div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-7">
          <button className="btn-mc btn-green flex-1 text-xl" onClick={onResume}>
            <PlayIcon className="w-5 h-5" />
            ادامهٔ بازی
          </button>
          <button className="btn-mc btn-amber flex-1 text-xl" onClick={onNewWorld}>
            <WorldIcon className="w-5 h-5" />
            جهان جدید
          </button>
        </div>

        <div className="border-t-2 border-white/10 pt-5">
          <ControlsPanel compact />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* HUD                                                                 */
/* ------------------------------------------------------------------ */
export function PauseIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <rect x="5" y="4" width="5" height="16" />
      <rect x="14" y="4" width="5" height="16" />
    </svg>
  );
}

export function Hud({
  stats,
  sel,
  toasts,
  underwater,
  onPause,
}: {
  stats: Stats;
  sel: number;
  toasts: Toast[];
  underwater: boolean;
  onPause: () => void;
}) {
  return (
    <div className="absolute inset-0 z-20 pointer-events-none">
      {/* underwater tint */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${underwater ? "opacity-100" : "opacity-0"}`}
        style={{
          background:
            "linear-gradient(180deg, rgba(16,58,150,.42), rgba(8,32,96,.55))",
        }}
      >
        <div className="underwater-sway absolute inset-0" />
      </div>

      <div className="vignette absolute inset-0" />
      <div className="crosshair absolute inset-0" />

      {/* top-right: time panel */}
      <div className="absolute top-4 right-4 panel-mc px-4 py-2.5 flex items-center gap-3">
        <span className={stats.night ? "text-sky-200" : "text-amber-mc"}>
          {stats.night ? <MoonIcon className="w-6 h-6" /> : <SunIcon className="w-6 h-6" />}
        </span>
        <div className="leading-tight">
          <div className="font-display text-xl text-white digit" dir="ltr" style={{ textShadow: "0 2px 0 #000" }}>
            {fa(stats.clock)}
          </div>
          <div className="text-white/55 text-[11px]">روز {fa(stats.day)}</div>
        </div>
      </div>

      {/* top-left: progress panel */}
      <div className="absolute top-4 left-4 panel-mc px-4 py-2.5 flex items-center gap-5">
        <div className="flex items-center gap-2">
          <span className="text-moss-hi"><PickIcon className="w-5 h-5" /></span>
          <div className="leading-tight">
            <div className="font-display text-lg text-white digit" style={{ textShadow: "0 2px 0 #000" }}>
              {fa(stats.mined)}
            </div>
            <div className="text-white/50 text-[10px]">کنده</div>
          </div>
        </div>
        <div className="w-0.5 h-8 bg-white/15" />
        <div className="flex items-center gap-2">
          <span className="text-amber-mc"><CubeIcon className="w-5 h-5" /></span>
          <div className="leading-tight">
            <div className="font-display text-lg text-white digit" style={{ textShadow: "0 2px 0 #000" }}>
              {fa(stats.placed)}
            </div>
            <div className="text-white/50 text-[10px]">کار گذاشته</div>
          </div>
        </div>
        <div className="w-0.5 h-8 bg-white/15" />
        <div className="leading-tight text-left">
          <div className="font-display text-lg text-white/90 digit" dir="ltr" style={{ textShadow: "0 2px 0 #000" }}>
            {fa(stats.fps)}
          </div>
          <div className="text-white/50 text-[10px]">FPS</div>
        </div>
      </div>

      {/* coordinates chip */}
      <div className="absolute top-[4.6rem] right-4 text-white/60 text-[11px] digit font-body" dir="ltr">
        XYZ {fa(stats.x)} / {fa(stats.y)} / {fa(stats.z)}
      </div>

      {/* pause button — only needed when pointer lock is unavailable */}
      {stats.freeLook && (
        <button
          onClick={onPause}
          className="absolute top-4 inset-x-0 mx-auto w-max panel-mc pointer-events-auto flex items-center gap-2 px-4 py-1.5 text-white hover:bg-black/70 transition-colors"
        >
          <PauseIcon className="w-4 h-4 text-amber-mc" />
          <span className="font-display text-lg" style={{ textShadow: "0 2px 0 #000" }}>
            توقف
          </span>
          <span className="text-white/40 text-xs digit">(P)</span>
        </button>
      )}

      {/* toasts */}
      <div className="absolute bottom-32 inset-x-0 flex flex-col items-center gap-1.5">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast-chip panel-mc px-4 py-1 font-display text-lg ${
              t.kind === "mine"
                ? "text-moss-hi"
                : t.kind === "place"
                  ? "text-amber-mc"
                  : "text-white/85"
            }`}
            style={{ textShadow: "0 2px 0 #000" }}
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* selected block name */}
      <div className="absolute bottom-[6.6rem] inset-x-0 text-center">
        <span
          className="font-display text-2xl text-white"
          style={{ textShadow: "0 2px 0 #25500f, 0 4px 0 rgba(0,0,0,.6)" }}
        >
          {NAMES[PLACEABLE[sel]]}
        </span>
      </div>

      {/* hotbar */}
      <div className="absolute bottom-4 inset-x-0 flex justify-center">
        <div className="flex gap-1.5 panel-mc p-1.5" dir="ltr">
          {PLACEABLE.map((id, i) => (
            <div key={id} className={`slot-mc ${i === sel ? "is-selected" : ""}`}>
              <div className="absolute inset-0 flex items-center justify-center">
                <BlockIcon id={id} size={38} />
              </div>
              <span className="absolute top-0.5 left-1 font-display text-[11px] text-white/40">
                {fa(i + 1)}
              </span>
              <span
                className={`absolute bottom-0.5 right-1 font-display text-sm digit ${
                  stats.counts[i] > 0 ? "text-white" : "text-red-400/80"
                }`}
                style={{ textShadow: "0 2px 0 #000" }}
              >
                {fa(stats.counts[i])}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
