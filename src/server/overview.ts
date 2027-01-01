import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import {
  articles,
  businesses,
  contentIdeas,
  contentPosts,
  invoices,
  khataCustomers,
  products,
  stockBatches,
} from "#/db/schema";

export const getBusinessOverview = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    const [biz] = await db
      .select()
      .from(businesses)
      .where(eq(businesses.id, data.businessId))
      .limit(1);

    if (!biz) {
      throw new Error("Business not found.");
    }

    const [salesAgg] = await db
      .select({
        invoiceCount: sql<number>`count(*)::int`,
        totalSalesPaisa: sql<number>`coalesce(sum(${invoices.grandTotalPaisa}), 0)::int`,
        vatCollectedPaisa: sql<number>`coalesce(sum(${invoices.vatAmountPaisa}), 0)::int`,
        creditSalesPaisa: sql<number>`coalesce(sum(${invoices.grandTotalPaisa}) filter (where ${invoices.paymentMethod} = 'CREDIT'), 0)::int`,
        collectedSalesPaisa: sql<number>`coalesce(sum(${invoices.grandTotalPaisa}) filter (where ${invoices.paymentMethod} <> 'CREDIT'), 0)::int`,
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.businessId, data.businessId),
          eq(invoices.status, "ISSUED"),
        ),
      );

    const [khataAgg] = await db
      .select({
        customerCount: sql<number>`count(*)::int`,
        udharoBalancePaisa: sql<number>`coalesce(sum(greatest(${khataCustomers.balancePaisa}, 0)), 0)::int`,
      })
      .from(khataCustomers)
      .where(eq(khataCustomers.businessId, data.businessId));

    const stockRows = await db
      .select({
        productId: products.id,
        reorderLevelBase: products.reorderLevelBase,
        availableQtyBase: sql<number>`coalesce(sum(${stockBatches.remainingQtyBase}), 0)::int`,
        weightedCostPaisa: sql<number>`coalesce(
          sum(${stockBatches.remainingQtyBase} * ${stockBatches.costPricePerBasePaisa})
          / nullif(sum(${stockBatches.remainingQtyBase}), 0),
          0
        )::int`,
      })
      .from(products)
      .leftJoin(
        stockBatches,
        and(
          eq(stockBatches.productId, products.id),
          eq(stockBatches.businessId, data.businessId),
        ),
      )
      .where(eq(products.businessId, data.businessId))
      .groupBy(products.id);

    let lowStockCount = 0;
    let outOfStockCount = 0;
    let stockValueCostPaisa = 0;

    for (const r of stockRows) {
      if (r.availableQtyBase <= 0) outOfStockCount++;
      else if (r.reorderLevelBase > 0 && r.availableQtyBase <= r.reorderLevelBase)
        lowStockCount++;
      stockValueCostPaisa += r.availableQtyBase * r.weightedCostPaisa;
    }

    const [ideasAgg] = await db
      .select({
        totalIdeas: sql<number>`count(*)::int`,
        readyIdeas: sql<number>`count(*) filter (where ${contentIdeas.status} = 'READY')::int`,
      })
      .from(contentIdeas)
      .where(eq(contentIdeas.businessId, data.businessId));

    const [postsAgg] = await db
      .select({
        scheduledPosts: sql<number>`count(*) filter (where ${contentPosts.status} = 'SCHEDULED')::int`,
        publishedPosts: sql<number>`count(*) filter (where ${contentPosts.status} = 'PUBLISHED')::int`,
        youtubePosts: sql<number>`count(*) filter (where ${contentPosts.platform} = 'YOUTUBE')::int`,
        facebookPosts: sql<number>`count(*) filter (where ${contentPosts.platform} = 'FACEBOOK')::int`,
      })
      .from(contentPosts)
      .where(eq(contentPosts.businessId, data.businessId));

    const [articlesAgg] = await db
      .select({
        totalArticles: sql<number>`count(*)::int`,
      })
      .from(articles)
      .where(eq(articles.businessId, data.businessId));

    const recentInvoices = await db
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        dateBs: invoices.dateBs,
        grandTotalPaisa: invoices.grandTotalPaisa,
        paymentMethod: invoices.paymentMethod,
        status: invoices.status,
        createdAt: invoices.createdAt,
      })
      .from(invoices)
      .where(eq(invoices.businessId, data.businessId))
      .orderBy(desc(invoices.createdAt))
      .limit(5);

    const upcomingPosts = await db
      .select({
        id: contentPosts.id,
        title: contentPosts.title,
        platform: contentPosts.platform,
        status: contentPosts.status,
        scheduledFor: contentPosts.scheduledFor,
      })
      .from(contentPosts)
      .where(eq(contentPosts.businessId, data.businessId))
      .orderBy(desc(contentPosts.scheduledFor))
      .limit(5);

    return {
      business: biz,
      retail: {
        productCount: stockRows.length,
        lowStockCount,
        outOfStockCount,
        stockValueCostPaisa,
        totalSalesPaisa: salesAgg?.totalSalesPaisa ?? 0,
        vatCollectedPaisa: salesAgg?.vatCollectedPaisa ?? 0,
        invoiceCount: salesAgg?.invoiceCount ?? 0,
        udharoBalancePaisa: khataAgg?.udharoBalancePaisa ?? 0,
        customerCount: khataAgg?.customerCount ?? 0,
      },
      consulting: {
        billedPaisa: salesAgg?.totalSalesPaisa ?? 0,
        collectedPaisa: salesAgg?.collectedSalesPaisa ?? 0,
        openReceivablesPaisa:
          khataAgg?.udharoBalancePaisa ?? salesAgg?.creditSalesPaisa ?? 0,
        clientCount: khataAgg?.customerCount ?? 0,
      },
      content: {
        totalIdeas: ideasAgg?.totalIdeas ?? 0,
        readyIdeas: ideasAgg?.readyIdeas ?? 0,
        scheduledPosts: postsAgg?.scheduledPosts ?? 0,
        publishedPosts: postsAgg?.publishedPosts ?? 0,
        youtubePosts: postsAgg?.youtubePosts ?? 0,
        facebookPosts: postsAgg?.facebookPosts ?? 0,
        totalArticles: articlesAgg?.totalArticles ?? 0,
      },
      recentInvoices,
      upcomingPosts,
    };
  });
