import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  BookOpen,
  ClipboardList,
  FileText,
  Link as LinkIcon,
  Loader2,
  Lock,
  LayoutDashboard,
  Star,
  X,
  Users,
  UserPlus,
  Clock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { mu, useB2Urls } from "@/lib/b2";
import { useAuth } from "@/lib/auth";
import { ProtectedVideo } from "@/components/ProtectedVideo";

// RPCs/tables for the "شروحات" module aren't in the generated types yet.
const db = supabase as any;

type Channel = { id: string; title: string; bio: string | null; department: string | null };
type LectureItem = {
  id: string;
  title: string;
  department: string | null;
  year: number | null;
  subject_name: string | null;
  is_free: boolean;
  price: number;
  has_access: boolean;
};
type GroupItem = { id: string; name: string; description: string | null; member_count: number; joined: boolean; pending: boolean };

/** قسم "شروحاتي" (لو بروفايلك) أو "شروحات فلان" (لو بروفايل حد تاني) — بيظهر بس لو عنده قناة شروحات مفعّلة. */
export function TeachChannelSection({ userId, own }: { userId: string; own: boolean }) {
  const [channel, setChannel] = useState<Channel | null | undefined>(undefined); // undefined = لسه بيحمّل
  const [lectures, setLectures] = useState<LectureItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: c } = await db
      .from("teach_channels")
      .select("id,title,bio,department")
      .eq("owner_id", userId)
      .eq("active", true)
      .maybeSingle();
    setChannel((c as Channel) ?? null);
    if (c) {
      setFetching(true);
      const [{ data: ls }, { data: gs }] = await Promise.all([
        db.rpc("lectures_feed", { p_channel: c.id, p_limit: 40 }),
        db.rpc("teach_channel_groups", { p_channel: c.id }),
      ]);
      setLectures((ls as LectureItem[]) ?? []);
      setGroups((gs as GroupItem[]) ?? []);
      setFetching(false);
    }
  }, [userId]);

  async function requestJoin(g: GroupItem) {
    setJoiningId(g.id);
    const { error } = await db.rpc("group_join_request_create", { p_group: g.id });
    setJoiningId(null);
    if (error) return toast.error(error.message);
    toast.success("اتبعت طلب الانضمام، استنى موافقة صاحب الجروب");
    void load();
  }

  useEffect(() => {
    void load();
  }, [load]);

  if (!channel) return null; // لسه بيحمّل أو مفيش قناة خالص — من غير فلاش فاضي

  return (
    <div className="cosmic-card mt-6 rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-accent" />
          <div className="font-display text-base font-semibold">{own ? "شروحاتي" : `شروحات ${channel.title}`}</div>
        </div>
        {own && (
          <Link
            to="/teach-dashboard"
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-accent"
          >
            <LayoutDashboard className="h-3.5 w-3.5" /> لوحتي
          </Link>
        )}
      </div>
      {channel.bio && <p className="mt-2 text-xs text-foreground/70">{channel.bio}</p>}

      {fetching ? (
        <div className="mt-6 flex justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
        </div>
      ) : lectures.length === 0 ? (
        <p className="mt-6 text-center text-xs text-foreground/60">لسه مفيش محاضرات منشورة.</p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {lectures.map((l) => (
            <button
              key={l.id}
              onClick={() => setOpenId(l.id)}
              className="cosmic-card flex flex-col gap-2 rounded-xl p-4 text-right transition hover:-translate-y-0.5 hover:shadow-glow"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold">{l.title}</span>
                {!l.has_access && !l.is_free && <Lock className="h-4 w-4 shrink-0 text-foreground/50" />}
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px] text-foreground/70">
                {l.subject_name && <span className="rounded-full bg-secondary px-2 py-0.5">{l.subject_name}</span>}
                {l.year && <span className="rounded-full bg-secondary px-2 py-0.5">السنة {l.year}</span>}
                <span
                  className={`rounded-full px-2 py-0.5 ${
                    l.is_free ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {l.is_free ? "مجانية" : `${l.price} نقطة`}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {groups.length > 0 && (
        <div className="mt-6 border-t border-border/60 pt-5">
          <div className="mb-3 flex items-center gap-2 font-display text-sm font-semibold">
            <Users className="h-4 w-4 text-accent" /> جروبات
          </div>
          <div className="space-y-2">
            {groups.map((g) => (
              <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{g.name}</div>
                  <div className="text-[11px] text-foreground/60">{g.member_count} عضو</div>
                </div>
                {g.joined ? (
                  <span className="shrink-0 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">عضو ✓</span>
                ) : g.pending ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300">
                    <Clock className="h-3.5 w-3.5" /> مستني الموافقة
                  </span>
                ) : (
                  <button
                    onClick={() => requestJoin(g)}
                    disabled={joiningId === g.id}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-cosmic px-3 py-1 text-xs font-semibold text-primary-foreground shadow-rose disabled:opacity-60"
                  >
                    {joiningId === g.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />} اطلب الانضمام
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {openId && <LectureViewModal lectureId={openId} onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  );
}

function LectureViewModal({
  lectureId,
  onClose,
  onChanged,
}: {
  lectureId: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  useB2Urls();
  const { user, profile } = useAuth();
  const watermarkText = user?.email || profile?.full_name || "طالب";
  const [data, setData] = useState<any | null | undefined>(undefined); // undefined = بيحمّل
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
    onChanged();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="cosmic-card max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-lg">{data?.title ?? "..."}</h3>
          <button onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>

        {data === undefined ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : !data ? (
          <p className="py-6 text-center text-sm text-foreground/70">تعذّر تحميل المحاضرة.</p>
        ) : (
          <div className="space-y-4">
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
                {data.video_ref && (
                  <ProtectedVideo key={data.video_ref} src={mu(data.video_ref)} watermarkText={watermarkText} />
                )}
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
        )}
      </div>
    </div>
  );
}
