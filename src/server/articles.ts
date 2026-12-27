import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { articles, users } from "#/db/schema";

const ArticleTypeSchema = z.enum([
  "NEWS",
  "BLOG",
  "OPINION",
  "PRESS_RELEASE",
  "FEATURE",
]);

const ArticleStatusSchema = z.enum([
  "DRAFT",
  "REVIEW",
  "SCHEDULED",
  "PUBLISHED",
  "ARCHIVED",
]);

const MediaItemSchema = z.object({
  type: z.enum(["IMAGE", "VIDEO"]),
  url: z.string().min(1),
  caption: z.string().optional(),
});

const CreateArticleSchema = z.object({
  businessId: z.uuid(),
  authorUserId: z.uuid().nullable().optional(),
  articleType: ArticleTypeSchema.default("NEWS"),
  title: z.string().min(3),
  slug: z.string().min(2),
  excerpt: z.string().optional(),
  body: z.string().min(10),
  category: z.string().default("GENERAL"),
  tags: z.string().optional(),
  coverImageUrl: z.string().optional(),
  videoUrl: z.string().optional(),
  mediaGallery: z.array(MediaItemSchema).optional(),
  isFeatured: z.boolean().default(false),
  status: ArticleStatusSchema.default("DRAFT"),
  scheduledFor: z.string().optional(),
});

const UpdateArticleSchema = CreateArticleSchema.partial().extend({
  id: z.uuid(),
  businessId: z.uuid(),
});

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export const listBusinessArticles = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    return db
      .select({
        id: articles.id,
        articleType: articles.articleType,
        title: articles.title,
        slug: articles.slug,
        excerpt: articles.excerpt,
        body: articles.body,
        category: articles.category,
        tags: articles.tags,
        coverImageUrl: articles.coverImageUrl,
        videoUrl: articles.videoUrl,
        mediaGallery: articles.mediaGallery,
        isFeatured: articles.isFeatured,
        status: articles.status,
        scheduledFor: articles.scheduledFor,
        publishedAt: articles.publishedAt,
        authorName: users.fullName,
        updatedAt: articles.updatedAt,
      })
      .from(articles)
      .leftJoin(users, eq(articles.authorUserId, users.id))
      .where(eq(articles.businessId, data.businessId))
      .orderBy(desc(articles.updatedAt));
  });

export const createBusinessArticle = createServerFn({ method: "POST" })
  .validator(CreateArticleSchema)
  .handler(async ({ data }) => {
    const scheduledDate = data.scheduledFor ? new Date(data.scheduledFor) : null;
    const validScheduled =
      scheduledDate && !Number.isNaN(scheduledDate.getTime())
        ? scheduledDate
        : null;

    const [created] = await db
      .insert(articles)
      .values({
        businessId: data.businessId,
        authorUserId: data.authorUserId ?? null,
        articleType: data.articleType,
        title: data.title.trim(),
        slug: toSlug(data.slug || data.title),
        excerpt: data.excerpt?.trim() || null,
        body: data.body,
        category: data.category.trim().toUpperCase(),
        tags: data.tags?.trim() || null,
        coverImageUrl: data.coverImageUrl?.trim() || null,
        videoUrl: data.videoUrl?.trim() || null,
        mediaGallery: data.mediaGallery ?? [],
        isFeatured: data.isFeatured,
        status:
          data.status === "DRAFT" && validScheduled ? "SCHEDULED" : data.status,
        scheduledFor: validScheduled,
        publishedAt: data.status === "PUBLISHED" ? new Date() : null,
      })
      .returning();

    return created;
  });

export const updateBusinessArticle = createServerFn({ method: "POST" })
  .validator(UpdateArticleSchema)
  .handler(async ({ data }) => {
    const { id, businessId, scheduledFor, slug, ...rest } = data;
    const scheduledDate = scheduledFor ? new Date(scheduledFor) : undefined;
    const validScheduled =
      scheduledDate && !Number.isNaN(scheduledDate.getTime())
        ? scheduledDate
        : undefined;

    const [updated] = await db
      .update(articles)
      .set({
        ...rest,
        ...(slug ? { slug: toSlug(slug) } : {}),
        ...(validScheduled !== undefined
          ? { scheduledFor: validScheduled }
          : {}),
        ...(rest.status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(articles.id, id), eq(articles.businessId, businessId)))
      .returning();

    if (!updated) throw new Error("Article not found in this business");
    return updated;
  });

export const deleteBusinessArticle = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.uuid(), businessId: z.uuid() }))
  .handler(async ({ data }) => {
    const [deleted] = await db
      .delete(articles)
      .where(
        and(eq(articles.id, data.id), eq(articles.businessId, data.businessId))
      )
      .returning({ id: articles.id });

    if (!deleted) throw new Error("Article not found in this business");
    return deleted;
  });
