import { useEffect, useRef, useState } from "react";
import { X, Check, ZoomIn } from "lucide-react";

const BOX = 280; // حجم إطار الاقتصاص على الشاشة (px)
const OUTPUT = 512; // حجم الصورة الناتجة (px)
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

/**
 * قبل رفع أي صورة بروفايل، بيوريك إطار دايري تقدر تكبّر/تصغّر وتسحب الصورة
 * جواه قبل ما تأكد، بدل ما الصورة تتطبّق زي ما هي من غير ما تتحكم فيها.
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
  const [imgUrl] = useState(() => URL.createObjectURL(file));
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => () => URL.revokeObjectURL(imgUrl), [imgUrl]);

  // أصغر scale بيخلي الصورة تغطي الإطار بالكامل (object-fit: cover)
  const baseScale = naturalSize ? Math.max(BOX / naturalSize.w, BOX / naturalSize.h) : 1;
  const displayedW = naturalSize ? naturalSize.w * baseScale * zoom : BOX;
  const displayedH = naturalSize ? naturalSize.h * baseScale * zoom : BOX;
  const maxOffsetX = Math.max(0, (displayedW - BOX) / 2);
  const maxOffsetY = Math.max(0, (displayedH - BOX) / 2);

  function clamp(o: { x: number; y: number }) {
    return {
      x: Math.min(maxOffsetX, Math.max(-maxOffsetX, o.x)),
      y: Math.min(maxOffsetY, Math.max(-maxOffsetY, o.y)),
    };
  }

  function onPointerDown(e: React.PointerEvent) {
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: offset.x, origY: offset.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clamp({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy }));
  }
  function onPointerUp() {
    dragRef.current = null;
  }

  function onZoomChange(z: number) {
    setZoom(z);
    setOffset((o) => clamp(o));
  }

  async function confirm() {
    const img = imgRef.current;
    if (!img || !naturalSize) return;
    setSaving(true);
    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setSaving(false);
      return;
    }
    const ratio = OUTPUT / BOX;
    const left = BOX / 2 - displayedW / 2 + offset.x;
    const top = BOX / 2 - displayedH / 2 + offset.y;
    ctx.drawImage(img, 0, 0, naturalSize.w, naturalSize.h, left * ratio, top * ratio, displayedW * ratio, displayedH * ratio);
    canvas.toBlob(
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

        <div
          className="mx-auto touch-none select-none overflow-hidden rounded-full bg-black"
          style={{ width: BOX, height: BOX }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <img
            ref={imgRef}
            src={imgUrl}
            crossOrigin="anonymous"
            draggable={false}
            onLoad={(e) => setNaturalSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            style={{
              width: displayedW,
              height: displayedH,
              transform: `translate(${BOX / 2 - displayedW / 2 + offset.x}px, ${BOX / 2 - displayedH / 2 + offset.y}px)`,
              maxWidth: "none",
            }}
          />
        </div>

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
          disabled={saving || !naturalSize}
          className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-cosmic py-2.5 text-sm font-semibold text-primary-foreground shadow-rose disabled:opacity-60"
        >
          <Check className="h-4 w-4" /> {saving ? "جاري الحفظ..." : "تم"}
        </button>
      </div>
    </div>
  );
}
