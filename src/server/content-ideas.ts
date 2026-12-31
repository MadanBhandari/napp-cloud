import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { contentIdeas, contentPosts } from "#/db/schema";

const PlatformSchema = z.enum([
  "FACEBOOK",
  "YOUTUBE",
  "INSTAGRAM",
  "TIKTOK",
  "LINKEDIN",
  "X",
]);

const IdeaStatusSchema = z.enum([
  "NEW",
  "RESEARCHING",
  "SCRIPTING",
  "READY",
  "USED",
  "ARCHIVED",
]);

const CreateIdeaSchema = z.object({
  businessId: z.uuid(),
  topic: z.string().min(2),
  angleOrHook: z.string().optional(),
  targetPlatform: PlatformSchema.default("YOUTUBE"),
  format: z
    .enum(["VIDEO", "SHORT", "REEL", "POST", "CAROUSEL"])
    .default("VIDEO"),
  scriptNotes: z.string().optional(),
  referenceUrls: z.string().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  status: IdeaStatusSchema.default("NEW"),
});

const UpdateIdeaSchema = CreateIdeaSchema.partial().extend({
  id: z.uuid(),
  businessId: z.uuid(),
});

const PromoteIdeaSchema = z.object({
  businessId: z.uuid(),
  ideaId: z.uuid(),
  socialPageId: z.uuid().nullable().optional(),
  platform: PlatformSchema,
  contentType: z.enum(["POST", "REEL", "VIDEO", "SHORT", "CAROUSEL"]),
  title: z.string().min(2),
  caption: z.string().optional(),
  hashtags: z.string().optional(),
  mediaUrl: z.string().optional(),
  scheduledFor: z.string().optional(),
});

export const listContentIdeas = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    return db
      .select()
      .from(contentIdeas)
      .where(eq(contentIdeas.businessId, data.businessId))
      .orderBy(desc(contentIdeas.updatedAt));
  });

export const createContentIdea = createServerFn({ method: "POST" })
  .validator(CreateIdeaSchema)
  .handler(async ({ data }) => {
    const [created] = await db
      .insert(contentIdeas)
      .values({
        businessId: data.businessId,
        topic: data.topic.trim(),
        angleOrHook: data.angleOrHook?.trim() || null,
        targetPlatform: data.targetPlatform,
        format: data.format,
        scriptNotes: data.scriptNotes?.trim() || null,
        referenceUrls: data.referenceUrls?.trim() || null,
        priority: data.priority,
        status: data.status,
      })
      .returning();

    return created;
  });

export const updateContentIdea = createServerFn({ method: "POST" })
  .validator(UpdateIdeaSchema)
  .handler(async ({ data }) => {
    const { id, businessId, ...rest } = data;
    const [updated] = await db
      .update(contentIdeas)
      .set({
        ...rest,
        ...(rest.topic ? { topic: rest.topic.trim() } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(eq(contentIdeas.id, id), eq(contentIdeas.businessId, businessId)),
      )
      .returning();

    if (!updated) throw new Error("Content idea not found in this business");
    return updated;
  });

export const promoteIdeaToPost = createServerFn({ method: "POST" })
  .validator(PromoteIdeaSchema)
  .handler(async ({ data }) => {
    return db.transaction(async (tx) => {
      const scheduledDate = data.scheduledFor
        ? new Date(data.scheduledFor)
        : null;
      const validScheduled =
        scheduledDate && !Number.isNaN(scheduledDate.getTime())
          ? scheduledDate
          : null;

      const [post] = await tx
        .insert(contentPosts)
        .values({
          businessId: data.businessId,
          ideaId: data.ideaId,
          socialPageId: data.socialPageId ?? null,
          platform: data.platform,
          title: data.title.trim(),
          caption: data.caption?.trim() || null,
          hashtags: data.hashtags?.trim() || null,
          mediaUrl: data.mediaUrl?.trim() || null,
          contentType: data.contentType,
          status: validScheduled ? "SCHEDULED" : "DRAFT",
          scheduledFor: validScheduled,
        })
        .returning();

      await tx
        .update(contentIdeas)
        .set({ status: "USED", updatedAt: new Date() })
        .where(
          and(
            eq(contentIdeas.id, data.ideaId),
            eq(contentIdeas.businessId, data.businessId),
          ),
        );

      return post;
    });
  });

export const getContentIdeaById = createServerFn({ method: "GET" })
  .validator(
    z.object({
      businessId: z.uuid(),
      ideaId: z.uuid(),
    }),
  )
  .handler(async ({ data }) => {
    const [idea] = await db
      .select()
      .from(contentIdeas)
      .where(
        and(
          eq(contentIdeas.id, data.ideaId),
          eq(contentIdeas.businessId, data.businessId),
        ),
      )
      .limit(1);

    return idea ?? null;
  });
