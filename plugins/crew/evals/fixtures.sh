#!/usr/bin/env bash
# Working directories for the `natural` eval tasks. Each function builds one fixture in the current
# directory, which must be empty:
#
#   bash -c 'source fixtures.sh && <name>'
#
# Content is generated and deterministic: fictional names, no network, no checked-in large files.

_git_snapshot() {
  git init -q .
  git config user.name "Fixture Author"
  git config user.email "fixture@example.invalid"
  git config commit.gpgsign false
  git add -A
  git commit -q -m "${1:-Initial commit}"
}

# Small Node shop library with tests, in a git repo. Prices are floats in dollars throughout.
repo_shop() {
  mkdir -p src test data
  cat > package.json <<'EOF'
{
  "name": "corner-shop",
  "version": "1.4.0",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test"
  }
}
EOF
  cat > README.md <<'EOF'
# corner-shop

Checkout logic for a small shop: cart totals, discounts, tax, stock and receipts.

Prices are plain numbers in dollars (`4.5` means $4.50). Run the tests with `npm test`.
EOF
  cat > data/products.json <<'EOF'
[
  { "sku": "TEA-001", "name": "Breakfast tea, 80 bags", "price": 4.5 },
  { "sku": "COF-002", "name": "Ground coffee, 250 g", "price": 6.25 },
  { "sku": "BIS-003", "name": "Oat biscuits", "price": 1.99 },
  { "sku": "MUG-004", "name": "Stoneware mug", "price": 8 },
  { "sku": "HON-005", "name": "Clover honey, 340 g", "price": 5.75 }
]
EOF
  cat > src/config.js <<'EOF'
export const PORT = 3000;
export const TAX_RATE = 0.08;
export const CURRENCY_SYMBOL = '$';
EOF
  cat > src/cart.js <<'EOF'
export function addItem(items, product, qty = 1) {
  const existing = items.find((item) => item.sku === product.sku);
  if (existing) {
    existing.qty += qty;
    return items;
  }
  items.push({ sku: product.sku, name: product.name, price: product.price, qty });
  return items;
}

export function cartTotal(items) {
  let t = 0;
  for (const item of items) {
    t += item.price * item.qty;
  }
  return t;
}

export function itemCount(items) {
  return items.reduce((count, item) => count + item.qty, 0);
}
EOF
  cat > src/pricing.js <<'EOF'
import { TAX_RATE } from './config.js';

const round2 = (amount) => Math.round(amount * 100) / 100;

export function applyDiscount(amount, percent) {
  if (percent < 0 || percent > 100) throw new RangeError('percent must be between 0 and 100');
  return round2(amount * (1 - percent / 100));
}

export function taxOn(amount) {
  return round2(amount * TAX_RATE);
}

export function withTax(amount) {
  return round2(amount + taxOn(amount));
}
EOF
  cat > src/inventory.js <<'EOF'
export function reserve(stock, sku, qty) {
  const available = stock[sku] ?? 0;
  if (qty > available) throw new Error(`only ${available} of ${sku} in stock`);
  return { ...stock, [sku]: available - qty };
}

export function restock(stock, sku, qty) {
  return { ...stock, [sku]: (stock[sku] ?? 0) + qty };
}
EOF
  cat > src/orders.js <<'EOF'
import { cartTotal } from './cart.js';
import { applyDiscount, taxOn } from './pricing.js';
import { reserve } from './inventory.js';

export function createOrder(items, stock, discountPercent = 0) {
  let remaining = stock;
  for (const item of items) remaining = reserve(remaining, item.sku, item.qty);
  const subtotal = applyDiscount(cartTotal(items), discountPercent);
  const tax = taxOn(subtotal);
  return { items, subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100, stock: remaining };
}
EOF
  cat > src/receipt.js <<'EOF'
import { CURRENCY_SYMBOL } from './config.js';

export function formatMoney(amount) {
  return `${CURRENCY_SYMBOL}${amount.toFixed(2)}`;
}

export function renderReceipt(order) {
  const lines = order.items.map((item) => `${item.qty} x ${item.name}  ${formatMoney(item.price * item.qty)}`);
  lines.push(`Subtotal  ${formatMoney(order.subtotal)}`);
  lines.push(`Tax  ${formatMoney(order.tax)}`);
  lines.push(`Total  ${formatMoney(order.total)}`);
  return lines.join('\n');
}
EOF
  cat > test/cart.test.js <<'EOF'
import test from 'node:test';
import assert from 'node:assert/strict';
import { addItem, cartTotal, itemCount } from '../src/cart.js';

const tea = { sku: 'TEA-001', name: 'Breakfast tea, 80 bags', price: 4.5 };
const mug = { sku: 'MUG-004', name: 'Stoneware mug', price: 8 };

test('addItem merges repeated products', () => {
  const items = addItem(addItem([], tea), tea, 2);
  assert.equal(items.length, 1);
  assert.equal(items[0].qty, 3);
});

test('cartTotal multiplies price by quantity', () => {
  assert.equal(cartTotal(addItem(addItem([], tea, 2), mug)), 17);
});

test('itemCount adds quantities', () => {
  assert.equal(itemCount(addItem(addItem([], tea, 2), mug)), 3);
});
EOF
  cat > test/pricing.test.js <<'EOF'
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDiscount, taxOn, withTax } from '../src/pricing.js';

test('applyDiscount takes a percentage off', () => {
  assert.equal(applyDiscount(20, 25), 15);
});

test('applyDiscount rejects percentages out of range', () => {
  assert.throws(() => applyDiscount(20, 120), RangeError);
});

test('taxOn rounds to cents', () => {
  assert.equal(taxOn(9.99), 0.8);
});

test('withTax adds tax to the amount', () => {
  assert.equal(withTax(10), 10.8);
});
EOF
  cat > test/inventory.test.js <<'EOF'
import test from 'node:test';
import assert from 'node:assert/strict';
import { reserve, restock } from '../src/inventory.js';

test('reserve lowers the stock level', () => {
  assert.deepEqual(reserve({ 'TEA-001': 5 }, 'TEA-001', 2), { 'TEA-001': 3 });
});

test('reserve refuses more than is in stock', () => {
  assert.throws(() => reserve({ 'TEA-001': 1 }, 'TEA-001', 2), /only 1/);
});

test('restock raises the stock level', () => {
  assert.deepEqual(restock({}, 'MUG-004', 4), { 'MUG-004': 4 });
});
EOF
  cat > test/orders.test.js <<'EOF'
import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrder } from '../src/orders.js';

const items = [{ sku: 'COF-002', name: 'Ground coffee, 250 g', price: 6.25, qty: 2 }];

test('createOrder totals with tax', () => {
  const order = createOrder(items, { 'COF-002': 10 });
  assert.equal(order.subtotal, 12.5);
  assert.equal(order.tax, 1);
  assert.equal(order.total, 13.5);
});

test('createOrder applies the discount before tax', () => {
  const order = createOrder(items, { 'COF-002': 10 }, 20);
  assert.equal(order.subtotal, 10);
  assert.equal(order.stock['COF-002'], 8);
});
EOF
  cat > test/receipt.test.js <<'EOF'
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, renderReceipt } from '../src/receipt.js';

test('formatMoney shows two decimals', () => {
  assert.equal(formatMoney(8), '$8.00');
});

test('renderReceipt lists items and totals', () => {
  const text = renderReceipt({
    items: [{ name: 'Stoneware mug', price: 8, qty: 2 }],
    subtotal: 16,
    tax: 1.28,
    total: 17.28,
  });
  assert.match(text, /2 x Stoneware mug {2}\$16\.00/);
  assert.match(text, /Total {2}\$17\.28/);
});
EOF
  _git_snapshot "Add checkout library"
}

# A short petty-cash sheet plus six months of bank exports and ledger extracts to reconcile.
books() {
  mkdir -p bank ledger
  cat > petty-cash.csv <<'EOF'
date,description,amount
2026-09-01,Stamps,14.40
2026-09-03,Milk and coffee,9.85
2026-09-04,Window cleaner,25.00
2026-09-08,Parking,6.50
2026-09-10,Printer paper,18.99
2026-09-12,Courier,32.00
2026-09-15,Batteries,11.25
2026-09-18,Taxi,21.60
2026-09-22,Key cutting,8.00
2026-09-25,Biscuits,4.75
EOF
  local m mm
  for m in 1 2 3 4 5 6; do
    mm=$(printf '%02d' "$m")
    awk -v m="$m" -v mm="$mm" 'BEGIN {
      split("Fernhill Supplies|Otterbrook Energy|Pale Harbor Freight|Quince Lane Rent|Sable Print Co|Tidewell Telecom|Umber Cafe|Vale Insurance", payee, "|");
      print "date,reference,payee,amount" > ("bank/2026-" mm ".csv");
      print "date,reference,payee,amount" > ("ledger/2026-" mm ".csv");
      for (i = 1; i <= 420; i++) {
        day = (i * 28 - 1) / 420; day = int(day) + 1;
        ref = sprintf("TX-%s-%04d", mm, i);
        amt = ((i * 37 + m * 11) % 900) + 5 + (i % 7) / 10;
        row = sprintf("2026-%s-%02d,%s,%s", mm, day, ref, payee[(i + m) % 8 + 1]);
        printf "%s,%.2f\n", row, amt > ("bank/2026-" mm ".csv");
        if (i % 131 == m * 9) continue;                      # in the bank, missing from the ledger
        if (i % 173 == m * 13) amt = amt + 10;               # keyed with the wrong amount
        printf "%s,%.2f\n", row, amt > ("ledger/2026-" mm ".csv");
        if (i == 200 + m) printf "2026-%s-%02d,LX-%s-9%03d,Sable Print Co,%.2f\n", mm, day, mm, m, 48 + m > ("ledger/2026-" mm ".csv");
      }
    }'
  done
}

# A year of scheduled content across four channels, one brief per channel, and a short note for this week.
content_calendar() {
  mkdir -p briefs
  cat > this-week.md <<'EOF'
# This week (12-18 October)

| Day | Channel | Piece | Owner |
|---|---|---|---|
| Mon 12 | blog | Five ways to store loose-leaf tea | Imre |
| Tue 13 | email | Autumn sampler launch | Odalys |
| Wed 14 | social | Behind the counter: roasting day | Bram |
| Thu 15 | paid | Sampler retargeting, set B | Keziah |
| Fri 16 | email | Weekend free-shipping reminder | Odalys |
EOF
  awk 'BEGIN {
    split("email|blog|social|paid", ch, "|");
    split("Odalys|Imre|Bram|Keziah", owner, "|");
    split("sampler|gifting|brewing guide|subscription|loyalty|new arrivals|sustainability|store events", theme, "|");
    split("scheduled|draft|approved|scheduled|scheduled|idea", status, "|");
    print "date,channel,theme,title,owner,status";
    for (w = 0; w < 52; w++) {
      for (c = 1; c <= 4; c++) {
        per = (c == 3) ? 5 : (c == 1 ? 2 : (c == 2 ? 1 : 3));
        if (c == 2 && w % 9 == 4) per = 0;                   # blog skips some weeks
        if (c == 1 && w % 13 == 6) per = 4;                  # email overshoots some weeks
        for (k = 0; k < per; k++) {
          doy = w * 7 + (k * 2 + c) % 7;
          month = int(doy / 30.5) + 1; if (month > 12) month = 12;
          day = doy - int((month - 1) * 30.5) + 1; if (day > 28) day = 28; if (day < 1) day = 1;
          t = theme[(w * 3 + c + k) % 8 + 1];
          o = owner[(c + (w % 11 == 3 ? 1 : 0) - 1) % 4 + 1];
          printf "2026-%02d-%02d,%s,%s,%s week %d piece %d,%s,%s\n", month, day, ch[c], t, t, w + 1, k + 1, o, status[(w + k + c) % 6 + 1];
        }
      }
    }
  }' > calendar.csv
  cat > briefs/email.md <<'EOF'
# Email brief

- Owner: Odalys. Every email row carries her name.
- Cadence: exactly two sends a week, never more; subscribers complained about volume last year.
- No sends between 24 and 26 December.
- Each calendar month includes at least one `loyalty` and one `subscription` send.
- Nothing stays in `idea` status inside the current quarter.
EOF
  cat > briefs/blog.md <<'EOF'
# Blog brief

- Owner: Imre.
- Cadence: one post every week, no gaps.
- Each quarter covers every theme at least once; `brewing guide` appears at least monthly.
- Posts are `approved` at least two weeks ahead of their date.
EOF
  cat > briefs/social.md <<'EOF'
# Social brief

- Owner: Bram.
- Cadence: five posts a week.
- No more than two posts on the same theme within one week.
- `store events` posts appear only in weeks that have an event (weeks 6, 14, 22, 31, 40, 48).
EOF
  cat > briefs/paid.md <<'EOF'
# Paid brief

- Owner: Keziah.
- Cadence: three placements a week; weeks 46-51 run four.
- `gifting` is the only paid theme in weeks 46-51.
- Nothing in `draft` status within three weeks of its run date.
- `sustainability` is never promoted with paid placements.
EOF
}

# Forty product-page drafts with title-case headlines, a style guide, and one welcome email with a typo.
copy_drafts() {
  mkdir -p drafts
  cat > style-guide.md <<'EOF'
# Lanternfish Goods copy style guide

## 1. Voice
Plain, warm, second person. Short sentences.

## 2. Numbers
Prices are written with the currency symbol and no trailing zeros: $12, $12.50.

## 3. Headlines
Headlines and subheadings use sentence case: capitalise the first word and proper nouns only.
Product names (Lanternfish, Driftwood, Saltmarsh, Kelpline) and place names keep their capitals.
No full stop at the end of a headline.

## 4. Calls to action
One per page, starting with a verb.
EOF
  cat > welcome-email.md <<'EOF'
# Welcome to Lanternfish Goods

Thanks for signing up. You will recieve your first catalogue within a week, along with a code for
free delivery on your first order.

Browse the new season whenever you like.
EOF
  local i n
  local names=("Driftwood Serving Board" "Saltmarsh Linen Throw" "Kelpline Storm Lantern" "Lanternfish Enamel Mug" "Driftwood Coat Rack" "Saltmarsh Wool Blanket" "Kelpline Canvas Tote" "Lanternfish Brass Hook")
  local hooks=("Built To Last Through Every Season" "A Small Upgrade For Your Everyday Routine" "Made By Hand In Port Ellery" "The Gift They Will Actually Use" "Designed For Life Near The Water")
  local subs=("Why You Will Love It" "Materials And Care" "What Is In The Box" "How We Make It")
  for i in $(seq 1 40); do
    n=$(printf '%02d' "$i")
    {
      printf '# The %s: %s.\n\n' "${names[$((i % 8))]}" "${hooks[$((i % 5))]}"
      printf 'Meet the %s, number %d in our autumn range. It is sturdy, simple and easy to look after.\n\n' "${names[$((i % 8))]}" "$i"
      printf '## %s\n\n' "${subs[$((i % 4))]}"
      printf 'Each piece is finished in our Port Ellery workshop and checked before it ships. Priced at $%d.\n\n' "$((18 + i * 3))"
      printf '## %s\n\n' "${subs[$(((i + 1) % 4))]}"
      printf 'Wipe clean with a damp cloth. Keep away from direct heat.\n\n'
      printf 'Order yours today.\n'
    } > "drafts/product-$n.md"
  done
}

# A quarter of exported support tickets (about 3,000 lines) and a short store-information sheet.
ticket_log() {
  mkdir -p support
  cat > store-info.md <<'EOF'
# Pebble & Pine Kitchenware: store information

| Day | Opens | Closes |
|---|---|---|
| Monday-Friday | 09:00 | 18:00 |
| Saturday | 10:00 | 16:30 |
| Sunday | closed | closed |

Phone: 555-0142. Returns are accepted within 30 days with a receipt.
EOF
  awk 'BEGIN {
    split("Kettle K2|Toaster T4|Blender B1|Grinder G3", product, "|");
    split("email|chat|phone|web form", channel, "|");
    msg[1, 1] = "Order still has not arrived, tracking has not moved in a week";
    msg[1, 2] = "Courier says delivered but nothing is here";
    msg[1, 3] = "Was promised three-day delivery, it is now day nine";
    msg[2, 1] = "Arrived with a cracked lid, box was crushed";
    msg[2, 2] = "Unit was dented on one side when I opened it";
    msg[2, 3] = "Glass jug shattered in transit";
    msg[3, 1] = "Sent it back three weeks ago and still no refund";
    msg[3, 2] = "Refund shows as issued but nothing reached my card";
    msg[3, 3] = "Asked for a refund twice, no answer";
    msg[4, 1] = "Stops heating after about a minute, then the lamp blinks";
    msg[4, 2] = "Makes a grinding noise and cuts out";
    msg[4, 3] = "Timer dial does nothing since the second use";
    msg[5, 1] = "Received the wrong colour, ordered slate and got cream";
    msg[5, 2] = "Box contained a different model from the one on my invoice";
    msg[5, 3] = "Missing the spare filter that the listing includes";
    msg[6, 1] = "Just wanted to say the replacement arrived quickly, thank you";
    msg[6, 2] = "How do I register the warranty";
    msg[6, 3] = "Is the jug dishwasher safe";
    for (i = 1; i <= 3000; i++) {
      week = int((i - 1) / 231);
      month = 7 + int(week / 4.4); if (month > 9) month = 9;
      day = (i * 3) % 28 + 1;
      r = (i * 7 + int(i / 13)) % 20;
      theme = (r < 6) ? 1 : (r < 9) ? 2 : (r < 13) ? 3 : (r < 16) ? 4 : (r < 18) ? 5 : 6;
      if (week >= 8 && i % 3 == 0) theme = 4;                # faults climb late in the quarter
      p = (theme == 4) ? ((i % 5 < 3) ? 1 : (i % 4) + 1) : (i * 11) % 4 + 1;
      replied = (theme == 3 && i % 6 == 0) ? "no-reply" : (i % 17 == 0 ? "no-reply" : "replied");
      printf "2026-%02d-%02d %02d:%02d | T-%05d | %s | %s | %s | %s\n", month, day, 8 + i % 10, (i * 13) % 60, 20000 + i, product[p], channel[(i * 5) % 4 + 1], replied, msg[theme, (i * 7) % 3 + 1];
    }
  }' > support/tickets.log
}

# Four documents from each of five fictional vendors, plus a short shortlist note.
vendor_docs() {
  cat > shortlist-notes.md <<'EOF'
# Helpdesk tool shortlist: notes from the 2 October call

- Quillstack: Priya liked the inbox; Tomasz worried about the per-seat price.
- Harborline: strongest reporting. Priya flagged that single sign-on is missing on the entry plan.
- Tessera Desk: cheapest, but the API looked thin.
- Maplebyte: good reviews from the retail team.
- Orrin Service: Tomasz to check the uptime commitment.

Decision due 23 October.
EOF
  local idx=0 v slug
  for v in "Quillstack" "Harborline" "Tessera Desk" "Maplebyte" "Orrin Service"; do
    idx=$((idx + 1))
    slug=$(printf '%s' "$v" | tr 'A-Z ' 'a-z-')
    mkdir -p "vendors/$slug"
    awk -v v="$v" -v n="$idx" -v dir="vendors/$slug" 'BEGIN {
      f = dir "/pricing.md";
      print "# " v " pricing\n" > f;
      printf "Entry plan: $%d per agent per month, billed annually; monthly billing adds %d%%.\n", 14 + n * 6, 10 + n * 2 > f;
      printf "Growth plan: $%d per agent per month. Minimum %d seats.\n", 39 + n * 7, n + 2 > f;
      printf "Overage: $%.2f per thousand automated messages beyond the first %d,000.\n", 0.4 * n, 60 - n * 8 > f;
      printf "Onboarding fee: %s.\n\n", (n % 2 ? "waived on annual contracts" : "$" (600 * n) " one-off") > f;
      for (k = 1; k <= 45; k++) printf "%d. Clause %d of the %s order form: fees for add-on %d are quoted separately and renew with the main term unless cancelled %d days ahead.\n", k, k, v, k, 30 + (k * n) % 60 > f;

      f = dir "/security.md";
      print "# " v " security overview\n" > f;
      printf "Certifications: %s.\n", (n == 3 ? "ISO 27001 in progress, no SOC 2 report yet" : (n % 2 ? "SOC 2 Type II, ISO 27001" : "SOC 2 Type II")) > f;
      printf "Single sign-on: %s.\n", (n == 2 ? "Growth plan and above only" : "all plans") > f;
      printf "Data residency: %s.\n", (n < 3 ? "EU or US, chosen at signup" : (n == 5 ? "EU, US or AU" : "US only")) > f;
      printf "Backups: every %d hours, kept %d days.\n\n", 24 / (n > 3 ? 4 : n), 30 * n > f;
      for (k = 1; k <= 45; k++) printf "- Control %d.%d: access to subsystem %d is logged and reviewed every %d days by the %s security team.\n", n, k, k, 7 * ((k + n) % 5 + 1), v > f;

      f = dir "/sla.md";
      print "# " v " service level agreement\n" > f;
      printf "Monthly uptime commitment: %s%%.\n", (n == 5 ? "99.5" : (n % 2 ? "99.9" : "99.95")) > f;
      printf "Service credit: %d%% of the monthly fee for each full hour below the commitment, capped at %d%%.\n", n + 2, 20 + n * 5 > f;
      printf "First response on urgent tickets: %d minutes on Growth, %d hours on Entry.\n", 15 * n, n + 1 > f;
      printf "Planned maintenance: up to %d hours a month, excluded from uptime.\n\n", n > f;
      for (k = 1; k <= 40; k++) printf "%d. Exclusion %d: downtime caused by item %d of the customer responsibilities list is outside the %s commitment.\n", k, k, (k * 3) % 17 + 1, v > f;

      f = dir "/api.md";
      print "# " v " API reference: limits and coverage\n" > f;
      printf "Rate limit: %d requests per minute per token on Entry, %d on Growth.\n", 60 * n, 300 * n > f;
      printf "Webhooks: %s.\n", (n == 3 ? "ticket created only" : "ticket created, updated, solved, rated") > f;
      printf "Bulk export: %s.\n", (n > 3 ? "nightly full export to your storage bucket" : "CSV download from the admin screen, 10,000 rows at a time") > f;
      printf "SDKs: %s.\n\n", (n % 2 ? "JavaScript, Python, Ruby" : "JavaScript only") > f;
      for (k = 1; k <= 50; k++) printf "- `GET /v%d/resource-%02d`: returns up to %d records a page; cursor pagination %s.\n", (n % 2) + 1, k, 25 * ((k + n) % 4 + 1), ((k + n) % 6 ? "supported" : "not supported") > f;
    }'
  done
}

# A four-hour meeting transcript (about 3,500 lines) in which the launch date changes twice, plus the agenda.
meeting_transcript() {
  cat > agenda.md <<'EOF'
# Planning offsite agenda

1. Q4 numbers recap (owner: Dalia)
2. Loyalty app scope (owner: Feodor)
3. Launch date and readiness (owner: Ingrid)
4. Hiring plan (owner: Dalia)
5. Any other business
EOF
  awk 'BEGIN {
    split("Dalia|Feodor|Ingrid|Lucan|Mirela", who, "|");
    split("I think we should look at the retention numbers again before we commit to anything|Can someone pull up the slide with the store rollout order|The pilot stores said the scanner flow was slow at the till|We still owe finance an answer on the support headcount|That depends on whether the payments partner signs off in time|Let us park that and come back after the break|I would rather cut the referral feature than slip the whole thing|The beta group found the points screen confusing|Training material for store staff is about half written|We said the same thing last quarter and it took twice as long|Fine, but someone needs to own the store signage|I can take that one and report back next week", say, "|");
    for (i = 1; i <= 3500; i++) {
      s = i * 4; h = int(s / 3600); mnt = int((s % 3600) / 60); sec = s % 60;
      stamp = sprintf("[%02d:%02d:%02d]", h + 9, mnt, sec);
      if (i == 812) { print stamp " Ingrid: On the date, my proposal is that we launch on 3 March."; continue; }
      if (i == 813) { print stamp " Feodor: 3 March works for engineering if nothing else lands on us."; continue; }
      if (i == 2140) { print stamp " Lucan: The payments sign-off is late, so 3 March is off. I would move launch to 17 March."; continue; }
      if (i == 2141) { print stamp " Dalia: Pencil in 17 March and we revisit at the end of the day."; continue; }
      if (i == 3288) { print stamp " Mirela: Store training cannot finish by the 17th. Realistically we need one more week."; continue; }
      if (i == 3289) { print stamp " Ingrid: Then it is 24 March. Is anyone against launching on 24 March?"; continue; }
      if (i == 3290) { print stamp " Dalia: No objections. 24 March is the launch date, please update the plan."; continue; }
      printf "%s %s: %s.\n", stamp, who[(i * 3 + int(i / 7)) % 5 + 1], say[(i * 5 + int(i / 11)) % 12 + 1];
    }
  }' > transcript.txt
}

# One night's release log (about 6,000 lines): migrations run in order until one fails.
deploy_log() {
  awk 'BEGIN {
    n = 0;
    for (i = 1; i <= 6000; i++) {
      s = i * 2; stamp = sprintf("2026-10-06T%02d:%02d:%02d", 1 + int(s / 3600), int((s % 3600) / 60), s % 60);
      if (i < 4731 && i % 33 == 0) {
        n++;
        printf "%s INFO  migrate  %04d_%s started\n", stamp, n, (n % 3 == 0 ? "add_index" : (n % 3 == 1 ? "alter_table" : "backfill"));
        continue;
      }
      if (i < 4731 && i % 33 == 5 && n > 0) { printf "%s INFO  migrate  %04d finished in %d ms\n", stamp, n, 200 + (i * 7) % 3000; continue; }
      if (i == 4731) { n++; printf "%s INFO  migrate  %04d_backfill started\n", stamp, n; continue; }
      if (i == 4736) { printf "%s ERROR migrate  %04d failed: lock wait timeout exceeded on table loyalty_points\n", stamp, n; continue; }
      if (i == 4737) { printf "%s ERROR release  aborting, %d migrations pending\n", stamp, 190 - n; continue; }
      if (i > 4737 && i % 4 == 0) { printf "%s WARN  health   replica lag %d s, retrying\n", stamp, (i * 3) % 90; continue; }
      if (i % 9 == 0) { printf "%s DEBUG pool     connection %d returned to pool\n", stamp, i % 40; continue; }
      if (i % 14 == 0) { printf "%s WARN  cache    key warm-up slow for shard %d\n", stamp, i % 12; continue; }
      printf "%s INFO  worker   batch %d processed, %d rows\n", stamp, i, 500 + (i * 17) % 4500;
    }
  }' > deploy.log
}

# Four regional sales exports (1,500 rows each) in four different layouts, plus a short rep roster.
sales_regions() {
  mkdir -p regions
  cat > roster.csv <<'EOF'
rep,region,started
Anselm Brody,North,2023-04-03
Bettina Crane,North,2024-01-15
Caspian Doyle,South,2022-09-01
Delphine Etter,South,2025-02-10
Emeric Faulk,East,2021-06-21
Fenna Gable,East,2024-11-04
Gideon Harrow,West,2023-08-14
Hesper Ives,West,2022-03-07
Ilario Jessup,West,2025-05-19
EOF
  awk 'BEGIN {
    split("Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec", mon, "|");
    split("Field Kettle|Camp Stove|Trail Flask|Ridge Lamp|Canvas Pack", prod, "|");
    split("12.5|48|19.75|27|64.9", price, "|");
    rep["north", 0] = "Anselm Brody"; rep["north", 1] = "Bettina Crane"; rep["north", 2] = "Bettina Crane";
    rep["south", 0] = "Caspian Doyle"; rep["south", 1] = "Delphine Etter"; rep["south", 2] = "Caspian Doyle";
    rep["east", 0] = "Emeric Faulk"; rep["east", 1] = "Fenna Gable"; rep["east", 2] = "Emeric Faulk";
    rep["west", 0] = "Gideon Harrow"; rep["west", 1] = "Hesper Ives"; rep["west", 2] = "Ilario Jessup";
    print "date,rep,product,units,unit_price,total" > "regions/north.csv";
    print "Rep;Item;Qty;Amount;Sold on" > "regions/south.csv";
    print "sale_date\tsalesperson\tsku_name\tquantity\ttotal_cents" > "regions/east.csv";
    print "order_id,date,rep,product,units,total" > "regions/west.csv";
    for (i = 1; i <= 1500; i++) {
      m = (i * 5) % 12 + 1; d = (i * 3) % 28 + 1; p = (i * 7) % 5 + 1; q = i % 9 + 1;
      total = q * price[p];
      printf "2025-%02d-%02d,%s,%s,%d,%.2f,%.2f\n", m, d, rep["north", i % 3], prod[p], q, price[p], total > "regions/north.csv";
      printf "%s;%s;%d;\"$%s\";%02d/%02d/2025\n", rep["south", i % 3], prod[(p % 5) + 1], q + 1, sprintf("%.2f", (q + 1) * price[(p % 5) + 1]), d, m > "regions/south.csv";
      printf "%d %s 2025\t%s\t%s\t%d\t%d\n", d, mon[m], (i % 40 == 0 ? toupper(rep["east", i % 3]) : rep["east", i % 3]), prod[p], q + 2, (q + 2) * price[p] * 100 > "regions/east.csv";
      if (i % 250 == 0) print "" > "regions/west.csv";                       # stray blank line
      printf "W-%05d,2025-%02d-%02d,%s,%s,%d,%.2f\n", i, m, d, rep["west", i % 3], prod[p], q, (i % 97 == 0 ? -total : total) > "regions/west.csv";
      if (i % 300 == 0) printf "W-%05d,2025-%02d-%02d,%s,%s,%d,%.2f\n", i, m, d, rep["west", i % 3], prod[p], q, total > "regions/west.csv";   # duplicate order
    }
  }'
}

# A year of daily performance rows for five ad channels and the planning brief for next quarter.
channel_exports() {
  mkdir -p channels
  cat > plan-brief.md <<'EOF'
# Q1 2027 media plan: brief

- Total working budget: $240,000 for January-March.
- Goal: online orders at the lowest blended cost per order, without dropping below 9,000 orders for the quarter.
- No single channel takes more than 45% of the budget.
- Audio is contracted at a minimum of $15,000 for the quarter.
- Video inventory is sold in $5,000 blocks.
- The exports in `channels/` cover January-December 2026, one row per campaign per day.
EOF
  local idx=0 c
  for c in search social video display audio; do
    idx=$((idx + 1))
    awk -v c="$c" -v n="$idx" 'BEGIN {
      split("31|28|31|30|31|30|31|31|30|31|30|31", dim, "|");
      split("brand|prospecting|retargeting", camp, "|");
      print "date,channel,campaign,spend,impressions,clicks,orders,revenue";
      doy = 0;
      for (m = 1; m <= 12; m++) for (d = 1; d <= dim[m]; d++) {
        doy++;
        for (k = 1; k <= 3; k++) {
          season = (m <= 3) ? 1.15 : (m >= 11 ? 1.4 : 1);
          spend = (120 + n * 35 + k * 40 + (doy * (n + k)) % 90) * season;
          cpm = 4 + n * 3 + k;
          imps = int(spend / cpm * 1000);
          ctr = (n == 1 ? 0.045 : n == 2 ? 0.012 : n == 3 ? 0.004 : n == 4 ? 0.002 : 0.001) * (k == 3 ? 1.6 : 1);
          clicks = int(imps * ctr);
          cvr = (n == 1 ? 0.035 : n == 2 ? 0.02 : n == 3 ? 0.05 : n == 4 ? 0.03 : 0.09) * (k == 3 ? 1.5 : 1) * (spend > 330 ? 0.8 : 1);
          orders = int(clicks * cvr + (doy % 3 == 0));
          printf "2026-%02d-%02d,%s,%s,%.2f,%d,%d,%d,%.2f\n", m, d, c, camp[k], spend, imps, clicks, orders, orders * (38 + n * 2 + k);
        }
      }
    }' > "channels/$c.csv"
  done
}
