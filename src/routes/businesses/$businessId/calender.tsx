import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  listContentPosts,
  listSocialPages,
  updateContentPostStatus,
} from "#/server/content";

export const Route = createFileRoute("/businesses/$businessId/calender")({
  loader: async ({ params }) => {
    const [posts, pages] = await Promise.all([
      listContentPosts({ data: { businessId: params.businessId } }),
      listSocialPages({ data: { businessId: params.businessId } }),
    ]);
    return { posts, pages };
  },
  component: ContentCalendarPage,
});

type Platform =
  "FACEBOOK" | "YOUTUBE" | "INSTAGRAM" | "TIKTOK" | "LINKEDIN" | "X";
type ContentStatus = "IDEA" | "DRAFT" | "SCHEDULED" | "PUBLISHED" | "FAILED";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const PLATFORM_STYLE: Record<string, string> = {
  YOUTUBE: "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100",
  FACEBOOK: "bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100",
  INSTAGRAM:
    "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200 hover:bg-fuchsia-100",
  TIKTOK: "bg-slate-900 text-white border-slate-800 hover:bg-slate-800",
  LINKEDIN: "bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100",
  X: "bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200",
};

const STATUS_DOT: Record<ContentStatus, string> = {
  IDEA: "bg-slate-400",
  DRAFT: "bg-amber-500",
  SCHEDULED: "bg-sky-500",
  PUBLISHED: "bg-emerald-500",
  FAILED: "bg-rose-500",
};

const STATUS_BADGE: Record<ContentStatus, string> = {
  IDEA: "bg-slate-100 text-slate-700 border-slate-200",
  DRAFT: "bg-amber-50 text-amber-800 border-amber-200",
  SCHEDULED: "bg-sky-50 text-sky-700 border-sky-200",
  PUBLISHED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
};

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getPostAnchorDate(post: {
  scheduledFor: Date | string | null;
  publishedAt: Date | string | null;
}): Date | null {
  const raw = post.scheduledFor ?? post.publishedAt;
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function ContentCalendarPage() {
  const { businessId } = Route.useParams();
  const initialData = Route.useLoaderData();

  const [posts, setPosts] = useState(initialData.posts);
  const pages = initialData.pages;

  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-indexed

  const [platformFilter, setPlatformFilter] = useState<"ALL" | Platform>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ContentStatus>(
    "ALL",
  );
  const [selectedPost, setSelectedPost] = useState<
    (typeof posts)[number] | null
  >(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [viewYear, viewMonth]);

  const reloadPosts = async () => {
    const fresh = await listContentPosts({ data: { businessId } });
    setPosts(fresh);
    if (selectedPost) {
      const updated = fresh.find((p) => p.id === selectedPost.id) ?? null;
      setSelectedPost(updated);
    }
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  };

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (platformFilter !== "ALL" && post.platform !== platformFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && post.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [posts, platformFilter, statusFilter]);

  const { postsByDay, unscheduledPosts } = useMemo(() => {
    const map = new Map<string, (typeof posts)[number][]>();
    const unscheduled: (typeof posts)[number][] = [];

    for (const post of filteredPosts) {
      const anchor = getPostAnchorDate(post);
      if (!anchor) {
        unscheduled.push(post);
        continue;
      }
      const key = toDateKey(anchor);
      const list = map.get(key) ?? [];
      list.push(post);
      map.set(key, list);
    }

    // Sort each day's posts chronologically
    for (const [key, list] of map.entries()) {
      list.sort((a, b) => {
        const da = getPostAnchorDate(a)?.getTime() ?? 0;
        const db = getPostAnchorDate(b)?.getTime() ?? 0;
        return da - db;
      });
      map.set(key, list);
    }

    return { postsByDay: map, unscheduledPosts: unscheduled };
  }, [filteredPosts]);

  // Build 35 or 42 cell calendar grid
  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = firstOfMonth.getDay(); // 0 (Sun) - 6 (Sat)
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

    const cells: { date: Date; key: string; inCurrentMonth: boolean }[] = [];
    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(viewYear, viewMonth, 1 - startOffset + i);
      cells.push({
        date: cellDate,
        key: toDateKey(cellDate),
        inCurrentMonth: cellDate.getMonth() === viewMonth,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayKey = toDateKey(today);

  const monthStats = useMemo(() => {
    let youtube = 0;
    let facebook = 0;
    let scheduled = 0;
    let published = 0;

    for (const post of filteredPosts) {
      const d = getPostAnchorDate(post);
      if (!d || d.getFullYear() !== viewYear || d.getMonth() !== viewMonth) {
        continue;
      }
      if (post.platform === "YOUTUBE") youtube++;
      if (post.platform === "FACEBOOK") facebook++;
      if (post.status === "SCHEDULED") scheduled++;
      if (post.status === "PUBLISHED") published++;
    }

    return { youtube, facebook, scheduled, published };
  }, [filteredPosts, viewYear, viewMonth]);

  const handleStatusUpdate = async (id: string, status: ContentStatus) => {
    setUpdatingId(id);
    setErrorMsg(null);
    try {
      await updateContentPostStatus({ data: { id, businessId, status } });
      await reloadPosts();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update post status.",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Content Calendar
          </h1>
          <p className="text-xs text-slate-500">
            Monthly schedule for YouTube videos, Shorts, Facebook posts, and
            Reels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1">
            <button
              type="button"
              onClick={goPrevMonth}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-white"
            >
              &larr;
            </button>
            <span className="px-3 text-xs font-extrabold text-slate-900 min-w-[130px] text-center">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-white"
            >
              &rarr;
            </button>
          </div>

          <button
            type="button"
            onClick={goToday}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
          >
            Today
          </button>

          <select
            value={platformFilter}
            onChange={(e) =>
              setPlatformFilter(e.target.value as "ALL" | Platform)
            }
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
          >
            <option value="ALL">All Platforms</option>
            <option value="YOUTUBE">YouTube</option>
            <option value="FACEBOOK">Facebook</option>
            <option value="INSTAGRAM">Instagram</option>
            <option value="TIKTOK">TikTok</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | ContentStatus)
            }
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
          >
            <option value="ALL">All Status</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
          </select>

          <Link
            to="/businesses/$businessId/content"
            params={{ businessId }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
          >
            + Schedule Post
          </Link>
        </div>
      </div>

      {/* Month KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">YouTube</p>
          <p className="text-xl font-black text-rose-700 mt-0.5">
            {monthStats.youtube}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">Facebook</p>
          <p className="text-xl font-black text-sky-700 mt-0.5">
            {monthStats.facebook}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">Scheduled</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">
            {monthStats.scheduled}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">Published</p>
          <p className="text-xl font-black text-emerald-700 mt-0.5">
            {monthStats.published}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Calendar Grid */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2.5 px-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-slate-500"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
          {calendarDays.map((cell) => {
            const dayPosts = postsByDay.get(cell.key) ?? [];
            const isToday = cell.key === todayKey;

            return (
              <div
                key={cell.key}
                className={`min-h-[120px] p-2 space-y-1.5 ${
                  cell.inCurrentMonth ? "bg-white" : "bg-slate-50/70"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${
                      isToday
                        ? "bg-emerald-600 text-white"
                        : cell.inCurrentMonth
                          ? "text-slate-800"
                          : "text-slate-400"
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>
                  {dayPosts.length > 0 && (
                    <span className="text-[10px] font-bold text-slate-400">
                      {dayPosts.length}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  {dayPosts.slice(0, 3).map((post) => {
                    const anchor = getPostAnchorDate(post);
                    const timeLabel = anchor
                      ? anchor.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "";

                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setSelectedPost(post)}
                        className={`w-full text-left px-2 py-1 rounded-lg border text-[10px] font-bold transition truncate ${
                          PLATFORM_STYLE[post.platform] ??
                          "bg-slate-100 text-slate-800 border-slate-200"
                        }`}
                      >
                        <span
                          className={`inline-block h-1.5 w-1.5 rounded-full mr-1.5 align-middle ${
                            STATUS_DOT[post.status as ContentStatus] ??
                            "bg-slate-400"
                          }`}
                        />
                        {timeLabel && (
                          <span className="opacity-75 mr-1 font-mono">
                            {timeLabel}
                          </span>
                        )}
                        {post.title}
                      </button>
                    );
                  })}

                  {dayPosts.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setSelectedPost(dayPosts[3])}
                      className="w-full text-left px-1.5 text-[10px] font-bold text-slate-500 hover:text-slate-900"
                    >
                      +{dayPosts.length - 3} more
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Unscheduled Drafts Tray */}
      {unscheduledPosts.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">
              Unscheduled Drafts ({unscheduledPosts.length})
            </h2>
            <Link
              to="/businesses/$businessId/content"
              params={{ businessId }}
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              Manage Posts &rarr;
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {unscheduledPosts.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => setSelectedPost(post)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                  PLATFORM_STYLE[post.platform] ??
                  "bg-slate-100 text-slate-800 border-slate-200"
                }`}
              >
                {post.platform} &bull; {post.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Post Detail Modal */}
      {selectedPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">
                    {selectedPost.platform} &bull; {selectedPost.contentType}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                      STATUS_BADGE[selectedPost.status as ContentStatus]
                    }`}
                  >
                    {selectedPost.status}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {selectedPost.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedPost.pageName ??
                    pages.find((p) => p.id === selectedPost.socialPageId)
                      ?.pageName ??
                    "No specific channel assigned"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                className="text-xs font-bold text-slate-500 hover:text-slate-900"
              >
                Close
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
              <p className="font-bold text-slate-700">
                Scheduled For:{" "}
                <span className="font-mono font-semibold text-slate-900">
                  {selectedPost.scheduledFor
                    ? new Date(selectedPost.scheduledFor).toLocaleString()
                    : "Not scheduled"}
                </span>
              </p>
              {selectedPost.publishedAt && (
                <p className="font-bold text-emerald-700">
                  Published At:{" "}
                  <span className="font-mono font-semibold">
                    {new Date(selectedPost.publishedAt).toLocaleString()}
                  </span>
                </p>
              )}
            </div>

            {selectedPost.caption && (
              <div className="space-y-1">
                <p className="text-[11px] font-extrabold uppercase text-slate-500">
                  Caption / Description
                </p>
                <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto border border-slate-100 rounded-xl p-3">
                  {selectedPost.caption}
                </p>
              </div>
            )}

            {selectedPost.hashtags && (
              <p className="text-xs font-semibold text-sky-700">
                {selectedPost.hashtags}
              </p>
            )}

            {selectedPost.mediaUrl && (
              <a
                href={selectedPost.mediaUrl}
                target="_blank"
                rel="noreferrer"
                className="block text-xs font-bold text-emerald-700 hover:underline truncate"
              >
                Media: {selectedPost.mediaUrl}
              </a>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <div className="flex items-center gap-2">
                {selectedPost.status !== "PUBLISHED" && (
                  <button
                    type="button"
                    disabled={updatingId === selectedPost.id}
                    onClick={() =>
                      void handleStatusUpdate(selectedPost.id, "PUBLISHED")
                    }
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
                  >
                    Mark Published
                  </button>
                )}
                {selectedPost.status === "SCHEDULED" && (
                  <button
                    type="button"
                    disabled={updatingId === selectedPost.id}
                    onClick={() =>
                      void handleStatusUpdate(selectedPost.id, "DRAFT")
                    }
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold"
                  >
                    Move to Draft
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
