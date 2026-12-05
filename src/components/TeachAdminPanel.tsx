import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Loader2,
  Search,
  UserPlus,
  Star,
  Power,
  ChevronDown,
  ChevronUp,
  Wallet,
  Download,
  CheckCircle2,
  RefreshCw,
  X,
  XCircle,
  ImageIcon,
  CreditCard,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { resolveFileUrl } from "@/lib/b2";

// RPCs/tables for the "شروحات" module aren't in the generated types yet.
const db = supabase as any;

const DEPARTMENTS = [
  "الرياضيات",
  "الفيزياء",
  "الكيمياء",
  "الجيولوجيا",
  "النبات والميكروبيولوجي",
  "علم الحيوان",
  "الكيمياء الصناعية",
];

type Earnings = { gross: number; cut_percent: number; paid: number; owed: number };
type TeacherRow = {
  owner_id: string;
  title: string;
  department: string | null;
  active: boolean;
  owner_name: string;
  cut_percent: number;
  lecture_count: number;
  earnings: Earnings;
};

type Payout = {
  id: string;
  amount: number;
  status: "unpaid" | "paid";
  paid_at: string | null;
  period_from: string;
  period_to: string;
  created_at: string;
};

type ProfileHit = { id: string; full_name: string | null; email: string | null; academic_id: string | null };

function fmtDate(v: string | null) {
  if (!v) return "—";
  return new Date(v).toLocaleDateString("ar-EG");
}

export function TeachAdminPanel() {
  const [teachers, setTeachers] = useState<TeacherRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await db.rpc("teachers_admin_list");
    setLoading(false);
    if (error) return toast.error(error.message);
    setTeachers((data as TeacherRow[]) ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    return teachers.reduce(
      (acc, t) => {
        const g = t.earnings?.gross ?? 0;
        const cut = t.earnings?.cut_percent ?? t.cut_percent ?? 75;
        acc.gross += g;
        acc.paid += t.earnings?.paid ?? 0;
        acc.owed += t.earnings?.owed ?? 0;
        acc.adminCut += Math.floor((g * (100 - cut)) / 100);
        return acc;
      },
      { gross: 0, paid: 0, owed: 0, adminCut: 0 },
    );
  }, [teachers]);

  return (
    <div className="space-y-6">
      <PointsRequestsPanel />

      <div className="grid gap-3 sm:grid-cols-4">
        <StatCard label="إجمالي مبيعات الكل" value={totals.gross} />
        <StatCard label="أرباحك الكلية من الطلبة المميزين" value={totals.adminCut} highlight />
        <StatCard label="المدفوع للطلبة" value={totals.paid} />
        <StatCard label="مستحق للطلبة (لسه ما اتدفعش)" value={totals.owed} />
      </div>

      <div className="cosmic-card rounded-2xl p-5">
        <button
          onClick={() => setAddOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full bg-gradient-cosmic px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-rose"
        >
          <UserPlus className="h-3.5 w-3.5" /> إضافة طالب مميز
        </button>
        {addOpen && (
          <div className="mt-4 border-t border-border pt-4">
            <AddTeacherForm
              onDone={() => {
                setAddOpen(false);
                load();
              }}
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : teachers.length === 0 ? (
        <p className="py-10 text-center text-sm text-foreground/70">لسه مفيش طلبة مميزين متفعّلين.</p>
      ) : (
        <div className="space-y-3">
          {teachers.map((t) => (
            <TeacherCard key={t.owner_id} t={t} onChanged={load} />
          ))}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`cosmic-card rounded-2xl p-4 ${highlight ? "border border-accent/50" : ""}`}>
      <div className="text-[11px] text-foreground/70">{label}</div>
      <div className={`mt-1 font-display text-xl ${highlight ? "text-accent" : ""}`}>{value.toLocaleString("ar-EG")}</div>
    </div>
  );
}

/* ---------------- Add teacher ---------------- */

function AddTeacherForm({ onDone }: { onDone: () => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ProfileHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<ProfileHit | null>(null);
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (!term || picked) {
      setHits([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      const { data, error } = await supabase
        .from("profiles")
        .select("id,full_name,email,academic_id")
        .or(`full_name.ilike.%${term}%,email.ilike.%${term}%,academic_id.ilike.%${term}%`)
        .limit(8);
      setSearching(false);
      if (error) return;
      setHits((data as ProfileHit[]) ?? []);
    }, 350);
    return () => clearTimeout(t);
  }, [q, picked]);

  function choose(p: ProfileHit) {
    setPicked(p);
    setHits([]);
    setTitle(`قناة ${p.full_name ?? "شرح"}`);
  }

  async function submit() {
    if (!picked) return;
    setSubmitting(true);
    const { error } = await db.rpc("teach_channel_set", {
      p_user: picked.id,
      p_active: true,
      p_title: title.trim() || `قناة ${picked.full_name ?? "شرح"}`,
      p_department: department,
    });
    setSubmitting(false);
    if (error) return toast.error(error.message);
    toast.success("اتضاف الطالب كطالب مميز ✨");
    onDone();
  }

  if (!picked) {
    return (
      <div className="relative">
        <Search className="absolute right-3 top-2.5 h-4 w-4 text-foreground/60" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="دوّر بالاسم / الإيميل / الرقم الأكاديمي…"
          className="w-full rounded-xl border border-border bg-background/50 py-2 pr-9 pl-3 text-sm"
        />
        {searching && <Loader2 className="absolute left-3 top-2.5 h-4 w-4 animate-spin text-accent" />}
        {hits.length > 0 && (
          <ul className="mt-2 divide-y divide-border/60 overflow-hidden rounded-xl border border-border">
            {hits.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => choose(p)}
                  className="flex w-full items-center justify-between px-3 py-2 text-right text-sm hover:bg-secondary/40"
                >
                  <span className="font-medium">{p.full_name ?? "—"}</span>
                  <span className="text-xs text-foreground/60">{p.email}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-sm">
        <span>
          هتضيف: <strong>{picked.full_name}</strong> ({picked.email})
        </span>
        <button onClick={() => setPicked(null)} className="text-foreground/70 hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-foreground/70">اسم القناة</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-border bg-background/50 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-foreground/70">القسم</label>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full rounded-xl border border-border bg-background/50 px-3 py-2 text-sm"
          >
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>
      <button
        onClick={submit}
        disabled={submitting}
        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Star className="h-4 w-4" />} تأكيد الإضافة
      </button>
    </div>
  );
}

/* ---------------- Teacher card ---------------- */

function TeacherCard({ t, onChanged }: { t: TeacherRow; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [payoutsLoading, setPayoutsLoading] = useState(false);
  const [genBusy, setGenBusy] = useState(false);
  const [payBusyId, setPayBusyId] = useState<string | null>(null);

  async function toggleActive() {
    setBusy(true);
    const { error } = await db.rpc("teach_channel_set", { p_user: t.owner_id, p_active: !t.active });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(t.active ? "اتشال الطالب من الطلبة المميزين" : "اترجّع الطالب تاني");
    onChanged();
  }

  const loadPayouts = useCallback(async () => {
    setPayoutsLoading(true);
    const { data, error } = await db.rpc("teacher_payouts_list", { p_owner: t.owner_id });
    setPayoutsLoading(false);
    if (error) return toast.error(error.message);
    setPayouts((data as Payout[]) ?? []);
  }, [t.owner_id]);

  async function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && payouts === null) await loadPayouts();
  }

  async function generate() {
    setGenBusy(true);
    const { error } = await db.rpc("teacher_payout_generate", { p_owner: t.owner_id });
    setGenBusy(false);
    if (error) return toast.error(error.message);
    toast.success("اتولّدت دفعة مستحقة جديدة ✨");
    await loadPayouts();
    onChanged();
  }

  async function markPaid(id: string) {
    setPayBusyId(id);
    const { error } = await db.rpc("teacher_payout_mark_paid", { p_id: id });
    setPayBusyId(null);
    if (error) return toast.error(error.message);
    toast.success("اتسجّلت الدفعة كمدفوعة");
    await loadPayouts();
    onChanged();
  }

  function exportCsv() {
    const rows = payouts ?? [];
    const header = "المبلغ,الحالة,من,إلى,تاريخ الإنشاء,تاريخ الدفع";
    const lines = rows.map((p) =>
      [
        p.amount,
        p.status === "paid" ? "مدفوعة" : "مستحقة",
        fmtDate(p.period_from),
        fmtDate(p.period_to),
        fmtDate(p.created_at),
        fmtDate(p.paid_at),
      ].join(","),
    );
    const csv = "\uFEFF" + [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `دفعات-${t.owner_name}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const cut = t.earnings?.cut_percent ?? t.cut_percent ?? 75;

  return (
    <div className="cosmic-card overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-semibold">
            <Star className="h-4 w-4 text-accent" /> {t.owner_name}
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-normal">{t.title}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-foreground/70">
            <span className="rounded-full bg-secondary px-2 py-0.5">{t.department ?? "بدون قسم"}</span>
            <span className="rounded-full bg-secondary px-2 py-0.5">{t.lecture_count} محاضرة</span>
            <span className="rounded-full bg-secondary px-2 py-0.5">
              نسبته {cut}% / نسبتك {100 - cut}%
            </span>
            <span
              className={`rounded-full px-2 py-0.5 ${
                t.active ? "bg-emerald-500/20 text-emerald-300" : "bg-destructive/20 text-destructive"
              }`}
            >
              {t.active ? "مفعّل" : "متوقف"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleActive}
            disabled={busy}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold disabled:opacity-60 ${
              t.active ? "bg-destructive/15 text-destructive hover:bg-destructive/25" : "border border-border hover:border-accent"
            }`}
          >
            <Power className="h-3.5 w-3.5" /> {t.active ? "إيقاف" : "تفعيل"}
          </button>
          <button
            onClick={toggleOpen}
            className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1 text-xs font-semibold hover:border-accent"
          >
            <Wallet className="h-3.5 w-3.5" /> الأرباح والدفعات {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-secondary/20 px-4 py-4">
          <div className="grid gap-2 sm:grid-cols-4">
            <MiniStat label="إجمالي مبيعاته" value={t.earnings?.gross ?? 0} />
            <MiniStat label="نصيبك منها" value={Math.floor(((t.earnings?.gross ?? 0) * (100 - cut)) / 100)} />
            <MiniStat label="اتدفعله" value={t.earnings?.paid ?? 0} />
            <MiniStat label="مستحق له" value={t.earnings?.owed ?? 0} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              onClick={generate}
              disabled={genBusy}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-60"
            >
              {genBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} توليد دفعة مستحقة جديدة
            </button>
            <button
              onClick={exportCsv}
              disabled={!payouts || payouts.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold hover:border-accent disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> تصدير سجل الدفعات
            </button>
          </div>

          <div className="mt-4">
            {payoutsLoading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-accent" />
              </div>
            ) : !payouts || payouts.length === 0 ? (
              <p className="py-4 text-center text-xs text-foreground/60">لسه مفيش دفعات لهذا الطالب.</p>
            ) : (
              <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border">
                {payouts.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div>
                      <span className="font-semibold">{p.amount.toLocaleString("ar-EG")}</span> جنيه
                      <span className="mx-2 text-foreground/50">·</span>
                      من {fmtDate(p.period_from)} إلى {fmtDate(p.period_to)}
                    </div>
                    <div className="flex items-center gap-2">
                      {p.status === "paid" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> اتدفعت {fmtDate(p.paid_at)}
                        </span>
                      ) : (
                        <>
                          <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-amber-300">مستحقة</span>
                          <button
                            onClick={() => markPaid(p.id)}
                            disabled={payBusyId === p.id}
                            className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 font-semibold text-primary-foreground disabled:opacity-60"
                          >
                            {payBusyId === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />} تم الدفع
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-background/40 px-3 py-2">
      <div className="text-[10px] text-foreground/60">{label}</div>
      <div className="font-display text-sm">{value.toLocaleString("ar-EG")}</div>
    </div>
  );
}

/* ---------------- Pending points top-up requests ---------------- */

type PointsRequest = {
  id: string;
  user_id: string;
  points: number;
  amount: number;
  sender_phone: string;
  proof_ref: string;
  created_at: string;
  profiles: { full_name: string | null; email: string | null } | null;
};

function PointsRequestsPanel() {
  const [rows, setRows] = useState<PointsRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("points_requests")
      .select("id,user_id,points,amount,sender_phone,proof_ref,created_at,profiles:user_id(full_name,email)")
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    setLoading(false);
    if (error) return toast.error(error.message);
    setRows((data as any[]) ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function viewProof(ref: string) {
    const url = await resolveFileUrl(ref, "receipt", 600);
    if (!url) return toast.error("تعذّر فتح الصورة");
    window.open(url, "_blank");
  }

  async function decide(r: PointsRequest, approve: boolean) {
    if (!approve && !confirm("متأكد إنك عايز ترفض الطلب ده؟")) return;
    setBusyId(r.id);
    const { error } = await db.rpc("points_request_review", { p_request: r.id, p_approve: approve });
    setBusyId(null);
    if (error) return toast.error(error.message);
    toast.success(approve ? "اتضافت النقاط للطالب ✨" : "اترفض الطلب");
    setRows((prev) => prev.filter((x) => x.id !== r.id));
  }

  if (loading) {
    return (
      <div className="flex justify-center py-6">
        <Loader2 className="h-5 w-5 animate-spin text-accent" />
      </div>
    );
  }

  if (rows.length === 0) return null;

  return (
    <section className="cosmic-card overflow-hidden rounded-2xl">
      <div className="flex items-center gap-2 border-b border-border bg-secondary/30 px-4 py-3 font-semibold">
        <CreditCard className="h-4 w-4 text-accent" /> طلبات شراء نقاط مستنية ({rows.length})
      </div>
      <ul className="divide-y divide-border/60">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
            <div>
              <div className="font-medium">{r.profiles?.full_name ?? "—"}</div>
              <div className="text-xs text-foreground/60">{r.profiles?.email}</div>
              <div className="mt-1 text-xs text-foreground/70">
                {r.points.toLocaleString("ar-EG")} نقطة · {r.amount.toLocaleString("ar-EG")} جنيه · حوّل من{" "}
                <span dir="ltr">{r.sender_phone}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => viewProof(r.proof_ref)}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1 text-xs font-semibold hover:border-accent"
              >
                <ImageIcon className="h-3.5 w-3.5" /> صورة التحويل
              </button>
              <button
                onClick={() => decide(r, true)}
                disabled={busyId === r.id}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground disabled:opacity-60"
              >
                {busyId === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} موافقة
              </button>
              <button
                onClick={() => decide(r, false)}
                disabled={busyId === r.id}
                className="inline-flex items-center gap-1 rounded-lg bg-destructive/15 px-3 py-1 text-xs font-semibold text-destructive hover:bg-destructive/25 disabled:opacity-60"
              >
                <XCircle className="h-3.5 w-3.5" /> رفض
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
