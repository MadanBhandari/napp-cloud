import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import type { ArticleMediaItem } from "#/db/schema";
import {
  createBusinessArticle,
  deleteBusinessArticle,
  listBusinessArticles,
  updateBusinessArticle,
} from "#/server/articles";

export const Route = createFileRoute("/businesses/$businessId/articles")({
  loader: ({ params }) =>
    listBusinessArticles({ data: { businessId: params.businessId } }),
  component: BusinessArticlesPage,
});

type ArticleType = "NEWS" | "BLOG" | "OPINION" | "PRESS_RELEASE" | "FEATURE";
type ArticleStatus = "DRAFT" | "REVIEW" | "SCHEDULED" | "PUBLISHED" | "ARCHIVED";

const STATUS_BADGE: Record<ArticleStatus, string> = {
  DRAFT: "bg-amber-50 text-amber-800",
  REVIEW: "bg-purple-50 text-purple-700",
  SCHEDULED: "bg-sky-50 text-sky-700",
  PUBLISHED: "bg-emerald-50 text-emerald-700",
  ARCHIVED: "bg-slate-200 text-slate-600",
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function BusinessArticlesPage() {
  const { businessId } = Route.useParams();
  const initialArticles = Route.useLoaderData();

  const [items, setItems] = useState(initialArticles);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Editor state
  const [articleType, setArticleType] = useState<ArticleType>("NEWS");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState("LOCAL");
  const [tags, setTags] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [body, setBody] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [mediaGallery, setMediaGallery] = useState<ArticleMediaItem[]>([]);
  const [newMediaType, setNewMediaType] = useState<"IMAGE" | "VIDEO">("IMAGE");
  const [newMediaUrl, setNewMediaUrl] = useState("");
  const [newMediaCaption, setNewMediaCaption] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [status, setStatus] = useState<ArticleStatus>("DRAFT");
  const [scheduledFor, setScheduledFor] = useState("");

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reloadArticles = async () => {
    const fresh = await listBusinessArticles({ data: { businessId } });
    setItems(fresh);
  };

  const resetForm = () => {
    setEditingId(null);
    setArticleType("NEWS");
    setTitle("");
    setSlug("");
    setCategory("LOCAL");
    setTags("");
    setExcerpt("");
    setBody("");
    setCoverImageUrl("");
    setVideoUrl("");
    setMediaGallery([]);
    setNewMediaUrl("");
    setNewMediaCaption("");
    setIsFeatured(false);
    setStatus("DRAFT");
    setScheduledFor("");
  };

  const startEdit = (article: (typeof items)[number]) => {
    setEditingId(article.id);
    setArticleType(article.articleType as ArticleType);
    setTitle(article.title);
    setSlug(article.slug);
    setCategory(article.category);
    setTags(article.tags ?? "");
    setExcerpt(article.excerpt ?? "");
    setBody(article.body);
    setCoverImageUrl(article.coverImageUrl ?? "");
    setVideoUrl(article.videoUrl ?? "");
    setMediaGallery(article.mediaGallery ?? []);
    setIsFeatured(article.isFeatured);
    setStatus(article.status as ArticleStatus);
    setScheduledFor(
      article.scheduledFor
        ? new Date(article.scheduledFor).toISOString().slice(0, 16)
        : ""
    );
    setShowEditor(true);
  };

  const handleAddMedia = () => {
    if (!newMediaUrl.trim()) return;
    setMediaGallery((prev) => [
      ...prev,
      {
        type: newMediaType,
        url: newMediaUrl.trim(),
        caption: newMediaCaption.trim() || undefined,
      },
    ]);
    setNewMediaUrl("");
    setNewMediaCaption("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const payload = {
        businessId,
        articleType,
        title,
        slug: slug || slugify(title),
        category,
        tags: tags || undefined,
        excerpt: excerpt || undefined,
        body,
        coverImageUrl: coverImageUrl || undefined,
        videoUrl: videoUrl || undefined,
        mediaGallery,
        isFeatured,
        status,
        scheduledFor: scheduledFor || undefined,
      };

      if (editingId) {
        await updateBusinessArticle({
          data: { id: editingId, ...payload },
        });
      } else {
        await createBusinessArticle({ data: payload });
      }

      resetForm();
      setShowEditor(false);
      await reloadArticles();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save article."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPublish = async (id: string) => {
    setErrorMsg(null);
    try {
      await updateBusinessArticle({
        data: { id, businessId, status: "PUBLISHED" },
      });
      await reloadArticles();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to publish article."
      );
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      await deleteBusinessArticle({ data: { id, businessId } });
      await reloadArticles();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to delete article."
      );
    }
  };

  const visibleItems =
    statusFilter === "ALL"
      ? items
      : items.filter((a) => a.status === statusFilter);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            News Articles &amp; Blog Posts
          </h1>
          <p className="text-xs text-slate-500">
            Write, attach images/videos, schedule, and publish articles for your
            newspaper or website blog.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
          >
            <option value="ALL">All Status ({items.length})</option>
            <option value="DRAFT">Draft</option>
            <option value="REVIEW">In Review</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>

          <button
            type="button"
            onClick={() => {
              if (showEditor) {
                resetForm();
                setShowEditor(false);
              } else {
                setShowEditor(true);
              }
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
          >
            {showEditor ? "Close Editor" : "+ New Article"}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {showEditor && (
        <form
          onSubmit={handleSave}
          className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!editingId) setSlug(slugify(e.target.value));
              }}
              placeholder="Headline / Article Title *"
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
            />
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="url-slug *"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
            />
            <select
              value={articleType}
              onChange={(e) => setArticleType(e.target.value as ArticleType)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
            >
              <option value="NEWS">News Article</option>
              <option value="BLOG">Blog Post</option>
              <option value="OPINION">Opinion / Editorial</option>
              <option value="PRESS_RELEASE">Press Release</option>
              <option value="FEATURE">Feature Story</option>
            </select>

            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category (e.g. LOCAL, TECH)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Tags (comma separated)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ArticleStatus)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
            >
              <option value="DRAFT">Draft</option>
              <option value="REVIEW">In Review</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <input
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>

          <input
            type="text"
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="Short summary / lead paragraph (shown on homepage & SEO)"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          />

          <textarea
            rows={8}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the full article body here (supports plain text, Markdown, or HTML)..."
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm leading-relaxed"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="url"
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
              placeholder="Cover Image URL (https://...)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="Featured Video URL (YouTube / MP4)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>

          {/* Media Gallery Builder */}
          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Additional Images &amp; Videos ({mediaGallery.length})
            </p>
            <div className="flex flex-wrap gap-2">
              <select
                value={newMediaType}
                onChange={(e) =>
                  setNewMediaType(e.target.value as "IMAGE" | "VIDEO")
                }
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              >
                <option value="IMAGE">Image</option>
                <option value="VIDEO">Video</option>
              </select>
              <input
                type="url"
                value={newMediaUrl}
                onChange={(e) => setNewMediaUrl(e.target.value)}
                placeholder="Media URL (https://...)"
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
              <input
                type="text"
                value={newMediaCaption}
                onChange={(e) => setNewMediaCaption(e.target.value)}
                placeholder="Caption (optional)"
                className="w-52 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
              <button
                type="button"
                onClick={handleAddMedia}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                + Add Media
              </button>
            </div>

            {mediaGallery.length > 0 && (
              <div className="space-y-1.5">
                {mediaGallery.map((m, idx) => (
                  <div
                    key={`${m.url}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-bold mr-2">{m.type}</span>
                      <span className="font-mono text-slate-600">{m.url}</span>
                      {m.caption && (
                        <span className="text-slate-500 ml-2">
                          ({m.caption})
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setMediaGallery((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="text-rose-600 font-bold shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              Featured / Breaking Story
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowEditor(false);
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Article"
                    : "Save Article"}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <th className="py-2.5 px-3">Title &amp; Slug</th>
              <th className="py-2.5 px-3">Type / Category</th>
              <th className="py-2.5 px-3">Media</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleItems.map((article) => (
              <tr key={article.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3">
                  <div className="font-bold text-slate-900">
                    {article.isFeatured && (
                      <span className="mr-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                        FEATURED
                      </span>
                    )}
                    {article.title}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    /{article.slug}
                  </div>
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-700">
                  <span className="font-bold">{article.articleType}</span>
                  <span className="text-slate-400"> • </span>
                  {article.category}
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-600">
                  {[
                    article.coverImageUrl ? "Cover" : null,
                    article.videoUrl ? "Video" : null,
                    article.mediaGallery?.length
                      ? `${article.mediaGallery.length} gallery`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Text only"}
                </td>
                <td className="py-2.5 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE[article.status as ArticleStatus]}`}
                  >
                    {article.status}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right space-x-3 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => startEdit(article)}
                    className="text-slate-700 hover:text-emerald-700"
                  >
                    Edit
                  </button>
                  {article.status !== "PUBLISHED" && (
                    <button
                      type="button"
                      onClick={() => void handleQuickPublish(article.id)}
                      className="text-emerald-700 hover:underline"
                    >
                      Publish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDelete(article.id)}
                    className="text-rose-600 hover:underline"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}

            {visibleItems.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="py-8 text-center text-xs text-slate-400"
                >
                  No articles found. Click &ldquo;+ New Article&rdquo; to create
                  your first news story or blog post.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
