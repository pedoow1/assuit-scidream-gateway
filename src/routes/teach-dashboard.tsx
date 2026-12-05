import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Loader2,
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  X,
  Upload,
  Link as LinkIcon,
  FileText,
  Video,
  CheckCircle2,
  Star,
} from "lucide-react";
import { useAuth, isAdminRole } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { uploadToB2 } from "@/lib/b2";
import { StarsBackground } from "@/components/IntroSequence";
import { Logo } from "@/components/Logo";

// RPCs/tables for the "شروحات" module aren't in the generated types yet.
const db = supabase as any;

export const Route = createFileRoute("/teach-dashboard")({
  head: () => ({ meta: [{ title: "لوحة الطالب المميز — Assuit SciDream" }] }),
  component: TeachDashboardPage,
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
const YEARS = [1, 2, 3, 4];

type Channel = { id: string; title: string; department: string | null; cut_percent: number; active: boolean };
type LectureListItem = {
  id: string;
  title: string;
  is_free: boolean;
  price: number;
  is_published: boolean;
  department: string | null;
  year: number | null;
  subject_id: string | null;
  created_at: string;
  buyers: number;
};
type Subject = { id: string; name_ar: string; department: string; year: number };
type LinkRow = { label: string; url: string };
type FileRow = { name: string; ref: string };

function TeachDashboardPage() {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const isAdmin = isAdminRole(roles);

  const [channel, setChannel] = useState<Channel | null | undefined>(undefined); // undefined = loading
  const [lectures, setLectures] = useState<LectureListItem[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [fetching, setFetching] = useState(true);
  const [editing, setEditing] = useState<"new" | LectureListItem | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  const loadChannel = useCallback(async () => {
    const { data } = await db.rpc("my_channel");
    setChannel((data as Channel) ?? null);
  }, []);

  const loadLectures = useCallback(async () => {
    setFetching(true);
    const { data, error } = await db.rpc("my_lectures");
    setFetching(false);
    if (error) return toast.error(error.message);
    setLectures((data as LectureListItem[]) ?? []);
  }, []);

  useEffect(() => {
    void loadChannel();
    void loadLectures();
    supabase
      .from("subjects")
      .select("id,name_ar,department,year")
      .then(({ data }) => setSubjects((data as Subject[]) ?? []));
  }, [loadChannel, loadLectures]);

  const subjectName = (id: string | null) => subjects.find((s) => s.id === id)?.name_ar ?? null;

  if (loading || !user || channel === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  const allowed = isAdmin || (channel && channel.active);

  return (
    <div className="relative min-h-screen">
      <StarsBackground />

      <header className="relative z-10 border-b border-border/60 bg-background/60 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/teach" className="flex items-center gap-2 text-sm text-foreground/75 hover:text-foreground">
            <ArrowLeft className="h-4 w-4 rotate-180" /> الرجوع
          </Link>
          <div className="flex items-center gap-3">
            <Star className="h-5 w-5 text-accent" />
            <div className="font-display text-base font-semibold">لوحة الطالب المميز</div>
            <Logo size={36} />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-6 py-8">
        {!allowed ? (
          <div className="cosmic-card mt-10 rounded-2xl p-8 text-center">
            <p className="text-sm text-foreground/75">
              قناتك كـ"طالب مميز" مش متفعّلة دلوقتي. تواصل مع السوبر أدمن لو فاكر إنها لازم تكون متفعّلة.
            </p>
          </div>
        ) : (
          <>
            <div className="cosmic-card mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
              <div>
                <div className="font-display text-lg">{channel?.title ?? "قناتك"}</div>
                <div className="text-xs text-foreground/70">
                  {channel?.department ?? "بدون قسم"} · نسبتك من المبيعات {channel?.cut_percent ?? 75}%
                </div>
              </div>
              <button
                onClick={() => setEditing("new")}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-cosmic px-4 py-2 text-sm font-semibold text-primary-foreground shadow-rose"
              >
                <Plus className="h-4 w-4" /> محاضرة جديدة
              </button>
            </div>

            {fetching ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-accent" />
              </div>
            ) : lectures.length === 0 ? (
              <div className="py-16 text-center text-sm text-foreground/70">لسه مفيش محاضرات، دوس "محاضرة جديدة" وابدأ.</div>
            ) : (
              <div className="space-y-3">
                {lectures.map((l) => (
                  <div key={l.id} className="cosmic-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                    <div className="min-w-0">
                      <div className="font-semibold">{l.title}</div>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-foreground/70">
                        <span className="rounded-full bg-secondary px-2 py-0.5">{l.department ?? "—"}</span>
                        {l.year && <span className="rounded-full bg-secondary px-2 py-0.5">السنة {l.year}</span>}
                        {subjectName(l.subject_id) && (
                          <span className="rounded-full bg-secondary px-2 py-0.5">{subjectName(l.subject_id)}</span>
                        )}
                        <span className={`rounded-full px-2 py-0.5 ${l.is_free ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}`}>
                          {l.is_free ? "مجانية" : `${l.price} نقطة`}
                        </span>
                        <span className="rounded-full bg-secondary px-2 py-0.5">{l.buyers} اشترك/دفع</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setEditing(l)}
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1 text-xs font-semibold hover:border-accent"
                      >
                        <Pencil className="h-3.5 w-3.5" /> تعديل
                      </button>
                      <button
                        onClick={async () => {
                          if (!confirm(`متأكد إنك عايز تحذف "${l.title}"؟`)) return;
                          const { error } = await db.rpc("lecture_delete", { p_lecture: l.id });
                          if (error) return toast.error(error.message);
                          toast.success("اتحذفت المحاضرة");
                          void loadLectures();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-destructive/15 px-3 py-1 text-xs font-semibold text-destructive hover:bg-destructive/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> حذف
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {editing && (
        <LectureFormModal
          initial={editing === "new" ? null : editing}
          subjects={subjects}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void loadLectures();
          }}
        />
      )}
    </div>
  );
}

/* ---------------- Create / edit lecture ---------------- */

function LectureFormModal({
  initial,
  subjects,
  onClose,
  onSaved,
}: {
  initial: LectureListItem | null;
  subjects: Subject[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [loadingDetail, setLoadingDetail] = useState(!!initial);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState("");
  const [department, setDepartment] = useState(initial?.department ?? DEPARTMENTS[0]);
  const [year, setYear] = useState<number>(initial?.year ?? 1);
  const [subjectId, setSubjectId] = useState<string>(initial?.subject_id ?? "");
  const [isFree, setIsFree] = useState(initial?.is_free ?? true);
  const [price, setPrice] = useState(initial?.price ?? 0);
  const [videoRef, setVideoRef] = useState<string | null>(null);
  const [videoUploading, setVideoUploading] = useState(false);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [files, setFiles] = useState<FileRow[]>([]);
  const [fileUploading, setFileUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!initial) return;
    (async () => {
      const { data, error } = await db.rpc("lecture_detail", { p_lecture: initial.id });
      setLoadingDetail(false);
      if (error || !data) return toast.error(error?.message ?? "تعذّر تحميل المحاضرة");
      setDescription(data.description ?? "");
      setVideoRef(data.video_ref ?? null);
      setLinks((data.links ?? []).map((l: any) => ({ label: l.label, url: l.url })));
      setFiles((data.files ?? []).map((f: any) => ({ name: f.name, ref: f.file_ref })));
    })();
  }, [initial]);

  const filteredSubjects = useMemo(
    () => subjects.filter((s) => s.department === department && s.year === year),
    [subjects, department, year],
  );

  async function onPickVideo(f: File | null) {
    if (!f || !user) return;
    setVideoUploading(true);
    try {
      const { ref } = await uploadToB2("lecture-media", user.id, f);
      setVideoRef(ref);
      toast.success("اترفع الفيديو ✨");
    } catch (e: any) {
      toast.error(e?.message ?? "فشل رفع الفيديو");
    }
    setVideoUploading(false);
  }

  async function onPickFile(f: File | null) {
    if (!f || !user) return;
    setFileUploading(true);
    try {
      const { ref } = await uploadToB2("lecture-media", user.id, f);
      setFiles((prev) => [...prev, { name: f.name, ref }]);
    } catch (e: any) {
      toast.error(e?.message ?? "فشل رفع الملف");
    }
    setFileUploading(false);
  }

  function addLink() {
    setLinks((prev) => [...prev, { label: "", url: "" }]);
  }
  function updateLink(i: number, patch: Partial<LinkRow>) {
    setLinks((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }
  function removeLink(i: number) {
    setLinks((prev) => prev.filter((_, idx) => idx !== i));
  }
  function removeFile(i: number) {
    setFiles((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function save() {
    if (!title.trim()) return toast.error("اكتب عنوان المحاضرة");
    if (!isFree && price <= 0) return toast.error("حدّد سعر بالنقاط أكبر من صفر، أو خليها مجانية");
    setSaving(true);
    const { data: newId, error } = await db.rpc("lecture_upsert", {
      p_id: initial?.id ?? null,
      p_title: title.trim(),
      p_description: description.trim() || null,
      p_department: department,
      p_year: year,
      p_subject: subjectId || null,
      p_video_ref: videoRef,
      p_is_free: isFree,
      p_price: isFree ? 0 : price,
      p_links: links.filter((l) => l.label.trim() && l.url.trim()),
      p_files: files.map((f) => ({ name: f.name, ref: f.ref })),
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(initial ? "اتحفظت التعديلات ✨" : "اتضافت المحاضرة ✨");
    if (!initial && newId) {
      // محاضرة جديدة (مش تعديل) — نبّه المتابعين، من غير ما نعطّل الحفظ لو الإشعار فشل
      db.rpc("notify_lecture_followers", { p_lecture: newId }).then(({ error: e }: any) => {
        if (e) console.warn("notify_lecture_followers:", e.message);
      });
    }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="cosmic-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg">{initial ? "تعديل المحاضرة" : "محاضرة جديدة"}</h3>
          <button onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>

        {loadingDetail ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs text-foreground/70">عنوان المحاضرة</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-border bg-background/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-foreground/70">وصف (اختياري)</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-border bg-background/50 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-foreground/70">القسم</label>
                <select
                  value={department}
                  onChange={(e) => {
                    setDepartment(e.target.value);
                    setSubjectId("");
                  }}
                  className="w-full rounded-xl border border-border bg-background/50 px-3 py-2 text-sm"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-foreground/70">السنة</label>
                <select
                  value={year}
                  onChange={(e) => {
                    setYear(Number(e.target.value));
                    setSubjectId("");
                  }}
                  className="w-full rounded-xl border border-border bg-background/50 px-3 py-2 text-sm"
                >
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      السنة {y}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-foreground/70">المادة (اختياري)</label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background/50 px-3 py-2 text-sm"
                >
                  <option value="">بدون مادة محددة</option>
                  {filteredSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name_ar}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background/40 p-3">
              <button
                onClick={() => setIsFree(true)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${isFree ? "bg-emerald-500/20 text-emerald-300" : "border border-border"}`}
              >
                مجانية
              </button>
              <button
                onClick={() => setIsFree(false)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${!isFree ? "bg-amber-500/20 text-amber-300" : "border border-border"}`}
              >
                بفلوس (نقاط)
              </button>
              {!isFree && (
                <input
                  type="number"
                  min={1}
                  value={price}
                  onChange={(e) => setPrice(Math.max(0, Number(e.target.value)))}
                  placeholder="السعر بالنقاط"
                  className="w-32 rounded-xl border border-border bg-background/50 px-3 py-1.5 text-sm"
                />
              )}
            </div>

            {/* Video */}
            <div>
              <label className="mb-1 block text-xs text-foreground/70">فيديو الشرح</label>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-border/60 p-4 hover:border-accent">
                {videoUploading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-accent" />
                ) : videoRef ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                ) : (
                  <Video className="h-5 w-5 text-foreground/70" />
                )}
                <span className="text-xs text-foreground/70">
                  {videoUploading ? "جاري الرفع..." : videoRef ? "الفيديو مرفوع — دوس لتغييره" : "اضغط لرفع فيديو"}
                </span>
                <input type="file" accept="video/*" className="hidden" onChange={(e) => onPickVideo(e.target.files?.[0] ?? null)} />
              </label>
            </div>

            {/* Links */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs text-foreground/70">روابط إضافية</label>
                <button onClick={addLink} className="inline-flex items-center gap-1 text-xs text-accent">
                  <Plus className="h-3.5 w-3.5" /> إضافة رابط
                </button>
              </div>
              <div className="space-y-2">
                {links.map((l, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <LinkIcon className="h-4 w-4 shrink-0 text-foreground/50" />
                    <input
                      value={l.label}
                      onChange={(e) => updateLink(i, { label: e.target.value })}
                      placeholder="اسم الرابط"
                      className="w-28 rounded-lg border border-border bg-background/50 px-2 py-1.5 text-xs"
                    />
                    <input
                      value={l.url}
                      onChange={(e) => updateLink(i, { url: e.target.value })}
                      placeholder="https://..."
                      dir="ltr"
                      className="flex-1 rounded-lg border border-border bg-background/50 px-2 py-1.5 text-xs"
                    />
                    <button onClick={() => removeLink(i)} className="text-foreground/50 hover:text-destructive">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Files */}
            <div>
              <label className="mb-1 block text-xs text-foreground/70">ملفات PDF</label>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-border/60 p-3 hover:border-accent">
                {fileUploading ? <Loader2 className="h-4 w-4 animate-spin text-accent" /> : <Upload className="h-4 w-4 text-foreground/70" />}
                <span className="text-xs text-foreground/70">{fileUploading ? "جاري الرفع..." : "اضغط لرفع ملف"}</span>
                <input type="file" accept=".pdf" className="hidden" onChange={(e) => onPickFile(e.target.files?.[0] ?? null)} />
              </label>
              {files.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {files.map((f, i) => (
                    <li key={i} className="flex items-center justify-between rounded-lg border border-border bg-background/40 px-2.5 py-1.5 text-xs">
                      <span className="flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-foreground/60" /> {f.name}
                      </span>
                      <button onClick={() => removeFile(i)} className="text-foreground/50 hover:text-destructive">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              onClick={save}
              disabled={saving || videoUploading || fileUploading}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-cosmic py-2.5 text-sm font-semibold text-primary-foreground shadow-rose disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {initial ? "حفظ التعديلات" : "نشر المحاضرة"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
