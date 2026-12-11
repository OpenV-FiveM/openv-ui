// Preview only: a small ledger for the Control Plane's Money section, kept in memory.
import type { LedgerAccountKind, StatementLine, TransactionCategory } from '@openv/contracts';

interface MockAccount {
  id: number;
  owner: string;
  kind: LedgerAccountKind;
  currency: string;
  balance: number;
  overdraftLimit: number;
  frozen: boolean;
}

const HOUR = 3_600_000;
const accounts: MockAccount[] = [
  {
    id: 1,
    owner: 'system:mint',
    kind: 'system_mint',
    currency: 'USD',
    balance: 0,
    overdraftLimit: 0,
    frozen: false,
  },
  {
    id: 2,
    owner: 'system:sink',
    kind: 'system_sink',
    currency: 'USD',
    balance: 0,
    overdraftLimit: 0,
    frozen: false,
  },
  {
    id: 3,
    owner: 'government:state',
    kind: 'treasury',
    currency: 'USD',
    balance: 0,
    overdraftLimit: 0,
    frozen: false,
  },
  {
    id: 7,
    owner: 'society:police',
    kind: 'society',
    currency: 'USD',
    balance: 0,
    overdraftLimit: 0,
    frozen: false,
  },
  {
    id: 12,
    owner: 'character:4',
    kind: 'bank',
    currency: 'USD',
    balance: 0,
    overdraftLimit: 0,
    frozen: false,
  },
  {
    id: 13,
    owner: 'character:4',
    kind: 'cash',
    currency: 'USD',
    balance: 0,
    overdraftLimit: 0,
    frozen: false,
  },
  {
    id: 14,
    owner: 'character:9',
    kind: 'bank',
    currency: 'USD',
    balance: 0,
    overdraftLimit: 0,
    frozen: true,
  },
];

interface Tx {
  id: number;
  category: TransactionCategory;
  gross: number;
  tax: number;
  taxRuleId: string | null;
  memo: string | null;
  actor: string;
  reverses: number | null;
  at: number;
  legs: [number, number][];
}
const txs: Tx[] = [
  {
    id: 101,
    category: 'mint.admin',
    gross: 2_500_000,
    tax: 0,
    taxRuleId: null,
    memo: 'Starting police budget',
    actor: 'system:console',
    reverses: null,
    at: Date.now() - 50 * HOUR,
    legs: [
      [1, -2_500_000],
      [7, 2_500_000],
    ],
  },
  {
    id: 102,
    category: 'payroll.wage',
    gross: 400_000,
    tax: 20_000,
    taxRuleId: 'income',
    memo: null,
    actor: 'resource:openv-gov',
    reverses: null,
    at: Date.now() - 26 * HOUR,
    legs: [
      [7, -400_000],
      [12, 380_000],
      [3, 20_000],
    ],
  },
  {
    id: 103,
    category: 'payroll.wage',
    gross: 300_000,
    tax: 15_000,
    taxRuleId: 'income',
    memo: null,
    actor: 'resource:openv-gov',
    reverses: null,
    at: Date.now() - 2 * HOUR,
    legs: [
      [7, -300_000],
      [12, 285_000],
      [3, 15_000],
    ],
  },
  {
    id: 104,
    category: 'sink.admin',
    gross: 40_000,
    tax: 0,
    taxRuleId: null,
    memo: 'Refund duplicate payout',
    actor: 'account:11',
    reverses: null,
    at: Date.now() - HOUR,
    legs: [
      [12, -40_000],
      [2, 40_000],
    ],
  },
];
let entry = 1000;
const entries = txs.flatMap((t) =>
  t.legs.map(([account, delta]) => ({ id: ++entry, tx: t.id, account, delta })),
);
const accountOf = (id: number) => accounts.find((a) => a.id === id)!;
for (const e of entries) accountOf(e.account).balance += e.delta;

function statement(accountId: number): StatementLine[] {
  let balance = 0;
  const lines = entries
    .filter((e) => e.account === accountId)
    .map((e) => {
      balance += e.delta;
      const t = txs.find((x) => x.id === e.tx)!;
      return {
        entryId: e.id,
        transactionId: t.id,
        category: t.category,
        delta: e.delta,
        balanceAfter: balance,
        gross: t.gross,
        tax: t.tax,
        taxRuleId: t.taxRuleId,
        memo: t.memo,
        actor: t.actor,
        correlationId: `01KC0Q4M3V7X8Y9Z0A1B2C3${t.id}`,
        reverses: t.reverses,
        reversedBy: txs.find((x) => x.reverses === t.id)?.id ?? null,
        others: t.legs
          .filter(([a]) => a !== accountId)
          .map(([a, delta]) => ({ accountId: a, owner: accountOf(a).owner, kind: accountOf(a).kind, delta })),
        at: t.at,
      };
    });
  return lines.reverse();
}

function post(tx: Omit<Tx, 'id' | 'at'>) {
  const id = Math.max(...txs.map((t) => t.id)) + 1;
  txs.push({ ...tx, id, at: Date.now() });
  for (const [account, delta] of tx.legs) {
    entries.push({ id: ++entry, tx: id, account, delta });
    accountOf(account).balance += delta;
  }
  return id;
}

export function mockMoney(name: string, p: Record<string, unknown> | null): unknown {
  if (name === 'moneyAccounts') {
    const search = (p?.['search'] as string | null) ?? null;
    const list = [...accounts]
      .reverse()
      .filter(
        (a) =>
          search === null ||
          (/^\d+$/.test(search)
            ? a.id === Number(search)
            : search.includes(':')
              ? a.owner === search
              : a.kind === search),
      );
    return { ok: true, value: { accounts: list, more: false } };
  }
  if (name === 'moneyStatement') {
    const account = accounts.find((a) => a.id === Number(p?.['accountId']));
    if (!account) return { ok: false, reason: 'not_found' };
    return { ok: true, value: { account, lines: statement(account.id), more: false } };
  }
  if (name === 'moneyAdjust') {
    const account = accountOf(Number(p?.['accountId']));
    const amount = Number(p?.['amount']);
    const change =
      p?.['adjustment'] === 'set' ? amount - account.balance : p?.['adjustment'] === 'add' ? amount : -amount;
    if (change === 0) return { ok: false, reason: 'unchanged' };
    if (change < 0 && account.balance + change < 0) return { ok: false, reason: 'insufficient_funds' };
    const id = post({
      category: change > 0 ? 'mint.admin' : 'sink.admin',
      gross: Math.abs(change),
      tax: 0,
      taxRuleId: null,
      memo: String(p?.['reason']),
      actor: 'account:11',
      reverses: null,
      legs:
        change > 0
          ? [
              [1, -change],
              [account.id, change],
            ]
          : [
              [account.id, change],
              [2, -change],
            ],
    });
    return { ok: true, value: { transactionId: id, balance: account.balance } };
  }
  if (name === 'moneyUndo') {
    const t = txs.find((x) => x.id === Number(p?.['transactionId']));
    if (!t || t.category === 'reversal' || txs.some((x) => x.reverses === t.id))
      return { ok: false, reason: 'invalid_reversal' };
    const id = post({
      category: 'reversal',
      gross: t.gross,
      tax: t.tax,
      taxRuleId: t.taxRuleId,
      memo: String(p?.['reason']),
      actor: 'account:11',
      reverses: t.id,
      legs: t.legs.map(([a, d]) => [a, -d]),
    });
    return { ok: true, value: { transactionId: id, balance: 0 } };
  }
  return undefined;
}
