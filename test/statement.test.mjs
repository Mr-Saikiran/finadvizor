import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDate, parseAmount, rowsFromPages, rowsFromText, toTransactions, prepare, findIssues, summarize, withStatement } from '../js/engines/statement.js';

test('dates and amounts in common statement formats', () => {
  assert.deepEqual(parseDate('2026-10-01 06:52 PM'), { date: '2026-10-01', time: '18:52' });
  assert.deepEqual(parseDate('05/10/2026'), { date: '2026-10-05', time: '' });
  assert.deepEqual(parseDate('10/25/2026', 'mdy'), { date: '2026-10-25', time: '' });
  assert.deepEqual(parseDate('3 Oct 2026 12:05 AM'), { date: '2026-10-03', time: '00:05' });
  assert.deepEqual(parseDate('Oct 3, 2026'), { date: '2026-10-03', time: '' });
  assert.equal(parseDate('PAGE 1'), null);
  assert.deepEqual(parseAmount('₹1,23,456.50'), { value: 123456.5, negative: false, marker: null });
  assert.deepEqual(parseAmount('(250.00)'), { value: 250, negative: true, marker: null });
  assert.equal(parseAmount('1,000.00 Cr').marker, 'cr');
});

// An expense-app style PDF page: the date sits above the row's other cells, AM/PM on a second line,
// and small right-aligned amounts run past the AMOUNT heading.
const item = (str, x, y, w = str.length * 5) => ({ str, x, y, w, h: 8 });
const header = ['DATE', 'PLACE', 'AMOUNT', 'DR/CR', 'ACCOUNT', 'EXPENSE', 'INCOME', 'CATEGORY', 'TAGS'].map((s, i) => item(s, [6, 78, 186, 240, 276, 353, 403, 454, 541][i], 354, [22, 27, 37, 27, 41, 38, 34, 45, 22][i]));
const row = (y, date, ampm, place, amount, drcr, account, exp, inc, cat, tags = '') => [
  item(date, 6, y + 5, 56), item(ampm, 6, y - 5, 10),
  item(place, 85, y), item(amount, 236 - amount.length * 4.4, y, amount.length * 4.4), item(drcr, 247, y, 9),
  item(account, 280, y), item(exp, 358, y, 11), item(inc, 401, y, 3), item(cat, 445, y), ...(tags ? [item(tags, 532, y)] : []),
];
const page = [
  item('FROM:', 436, 722), item('2026-10-01', 465, 722), item('TO:', 518, 722), item('2026-10-31', 534, 722),
  ...header,
  ...row(320, '2026-10-01 06:52', 'AM', 'KOTAK PL', '64,482', 'DR', 'ICICI 537', 'Yes', '-', 'EMI', '#Needs'),
  ...row(297, '2026-10-02 08:20', 'PM', 'SWIGGY', '819', 'DR', 'HDFC credit 0290', 'Yes', '-', 'FOOD & DRINKS', '#Wants'),
  ...row(274, '2026-10-03 09:02', 'PM', 'SNACKS', '30', 'DR', 'HDFC credit 0290', 'Yes', '-', 'FOOD & DRINKS'),
  ...row(251, '2026-10-30 02:07', 'PM', 'ACME CORP', '200,000', 'CR', 'ICICI 537', '-', 'Yes', 'SALARY'),
  ...row(228, '2026-10-30 02:07', 'PM', 'ACME CORP', '200,000', 'CR', 'ICICI 537', '-', 'Yes', 'SALARY'),
  ...row(205, '2026-10-31 07:27', 'PM', 'ONE MOBIKWIK', '10,000', 'DR', 'ICICI 537', 'Yes', '-', 'BILLS'),
  ...row(182, '2026-10-31 07:27', 'PM', 'CREDIT CARD BILL PAYMENT', '10,000', 'CR', 'HDFC credit 0290', '-', 'No', 'BILL PAYMENT'),
  ...row(159, '2026-10-31 09:00', 'PM', 'VIJAY SALES', '35,000', 'DR', 'HDFC credit 0290', 'Yes', '-', 'SHOPPING'),
  item('PAGE 1', 20, 11),
];

test('reads a PDF table with multi-line rows and finds the period', () => {
  const r = rowsFromPages([page]);
  assert.equal(r.layout, 'table');
  assert.deepEqual(r.period, { from: '2026-10-01', to: '2026-10-31' });
  const tx = toTransactions(r.rows, { order: r.order });
  assert.equal(tx.length, 8);
  assert.deepEqual([tx[0].date, tx[0].time, tx[0].desc, tx[0].amount, tx[0].dir, tx[0].account, tx[0].srcCategory, tx[0].tags], ['2026-10-01', '06:52', 'KOTAK PL', 64482, 'debit', 'ICICI 537', 'EMI', '#Needs']);
  assert.equal(tx[2].amount, 30, 'small right-aligned amount lands in the amount column');
  assert.equal(tx[3].dir, 'credit');
  assert.equal(tx[3].income, true);
});

test('flags duplicates, card bill payments and large one-offs, and leaves the right rows out', () => {
  const r = rowsFromPages([page]);
  const tx = prepare(toTransactions(r.rows, { order: r.order }));
  const issues = findIssues(tx);
  const kinds = (desc, n = 0) => (issues.get(tx.filter((t) => t.desc === desc)[n].id) || []).map((i) => i.kind);
  const use = (desc, n = 0) => tx.filter((t) => t.desc === desc)[n].use;
  assert.deepEqual(kinds('ACME CORP', 1), ['duplicate']);
  assert.equal(use('ACME CORP', 0), 'income');
  assert.equal(use('ACME CORP', 1), 'skip');
  assert.ok(kinds('ONE MOBIKWIK').includes('transfer'));
  assert.equal(use('ONE MOBIKWIK'), 'skip');
  assert.ok(kinds('VIJAY SALES').includes('large'));
  assert.equal(use('VIJAY SALES'), 'period');
  assert.equal(tx.find((t) => t.desc === 'SWIGGY').category, 'delivery');
  assert.equal(tx.find((t) => t.desc === 'KOTAK PL').category, 'debt');

  const s = summarize({ txns: tx, periods: [r.period] }, '2026-12-01');
  assert.equal(s.days, 31);
  assert.equal(s.months, 1);
  assert.equal(s.monthlyIncome, 200000);
  assert.equal(s.monthlySpend, 64482 + 819 + 30 + 35000);

  // Editing: count the large one-off as yearly.
  tx.find((t) => t.desc === 'VIJAY SALES').use = 'year';
  assert.equal(summarize({ txns: tx, periods: [r.period] }, '2026-12-01').monthlySpend, Math.round(64482 + 819 + 30 + 35000 / 12));
  const merged = withStatement({ income: 0, expenses: [{ name: 'Gym', amount: 1500, freq: 'monthly' }], statement: { txns: tx, periods: [r.period] } });
  assert.equal(merged.expenses[0].name, 'Gym');
  assert.ok(merged.expenses.some((e) => /Kotak PL/.test(e.name) && e.category === 'debt'));
});

test('reads bank CSVs with separate debit and credit columns', () => {
  const csv = 'Statement period: 01/09/2026 to 30/09/2026\nTxn Date,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.,Closing Balance\n'
    + '02/09/2026,"UPI-NETFLIX-123",,649.00,,10000.00\n05/09/2026,SALARY SEP,,,"85,000.00","95,000.00"\n05/09/2026,UPI-NETFLIX-123,,649.00,,94351.00\n';
  const r = rowsFromText(csv);
  assert.equal(r.layout, 'table');
  assert.deepEqual(r.period, { from: '2026-09-01', to: '2026-09-30' });
  const tx = prepare(toTransactions(r.rows, { order: r.order }));
  assert.deepEqual(tx.map((t) => [t.date, t.desc, t.amount, t.dir, t.use]), [
    ['2026-09-02', 'UPI-NETFLIX-123', 649, 'debit', 'period'],
    ['2026-09-05', 'SALARY SEP', 85000, 'credit', 'income'],
    ['2026-09-05', 'UPI-NETFLIX-123', 649, 'debit', 'period'],
  ]);
  assert.equal(tx[0].category, 'subscriptions');
});

test('single signed amount column: negative is money out', () => {
  const r = rowsFromText('Date;Description;Amount\n2026-09-01;Coffee shop;-4.50\n2026-09-02;Refund;12.00\n');
  const tx = toTransactions(r.rows, { order: r.order });
  assert.deepEqual(tx.map((t) => [t.dir, t.amount]), [['debit', 4.5], ['credit', 12]]);
});

test('lines without headings: date, description, amount, balance', () => {
  const r = rowsFromText('01-09-2026 UPI/ZOMATO/ORDER 450.00 12,300.50\n02-09-2026 ATM CASH 2,000.00 10,300.50\nopening balance 12,750.50');
  assert.equal(r.layout, 'lines');
  const tx = prepare(toTransactions(r.rows, { order: r.order }));
  assert.deepEqual(tx.map((t) => [t.desc, t.amount]), [['UPI/ZOMATO/ORDER', 450], ['ATM CASH', 2000]]);
  assert.ok(findIssues(tx).get(tx[0].id).some((i) => i.kind === 'guess'));
});

test('a statement shorter than a month is not scaled up', () => {
  const tx = prepare(toTransactions([{ date: '2026-12-01', desc: 'Loan EMI', amount: '10,000' }, { date: '2026-12-05', desc: 'Groceries', amount: '500' }]));
  const s = summarize({ txns: tx, periods: [{ from: '2026-12-01', to: '2026-12-31' }] }, '2026-12-07');
  assert.equal(s.days, 7);
  assert.equal(s.monthlySpend, 10500);
});
