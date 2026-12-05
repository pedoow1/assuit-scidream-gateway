import { useEffect, useRef, useState } from "react";
import { Gauge } from "lucide-react";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

// مواضع مختلفة للعلامة المائية (نص الشاشة لفوق شوية) بتتغيّر كل كام ثانية —
// عشان لو حد صوّر الشاشة، الاسم يفضل ظاهر حتى لو حاول يقص جزء منه.
const WATERMARK_SPOTS = [
  { top: "8%", left: "50%" },
  { top: "8%", left: "35%" },
  { top: "8%", left: "65%" },
  { top: "14%", left: "50%" },
];

/**
 * بديل الـ <video> العادي لفيديوهات المحاضرات المدفوعة: نفس التشغيل العادي
 * (زي فيديوهات المنشورات بالظبط)، بس مع علامة مائية شفافة باسم اللي بيشوف
 * الفيديو (مش اللي عمله) عشان لو اتسرّب نعرف طلع منين، وتحكم في سرعة
 * التشغيل. مفيش تحكم حقيقي في "الجودة" لأن مفيش غير نسخة واحدة مرفوعة من كل
 * فيديو — التحكم في الجودة محتاج رفع أكتر من نسخة (مهمة منفصلة لو عايزها).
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
  const [spotIndex, setSpotIndex] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setSpotIndex((i) => (i + 1) % WATERMARK_SPOTS.length), 7000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [speed]);

  return (
    <div className={`relative overflow-hidden rounded-xl bg-black ${className ?? ""}`} onContextMenu={(e) => e.preventDefault()}>
      <video
        ref={videoRef}
        src={src}
        controls
        controlsList="nodownload noplaybackrate noremoteplayback"
        disablePictureInPicture
        onRateChange={() => {
          // لو المتصفح رجّع السرعة لـ1 من غير ما نطلب، نرجّع اختيارنا تاني.
          if (videoRef.current && Math.abs(videoRef.current.playbackRate - speed) > 0.01) {
            videoRef.current.playbackRate = speed;
          }
        }}
        className="w-full rounded-xl bg-black"
      />

      {/* العلامة المائية */}
      <div
        className="pointer-events-none absolute -translate-x-1/2 select-none text-sm font-semibold text-white/35 transition-all duration-1000"
        style={{ top: WATERMARK_SPOTS[spotIndex].top, left: WATERMARK_SPOTS[spotIndex].left, textShadow: "0 0 6px rgba(0,0,0,0.5)" }}
      >
        {watermarkText}
      </div>

      {/* زرار السرعة الخاص بينا (بدل زرار السرعة الافتراضي اللي قفلناه فوق) */}
      <div className="absolute bottom-2 left-2">
        <button
          onClick={() => setShowSpeedMenu((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur hover:bg-black/80"
        >
          <Gauge className="h-3 w-3" /> {speed}x
        </button>
        {showSpeedMenu && (
          <div className="mt-1 flex flex-col overflow-hidden rounded-lg bg-black/85 backdrop-blur">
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
    </div>
  );
}
