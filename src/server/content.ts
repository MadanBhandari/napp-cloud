import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { contentPosts, socialPages } from "#/db/schema";

const SocialPlatformSchema = z.enum([
  "FACEBOOK",
  "YOUTUBE",
  "INSTAGRAM",
  "TIKTOK",
  "LINKEDIN",
  "X",
]);

const ContentStatusSchema = z.enum([
  "IDEA",
  "DRAFT",
  "SCHEDULED",
  "PUBLISHED",
  "FAILED",
]);

const CreateSocialPageSchema = z.object({
  businessId: z.uuid(),
  platform: SocialPlatformSchema,
  pageName: z.string().min(2),
  handle: z.string().optional(),
  pageUrl: z.string().optional(),
  externalPageId: z.string().optional(),
});

const CreateContentPostSchema = z.object({
  businessId: z.uuid(),
  socialPageId: z.uuid().nullable().optional(),
  platform: SocialPlatformSchema,
  title: z.string().min(2),
  caption: z.string().optional(),
  mediaUrl: z.string().optional(),
  contentType: z
    .enum(["POST", "REEL", "VIDEO", "SHORT", "CAROUSEL"])
    .default("POST"),
  hashtags: z.string().optional(),
  status: ContentStatusSchema.default("DRAFT"),
  scheduledFor: z.string().optional(), // ISO datetime-local string
});

const UpdateContentStatusSchema = z.object({
  id: z.uuid(),
  businessId: z.uuid(),
  status: ContentStatusSchema,
  externalPostUrl: z.string().optional(),
});

export const listSocialPages = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    return db
      .select()
      .from(socialPages)
      .where(eq(socialPages.businessId, data.businessId))
      .orderBy(desc(socialPages.createdAt));
  });

export const createSocialPage = createServerFn({ method: "POST" })
  .validator(CreateSocialPageSchema)
  .handler(async ({ data }) => {
    const [created] = await db
      .insert(socialPages)
      .values({
        businessId: data.businessId,
        platform: data.platform,
        pageName: data.pageName.trim(),
        handle: data.handle?.trim() || null,
        pageUrl: data.pageUrl?.trim() || null,
        externalPageId: data.externalPageId?.trim() || null,
        isActive: true,
      })
      .returning();

    return created;
  });

export const listContentPosts = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    return db
      .select({
        id: contentPosts.id,
        socialPageId: contentPosts.socialPageId,
        pageName: socialPages.pageName,
        platform: contentPosts.platform,
        title: contentPosts.title,
        caption: contentPosts.caption,
        mediaUrl: contentPosts.mediaUrl,
        contentType: contentPosts.contentType,
        hashtags: contentPosts.hashtags,
        status: contentPosts.status,
        scheduledFor: contentPosts.scheduledFor,
        publishedAt: contentPosts.publishedAt,
        externalPostUrl: contentPosts.externalPostUrl,
        createdAt: contentPosts.createdAt,
      })
      .from(contentPosts)
      .leftJoin(
        socialPages,
        and(
          eq(contentPosts.socialPageId, socialPages.id),
          eq(socialPages.businessId, data.businessId)
        )
      )
      .where(eq(contentPosts.businessId, data.businessId))
      .orderBy(desc(contentPosts.createdAt));
  });

export const createContentPost = createServerFn({ method: "POST" })
  .validator(CreateContentPostSchema)
  .handler(async ({ data }) => {
    const scheduledDate = data.scheduledFor ? new Date(data.scheduledFor) : null;
    const validScheduled =
      scheduledDate && !Number.isNaN(scheduledDate.getTime())
        ? scheduledDate
        : null;

    const [created] = await db
      .insert(contentPosts)
      .values({
        businessId: data.businessId,
        socialPageId: data.socialPageId ?? null,
        platform: data.platform,
        title: data.title.trim(),
        caption: data.caption?.trim() || null,
        mediaUrl: data.mediaUrl?.trim() || null,
        contentType: data.contentType,
        hashtags: data.hashtags?.trim() || null,
        status:
          data.status === "DRAFT" && validScheduled ? "SCHEDULED" : data.status,
        scheduledFor: validScheduled,
        publishedAt: data.status === "PUBLISHED" ? new Date() : null,
      })
      .returning();

    return created;
  });

export const updateContentPostStatus = createServerFn({ method: "POST" })
  .validator(UpdateContentStatusSchema)
  .handler(async ({ data }) => {
    const [updated] = await db
      .update(contentPosts)
      .set({
        status: data.status,
        publishedAt: data.status === "PUBLISHED" ? new Date() : null,
        ...(data.externalPostUrl
          ? { externalPostUrl: data.externalPostUrl.trim() }
          : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(contentPosts.id, data.id),
          eq(contentPosts.businessId, data.businessId)
        )
      )
      .returning();

    if (!updated) throw new Error("Content post not found in this business");
    return updated;
  });
