import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  createContentPost,
  createSocialPage,
  listContentPosts,
  listSocialPages,
  updateContentPostStatus,
} from "#/server/content";

export const Route = createFileRoute("/businesses/$businessId/content")({
  loader: async ({ params }) => {
    const [posts, pages] = await Promise.all([
      listContentPosts({ data: { businessId: params.businessId } }),
      listSocialPages({ data: { businessId: params.businessId } }),
    ]);
    return { posts, pages };
  },
  component: BusinessContentPage,
});

const PLATFORMS = [
  "FACEBOOK",
  "YOUTUBE",
  "INSTAGRAM",
  "TIKTOK",
  "LINKEDIN",
  "X",
] as const;

type Platform = (typeof PLATFORMS)[number];
type ContentStatus = "IDEA" | "DRAFT" | "SCHEDULED" | "PUBLISHED" | "FAILED";

const STATUS_BADGE: Record<ContentStatus, string> = {
  IDEA: "bg-slate-100 text-slate-700",
  DRAFT: "bg-amber-50 text-amber-800",
  SCHEDULED: "bg-sky-50 text-sky-700",
  PUBLISHED: "bg-emerald-50 text-emerald-700",
  FAILED: "bg-rose-50 text-rose-700",
};

function BusinessContentPage() {
  const { businessId } = Route.useParams();
  const initialData = Route.useLoaderData();

  const [posts, setPosts] = useState(initialData.posts);
  const [pages, setPages] = useState(initialData.pages);
  const [tab, setTab] = useState<"posts" | "pages">("posts");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Content post form state
  const [showPostForm, setShowPostForm] = useState(false);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState<Platform>("FACEBOOK");
  const [socialPageId, setSocialPageId] = useState(
    initialData.pages[0]?.id ?? ""
  );
  const [contentType, setContentType] = useState<
    "POST" | "REEL" | "VIDEO" | "SHORT" | "CAROUSEL"
  >("POST");
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [savingPost, setSavingPost] = useState(false);

  // Social page form state
  const [pagePlatform, setPagePlatform] = useState<Platform>("FACEBOOK");
  const [pageName, setPageName] = useState("");
  const [handle, setHandle] = useState("");
  const [pageUrl, setPageUrl] = useState("");
  const [externalPageId, setExternalPageId] = useState("");
  const [savingPage, setSavingPage] = useState(false);

  const reloadAll = async () => {
    const [freshPosts, freshPages] = await Promise.all([
      listContentPosts({ data: { businessId } }),
      listSocialPages({ data: { businessId } }),
    ]);
    setPosts(freshPosts);
    setPages(freshPages);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavingPost(true);
    try {
      await createContentPost({
        data: {
          businessId,
          socialPageId: socialPageId || null,
          platform,
          title,
          caption: caption || undefined,
          mediaUrl: mediaUrl || undefined,
          contentType,
          hashtags: hashtags || undefined,
          status: scheduledFor ? "SCHEDULED" : "DRAFT",
          scheduledFor: scheduledFor || undefined,
        },
      });
      setTitle("");
      setCaption("");
      setHashtags("");
      setMediaUrl("");
      setScheduledFor("");
      setShowPostForm(false);
      await reloadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save content post."
      );
    } finally {
      setSavingPost(false);
    }
  };

  const handleCreatePage = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavingPage(true);
    try {
      const created = await createSocialPage({
        data: {
          businessId,
          platform: pagePlatform,
          pageName,
          handle: handle || undefined,
          pageUrl: pageUrl || undefined,
          externalPageId: externalPageId || undefined,
        },
      });
      setPageName("");
      setHandle("");
      setPageUrl("");
      setExternalPageId("");
      await reloadAll();
      setSocialPageId(created.id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to add social page."
      );
    } finally {
      setSavingPage(false);
    }
  };

  const handleStatusChange = async (id: string, status: ContentStatus) => {
    setErrorMsg(null);
    try {
      await updateContentPostStatus({ data: { id, businessId, status } });
      await reloadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update status."
      );
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Content &amp; Social Publishing
          </h1>
          <p className="text-xs text-slate-500">
            Manage connected social pages, draft captions, and schedule posts
            across platforms.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setTab("posts")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                tab === "posts"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Posts ({posts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("pages")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                tab === "pages"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Social Pages ({pages.length})
            </button>
          </div>

          {tab === "posts" && (
            <button
              type="button"
              onClick={() => setShowPostForm((v) => !v)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              {showPostForm ? "Close" : "+ New Post"}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {tab === "posts" ? (
        <div className="space-y-4">
          {showPostForm && (
            <form
              onSubmit={handleCreatePost}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Post Title *"
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as Platform)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <select
                  value={contentType}
                  onChange={(e) =>
                    setContentType(
                      e.target.value as
                        | "POST"
                        | "REEL"
                        | "VIDEO"
                        | "SHORT"
                        | "CAROUSEL"
                    )
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="POST">Post</option>
                  <option value="REEL">Reel</option>
                  <option value="VIDEO">Video</option>
                  <option value="SHORT">Short</option>
                  <option value="CAROUSEL">Carousel</option>
                </select>
                <select
                  value={socialPageId}
                  onChange={(e) => setSocialPageId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="">No specific page</option>
                  {pages.map((pg) => (
                    <option key={pg.id} value={pg.id}>
                      {pg.platform} — {pg.pageName}
                    </option>
                  ))}
                </select>
                <input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
                <input
                  type="url"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="Media / Video URL (optional)"
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>

              <textarea
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write caption / description..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={hashtags}
                  onChange={(e) => setHashtags(e.target.value)}
                  placeholder="#hashtags (space or comma separated)"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
                <button
                  type="submit"
                  disabled={savingPost}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-extrabold"
                >
                  {savingPost
                    ? "Saving..."
                    : scheduledFor
                      ? "Schedule Post"
                      : "Save Draft"}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2.5 px-3">Content</th>
                  <th className="py-2.5 px-3">Platform / Page</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Schedule</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {posts.map((post) => (
                  <tr key={post.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">
                        {post.title}
                      </div>
                      {post.caption && (
                        <div className="text-xs text-slate-500 line-clamp-1">
                          {post.caption}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-700">
                      <span className="font-bold">{post.platform}</span>
                      {post.pageName ? ` • ${post.pageName}` : ""}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      {post.contentType}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-mono text-slate-600">
                      {post.scheduledFor
                        ? new Date(post.scheduledFor).toLocaleString()
                        : "—"}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE[post.status as ContentStatus]}`}
                      >
                        {post.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {post.status !== "PUBLISHED" && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleStatusChange(post.id, "PUBLISHED")
                          }
                          className="text-xs font-bold text-emerald-700 hover:underline"
                        >
                          Mark Published
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {posts.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-xs text-slate-400"
                    >
                      No content posts yet. Click &ldquo;+ New Post&rdquo; to
                      create or schedule one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <form
            onSubmit={handleCreatePage}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-4"
          >
            <select
              value={pagePlatform}
              onChange={(e) => setPagePlatform(e.target.value as Platform)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={pageName}
              onChange={(e) => setPageName(e.target.value)}
              placeholder="Page / Channel Name *"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <input
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="@handle"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <input
              type="url"
              value={pageUrl}
              onChange={(e) => setPageUrl(e.target.value)}
              placeholder="https://..."
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={externalPageId}
                onChange={(e) => setExternalPageId(e.target.value)}
                placeholder="Page/Channel ID"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
              />
              <button
                type="submit"
                disabled={savingPage}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold shrink-0"
              >
                {savingPage ? "..." : "+ Add"}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {pages.map((pg) => (
              <div
                key={pg.id}
                className="p-4 rounded-xl border border-slate-200 bg-white space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">
                    {pg.platform}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700">
                    {pg.isActive ? "Active" : "Paused"}
                  </span>
                </div>
                <p className="font-extrabold text-sm text-slate-900">
                  {pg.pageName}
                </p>
                {pg.handle && (
                  <p className="text-xs text-slate-600">{pg.handle}</p>
                )}
                {pg.pageUrl && (
                  <a
                    href={pg.pageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-xs font-bold text-emerald-700 hover:underline truncate"
                  >
                    {pg.pageUrl}
                  </a>
                )}
                {pg.externalPageId && (
                  <p className="text-[11px] font-mono text-slate-400">
                    ID: {pg.externalPageId}
                  </p>
                )}
              </div>
            ))}
            {pages.length === 0 && (
              <p className="col-span-full py-8 text-center text-xs text-slate-400">
                No social pages connected yet.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
