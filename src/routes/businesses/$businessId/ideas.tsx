import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  createContentIdea,
  listContentIdeas,
  promoteIdeaToPost,
  updateContentIdea,
} from "#/server/content-ideas";
import { listSocialPages } from "#/server/content";

export const Route = createFileRoute("/businesses/$businessId/ideas")({
  loader: async ({ params }) => {
    const [ideas, pages] = await Promise.all([
      listContentIdeas({ data: { businessId: params.businessId } }),
      listSocialPages({ data: { businessId: params.businessId } }),
    ]);
    return { ideas, pages };
  },
  component: ContentIdeasPage,
});

type Platform =
  | "YOUTUBE"
  | "FACEBOOK"
  | "INSTAGRAM"
  | "TIKTOK"
  | "LINKEDIN"
  | "X";
type Format = "VIDEO" | "SHORT" | "REEL" | "POST" | "CAROUSEL";
type IdeaStatus =
  | "NEW"
  | "RESEARCHING"
  | "SCRIPTING"
  | "READY"
  | "USED"
  | "ARCHIVED";

const STATUS_BADGE: Record<IdeaStatus, string> = {
  NEW: "bg-slate-100 text-slate-700",
  RESEARCHING: "bg-purple-50 text-purple-700",
  SCRIPTING: "bg-amber-50 text-amber-800",
  READY: "bg-emerald-50 text-emerald-700",
  USED: "bg-sky-50 text-sky-700",
  ARCHIVED: "bg-slate-200 text-slate-500",
};

function ContentIdeasPage() {
  const { businessId } = Route.useParams();
  const initialData = Route.useLoaderData();

  const [ideas, setIdeas] = useState(initialData.ideas);
  const pages = initialData.pages;
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterPlatform, setFilterPlatform] = useState("ALL");
  const [showForm, setShowForm] = useState(false);

  // New Idea form
  const [topic, setTopic] = useState("");
  const [angleOrHook, setAngleOrHook] = useState("");
  const [targetPlatform, setTargetPlatform] = useState<Platform>("YOUTUBE");
  const [format, setFormat] = useState<Format>("VIDEO");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH">("MEDIUM");
  const [scriptNotes, setScriptNotes] = useState("");
  const [referenceUrls, setReferenceUrls] = useState("");
  const [saving, setSaving] = useState(false);

  // Promote-to-Post modal
  const [promoteTarget, setPromoteTarget] = useState<
    (typeof ideas)[number] | null
  >(null);
  const [postTitle, setPostTitle] = useState("");
  const [postPageId, setPostPageId] = useState("");
  const [postCaption, setPostCaption] = useState("");
  const [postHashtags, setPostHashtags] = useState("");
  const [postMediaUrl, setPostMediaUrl] = useState("");
  const [postScheduledFor, setPostScheduledFor] = useState("");
  const [promoting, setPromoting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reloadIdeas = async () => {
    const fresh = await listContentIdeas({ data: { businessId } });
    setIdeas(fresh);
  };

  const handleCreateIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await createContentIdea({
        data: {
          businessId,
          topic,
          angleOrHook: angleOrHook || undefined,
          targetPlatform,
          format,
          priority,
          scriptNotes: scriptNotes || undefined,
          referenceUrls: referenceUrls || undefined,
        },
      });
      setTopic("");
      setAngleOrHook("");
      setScriptNotes("");
      setReferenceUrls("");
      setShowForm(false);
      await reloadIdeas();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save content idea."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: IdeaStatus) => {
    try {
      await updateContentIdea({ data: { id, businessId, status } });
      await reloadIdeas();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update status."
      );
    }
  };

  const openPromoteModal = (idea: (typeof ideas)[number]) => {
    setPromoteTarget(idea);
    setPostTitle(idea.topic);
    setPostCaption(
      [idea.angleOrHook, idea.scriptNotes].filter(Boolean).join("\n\n")
    );
    const matchingPage = pages.find((p) => p.platform === idea.targetPlatform);
    setPostPageId(matchingPage?.id ?? "");
    setPostHashtags("");
    setPostMediaUrl("");
    setPostScheduledFor("");
  };

  const handlePromoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoteTarget) return;
    setPromoting(true);
    setErrorMsg(null);
    try {
      await promoteIdeaToPost({
        data: {
          businessId,
          ideaId: promoteTarget.id,
          socialPageId: postPageId || null,
          platform: promoteTarget.targetPlatform as Platform,
          contentType: promoteTarget.format as Format,
          title: postTitle,
          caption: postCaption || undefined,
          hashtags: postHashtags || undefined,
          mediaUrl: postMediaUrl || undefined,
          scheduledFor: postScheduledFor || undefined,
        },
      });
      setPromoteTarget(null);
      await reloadIdeas();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to promote idea to post."
      );
    } finally {
      setPromoting(false);
    }
  };

  const visibleIdeas = ideas.filter((idea) => {
    if (filterStatus !== "ALL" && idea.status !== filterStatus) return false;
    if (filterPlatform !== "ALL" && idea.targetPlatform !== filterPlatform)
      return false;
    return true;
  });

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Content Ideas &amp; Topic Bank
          </h1>
          <p className="text-xs text-slate-500">
            Capture YouTube and Facebook topics, draft hooks &amp; scripts, and
            turn ready ideas into scheduled posts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterPlatform}
            onChange={(e) => setFilterPlatform(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
          >
            <option value="ALL">All Platforms</option>
            <option value="YOUTUBE">YouTube</option>
            <option value="FACEBOOK">Facebook</option>
            <option value="INSTAGRAM">Instagram</option>
            <option value="TIKTOK">TikTok</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
          >
            <option value="ALL">All Status ({ideas.length})</option>
            <option value="NEW">New</option>
            <option value="RESEARCHING">Researching</option>
            <option value="SCRIPTING">Scripting</option>
            <option value="READY">Ready</option>
            <option value="USED">Used (Scheduled/Posted)</option>
          </select>

          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
          >
            {showForm ? "Close Form" : "+ New Idea"}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreateIdea}
          className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic / Working Title *"
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
            />
            <select
              value={targetPlatform}
              onChange={(e) => setTargetPlatform(e.target.value as Platform)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
            >
              <option value="YOUTUBE">YouTube</option>
              <option value="FACEBOOK">Facebook</option>
              <option value="INSTAGRAM">Instagram</option>
              <option value="TIKTOK">TikTok</option>
            </select>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as Format)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="VIDEO">Long Video</option>
              <option value="SHORT">YouTube Short</option>
              <option value="REEL">Facebook / IG Reel</option>
              <option value="POST">Text / Image Post</option>
              <option value="CAROUSEL">Carousel</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={angleOrHook}
              onChange={(e) => setAngleOrHook(e.target.value)}
              placeholder="Hook / Thumbnail Angle"
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <select
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value as "LOW" | "MEDIUM" | "HIGH")
              }
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
            >
              <option value="HIGH">High Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="LOW">Low Priority</option>
            </select>
          </div>

          <textarea
            rows={3}
            value={scriptNotes}
            onChange={(e) => setScriptNotes(e.target.value)}
            placeholder="Script outline, key talking points, or shot notes..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={referenceUrls}
              onChange={(e) => setReferenceUrls(e.target.value)}
              placeholder="Reference links (comma separated)"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-extrabold"
            >
              {saving ? "Saving..." : "Save Idea"}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {visibleIdeas.map((idea) => (
          <div
            key={idea.id}
            className="border border-slate-200 rounded-2xl p-4 bg-white flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">
                  {idea.targetPlatform} &bull; {idea.format}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE[idea.status as IdeaStatus]}`}
                >
                  {idea.status}
                </span>
              </div>

              <h2 className="font-extrabold text-sm text-slate-900 leading-snug">
                {idea.topic}
              </h2>

              {idea.angleOrHook && (
                <p className="text-xs text-slate-600 line-clamp-2">
                  <span className="font-bold text-slate-800">Hook:</span>{" "}
                  {idea.angleOrHook}
                </p>
              )}

              {idea.scriptNotes && (
                <p className="text-[11px] text-slate-500 line-clamp-2">
                  {idea.scriptNotes}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <select
                value={idea.status}
                onChange={(e) =>
                  void handleStatusChange(idea.id, e.target.value as IdeaStatus)
                }
                className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700"
              >
                <option value="NEW">New</option>
                <option value="RESEARCHING">Researching</option>
                <option value="SCRIPTING">Scripting</option>
                <option value="READY">Ready</option>
                <option value="USED">Used</option>
                <option value="ARCHIVED">Archived</option>
              </select>

              {idea.status !== "USED" && (
                <button
                  type="button"
                  onClick={() => openPromoteModal(idea)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold"
                >
                  Create Post &rarr;
                </button>
              )}
            </div>
          </div>
        ))}

        {visibleIdeas.length === 0 && (
          <p className="col-span-full py-10 text-center text-xs text-slate-400">
            No content ideas yet. Add a YouTube or Facebook topic to start your
            pipeline.
          </p>
        )}
      </div>

      {/* Promote Idea to Scheduled Post Modal */}
      {promoteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handlePromoteSubmit}
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Turn Idea into Post
                </h3>
                <p className="text-xs text-slate-500">
                  {promoteTarget.targetPlatform} &bull; {promoteTarget.format}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromoteTarget(null)}
                className="text-xs font-bold text-slate-500 hover:text-slate-900"
              >
                Close
              </button>
            </div>

            <input
              type="text"
              required
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="Post / Video Title *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={postPageId}
                onChange={(e) => setPostPageId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                <option value="">Select Page / Channel</option>
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.platform} — {p.pageName}
                  </option>
                ))}
              </select>

              <input
                type="datetime-local"
                value={postScheduledFor}
                onChange={(e) => setPostScheduledFor(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <textarea
              rows={4}
              value={postCaption}
              onChange={(e) => setPostCaption(e.target.value)}
              placeholder="Caption / YouTube description..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={postHashtags}
                onChange={(e) => setPostHashtags(e.target.value)}
                placeholder="#hashtags"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="url"
                value={postMediaUrl}
                onChange={(e) => setPostMediaUrl(e.target.value)}
                placeholder="Video / Thumbnail URL"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPromoteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={promoting}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
              >
                {promoting
                  ? "Creating..."
                  : postScheduledFor
                    ? "Schedule Post"
                    : "Save as Draft"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
