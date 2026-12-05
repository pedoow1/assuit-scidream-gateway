import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, ArrowLeft, Search, Star, Plus, X, Upload, Users, BookOpen, Copy, LayoutDashboard } from "lucide-react";
import { useAuth, isAdminRole } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { uploadToB2 } from "@/lib/b2";
import { StarsBackground } from "@/components/IntroSequence";
import { Logo } from "@/components/Logo";

// RPCs/tables for the "شروحات" module aren't in the generated types yet.
const db = supabase as any;

export const Route = createFileRoute("/teach")({
  head: () => ({ meta: [{ title: "شروحات — Assuit SciDream" }] }),
  component: TeachPage,
});

const DEPARTMENTS = [
  "الرياضيات",
  "الفيزياء",
  "الكيمياء",
  "الجيولوجيا",
  "النبات والميكروبيولوجي",
  "علم الحيوان",
  "الكيمياء الصناعية",
];
const YEARS = [0, 1, 2, 3, 4] as const;
const TOPUP_PHONE = "01062240354";

type Channel = {
  id: string;
  owner_id: string;
  title: string;
  bio: string | null;
  department: string | null;
  owner_name: string;
  avatar_url: string | null;
  lecture_count: number;
  followers: number;
};

function TeachPage() {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const isAdmin = isAdminRole(roles);

  const [q, setQ] = useState("");
  const [dept, setDept] = useState("الكل");
  const [year, setYear] = useState(0);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [fetching, setFetching] = useState(true);

  const [balance, setBalance] = useState<number | null>(null);
  const [showTopUp, setShowTopUp] = useState(false);
  const [hasMyChannel, setHasMyChannel] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    db.rpc("my_channel").then(({ data }: any) => setHasMyChannel(!!data));
  }, [user]);

  const loadBalance = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from("points_wallets").select("balance").eq("user_id", user.id).maybeSingle();
    setBalance((data as any)?.balance ?? 0);
  }, [user]);

  useEffect(() => {
    void loadBalance();
  }, [loadBalance]);

  const loadChannels = useCallback(async () => {
    setFetching(true);
    const { data, error } = await db.rpc("teach_channels_list", {
      p_q: q.trim() || null,
      p_department: dept === "الكل" ? null : dept,
      p_year: year === 0 ? null : year,
    });
    setFetching(false);
    if (error) return toast.error(error.message);
    setChannels((data as Channel[]) ?? []);
  }, [q, dept, year]);

  useEffect(() => {
    const t = setTimeout(() => void loadChannels(), 300);
    return () => clearTimeout(t);
  }, [loadChannels]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <StarsBackground />

      <header className="relative z-10 border-b border-border/60 bg-background/60 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/dashboard" className="flex items-center gap-2 text-sm text-foreground/75 hover:text-foreground">
            <ArrowLeft className="h-4 w-4 rotate-180" /> الرجوع
          </Link>
          <div className="flex items-center gap-3">
            {(hasMyChannel || isAdmin) && (
              <Link
                to="/teach-dashboard"
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-accent"
              >
                <LayoutDashboard className="h-3.5 w-3.5" /> لوحتي
              </Link>
            )}
            <BookOpen className="h-5 w-5 text-accent" />
            <div className="font-display text-base font-semibold">شروحات</div>
            <Logo size={36} />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-6 py-8">
        {/* Points bar */}
        <div className="cosmic-card mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 fill-white text-white" />
            <span className="font-display text-lg">{(balance ?? 0).toLocaleString("ar-EG")}</span>
            <span className="text-xs text-foreground/70">نقطة</span>
          </div>
          <button
            onClick={() => setShowTopUp(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-cosmic px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-rose"
          >
            <Plus className="h-3.5 w-3.5" /> إضافة نقاط
          </button>
        </div>

        {/* Filters */}
        <div className="cosmic-card flex flex-col gap-3 rounded-2xl p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/60" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ابحث باسم الشرح أو القناة..."
              className="w-full rounded-xl border border-border bg-background/60 py-2.5 pr-10 pl-3 text-sm outline-none focus:border-accent"
            />
          </div>
          <select
            value={dept}
            onChange={(e) => setDept(e.target.value)}
            className="rounded-xl border border-border bg-background/60 px-3 py-2.5 text-sm"
          >
            <option>الكل</option>
            {DEPARTMENTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-border bg-background/60 px-3 py-2.5 text-sm"
          >
            <option value={0}>كل السنوات</option>
            {YEARS.slice(1).map((y) => (
              <option key={y} value={y}>
                السنة {y}
              </option>
            ))}
          </select>
        </div>

        {/* Channels grid */}
        {fetching ? (
          <div className="mt-12 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : channels.length === 0 ? (
          <div className="mt-12 text-center text-foreground/70">لسه مفيش قنوات شروحات متاحة.</div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {channels.map((c) => (
              <Link
                key={c.id}
                to="/profile/$userId"
                params={{ userId: c.owner_id }}
                className="cosmic-card group flex flex-col gap-3 rounded-2xl p-5 transition hover:-translate-y-0.5 hover:shadow-glow"
              >
                <div className="flex items-center gap-3">
                  {c.avatar_url ? (
                    <img src={c.avatar_url} alt="" className="h-12 w-12 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-lg">
                      {(c.owner_name ?? "?").slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-display text-base">{c.title}</div>
                    <div className="truncate text-xs text-foreground/70">{c.owner_name}</div>
                  </div>
                </div>
                {c.bio && <p className="line-clamp-2 text-xs text-foreground/70">{c.bio}</p>}
                <div className="mt-auto flex items-center justify-between text-xs">
                  <span className="rounded-full bg-secondary px-2.5 py-1">{c.department ?? "بدون قسم"}</span>
                  <span className="flex items-center gap-1 text-foreground/70">
                    <Users className="h-3.5 w-3.5" /> {c.followers}
                  </span>
                  <span className="text-foreground/70">{c.lecture_count} محاضرة</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {showTopUp && (
        <TopUpModal
          onClose={() => setShowTopUp(false)}
          onSent={() => {
            setShowTopUp(false);
            void loadBalance();
          }}
        />
      )}
    </div>
  );
}

/* ---------------- Top-up (buy points) modal ---------------- */

function TopUpModal({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const { user } = useAuth();
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [points, setPoints] = useState(50);
  const [phone, setPhone] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function onFile(f: File | null) {
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  function copyPhone() {
    navigator.clipboard?.writeText(TOPUP_PHONE);
    toast.success("اتنسخ الرقم");
  }

  function goConfirm() {
    if (!points || points < 1) return toast.error("حدّد عدد نقاط صحيح");
    if (!/^01[0-9]{9}$/.test(phone.trim())) return toast.error("اكتب رقم الموبايل اللي حوّلت منه صح (01xxxxxxxxx)");
    if (!file) return toast.error("ارفع صورة إثبات التحويل");
    setStep("confirm");
  }

  async function confirmSend() {
    if (!user || !file) return;
    setSubmitting(true);
    try {
      const { ref } = await uploadToB2("receipt", user.id, file);
      const { error } = await db.rpc("points_request_create", {
        p_points: points,
        p_phone: phone.trim(),
        p_proof_ref: ref,
      });
      if (error) throw error;
      toast.success("تمام، استنى تأكيد السوبر أدمن علشان تتضاف النقاط");
      onSent();
    } catch (e: any) {
      toast.error(e?.message ?? "فشل إرسال الطلب");
    }
    setSubmitting(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="cosmic-card max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg">
            <Star className="h-4 w-4 fill-white text-white" /> إضافة نقاط
          </h3>
          <button onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === "form" ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs text-foreground/70">عدد النقاط اللي عايز تشتريها</label>
              <input
                type="number"
                min={1}
                value={points}
                onChange={(e) => setPoints(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-border bg-background/50 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-foreground/60">
                المبلغ المطلوب: <strong>{points.toLocaleString("ar-EG")}</strong> جنيه (النقطة = جنيه)
              </p>
            </div>
            <div className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-sm">
              <div className="text-xs text-foreground/70">حوّل المبلغ فودافون كاش على الرقم:</div>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-display text-base tracking-wider">{TOPUP_PHONE}</span>
                <button onClick={copyPhone} className="text-foreground/70 hover:text-accent">
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-foreground/70">رقمك اللي حوّلت منه</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                className="w-full rounded-xl border border-border bg-background/50 px-3 py-2 text-sm"
                dir="ltr"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-foreground/70">صورة إثبات التحويل</label>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border/60 p-5 hover:border-accent">
                {preview ? (
                  <img src={preview} alt="" className="h-28 rounded-lg object-contain" />
                ) : (
                  <>
                    <Upload className="h-6 w-6 text-foreground/70" />
                    <span className="text-xs text-foreground/70">اضغط لرفع صورة</span>
                  </>
                )}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
              </label>
            </div>
            <div className="flex gap-2">
              <button onClick={onClose} className="flex-1 rounded-full border border-border py-2.5 text-sm font-semibold hover:border-accent">
                إلغاء
              </button>
              <button
                onClick={goConfirm}
                className="flex-1 rounded-full bg-gradient-cosmic py-2.5 text-sm font-semibold text-primary-foreground shadow-rose"
              >
                متابعة
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-background/40 p-4 text-sm">
              <div className="flex justify-between py-1">
                <span className="text-foreground/70">النقاط</span>
                <span>{points.toLocaleString("ar-EG")}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-foreground/70">المبلغ</span>
                <span>{points.toLocaleString("ar-EG")} جنيه</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-foreground/70">حوّلت من رقم</span>
                <span dir="ltr">{phone}</span>
              </div>
            </div>
            <p className="text-xs text-foreground/60">
              بعد ما تدوس تأكيد، هيستنى طلبك موافقة السوبر أدمن، وبعدها تتضاف النقاط لمحفظتك تلقائيًا.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setStep("form")}
                disabled={submitting}
                className="flex-1 rounded-full border border-border py-2.5 text-sm font-semibold hover:border-accent disabled:opacity-60"
              >
                رجوع
              </button>
              <button
                onClick={confirmSend}
                disabled={submitting}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-cosmic py-2.5 text-sm font-semibold text-primary-foreground shadow-rose disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null} تأكيد
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
