import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Loader2, Star, Link as LinkIcon, FileText, ClipboardList, Share2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { mu, useB2Urls } from "@/lib/b2";
import { useAuth } from "@/lib/auth";
import { ProtectedVideo } from "@/components/ProtectedVideo";

const db = supabase as any;

export function lectureShareUrl(lectureId: string) {
  return `${window.location.origin}/lecture/${lectureId}`;
}

/** بينسخ رابط المحاضرة، أو يفتح شاشة المشاركة بتاعة الجهاز لو متاحة. */
export async function shareLecture(lectureId: string, title?: string) {
  const url = lectureShareUrl(lectureId);
  if (navigator.share) {
    try {
      await navigator.share({ title: title || "محاضرة", url });
      return;
    } catch {
      // المستخدم لغى المشاركة أو الجهاز مش داعمها فعليًا — ننسخ بدالها.
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast.success("اتنسخ رابط المحاضرة ✨");
  } catch {
    toast.error("تعذّر نسخ الرابط");
  }
}

/** زرار مشاركة صغير مستقل — يتحط على أي كارت محاضرة من غير ما يفتحها. */
export function ShareLectureButton({
  lectureId,
  title,
  className,
  showLabel = false,
}: {
  lectureId: string;
  title?: string;
  className?: string;
  showLabel?: boolean;
}) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        void shareLecture(lectureId, title);
      }}
      title="مشاركة رابط المحاضرة"
      className={className ?? "shrink-0 rounded-full p-1.5 text-foreground/60 hover:bg-secondary hover:text-accent"}
    >
      <Share2 className="h-3.5 w-3.5" /> {showLabel && "مشاركة"}
    </button>
  );
}

/**
 * جسم عرض المحاضرة (بدون أي شِل/مودال حواليها) — مستخدم في المودال اللي
 * بيفتح من كارت المحاضرة وفي صفحة `/lecture/$lectureId` القابلة للمشاركة
 * سوا، عشان منكررش نفس منطق الجلب/الفتح مرتين.
 */
export function LectureDetail({ lectureId, onChanged }: { lectureId: string; onChanged?: () => void }) {
  useB2Urls();
  const { user, profile } = useAuth();
  const watermarkText = user?.email || profile?.full_name || "طالب";
  const [data, setData] = useState<any | null | undefined>(undefined);
  const [unlocking, setUnlocking] = useState(false);

  const load = useCallback(async () => {
    const { data: d, error } = await db.rpc("lecture_detail", { p_lecture: lectureId });
    if (error) {
      toast.error(error.message);
      setData(null);
      return;
    }
    setData(d ?? null);
  }, [lectureId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function unlock() {
    setUnlocking(true);
    const { error } = await db.rpc("lecture_unlock", { p_lecture: lectureId });
    setUnlocking(false);
    if (error) return toast.error(error.message);
    toast.success("اتفتحت المحاضرة ✨");
    await load();
    onChanged?.();
  }

  if (data === undefined) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }
  if (!data) {
    return <p className="py-6 text-center text-sm text-foreground/70">تعذّر تحميل المحاضرة، أو إنت مش مسموحلك تشوفها.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-display text-lg">{data.title}</h3>
        <ShareLectureButton lectureId={lectureId} title={data.title} />
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px] text-foreground/70">
        {data.channel?.title && <span className="rounded-full bg-secondary px-2 py-0.5">{data.channel.title}</span>}
        {data.department && <span className="rounded-full bg-secondary px-2 py-0.5">{data.department}</span>}
        {data.year && <span className="rounded-full bg-secondary px-2 py-0.5">السنة {data.year}</span>}
      </div>
      {data.description && <p className="text-sm text-foreground/80">{data.description}</p>}

      {!data.has_access ? (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-4 text-center">
          <p className="mb-3 text-sm">
            المحاضرة دي بـ <strong>{data.price}</strong> نقطة
          </p>
          <button
            onClick={unlock}
            disabled={unlocking}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-cosmic px-5 py-2 text-sm font-semibold text-primary-foreground shadow-rose disabled:opacity-60"
          >
            {unlocking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Star className="h-4 w-4" />} افتح المحاضرة
          </button>
          <p className="mt-2 text-[11px] text-foreground/60">
            نقاطك مش كفاية؟ روح{" "}
            <Link to="/teach" className="text-accent hover:underline">
              شروحات
            </Link>{" "}
            وزوّد رصيدك.
          </p>
        </div>
      ) : (
        <>
          {data.video_ref && <ProtectedVideo key={data.video_ref} src={mu(data.video_ref)} watermarkText={watermarkText} />}
          {(data.links ?? []).length > 0 && (
            <div className="space-y-1.5">
              {data.links.map((l: any) => (
                <a
                  key={l.id}
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:border-accent"
                >
                  <LinkIcon className="h-4 w-4 text-accent" /> {l.label}
                </a>
              ))}
            </div>
          )}
          {(data.files ?? []).length > 0 && (
            <div className="space-y-1.5">
              {data.files.map((f: any) => (
                <a
                  key={f.id}
                  href={mu(f.file_ref)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:border-accent"
                >
                  <FileText className="h-4 w-4 text-accent" /> {f.name}
                </a>
              ))}
            </div>
          )}
          {data.quiz_id && data.subject_id && (
            <Link
              to="/subjects/$subjectId/quizzes/$quizId"
              params={{ subjectId: data.subject_id, quizId: data.quiz_id }}
              className="flex items-center justify-center gap-1.5 rounded-full bg-gradient-cosmic px-4 py-2 text-sm font-semibold text-primary-foreground shadow-rose"
            >
              <ClipboardList className="h-4 w-4" /> ابدأ الاختبار
            </Link>
          )}
        </>
      )}
    </div>
  );
}
