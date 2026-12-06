import { useEffect, useRef, useState } from "react";
import { Gauge, Play, Pause, Volume2, VolumeX, Maximize, Minimize } from "lucide-react";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

// مواضع مختلفة للعلامة المائية (نص الشاشة لفوق شوية) بتتغيّر كل كام ثانية —
// عشان لو حد صوّر الشاشة، الاسم يفضل ظاهر حتى لو حاول يقص جزء منه.
const WATERMARK_SPOTS = [
  { top: "8%", left: "50%" },
  { top: "8%", left: "35%" },
  { top: "8%", left: "65%" },
  { top: "14%", left: "50%" },
];

function fmt(t: number) {
  if (!Number.isFinite(t)) return "0:00";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * بديل الـ <video> العادي لفيديوهات المحاضرات المدفوعة. فيه تحكم كامل من
 * عندنا (تشغيل/إيقاف، تقديم، صوت، سرعة، تكبير) من غير ما نستخدم زرار
 * "fullscreen" الأصلي بتاع الفيديو نفسه أبدًا — لأن الفول سكرين على الـ
 * <video> لوحده بياخده برا الصفحة والعلامة المائية (عنصر منفصل جنبه) بتضيع
 * معاه. بدل كده، زرار "التكبير" بيعمل fullscreen على الـ div اللي لافّ
 * الفيديو والعلامة المائية سوا، فلما يتكبّر الاتنين بيتكبّروا مع بعض.
 * مفيش تحكم حقيقي في "الجودة" لأن مفيش غير نسخة واحدة مرفوعة من كل فيديو،
 * ومفيش منع فعلي لتسجيل الشاشة — ده مش ممكن تقنيًا 100% على الويب.
 */
export function ProtectedVideo({
  src,
  watermarkText,
  className,
}: {
  src: string;
  watermarkText: string;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [spotIndex, setSpotIndex] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setSpotIndex((i) => (i + 1) % WATERMARK_SPOTS.length), 7000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [speed]);

  // بنتابع حالة الفول سكرين الحقيقية (بتتغيّر برضه لو المستخدم خرج بزرار
  // الرجوع أو بـEsc من غير ما يدوس زرارنا إحنا).
  useEffect(() => {
    const onChange = () => setMaximized(document.fullscreenElement === wrapperRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  async function toggleMaximize() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await wrapperRef.current?.requestFullscreen();
      }
    } catch {
      // بعض المتصفحات (زي سفاري آيفون) مش بتدعم fullscreen على عنصر عادي —
      // مفيش حل تاني متاح في الحالة دي.
    }
  }

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  }

  function seek(e: React.ChangeEvent<HTMLInputElement>) {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Number(e.target.value);
    setCurrent(v.currentTime);
  }

  return (
    <div
      ref={wrapperRef}
      className={`relative overflow-hidden bg-black ${
        maximized ? "flex h-full w-full items-center justify-center rounded-none" : `rounded-xl ${className ?? ""}`
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      <video
        ref={videoRef}
        src={src}
        playsInline
        disablePictureInPicture
        controlsList="nodownload noplaybackrate noremoteplayback"
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onRateChange={() => {
          // لو المتصفح رجّع السرعة لـ1 من غير ما نطلب، نرجّع اختيارنا تاني.
          if (videoRef.current && Math.abs(videoRef.current.playbackRate - speed) > 0.01) {
            videoRef.current.playbackRate = speed;
          }
        }}
        className={maximized ? "max-h-full max-w-full" : "w-full rounded-xl bg-black"}
      />

      {/* العلامة المائية */}
      <div
        className="pointer-events-none absolute -translate-x-1/2 select-none text-sm font-semibold text-white/35 transition-all duration-1000"
        style={{ top: WATERMARK_SPOTS[spotIndex].top, left: WATERMARK_SPOTS[spotIndex].left, textShadow: "0 0 6px rgba(0,0,0,0.5)" }}
      >
        {watermarkText}
      </div>

      {/* شريط التحكم بتاعنا (مفيش زرار فول سكرين أصلي خالص) */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2.5 pb-2 pt-6">
        <input
          type="range"
          min={0}
          max={duration || 0}
          value={current}
          onChange={seek}
          className="h-1 w-full cursor-pointer accent-accent"
        />
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button onClick={togglePlay} className="text-white">
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              onClick={() => {
                const v = videoRef.current;
                if (v) v.muted = !v.muted;
                setMuted((m) => !m);
              }}
              className="text-white"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <span className="text-[11px] text-white/80">
              {fmt(current)} / {fmt(duration)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                onClick={() => setShowSpeedMenu((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                <Gauge className="h-3 w-3" /> {speed}x
              </button>
              {showSpeedMenu && (
                <div className="absolute bottom-full right-0 mb-1 flex flex-col overflow-hidden rounded-lg bg-black/90 backdrop-blur">
                  {SPEEDS.map((s) => (
                    <button
                      key={s}
                      onClick={() => {
                        setSpeed(s);
                        setShowSpeedMenu(false);
                      }}
                      className={`px-3 py-1.5 text-right text-[11px] hover:bg-white/10 ${s === speed ? "text-accent" : "text-white"}`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button onClick={toggleMaximize} className="text-white">
              {maximized ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
