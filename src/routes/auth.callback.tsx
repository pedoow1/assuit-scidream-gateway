import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { StarsBackground } from "@/components/IntroSequence";
import { Logo } from "@/components/Logo";
import { PENDING_REDIRECT_KEY } from "@/routes/lecture.$lectureId";

export const Route = createFileRoute("/auth/callback")({
  component: AuthCallback,
});

// لو المستخدم جه من رابط محاضرة وهو مش مسجّل دخول، بنرجّعه بعد الدخول لنفس
// الرابط بدل الداشبورد دايمًا.
function afterLoginDestination(navigate: ReturnType<typeof useNavigate>) {
  let redirect: string | null = null;
  try {
    redirect = localStorage.getItem(PENDING_REDIRECT_KEY);
    if (redirect) localStorage.removeItem(PENDING_REDIRECT_KEY);
  } catch {
    // تجاهل
  }
  if (redirect) window.location.assign(redirect);
  else navigate({ to: "/dashboard" });
}

function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    // Supabase بيقرأ الـ hash تلقائياً لو استدعيت getSession
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        afterLoginDestination(navigate);
      } else {
        // لو مش لاقي session، استنى الـ onAuthStateChange
        const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
          if (event === "SIGNED_IN" && session) {
            sub.subscription.unsubscribe();
            afterLoginDestination(navigate);
          }
        });
      }
    });
  }, [navigate]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-6 px-4">
      <StarsBackground />
      <div className="relative z-10 flex flex-col items-center gap-6 text-center">
        <Logo size={72} className="animate-pulse" />
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        <p className="text-sm text-muted-foreground">جاري تسجيل دخولك ✨</p>
      </div>
    </div>
  );
}
