import { useMemo, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { listSocialPages } from "#/server/content";
import {
  getContentIdeaById,
  promoteIdeaToPost,
  updateContentIdea,
} from "#/server/content-ideas";

export const Route = createFileRoute("/businesses/$businessId/ideas/$ideaId")({
  loader: async ({ params }) => {
    const [idea, pages] = await Promise.all([
      getContentIdeaById({
        data: { businessId: params.businessId, ideaId: params.ideaId },
      }),
      listSocialPages({ data: { businessId: params.businessId } }),
    ]);

    if (!idea) throw notFound();
    return { idea, pages };
  },
  component: IdeaEditorPage,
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

function parseReferenceUrls(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function IdeaEditorPage() {
  const { businessId, ideaId } = Route.useParams();
  const { idea: initialIdea, pages } = Route.useLoaderData();

  const [idea, setIdea] = useState(initialIdea);
  const [topic, setTopic] = useState(initialIdea.topic);
  const [angleOrHook, setAngleOrHook] = useState(initialIdea.angleOrHook ?? "");
  const [targetPlatform, setTargetPlatform] = useState<Platform>(
    initialIdea.targetPlatform as Platform
  );
  const [format, setFormat] = useState<Format>(initialIdea.format as Format);
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH">(
    (initialIdea.priority as "LOW" | "MEDIUM" | "HIGH") ?? "MEDIUM"
  );
  const [status, setStatus] = useState<IdeaStatus>(
    initialIdea.status as IdeaStatus
  );
  const [scriptNotes, setScriptNotes] = useState(initialIdea.scriptNotes ?? "");
  const [referenceUrls, setReferenceUrls] = useState(
    initialIdea.referenceUrls ?? ""
  );

  // Quick-append research box
  const [snippetHeading, setSnippetHeading] = useState("");
  const [snippetBody, setSnippetBody] = useState("");

  // Promote modal state
  const [showPromote, setShowPromote] = useState(false);
  const [postTitle, setPostTitle] = useState(initialIdea.topic);
  const [postPageId, setPostPageId] = useState(
    pages.find((p) => p.platform === initialIdea.targetPlatform)?.id ?? ""
  );
  const [postCaption, setPostCaption] = useState(
    [initialIdea.angleOrHook, initialIdea.scriptNotes]
      .filter(Boolean)
      .join("\n\n")
  );
  const [postHashtags, setPostHashtags] = useState("");
  const [postMediaUrl, setPostMediaUrl] = useState("");
  const [postScheduledFor, setPostScheduledFor] = useState("");
  const [promoting, setPromoting] = useState(false);

  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const stats = useMemo(() => {
    const trimmed = scriptNotes.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    // ~135 words/min conversational narration estimate
    const estMinutes = Math.max(1, Math.round(words / 135));
    return { words, chars: scriptNotes.length, estMinutes };
  }, [scriptNotes]);

  const parsedLinks = useMemo(
    () => parseReferenceUrls(referenceUrls),
    [referenceUrls]
  );

  const handleAppendSnippet = () => {
    if (!snippetBody.trim()) return;
    const stamp = new Date().toLocaleDateString("en-CA");
    const heading = snippetHeading.trim() || `Research (${stamp})`;
    const block = `\n\n--- ${heading} ---\n${snippetBody.trim()}`;
    setScriptNotes((prev) => (prev ? `${prev}${block}` : block.trimStart()));
    setSnippetHeading("");
    setSnippetBody("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const updated = await updateContentIdea({
        data: {
          id: ideaId,
          businessId,
          topic,
          angleOrHook: angleOrHook || undefined,
          targetPlatform,
          format,
          priority,
          status,
          scriptNotes: scriptNotes || undefined,
          referenceUrls: referenceUrls || undefined,
        },
      });
      setIdea(updated);
      setBanner({ type: "ok", text: "Script and research notes saved." });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save idea.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePromote = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoting(true);
    setBanner(null);
    try {
      const post = await promoteIdeaToPost({
        data: {
          businessId,
          ideaId,
          socialPageId: postPageId || null,
          platform: targetPlatform,
          contentType: format,
          title: postTitle,
          caption: postCaption || undefined,
          hashtags: postHashtags || undefined,
          mediaUrl: postMediaUrl || undefined,
          scheduledFor: postScheduledFor || undefined,
        },
      });
      setStatus("USED");
      setIdea((prev) => ({ ...prev, status: "USED" }));
      setShowPromote(false);
      setBanner({
        type: "ok",
        text: `Created ${post.status.toLowerCase()} post "${post.title}" and marked idea as USED.`,
      });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to promote idea.",
      });
    } finally {
      setPromoting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <Link
            to="/businesses/$businessId/ideas"
            params={{ businessId }}
            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
          >
            &larr; Back to Content Ideas
          </Link>
          <h1 className="text-lg font-extrabold text-slate-900 truncate">
            {topic || "Untitled Idea"}
          </h1>
          <p className="text-[11px] text-slate-500">
            {stats.words} words &bull; ~{stats.estMinutes} min spoken read
            &bull; {stats.chars} chars
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {idea.status !== "USED" && (
            <button
              type="button"
              onClick={() => {
                setPostTitle(topic);
                setPostCaption(
                  [angleOrHook, scriptNotes].filter(Boolean).join("\n\n")
                );
                setShowPromote(true);
              }}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold"
            >
              Promote to Post &rarr;
            </button>
          )}
          <button
            type="submit"
            form="idea-full-editor-form"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
          >
            {saving ? "Saving..." : "Save Script"}
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold border ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Script & Metadata Form */}
        <form
          id="idea-full-editor-form"
          onSubmit={handleSave}
          className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Topic / Title *
              </label>
              <input
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Platform
              </label>
              <select
                value={targetPlatform}
                onChange={(e) => setTargetPlatform(e.target.value as Platform)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                <option value="YOUTUBE">YouTube</option>
                <option value="FACEBOOK">Facebook</option>
                <option value="INSTAGRAM">Instagram</option>
                <option value="TIKTOK">TikTok</option>
                <option value="LINKEDIN">LinkedIn</option>
                <option value="X">X</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Format
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as Format)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="VIDEO">Long Video</option>
                <option value="SHORT">YouTube Short</option>
                <option value="REEL">Reel</option>
                <option value="POST">Post</option>
                <option value="CAROUSEL">Carousel</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Hook / Thumbnail Angle
              </label>
              <input
                type="text"
                value={angleOrHook}
                onChange={(e) => setAngleOrHook(e.target.value)}
                placeholder="Opening hook, title contrast, or thumbnail concept..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as "LOW" | "MEDIUM" | "HIGH")
                  }
                  className="w-full px-2 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as IdeaStatus)}
                  className="w-full px-2 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  <option value="NEW">New</option>
                  <option value="RESEARCHING">Researching</option>
                  <option value="SCRIPTING">Scripting</option>
                  <option value="READY">Ready</option>
                  <option value="USED">Used</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Full Script, Outline &amp; Research Notes
            </label>
            <textarea
              rows={22}
              value={scriptNotes}
              onChange={(e) => setScriptNotes(e.target.value)}
              placeholder="Write your full YouTube narration, Facebook post draft, timestamps, B-roll cues, and research findings..."
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm leading-relaxed font-sans focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </form>

        {/* Right Sidebar: Quick Append + Reference Links */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900">
              Append Research Snippet
            </h2>
            <p className="text-xs text-slate-500">
              Drop a dated note or source summary to the bottom of the script.
            </p>
            <input
              type="text"
              value={snippetHeading}
              onChange={(e) => setSnippetHeading(e.target.value)}
              placeholder="Section label (e.g. Stats, Quotes)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <textarea
              rows={4}
              value={snippetBody}
              onChange={(e) => setSnippetBody(e.target.value)}
              placeholder="Paste research notes..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <button
              type="button"
              onClick={handleAppendSnippet}
              disabled={!snippetBody.trim()}
              className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-extrabold"
            >
              Append to Script
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900">
              Reference Links ({parsedLinks.length})
            </h2>
            <textarea
              rows={4}
              value={referenceUrls}
              onChange={(e) => setReferenceUrls(e.target.value)}
              placeholder="One URL per line or comma separated"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
            />

            {parsedLinks.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {parsedLinks.map((url) => (
                  <li key={url} className="truncate">
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      {url}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Promote Modal */}
      {showPromote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handlePromote}
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Promote to Scheduled Post
              </h3>
              <button
                type="button"
                onClick={() => setShowPromote(false)}
                className="text-xs font-bold text-slate-500"
              >
                Close
              </button>
            </div>

            <input
              type="text"
              required
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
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
              rows={5}
              value={postCaption}
              onChange={(e) => setPostCaption(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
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
                onClick={() => setShowPromote(false)}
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
