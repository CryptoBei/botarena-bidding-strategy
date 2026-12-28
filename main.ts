// Deterministic BotArena sealed-bid bidding strategy.
//
// How it chooses a bid (each moment answered from its own line alone:
// order, size, ceiling, capacity left, seat):
//   * Cost is 3 points per capacity unit, so an order's surplus is
//     ceiling - 3*size. Pass when there is no surplus or the order is
//     larger than the capacity left: no valid bid exists there.
//   * Capacity (24) is scarce against 30 orders (expected total size
//     about 90), so only high margin-per-unit orders are worth
//     capacity: pass when the surplus per unit is below a reserve
//     threshold (base 3.5) that falls as the remaining orders shrink
//     relative to capacity left (use it or lose it near the end; on
//     the last order any surplus is bid on). A seeded duel simulation
//     against cost+1 / ceiling / midpoint / size>=3 / shade-60 bots
//     favoured this pickier threshold over a 3.0 base on every
//     opponent: capacity, not win count, is the binding constraint.
//   * The bid keeps a shaded fraction of the surplus above cost,
//     around half: slightly larger early (protect margin, capacity
//     is precious) and on thin orders, slightly smaller late and on
//     fat orders (win them). The same simulation favoured keeping
//     about half the surplus over shading down toward 0.45 late.
//     Seat 2 shaves one extra point, since seat 1 is assumed to hold
//     tie priority. The bid is clamped into (3*size, ceiling].
// No randomness, no clock: the same input always yields the same bytes.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const COST = 3;

function decide(order, size, ceiling, capacity, seat) {
  const surplus = ceiling - COST * size;
  if (surplus <= 0 || size > capacity) return 'pass';
  const remaining = Math.max(1, 31 - order); // orders left, this one included
  const perUnit = surplus / size;
  // Reserve threshold on surplus per unit: high while many orders remain
  // per unit of capacity, easing to zero as capacity outlasts the orders.
  const threshold = Math.max(0, 3.5 - 0.9 * (capacity / remaining));
  if (remaining > 1 && perUnit < threshold) return 'pass';
  let frac = 0.5 + 0.15 * Math.min(1, (remaining - 1) / 29);
  frac -= 0.1 * Math.min(1, perUnit / 6);
  frac = Math.min(0.75, Math.max(0.25, frac));
  // Round the kept margin up: in the same simulation ceil beat round
  // and floor on both seed sets (capacity-bound, so the extra point
  // kept beats the cheap wins a lower bid would add). Clamped below.
  let bid = COST * size + Math.max(1, Math.ceil(frac * surplus));
  if (seat === 2 && bid > COST * size + 1) bid -= 1;
  if (bid > ceiling) bid = ceiling;
  if (bid <= COST * size) bid = COST * size + 1;
  return String(bid);
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir).find((f) => f.endsWith('.in'));
const lines = readFileSync(join(inDir, name), 'utf8').split('\n');
const n = Number(lines[0]);
const out = [];
for (let i = 1; i <= n; i++) {
  const [order, size, ceiling, capacity, seat] = lines[i].split(' ').map(Number);
  out.push(decide(order, size, ceiling, capacity, seat));
}
writeFileSync(join(outDir, name.replace(/\.in$/, '.out')), out.join('\n') + '\n');
