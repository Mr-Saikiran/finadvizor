// Run with: npm test   (node --test, no dependencies)
import test from 'node:test';
import assert from 'node:assert/strict';
import { num } from '../js/format.js';
import * as debt from '../js/engines/debt.js';
import * as spending from '../js/engines/spending.js';
import * as income from '../js/engines/income.js';
import * as savings from '../js/engines/savings.js';
import * as salary from '../js/engines/salary.js';
import * as hustle from '../js/engines/sidehustle.js';
import { render } from '../js/markdown.js';
import { PROMPTS } from '../js/prompts.js';

test('num reads shorthand amounts', () => {
  assert.equal(num('12,500'), 12500);
  assert.equal(num('12k'), 12000);
  assert.equal(num('1.5L'), 150000);
  assert.equal(num('2cr'), 20000000);
  assert.equal(num('₹ 4,500'), 4500);
  assert.equal(num('abc'), 0);
});

test('debt: a single zero-interest debt pays off in balance / payment months', () => {
  const r = debt.simulate([{ id: 'a', name: 'A', balance: 1000, rate: 0, min: 100 }], 0);
  assert.equal(r.months, 10);
  assert.equal(r.totalInterest, 0);
});

test('debt: interest accrues monthly at APR / 12', () => {
  const r = debt.simulate([{ id: 'a', name: 'A', balance: 1200, rate: 12, min: 1212 }], 0);
  assert.equal(r.months, 1);
  assert.ok(Math.abs(r.totalInterest - 12) < 1e-9);
});

test('debt: avalanche never pays more interest than snowball', () => {
  const debts = [
    { name: 'Card', balance: 80000, rate: 36, min: 4000 },
    { name: 'Loan', balance: 300000, rate: 14, min: 9000 },
    { name: 'EMI', balance: 15000, rate: 16, min: 2500 },
  ];
  const r = debt.analyze({ debts, extra: 10000 });
  assert.ok(r.results.avalanche.totalInterest <= r.results.snowball.totalInterest + 1e-6);
  assert.equal(r.results.snowball.debts[0].name, 'EMI');
  assert.equal(r.results.avalanche.debts[0].name, 'Card');
  assert.ok(['snowball', 'avalanche', 'hybrid'].includes(r.pick));
});

test('debt: payments below the interest never finish', () => {
  const r = debt.analyze({ debts: [{ name: 'Card', balance: 100000, rate: 40, min: 1000 }], extra: 0 });
  assert.equal(r.underwater, true);
  assert.equal(r.results.avalanche.finished, false);
});

test('spending: categorises and parses pasted lists', () => {
  assert.equal(spending.categorize('Netflix'), 'subscriptions');
  assert.equal(spending.categorize('Mobile recharge'), 'energy');
  assert.equal(spending.categorize('Late fee'), 'fees');
  assert.equal(spending.categorize('Barber'), 'other');
  const items = spending.parseExpenses('Netflix 649\nCoffee 150 daily\nCar insurance, 18,000, yearly\nnothing here');
  assert.deepEqual(items.map((i) => [i.name, i.amount, i.freq]), [['Netflix', 649, 'monthly'], ['Coffee', 150, 'daily'], ['Car insurance', 18000, 'yearly']]);
});

test('spending: bank fees are fully saveable and leaks are ranked', () => {
  const r = spending.analyze({ income: 100000, household: 2, expenses: [{ name: 'Late fee', amount: 800 }, { name: 'Swiggy', amount: 6000 }, { name: 'Rent', amount: 30000 }] });
  const fees = r.leaks.find((l) => l.key === 'fees');
  assert.equal(fees.savings, 800);
  assert.ok(r.leaks.every((l, i, a) => i === 0 || a[i - 1].score >= l.score));
  assert.ok(!r.leaks.some((l) => l.key === 'housing'));
});

test('income: returns 7 streams of varied types, flags dependency', () => {
  const r = income.analyze({ sources: [{ name: 'Salary', monthly: 100000 }], capital: 200000, hours: 10, skills: 'python, teaching' });
  assert.equal(r.streams.length, 7);
  assert.equal(r.dependency, 'high');
  assert.ok(new Set(r.streams.map((s) => s.type)).size >= 6);
  assert.deepEqual(r.streams.map((s) => s.order), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(r.roadmap.length, 12);
});

test('savings: recommended rate is half the surplus in 5% steps, within 5–40%', () => {
  const r = savings.analyze({ income: 100000, fixed: 50000, variable: 10000, current: 0, goal: 'emergency' }, 'INR');
  assert.equal(r.recRate, 0.2);
  assert.equal(r.starter, 60000);
  assert.equal(r.emergencyTarget, 240000);
  const [s, m, a] = r.scenarios;
  assert.ok(s.at36 < m.at36 && m.at36 < a.at36);
});

test('savings: simulation without return or step-up is linear', () => {
  const r = savings.simulate({ start: 0, monthly: 1000, annualReturn: 0, starter: 3000, emergencyTarget: 6000, goalAmount: 0, stepUp: 0 });
  assert.equal(r.at12, 12000);
  assert.equal(r.starterAt, 3);
  assert.equal(r.emergencyAt, 6);
});

test('salary: anchor above target, floor between current and target', () => {
  const r = salary.analyze({ role: 'PM', company: 'SaaS', years: 6, current: 100000, target: 120000 }, String);
  assert.ok(r.anchor > r.target);
  assert.ok(r.floor > r.current && r.floor < r.target);
  assert.equal(r.scripts.length, 3);
  assert.equal(salary.niceNumber(128401), 129000);
});

test('side hustle: fills to 5 ideas and honours score overrides', () => {
  const base = { skills: 'python, teaching', hours: 6, budget: 1000, ideas: ['Python tutoring'] };
  const r = hustle.analyze(base, 50000);
  assert.equal(r.rows.length, 5);
  assert.equal(r.suggested.length, 4);
  const o = hustle.analyze({ ...base, overrides: { 'Python tutoring': { demand: 1, speed: 1, ease: 1, margin: 1 } } }, 50000);
  assert.ok(o.rows[0].total < r.rows[0].total);
});

test('markdown escapes HTML and renders tables', () => {
  const html = render('# Hi\n\n<img src=x onerror=alert(1)>\n\n| a | b |\n|---|--:|\n| 1 | 2 |');
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('<table>'));
  assert.ok(html.includes('text-align:right'));
});

test('prompts keep the carousel wording and placeholders when empty', () => {
  assert.match(PROMPTS.debt({ debts: [], extra: 0 }), /Act as a debt elimination specialist/);
  assert.match(PROMPTS.debt({ debts: [], extra: 0 }), /\[list with balance, interest rate, and minimum payment\]/);
  assert.match(PROMPTS.hustle({ ideas: [] }), /30-day action plan/);
  assert.match(PROMPTS.salary({}), /My position is: \[role\]/);
});
