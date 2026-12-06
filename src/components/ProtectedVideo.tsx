import { useEffect, useRef, useState } from "react";
import { Gauge, Play, Pause, Volume2, VolumeX, Maximize, Minimize, RotateCw, RotateCcw } from "lucide-react";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const SEEK_SECONDS = 5;
const DOUBLE_TAP_MS = 300;
const HIDE_CONTROLS_MS = 5000;

// مواضع مختلفة للعلامة المائية بتغطي الشاشة كلها (فوق، نص، تحت) وبتتغيّر كل
// كام ثانية — عشان لو حد صوّر الشاشة أو المحاضرة اتسربت، الاسم يفضل ظاهر
// حتى لو حاول يقصّ أو يغطي جزء من الصورة. كل موضع معمول بمحاذاة شمال/نص/يمين
// (مش نص الشاشة مع centering دايمًا) عشان النص (زي إيميل طويل) ميتقطعش
// من حافة الشاشة أبدًا.
const WATERMARK_SPOTS: { top: string; align: "left" | "center" | "right" }[] = [
  { top: "10%", align: "left" },
  { top: "10%", align: "right" },
  { top: "30%", align: "center" },
  { top: "45%", align: "left" },
  { top: "45%", align: "right" },
  { top: "65%", align: "center" },
  { top: "80%", align: "left" },
  { top: "80%", align: "right" },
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
 * شريط التحكم بيختفي بعد 5 ثواني من غير حركة (لو الفيديو شغال) وبيرجع يظهر
 * بأي دوسة/تحريك ماوس. دبل تاب في نص الشاشة الشمال = +5 ثواني قدام، دبل تاب
 * في النص اليمين = -5 ثواني لورا (زي ما طلب بالظبط).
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
  const [showControls, setShowControls] = useState(true);
  const [flash, setFlash] = useState<"left" | "right" | null>(null);

  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tapTimerRef = useRef<{ left: ReturnType<typeof setTimeout> | null; right: ReturnType<typeof setTimeout> | null }>({
    left: null,
    right: null,
  });
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // تنظيف المؤقتات لما الكومبوننت يتشال
  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (tapTimerRef.current.left) clearTimeout(tapTimerRef.current.left);
      if (tapTimerRef.current.right) clearTimeout(tapTimerRef.current.right);
    };
  }, []);

  function bumpControls() {
    setShowControls(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (videoRef.current && !videoRef.current.paused) {
      hideTimerRef.current = setTimeout(() => setShowControls(false), HIDE_CONTROLS_MS);
    }
  }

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

  function seekBar(e: React.ChangeEvent<HTMLInputElement>) {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Number(e.target.value);
    setCurrent(v.currentTime);
  }

  function seekBy(delta: number) {
    const v = videoRef.current;
    if (!v) return;
    const max = duration || v.duration || Infinity;
    v.currentTime = Math.min(Math.max(0, v.currentTime + delta), max);
    setCurrent(v.currentTime);
  }

  function handleZoneTap(zone: "left" | "right") {
    bumpControls();
    if (tapTimerRef.current[zone]) {
      // دوسة تانية جت بسرعة = دبل تاب
      clearTimeout(tapTimerRef.current[zone]!);
      tapTimerRef.current[zone] = null;
      seekBy(zone === "left" ? SEEK_SECONDS : -SEEK_SECONDS);
      setFlash(zone);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setFlash(null), 500);
    } else {
      tapTimerRef.current[zone] = setTimeout(() => {
        tapTimerRef.current[zone] = null;
        togglePlay();
      }, DOUBLE_TAP_MS);
    }
  }

  return (
    <div
      ref={wrapperRef}
      className={`relative overflow-hidden bg-black ${
        maximized ? "flex h-full w-full items-center justify-center rounded-none" : `rounded-xl ${className ?? ""}`
      }`}
      onContextMenu={(e) => e.preventDefault()}
      onMouseMove={bumpControls}
    >
      <video
        ref={videoRef}
        src={src}
        playsInline
        disablePictureInPicture
        controlsList="nodownload noplaybackrate noremoteplayback"
        onPlay={() => {
          setPlaying(true);
          bumpControls();
        }}
        onPause={() => {
          setPlaying(false);
          setShowControls(true);
          if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        }}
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

      {/* مناطق الدبل تاب: الشمال بيقدّم 5 ثواني، اليمين بيرجّع 5 ثواني */}
      <div className="absolute inset-y-0 left-0 w-1/2" onClick={() => handleZoneTap("left")} />
      <div className="absolute inset-y-0 right-0 w-1/2" onClick={() => handleZoneTap("right")} />

      {flash && (
        <div className={`pointer-events-none absolute inset-y-0 flex w-1/2 items-center justify-center ${flash === "left" ? "left-0" : "right-0"}`}>
          <div className="flex items-center gap-1 rounded-full bg-black/60 px-3 py-2 text-xs font-semibold text-white">
            {flash === "left" ? <RotateCw className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />} {SEEK_SECONDS} ثواني
          </div>
        </div>
      )}

      {/* العلامة المائية */}
      <div
        className={`pointer-events-none absolute select-none whitespace-nowrap text-sm font-semibold text-white/35 transition-all duration-1000 ${
          WATERMARK_SPOTS[spotIndex].align === "center" ? "left-1/2 -translate-x-1/2" : ""
        }`}
        style={{
          top: WATERMARK_SPOTS[spotIndex].top,
          left: WATERMARK_SPOTS[spotIndex].align === "left" ? "4%" : undefined,
          right: WATERMARK_SPOTS[spotIndex].align === "right" ? "4%" : undefined,
          textShadow: "0 0 6px rgba(0,0,0,0.5)",
        }}
      >
        {watermarkText}
      </div>

      {/* شريط التحكم بتاعنا (مفيش زرار فول سكرين أصلي خالص)، بيختفي بعد 5 ثواني سكون */}
      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2.5 pb-2 pt-6 transition-opacity duration-300 ${
          showControls ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <input
          type="range"
          min={0}
          max={duration || 0}
          value={current}
          onChange={seekBar}
          onPointerDown={bumpControls}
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
