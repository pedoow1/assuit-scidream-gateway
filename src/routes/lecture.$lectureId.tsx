import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { StarsBackground } from "@/components/IntroSequence";
import { LectureDetail } from "@/components/LectureDetail";

// المفتاح اللي بنحفظ بيه رابط المحاضرة المطلوبة في localStorage، عشان
// نرجّع الشخص لها بعد ما يسجّل دخول (الصفحة دي لازم تسجيل دخول).
export const PENDING_REDIRECT_KEY = "sd_redirect_after_login";

export const Route = createFileRoute("/lecture/$lectureId")({
  head: () => ({ meta: [{ title: "محاضرة — Assuit SciDream" }] }),
  component: LecturePage,
});

function LecturePage() {
  const { lectureId } = useParams({ from: "/lecture/$lectureId" });
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      try {
        localStorage.setItem(PENDING_REDIRECT_KEY, `/lecture/${lectureId}`);
      } catch {
        // لو localStorage مش متاح (خصوصية المتصفح مثلاً)، هنكمل من غير تذكّر الرابط
      }
      navigate({ to: "/auth" });
    }
  }, [user, loading, lectureId, navigate]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen px-4 py-8">
      <StarsBackground />
      <div className="relative z-10 mx-auto max-w-lg">
        <Link to="/teach" className="mb-6 inline-flex items-center gap-2 text-sm text-foreground/75 hover:text-foreground">
          <ArrowLeft className="h-4 w-4 rotate-180" /> رجوع لشروحات
        </Link>
        <div className="cosmic-card rounded-2xl p-6">
          <LectureDetail lectureId={lectureId} />
        </div>
      </div>
    </div>
  );
}
