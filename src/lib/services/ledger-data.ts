import type { AppDatabase } from "@/db";
import {
  accounts,
  categories,
  devices,
  investmentValuations,
  transactions,
} from "@/db/schema";
import type {
  LedgerAccount,
  LedgerCategory,
  LedgerDevice,
  LedgerTxn,
  LedgerValuation,
} from "@/lib/ledger";

export interface LoadedLedger {
  accounts: LedgerAccount[];
  categories: LedgerCategory[];
  txns: LedgerTxn[];
  devices: LedgerDevice[];
  valuations: LedgerValuation[];
}

export function loadLedger(db: AppDatabase): LoadedLedger {
  const accountRows = db.select().from(accounts).all();
  const categoryRows = db.select().from(categories).all();
  const txnRows = db.select().from(transactions).all();
  const deviceRows = db.select().from(devices).all();
  const valuationRows = db.select().from(investmentValuations).all();

  return {
    accounts: accountRows.map((a) => ({
      id: a.id,
      kind: a.kind,
      openingBalance: a.openingBalance,
      openingDate: a.openingDate,
      active: a.active,
    })),
    categories: categoryRows.map((c) => ({
      id: c.id,
      name: c.name,
      kind: c.kind,
      group: c.group,
      isFixed: c.isFixed,
      dueDay: c.dueDay,
      archived: c.archived,
    })),
    txns: txnRows.map((t) => ({
      id: t.id,
      occurredOn: t.occurredOn,
      type: t.type,
      amount: t.amount,
      accountId: t.accountId,
      toAccountId: t.toAccountId,
      categoryId: t.categoryId,
      parentId: t.parentId,
    })),
    devices: deviceRows.map((d) => ({
      estimatedValue: d.estimatedValue,
      status: d.status,
    })),
    valuations: valuationRows.map((v) => ({
      accountId: v.accountId,
      valuedOn: v.valuedOn,
      assetClass: v.assetClass,
      value: v.value,
    })),
  };
}
