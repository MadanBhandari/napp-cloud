import "dotenv/config";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "./index";
import {
  businesses,
  invoiceItems,
  invoices,
  khataCustomers,
  khataEntries,
  products,
  productUnits,
  shopSettings,
  stockBatches,
  users,
} from "./schema";
import { BUSINESS_TYPE_META } from "../lib/business-features";

function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(secret, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

async function seed() {
  console.log("Seeding nApp Cloud PostgreSQL database...");

  // -------------------------------------------------------------------------
  // 1. Platform SUPER_ADMIN (businessId = null, can view all businesses)
  // -------------------------------------------------------------------------
  await db
    .insert(users)
    .values({
      businessId: null,
      syncUid: "usr-super-admin-001",
      fullName: "Platform Admin",
      email: "admin@nappcloud.local",
      phone: "9800000001",
      role: "SUPER_ADMIN",
      passwordHash: hashSecret("admin123"),
      pinHash: null,
      isActive: true,
    })
    .onConflictDoNothing({ target: users.email });

  // -------------------------------------------------------------------------
  // 2. Sample Businesses (All 4 SaaS types)
  // -------------------------------------------------------------------------
  const businessSeeds = [
    {
      slug: "ghorahi-fresh-mart",
      name: "Ghorahi Fresh Mart",
      nameNp: "घोराही फ्रेस मार्ट",
      businessType: "RETAIL_POS" as const,
      panNumber: "601234567",
      taxMode: "PAN",
      phone: "9857822334",
      address: "Sahid Gate, Ghorahi, Dang",
      currentFiscalYear: "2083/84",
      planTier: "PRO",
      syncApiToken: "napp_dev_retail_token_123",
    },
    {
      slug: "rapti-cafe-kitchen",
      name: "Rapti Cafe & Kitchen",
      nameNp: "राप्ती क्याफे एण्ड किचन",
      businessType: "RESTAURANT" as const,
      panNumber: "609876543",
      taxMode: "VAT",
      phone: "9847811223",
      address: "Tulsipur Chowk, Ghorahi, Dang",
      currentFiscalYear: "2083/84",
      planTier: "PRO",
      syncApiToken: "napp_dev_cafe_token_456",
    },
    {
      slug: "dang-digital-consulting",
      name: "Dang Digital Consulting",
      nameNp: "दाङ डिजिटल कन्सल्टिङ",
      businessType: "CONSULTING" as const,
      panNumber: "605554433",
      taxMode: "VAT",
      phone: "9857899887",
      address: "Ghorahi-15, Dang",
      currentFiscalYear: "2083/84",
      planTier: "STARTER",
      syncApiToken: "napp_dev_consult_token_789",
    },
    {
      slug: "nepalimaya-media",
      name: "Nepalijaya Digital Media",
      nameNp: "नेपालीमाया डिजिटल मिडिया",
      businessType: "CONTENT" as const,
      panNumber: "604443322",
      taxMode: "PAN",
      phone: "9801122334",
      address: "Kathmandu / Ghorahi",
      currentFiscalYear: "2083/84",
      planTier: "ENTERPRISE",
      syncApiToken: "napp_dev_content_token_000",
    },
  ];

  const bizMap = new Map<string, typeof businesses.$inferSelect>();

  for (const b of businessSeeds) {
    await db
      .insert(businesses)
      .values({
        ...b,
        features: BUSINESS_TYPE_META[b.businessType].defaultFeatures,
        isActive: true,
      })
      .onConflictDoNothing({ target: businesses.slug });

    const [row] = await db
      .select()
      .from(businesses)
      .where(eq(businesses.slug, b.slug))
      .limit(1);

    if (row) {
      bizMap.set(b.slug, row);

      await db
        .insert(shopSettings)
        .values({
          businessId: row.id,
          shopNameEn: row.name,
          shopNameNp: row.nameNp,
          panVatNumber: row.panNumber,
          address: row.address,
          phone: row.phone,
          receiptFooter: `Thank you for visiting ${row.name}!`,
          currentFiscalYear: row.currentFiscalYear,
        })
        .onConflictDoNothing({ target: shopSettings.businessId });
    }
  }

  const retail = bizMap.get("ghorahi-fresh-mart")!;
  const cafe = bizMap.get("rapti-cafe-kitchen")!;
  const consult = bizMap.get("dang-digital-consulting")!;

  // -------------------------------------------------------------------------
  // 3. Business Users (Owners, Staff & Cashiers)
  // -------------------------------------------------------------------------
  const userSeeds = [
    {
      businessId: retail.id,
      syncUid: "usr-retail-owner-1",
      fullName: "Ramesh Adhikari",
      email: "owner@ghorahimart.local",
      phone: "9857822334",
      role: "OWNER" as const,
      password: "password123",
      pin: "1234",
    },
    {
      businessId: retail.id,
      syncUid: "usr-retail-staff-1",
      fullName: "Sita Chaudhary",
      email: "staff@ghorahimart.local",
      phone: "9847822001",
      role: "STAFF" as const,
      password: "password123",
      pin: "2222",
    },
    {
      businessId: retail.id,
      syncUid: "usr-retail-cashier-1",
      fullName: "Bikash Tharu",
      email: "cashier@ghorahimart.local",
      phone: "9812345001",
      role: "CASHIER" as const,
      password: "password123",
      pin: "1111",
    },
    {
      businessId: cafe.id,
      syncUid: "usr-cafe-owner-1",
      fullName: "Anil Shrestha",
      email: "owner@rapticafe.local",
      phone: "9847811223",
      role: "OWNER" as const,
      password: "password123",
      pin: "4321",
    },
    {
      businessId: consult.id,
      syncUid: "usr-consult-owner-1",
      fullName: "Madan Bhandari",
      email: "owner@dangdigital.local",
      phone: "9857899887",
      role: "OWNER" as const,
      password: "password123",
      pin: null,
    },
  ];

  for (const u of userSeeds) {
    await db
      .insert(users)
      .values({
        businessId: u.businessId,
        syncUid: u.syncUid,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        role: u.role,
        passwordHash: hashSecret(u.password),
        pinHash: u.pin ? hashSecret(u.pin) : null,
        isActive: true,
      })
      .onConflictDoNothing({ target: users.email });
  }

  const [retailCashier] = await db
    .select()
    .from(users)
    .where(eq(users.email, "cashier@ghorahimart.local"))
    .limit(1);

  // -------------------------------------------------------------------------
  // 4. Products & Bulk Units (Retail POS)
  // -------------------------------------------------------------------------
  const retailProductSeeds = [
    {
      syncUid: "prd-waiwai-75",
      skuCode: "WAIWAI-75",
      barcode: "8901491101011",
      nameEn: "Wai Wai Chicken Noodles 75g",
      nameNp: "वाई वाई चिकेन चाउचाउ",
      category: "NOODLES",
      brand: "CG Foods",
      baseUnitName: "pkt",
      mrpPaisa: 2500, // Rs. 25.00
      isVatExempt: false,
      reorderLevelBase: 60,
      bulkUnit: {
        unitName: "Carton (30)",
        conversionFactor: 30,
        bulkBarcode: "8901491101030",
        bulkSellingPricePaisa: 72000,
      },
    },
    {
      syncUid: "prd-ddc-milk-500",
      skuCode: "DDC-MILK-500",
      barcode: "8904000100500",
      nameEn: "DDC Standard Milk 500ml",
      nameNp: "डिडिसी दुध ५०० मि.लि.",
      category: "DAIRY",
      brand: "DDC",
      baseUnitName: "pouch",
      mrpPaisa: 5500, // Rs. 55.00
      isVatExempt: true,
      reorderLevelBase: 20,
      bulkUnit: {
        unitName: "Crate (20)",
        conversionFactor: 20,
        bulkBarcode: null,
        bulkSellingPricePaisa: 108000,
      },
    },
    {
      syncUid: "prd-dhara-oil-1l",
      skuCode: "DHARA-OIL-1L",
      barcode: "8901491109911",
      nameEn: "Dhara Mustard Oil 1L",
      nameNp: "धारा तोरीको तेल १ लि.",
      category: "GROCERY",
      brand: "Dhara",
      baseUnitName: "bottle",
      mrpPaisa: 34000, // Rs. 340.00
      isVatExempt: false,
      reorderLevelBase: 12,
      bulkUnit: {
        unitName: "Box (12)",
        conversionFactor: 12,
        bulkBarcode: null,
        bulkSellingPricePaisa: 396000,
      },
    },
    {
      syncUid: "prd-mansuli-rice-25",
      skuCode: "RICE-MANSULI-25KG",
      barcode: "8906000250001",
      nameEn: "Mansuli Steam Rice 25kg",
      nameNp: "मन्सुली चामल २५ केजी",
      category: "GRAIN",
      brand: "Rapti Agro",
      baseUnitName: "sack",
      mrpPaisa: 215000, // Rs. 2,150.00
      isVatExempt: true,
      reorderLevelBase: 5,
      bulkUnit: null,
    },
    {
      syncUid: "prd-tokla-tea-500",
      skuCode: "TOKLA-TEA-500G",
      barcode: "8906000500112",
      nameEn: "Tokla Gold Tea 500g",
      nameNp: "टोक्ला गोल्ड चिया ५०० ग्राम",
      category: "BEVERAGE",
      brand: "Tokla",
      baseUnitName: "pkt",
      mrpPaisa: 31000, // Rs. 310.00
      isVatExempt: false,
      reorderLevelBase: 10,
      bulkUnit: null,
    },
  ];

  const productMap = new Map<string, typeof products.$inferSelect>();

  for (const p of retailProductSeeds) {
    const { bulkUnit, ...prodData } = p;
    await db
      .insert(products)
      .values({
        businessId: retail.id,
        ...prodData,
        isActive: true,
      })
      .onConflictDoNothing({
        target: [products.businessId, products.skuCode],
      });

    const [row] = await db
      .select()
      .from(products)
      .where(eq(products.skuCode, p.skuCode))
      .limit(1);

    if (row) {
      productMap.set(p.skuCode, row);
      if (bulkUnit) {
        const existingUnits = await db
          .select()
          .from(productUnits)
          .where(eq(productUnits.productId, row.id));
        if (existingUnits.length === 0) {
          await db.insert(productUnits).values({
            businessId: retail.id,
            productId: row.id,
            ...bulkUnit,
          });
        }
      }
    }
  }

  // Sample products for Cafe
  await db
    .insert(products)
    .values([
      {
        businessId: cafe.id,
        syncUid: "prd-cafe-momo",
        skuCode: "CAFE-MOMO-BUFF",
        nameEn: "Steam Buff Momo (10 pcs)",
        nameNp: "स्टिम बफ मःमः",
        category: "FOOD",
        brand: "Rapti Kitchen",
        baseUnitName: "plate",
        mrpPaisa: 18000,
        isVatExempt: false,
        reorderLevelBase: 0,
        isActive: true,
      },
      {
        businessId: cafe.id,
        syncUid: "prd-cafe-americano",
        skuCode: "CAFE-AMERICANO",
        nameEn: "Hot Americano",
        nameNp: "अमेरिकानो कफी",
        category: "COFFEE",
        brand: "Rapti Kitchen",
        baseUnitName: "cup",
        mrpPaisa: 16000,
        isVatExempt: false,
        reorderLevelBase: 0,
        isActive: true,
      },
    ])
    .onConflictDoNothing({
      target: [products.businessId, products.skuCode],
    });

  // -------------------------------------------------------------------------
  // 5. Purchases / Stock Batches (FEFO with Suppliers)
  // -------------------------------------------------------------------------
  const batchSeeds = [
    {
      syncUid: "stb-waiwai-b1",
      skuCode: "WAIWAI-75",
      batchNumber: "WW-2083-A",
      supplierName: "Dang Wholesale Distributors",
      initialQtyBase: 300,
      remainingQtyBase: 240,
      costPricePerBasePaisa: 2100,
      expiryDateAd: "2027-04-30",
      receivedDateBs: "2083-08-15",
    },
    {
      syncUid: "stb-waiwai-b2",
      skuCode: "WAIWAI-75",
      batchNumber: "WW-2083-B",
      supplierName: "Lumbini FMCG Traders",
      initialQtyBase: 180,
      remainingQtyBase: 180,
      costPricePerBasePaisa: 2150,
      expiryDateAd: "2027-08-15",
      receivedDateBs: "2083-09-01",
    },
    {
      syncUid: "stb-milk-b1",
      skuCode: "DDC-MILK-500",
      batchNumber: "DDC-1225",
      supplierName: "DDC Nepalgunj Depot",
      initialQtyBase: 60,
      remainingQtyBase: 42,
      costPricePerBasePaisa: 4900,
      expiryDateAd: "2026-12-28",
      receivedDateBs: "2083-09-09",
    },
    {
      syncUid: "stb-oil-b1",
      skuCode: "DHARA-OIL-1L",
      batchNumber: "DH-902",
      supplierName: "Ghorahi Trading House",
      initialQtyBase: 48,
      remainingQtyBase: 36,
      costPricePerBasePaisa: 30500,
      expiryDateAd: "2027-10-01",
      receivedDateBs: "2083-08-20",
    },
    {
      syncUid: "stb-rice-b1",
      skuCode: "RICE-MANSULI-25KG",
      batchNumber: "RA-2083-05",
      supplierName: "Rapti Agro Mills",
      initialQtyBase: 25,
      remainingQtyBase: 19,
      costPricePerBasePaisa: 192000,
      expiryDateAd: null,
      receivedDateBs: "2083-08-05",
    },
  ];

  for (const b of batchSeeds) {
    const prod = productMap.get(b.skuCode);
    if (!prod) continue;
    await db
      .insert(stockBatches)
      .values({
        businessId: retail.id,
        productId: prod.id,
        syncUid: b.syncUid,
        batchNumber: b.batchNumber,
        supplierName: b.supplierName,
        initialQtyBase: b.initialQtyBase,
        remainingQtyBase: b.remainingQtyBase,
        costPricePerBasePaisa: b.costPricePerBasePaisa,
        expiryDateAd: b.expiryDateAd,
        receivedDateBs: b.receivedDateBs,
      })
      .onConflictDoNothing({
        target: [stockBatches.businessId, stockBatches.syncUid],
      });
  }

  // -------------------------------------------------------------------------
  // 6. Khata Customers & Udharo Ledger Entries
  // -------------------------------------------------------------------------
  const customerSeeds = [
    {
      syncUid: "cus-hari-poudel",
      fullName: "Hari Prasad Poudel",
      phone: "9847812345",
      email: "hari.poudel@example.com",
      panNumber: "601112223",
      address: "Tulsipur Chowk, Ghorahi",
      balancePaisa: 145000, // Rs. 1,450.00 due
    },
    {
      syncUid: "cus-maya-pun",
      fullName: "Maya Pun Magar",
      phone: "9868123456",
      email: null,
      panNumber: null,
      address: "Bharatpur, Ghorahi-15",
      balancePaisa: 65000, // Rs. 650.00 due
    },
    {
      syncUid: "cus-shiva-traders",
      fullName: "Shiva General Store",
      phone: "9857845678",
      email: "shiva.store@example.com",
      panNumber: "609998887",
      address: "Narayanpur, Dang",
      balancePaisa: 0,
    },
  ];

  const customerMap = new Map<string, typeof khataCustomers.$inferSelect>();

  for (const c of customerSeeds) {
    await db
      .insert(khataCustomers)
      .values({
        businessId: retail.id,
        ...c,
      })
      .onConflictDoNothing({
        target: [khataCustomers.businessId, khataCustomers.syncUid],
      });

    const [row] = await db
      .select()
      .from(khataCustomers)
      .where(eq(khataCustomers.syncUid, c.syncUid))
      .limit(1);
    if (row) customerMap.set(c.syncUid, row);
  }

  const hari = customerMap.get("cus-hari-poudel")!;
  const maya = customerMap.get("cus-maya-pun")!;

  const khataEntrySeeds = [
    {
      customerId: hari.id,
      syncUid: "kht-hari-001",
      entryType: "CREDIT" as const,
      amountPaisa: 215000,
      dateBs: "2083-08-25",
      notes: "Mansuli rice sack + oil on udharo",
    },
    {
      customerId: hari.id,
      syncUid: "kht-hari-002",
      entryType: "PAYMENT" as const,
      amountPaisa: 70000,
      dateBs: "2083-09-02",
      notes: "Partial cash repayment",
    },
    {
      customerId: maya.id,
      syncUid: "kht-maya-001",
      entryType: "CREDIT" as const,
      amountPaisa: 65000,
      dateBs: "2083-09-06",
      notes: "Weekly grocery purchase",
    },
  ];

  for (const entry of khataEntrySeeds) {
    await db
      .insert(khataEntries)
      .values({
        businessId: retail.id,
        customerId: entry.customerId,
        syncUid: entry.syncUid,
        entryType: entry.entryType,
        amountPaisa: entry.amountPaisa,
        dateBs: entry.dateBs,
        notes: entry.notes,
        createdByUserId: retailCashier?.id ?? null,
      })
      .onConflictDoNothing({
        target: [khataEntries.businessId, khataEntries.syncUid],
      });
  }

  // -------------------------------------------------------------------------
  // 7. Sample Sales Invoices & Line Items
  // -------------------------------------------------------------------------
  const waiwai = productMap.get("WAIWAI-75")!;
  const milk = productMap.get("DDC-MILK-500")!;
  const oil = productMap.get("DHARA-OIL-1L")!;
  const rice = productMap.get("RICE-MANSULI-25KG")!;

  const invoiceSeeds = [
    {
      syncUid: "inv-retail-2083-00001",
      invoiceNumber: "2083/84-00001",
      customerId: null,
      dateBs: "2083-09-05",
      dateAd: "2026-12-20",
      paymentMethod: "CASH",
      status: "PAID" as const,
      discountPaisa: 0,
      notes: "Walk-in morning sale",
      items: [
        { prod: waiwai, qty: 10 },
        { prod: milk, qty: 2 },
      ],
    },
    {
      syncUid: "inv-retail-2083-00002",
      invoiceNumber: "2083/84-00002",
      customerId: hari.id,
      dateBs: "2083-09-06",
      dateAd: "2026-12-21",
      paymentMethod: "UDHARO",
      status: "ISSUED" as const,
      discountPaisa: 5000,
      notes: "Added to Hari Poudel Khata",
      items: [
        { prod: rice, qty: 1 },
        { prod: oil, qty: 2 },
      ],
    },
    {
      syncUid: "inv-retail-2083-00003",
      invoiceNumber: "2083/84-00003",
      customerId: maya.id,
      dateBs: "2083-09-09",
      dateAd: "2026-12-24",
      paymentMethod: "FONEPAY_QR",
      status: "PAID" as const,
      discountPaisa: 0,
      notes: "Paid via Fonepay QR",
      items: [
        { prod: oil, qty: 1 },
        { prod: waiwai, qty: 6 },
      ],
    },
  ];

  for (const inv of invoiceSeeds) {
    const subtotalPaisa = inv.items.reduce(
      (sum, i) => sum + i.qty * i.prod.mrpPaisa,
      0
    );
    const grandTotalPaisa = Math.max(0, subtotalPaisa - inv.discountPaisa);

    const inserted = await db
      .insert(invoices)
      .values({
        businessId: retail.id,
        customerId: inv.customerId,
        cashierUserId: retailCashier?.id ?? null,
        syncUid: inv.syncUid,
        fiscalYear: retail.currentFiscalYear,
        invoiceNumber: inv.invoiceNumber,
        dateBs: inv.dateBs,
        dateAd: inv.dateAd,
        subtotalPaisa,
        discountPaisa: inv.discountPaisa,
        vatAmountPaisa: 0, // Retail mart is PAN mode
        grandTotalPaisa,
        paymentMethod: inv.paymentMethod,
        cashTenderedPaisa:
          inv.paymentMethod === "CASH" ? grandTotalPaisa : null,
        changeReturnedPaisa: inv.paymentMethod === "CASH" ? 0 : null,
        status: inv.status,
        notes: inv.notes,
      })
      .onConflictDoNothing({
        target: [invoices.businessId, invoices.syncUid],
      })
      .returning();

    if (inserted.length > 0) {
      const createdInvoice = inserted[0];
      await db.insert(invoiceItems).values(
        inv.items.map((i) => ({
          businessId: retail.id,
          invoiceId: createdInvoice.id,
          productId: i.prod.id,
          description: `${i.prod.skuCode} — ${i.prod.nameEn}`,
          qtyBase: i.qty,
          unitPricePaisa: i.prod.mrpPaisa,
          lineTotalPaisa: i.qty * i.prod.mrpPaisa,
        }))
      );
    }
  }

  console.log("Seed completed successfully.");
  console.log("---------------------------------------------------------");
  console.log("Super Admin login : admin@nappcloud.local / admin123");
  console.log("Retail Owner login: owner@ghorahimart.local / password123 (PIN: 1234)");
  console.log("Retail Staff login: staff@ghorahimart.local / password123 (PIN: 2222)");
  console.log("Cashier login     : cashier@ghorahimart.local / password123 (PIN: 1111)");
  console.log("Retail Sync Token : napp_dev_retail_token_123");
  console.log("---------------------------------------------------------");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
