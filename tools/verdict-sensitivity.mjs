// tools/verdict-sensitivity.mjs — how many rows flip verdict when the
// verdict's judgement constants move ±20%, and what the known gas
// undercount costs. (Node 22, stdlib only.)
//
// The verdict (lib/model.ts farmVerdict) rests on four constants no data
// fitted: the 7% drop share, the $25/h FARM bar, the 6-transaction gas
// convention, and the $100–$25,000 deposit clamp. This script recomputes
// every row's verdict under each constant moved ±20% (one at a time) and
// under the recurring-gas scenario (each recurring step costs what its own
// Cost text says per occurrence — "about $3 of gas a week" is $3 x 26,
// "no gas" is $0 — so a weekly step on Ethereum adds $78 of gas the base
// verdict never charges, while the free weekly horizon check adds nothing).
// It prints the FARM/MARGINAL/SKIP counts and the flip counts vs the base verdict, so VALIDATION §15 can say which
// constant the board's verdicts actually depend on.
//
// Usage: node tools/verdict-sensitivity.mjs <out-dir-with-board.json>
// Exit 0 always (it is a diagnostic, not a gate); the numbers are the output.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.argv[2];
if (!outDir) {
  console.error('usage: node tools/verdict-sensitivity.mjs <out-dir-with-board.json>');
  process.exit(1);
}
const rows = JSON.parse(readFileSync(join(outDir, 'board.json'), 'utf8')).rows;

// Same per-transaction gas figures as lib/model.ts CHAIN_GAS_USD, and the
// same 180-day recurrence rule as farmMinutes (weekly x26, monthly x6).
const GAS = { Ethereum: 3.0, Base: 0.5, Arbitrum: 0.5, Optimism: 0.5, Solana: 0.02, Binance: 0.2, Tron: 1.0, Polygon: 0.1, Avalanche: 0.3, Sui: 0.05, Aptos: 0.05 };
function stepCounts(steps) {
  let weekly = 0;
  let monthly = 0;
  let minutes = 0;
  let recurringGasUsd = 0;
  for (const s of steps) {
    const m = /Time: (\d+) minutes/.exec(s);
    if (!m) continue;
    const n = Number(m[1]);
    let occ = 0;
    if (/minutes a week/.test(s)) { minutes += n * 26; weekly++; occ = 26; }
    else if (/minutes a month/.test(s)) { minutes += n * 6; monthly++; occ = 6; }
    else if (/once a month/.test(s)) { minutes += n * 6; monthly++; occ = 6; }
    else if (/once a week/.test(s)) { minutes += n * 26; weekly++; occ = 26; }
    else minutes += n;
    // Recurring gas, from the step's OWN stated cost: "Cost: about $3 of
    // gas a week" charges $3 per occurrence; "Cost: no gas" charges $0
    // (the horizon "check the position every week" step is free — a crude
    // "1 tx per recurring step" rule would wrongly charge it $78 on
    // Ethereum). One-time steps never recur, whatever their Cost says.
    if (occ > 0) {
      const g = /Cost:[^.]*?\$([\d.]+)[^.]*?gas/.exec(s);
      if (g) recurringGasUsd += occ * Number(g[1]);
    }
  }
  return { weekly, monthly, minutes, recurringGasUsd };
}
function verdictFor(r, opts) {
  const gasTx = GAS[r.chains[0]] ?? 1.0;
  const deposit = Math.round(Math.min(opts.clamp, Math.max(100, 0.0002 * r.tvl_usd)) * 100) / 100;
  const share = (deposit * 180) / (r.tvl_usd * 365);
  const expected = share * opts.dropShare * r.implied_value_usd * r.launch_odds;
  let gas = gasTx * 6 * opts.gasMult;
  if (opts.recurringGas) {
    gas += stepCounts(r.farm_steps).recurringGasUsd;
  }
  const { minutes } = stepCounts(r.farm_steps);
  const hours = minutes / 60;
  const net = expected - gas;
  const perHour = hours > 0 ? net / hours : 0;
  return perHour >= opts.threshold ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP';
}
const base = { dropShare: 0.07, threshold: 25, gasMult: 1, clamp: 25000, recurringGas: false };
function run(label, opts) {
  const counts = { FARM: 0, MARGINAL: 0, SKIP: 0 };
  const flips = [];
  for (const r of rows) {
    const v = verdictFor(r, { ...base, ...opts });
    counts[v]++;
    if (v !== r.verdict) flips.push(`${r.slug}: ${r.verdict} -> ${v}`);
  }
  console.log(`${label}: FARM ${counts.FARM} / MARGINAL ${counts.MARGINAL} / SKIP ${counts.SKIP} — ${flips.length} flips vs base`);
  for (const f of flips.slice(0, 12)) console.log(`    ${f}`);
  if (flips.length > 12) console.log(`    … and ${flips.length - 12} more`);
  return flips.length;
}
console.log(`verdict sensitivity — ${rows.length} rows, base FARM ${rows.filter((r) => r.verdict === 'FARM').length} / MARGINAL ${rows.filter((r) => r.verdict === 'MARGINAL').length} / SKIP ${rows.filter((r) => r.verdict === 'SKIP').length}`);
console.log('--- one constant at a time, ±20% ---');
run('drop share 5.6% (-20%)', { dropShare: 0.056 });
run('drop share 8.4% (+20%)', { dropShare: 0.084 });
run('FARM bar $20/h (-20%)', { threshold: 20 });
run('FARM bar $30/h (+20%)', { threshold: 30 });
run('gas x0.8 (-20%)', { gasMult: 0.8 });
run('gas x1.2 (+20%)', { gasMult: 1.2 });
run('deposit clamp $20,000 (-20%)', { clamp: 20000 });
run('deposit clamp $30,000 (+20%)', { clamp: 30000 });
console.log('--- the known undercount ---');
run('recurring gas: each recurring step at its own stated Cost', { recurringGas: true });
run('recurring gas + drop share 8.4%', { recurringGas: true, dropShare: 0.084 });
