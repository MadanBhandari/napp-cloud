import type { BusinessFeatureFlags } from "../db/schema";

export type BusinessType = "RETAIL_POS" | "RESTAURANT" | "CONSULTING" | "CONTENT";

export const BUSINESS_TYPE_META: Record<
  BusinessType,
  {
    label: string;
    description: string;
    defaultFeatures: BusinessFeatureFlags;
  }
> = {
  RETAIL_POS: {
    label: "Retail / Kirana POS",
    description: "Offline POS sync, barcodes, FEFO batches, and Udharo Khata.",
    defaultFeatures: {
      inventoryTracking: true,
      fefoBatches: true,
      barcodeScanning: true,
      udharoKhata: true,
      tableManagement: false,
      kitchenTickets: false,
      timeTracking: false,
      recurringRetainers: false,
      subscriptionAccess: false,
      offlinePosSync: true,
    },
  },
  RESTAURANT: {
    label: "Restaurant / Cafe",
    description: "Tables, kitchen order tickets (KOT), and ingredient stock.",
    defaultFeatures: {
      inventoryTracking: true,
      fefoBatches: true,
      barcodeScanning: false,
      udharoKhata: false,
      tableManagement: true,
      kitchenTickets: true,
      timeTracking: false,
      recurringRetainers: false,
      subscriptionAccess: false,
      offlinePosSync: true,
    },
  },
  CONSULTING: {
    label: "Consulting / Agency",
    description: "Service billing, billable hours, and recurring retainers.",
    defaultFeatures: {
      inventoryTracking: false,
      fefoBatches: false,
      barcodeScanning: false,
      udharoKhata: false,
      tableManagement: false,
      kitchenTickets: false,
      timeTracking: true,
      recurringRetainers: true,
      subscriptionAccess: false,
      offlinePosSync: false,
    },
  },
  CONTENT: {
    label: "Content / Digital",
    description: "Digital products, memberships, and recurring access.",
    defaultFeatures: {
      inventoryTracking: false,
      fefoBatches: false,
      barcodeScanning: false,
      udharoKhata: false,
      tableManagement: false,
      kitchenTickets: false,
      timeTracking: false,
      recurringRetainers: false,
      subscriptionAccess: true,
      offlinePosSync: false,
    },
  },
};
