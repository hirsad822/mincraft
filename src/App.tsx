import { useEffect, useRef, useState } from "react";
import { MinecraftEngine, type Phase, type Stats } from "./game/engine";
import { Hud, PauseScreen, StartScreen, type Toast } from "./ui";

const DEFAULT_STATS: Stats = {
  mined: 0,
  placed: 0,
  fps: 60,
  x: 24,
  y: 12,
  z: 24,
  day: 1,
  clock: "07:12",
  night: false,
  counts: new Array(9).fill(0),
  freeLook: false,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<MinecraftEngine | null>(null);
  const toastId = useRef(0);

  const [phase, setPhase] = useState<Phase>("menu");
  const [stats, setStats] = useState<Stats>(DEFAULT_STATS);
  const [sel, setSel] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [underwater, setUnderwater] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new MinecraftEngine(canvas, {
      onStats: setStats,
      onSelect: setSel,
      onPhase: setPhase,
      onUnderwater: setUnderwater,
      onToast: (text, kind) => {
        const id = ++toastId.current;
        setToasts((ts) => [...ts.slice(-3), { id, text, kind }]);
        window.setTimeout(
          () => setToasts((ts) => ts.filter((t) => t.id !== id)),
          1100
        );
      },
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const start = () => engineRef.current?.play();
  const newWorld = () => {
    const e = engineRef.current;
    if (!e) return;
    e.newWorld((Math.random() * 1e9) | 0);
    e.play();
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#05070d]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {phase === "playing" && (
        <Hud
          stats={stats}
          sel={sel}
          toasts={toasts}
          underwater={underwater}
          onPause={() => engineRef.current?.pause()}
        />
      )}
      {phase === "menu" && <StartScreen onStart={start} />}
      {phase === "paused" && (
        <PauseScreen stats={stats} onResume={start} onNewWorld={newWorld} />
      )}
    </div>
  );
}
