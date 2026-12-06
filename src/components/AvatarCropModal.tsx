import { useEffect, useRef, useState } from "react";
import { X, Check, ZoomIn, Loader2 } from "lucide-react";

const BOX = 280; // حجم إطار الاقتصاص على الشاشة (px)
const OUTPUT = 512; // حجم الصورة الناتجة (px)
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

/**
 * قبل رفع أي صورة بروفايل، بيوريك إطار دايري تقدر تكبّر/تصغّر وتسحب الصورة
 * جواه قبل ما تأكد، بدل ما الصورة تتطبّق زي ما هي من غير ما تتحكم فيها.
 *
 * مهم: المعاينة والتصدير بيترسموا من نفس الـ ImageBitmap وبنفس فنكشن
 * الرسم بالظبط (بيفرقوا بس في حجم الكانفاس)، عشان الجزء اللي شايفه بالظبط
 * وقت الاقتصاص هو نفسه اللي هيتصدّر — من غير ما نعتمد على <img> + CSS
 * transform (اللي ممكن يختلف فيه تدوير الصورة بين العرض والتصدير حسب
 * المتصفح وبيانات EXIF، وده اللي كان بيسبب ظهور جزء مختلف).
 */
export function AvatarCropModal({
  file,
  onCancel,
  onConfirm,
}: {
  file: File;
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
}) {
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    createImageBitmap(file)
      .then((bmp) => {
        if (!cancelled) setBitmap(bmp);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  const baseScale = bitmap ? Math.max(BOX / bitmap.width, BOX / bitmap.height) : 1;
  const displayedW = bitmap ? bitmap.width * baseScale * zoom : BOX;
  const displayedH = bitmap ? bitmap.height * baseScale * zoom : BOX;
  const maxOffsetX = Math.max(0, (displayedW - BOX) / 2);
  const maxOffsetY = Math.max(0, (displayedH - BOX) / 2);

  function clamp(o: { x: number; y: number }, mx: number, my: number) {
    return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
  }

  // فنكشن الرسم الموحّدة: بترسم على أي كانفاس بأي حجم (BOX للمعاينة،
  // OUTPUT للتصدير) بنفس بالظبط نسبة الزوم والإزاحة.
  function drawTo(canvas: HTMLCanvasElement, size: number, w: number, h: number, ox: number, oy: number) {
    if (!bitmap) return;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);
    const ratio = size / BOX;
    const left = size / 2 - (w * ratio) / 2 + ox * ratio;
    const top = size / 2 - (h * ratio) / 2 + oy * ratio;
    ctx.drawImage(bitmap, 0, 0, bitmap.width, bitmap.height, left, top, w * ratio, h * ratio);
  }

  useEffect(() => {
    if (canvasRef.current) drawTo(canvasRef.current, BOX, displayedW, displayedH, offset.x, offset.y);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bitmap, zoom, offset]);

  function onPointerDown(e: React.PointerEvent) {
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: offset.x, origY: offset.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clamp({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy }, maxOffsetX, maxOffsetY));
  }
  function onPointerUp() {
    dragRef.current = null;
  }

  function onZoomChange(z: number) {
    setZoom(z);
    const newDisplayedW = bitmap ? bitmap.width * baseScale * z : BOX;
    const newDisplayedH = bitmap ? bitmap.height * baseScale * z : BOX;
    const mx = Math.max(0, (newDisplayedW - BOX) / 2);
    const my = Math.max(0, (newDisplayedH - BOX) / 2);
    setOffset((o) => clamp(o, mx, my));
  }

  function confirm() {
    if (!bitmap) return;
    setSaving(true);
    const exportCanvas = document.createElement("canvas");
    drawTo(exportCanvas, OUTPUT, displayedW, displayedH, offset.x, offset.y);
    exportCanvas.toBlob(
      (blob) => {
        setSaving(false);
        if (blob) onConfirm(blob);
      },
      "image/jpeg",
      0.92,
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={onCancel}>
      <div className="cosmic-card w-full max-w-sm rounded-2xl p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg">اقتصاص الصورة</h3>
          <button onClick={onCancel}>
            <X className="h-4 w-4" />
          </button>
        </div>

        {loadError ? (
          <p className="py-10 text-center text-xs text-destructive">تعذّر فتح الصورة دي، جرّب صورة تانية.</p>
        ) : !bitmap ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : (
          <>
            <canvas
              ref={canvasRef}
              width={BOX}
              height={BOX}
              style={{ width: BOX, height: BOX }}
              className="mx-auto touch-none select-none rounded-full bg-black"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />

            <div className="mt-4 flex items-center gap-2">
              <ZoomIn className="h-4 w-4 shrink-0 text-foreground/60" />
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.01}
                value={zoom}
                onChange={(e) => onZoomChange(Number(e.target.value))}
                className="h-1 w-full cursor-pointer accent-accent"
              />
            </div>

            <button
              onClick={confirm}
              disabled={saving}
              className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-cosmic py-2.5 text-sm font-semibold text-primary-foreground shadow-rose disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {saving ? "جاري الحفظ..." : "تم"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
