import { convertCents } from "./currencies";

export type InvoiceStatus =
  | "DRAFT"
  | "OPEN"
  | "SENT"
  | "PARTIALLY_PAID"
  | "OVERDUE"
  | "PAID"
  | "DISPUTED"
  | "VOID"
  | "WRITTEN_OFF";

export interface LineItemInput {
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export function calculateInvoiceTotals(
  lineItems: LineItemInput[],
  discountCents = 0,
  taxCents = 0
) {
  const computedItems = lineItems.map((item, idx) => {
    const lineTotalCents = Math.round(item.quantity * item.unitPriceCents);
    return {
      description: item.description,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      lineTotalCents,
      sortOrder: idx + 1,
    };
  });
  const subtotalCents = computedItems.reduce(
    (sum, item) => sum + item.lineTotalCents,
    0
  );
  const safeDiscount = Math.min(Math.max(0, discountCents), subtotalCents);
  const safeTax = Math.max(0, taxCents);
  const totalCents = subtotalCents - safeDiscount + safeTax;
  return {
    lineItems: computedItems,
    subtotalCents,
    discountCents: safeDiscount,
    taxCents: safeTax,
    totalCents,
  };
}

export type AgingBucketKey =
  | "CURRENT"
  | "DAYS_1_30"
  | "DAYS_31_60"
  | "DAYS_61_90"
  | "DAYS_90_PLUS";

export interface InvoiceLike {
  id: string;
  currency: string;
  totalCents: number;
  paidCents: number;
  dueDate: Date;
  status: string;
  updatedAt?: Date;
}

export function computeBalanceCents(invoice: Pick<InvoiceLike, "totalCents" | "paidCents">): number {
  return Math.max(0, invoice.totalCents - invoice.paidCents);
}

export function computeEffectiveStatus(
  invoice: Pick<InvoiceLike, "totalCents" | "paidCents" | "dueDate" | "status">,
  now: Date = new Date()
): InvoiceStatus {
  const balance = computeBalanceCents(invoice);
  if (balance === 0 && invoice.totalCents > 0) return "PAID";
  if (
    invoice.status === "DRAFT" ||
    invoice.status === "PAID" ||
    invoice.status === "DISPUTED" ||
    invoice.status === "VOID" ||
    invoice.status === "WRITTEN_OFF"
  ) {
    return invoice.status as InvoiceStatus;
  }

  const dueStart = startOfUtcDay(invoice.dueDate);
  const todayStart = startOfUtcDay(now);
  if (dueStart.getTime() < todayStart.getTime()) {
    return "OVERDUE";
  }

  if (invoice.paidCents > 0) {
    return "PARTIALLY_PAID";
  }

  return "SENT";
}

export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function diffDaysUtc(later: Date, earlier: Date): number {
  const msPerDay = 86_400_000;
  return Math.floor(
    (startOfUtcDay(later).getTime() - startOfUtcDay(earlier).getTime()) / msPerDay
  );
}

export function getAgingBucket(dueDate: Date, now: Date = new Date()): AgingBucketKey {
  const overdueDays = diffDaysUtc(now, dueDate);
  if (overdueDays <= 0) return "CURRENT";
  if (overdueDays <= 30) return "DAYS_1_30";
  if (overdueDays <= 60) return "DAYS_31_60";
  if (overdueDays <= 90) return "DAYS_61_90";
  return "DAYS_90_PLUS";
}

export interface DashboardMetrics {
  baseCurrency: string;
  totalOutstandingCents: number;
  overdueCents: number;
  collectedTotalCents: number;
  openInvoicesCount: number;
  overdueInvoicesCount: number;
  disputedInvoicesCount: number;
  recoveryRatePercent: number;
  aging: Record<AgingBucketKey, { count: number; amountCents: number }>;
}

export interface DashboardInvoiceInput extends InvoiceLike {
  clientId?: string;
  issueDate?: Date;
}

export interface PaymentInput {
  amountCents: number;
  currency: string;
  paidAt: Date;
}

export interface CurrencySummary {
  currency: string;
  totalOutstandingCents: number;
  overdueCents: number;
  dueThisWeekCents: number;
  collectedInRangeCents: number;
  collectedThisMonthCents: number;
  openInvoicesCount: number;
  overdueInvoicesCount: number;
  customersWithPendingCount: number;
  aging: Record<AgingBucketKey, { count: number; amountCents: number }>;
}

export function computeCurrencySummaries(
  invoices: DashboardInvoiceInput[],
  payments: PaymentInput[],
  rangeStart: Date,
  rangeEnd: Date,
  now: Date = new Date()
): CurrencySummary[] {
  const byCurrency = new Map<
    string,
    {
      summary: CurrencySummary;
      pendingClients: Set<string>;
    }
  >();

  const ensureCurrency = (curr: string) => {
    const code = curr.toUpperCase();
    let entry = byCurrency.get(code);
    if (!entry) {
      entry = {
        summary: {
          currency: code,
          totalOutstandingCents: 0,
          overdueCents: 0,
          dueThisWeekCents: 0,
          collectedInRangeCents: 0,
          collectedThisMonthCents: 0,
          openInvoicesCount: 0,
          overdueInvoicesCount: 0,
          customersWithPendingCount: 0,
          aging: {
            CURRENT: { count: 0, amountCents: 0 },
            DAYS_1_30: { count: 0, amountCents: 0 },
            DAYS_31_60: { count: 0, amountCents: 0 },
            DAYS_61_90: { count: 0, amountCents: 0 },
            DAYS_90_PLUS: { count: 0, amountCents: 0 },
          },
        },
        pendingClients: new Set<string>(),
      };
      byCurrency.set(code, entry);
    }
    return entry;
  };

  const todayStart = startOfUtcDay(now);
  const weekEnd = new Date(todayStart.getTime() + 7 * 86_400_000);
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  );

  for (const inv of invoices) {
    const status = computeEffectiveStatus(inv, now);
    const balance = computeBalanceCents(inv);
    const entry = ensureCurrency(inv.currency);

    if (
      status !== "DRAFT" &&
      status !== "PAID" &&
      status !== "VOID" &&
      status !== "WRITTEN_OFF" &&
      balance > 0
    ) {
      entry.summary.openInvoicesCount += 1;
      entry.summary.totalOutstandingCents += balance;
      if (inv.clientId) entry.pendingClients.add(inv.clientId);

      const bucket = getAgingBucket(inv.dueDate, now);
      entry.summary.aging[bucket].count += 1;
      entry.summary.aging[bucket].amountCents += balance;

      if (status === "OVERDUE") {
        entry.summary.overdueInvoicesCount += 1;
        entry.summary.overdueCents += balance;
      }

      const dueMs = startOfUtcDay(inv.dueDate).getTime();
      if (dueMs >= todayStart.getTime() && dueMs <= weekEnd.getTime()) {
        entry.summary.dueThisWeekCents += balance;
      }
    }
  }

  for (const pay of payments) {
    const entry = ensureCurrency(pay.currency);
    const paidMs = pay.paidAt.getTime();
    if (paidMs >= monthStart.getTime() && paidMs <= now.getTime()) {
      entry.summary.collectedThisMonthCents += pay.amountCents;
    }
    if (paidMs >= rangeStart.getTime() && paidMs <= rangeEnd.getTime()) {
      entry.summary.collectedInRangeCents += pay.amountCents;
    }
  }

  return Array.from(byCurrency.values()).map((e) => ({
    ...e.summary,
    customersWithPendingCount: e.pendingClients.size,
  }));
}

export function computeDashboardMetrics(
  invoices: InvoiceLike[],
  baseCurrency: string,
  now: Date = new Date()
): DashboardMetrics {
  const aging: Record<AgingBucketKey, { count: number; amountCents: number }> = {
    CURRENT: { count: 0, amountCents: 0 },
    DAYS_1_30: { count: 0, amountCents: 0 },
    DAYS_31_60: { count: 0, amountCents: 0 },
    DAYS_61_90: { count: 0, amountCents: 0 },
    DAYS_90_PLUS: { count: 0, amountCents: 0 },
  };

  let totalOutstandingCents = 0;
  let overdueCents = 0;
  let collectedTotalCents = 0;
  let billedNonDraftCents = 0;
  let openInvoicesCount = 0;
  let overdueInvoicesCount = 0;
  let disputedInvoicesCount = 0;

  for (const inv of invoices) {
    const status = computeEffectiveStatus(inv, now);
    const paidBase = convertCents(inv.paidCents, inv.currency, baseCurrency);
    const totalBase = convertCents(inv.totalCents, inv.currency, baseCurrency);
    const balanceBase = Math.max(0, totalBase - paidBase);

    if (status !== "DRAFT" && status !== "VOID") {
      billedNonDraftCents += totalBase;
      collectedTotalCents += paidBase;
    }

    if (status === "DISPUTED") {
      disputedInvoicesCount += 1;
    }

    if (
      status !== "DRAFT" &&
      status !== "PAID" &&
      status !== "VOID" &&
      status !== "WRITTEN_OFF" &&
      balanceBase > 0
    ) {
      openInvoicesCount += 1;
      totalOutstandingCents += balanceBase;

      const bucket = getAgingBucket(inv.dueDate, now);
      aging[bucket].count += 1;
      aging[bucket].amountCents += balanceBase;

      if (status === "OVERDUE") {
        overdueInvoicesCount += 1;
        overdueCents += balanceBase;
      }
    }
  }

  const recoveryRatePercent =
    billedNonDraftCents > 0
      ? Math.round((collectedTotalCents / billedNonDraftCents) * 100)
      : 0;

  return {
    baseCurrency,
    totalOutstandingCents,
    overdueCents,
    collectedTotalCents,
    openInvoicesCount,
    overdueInvoicesCount,
    disputedInvoicesCount,
    recoveryRatePercent,
    aging,
  };
}
