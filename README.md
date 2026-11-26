# 198 pre-token protocols ranked, 40 watchlist, fitted pricing from 119 peers — held out 5-fold x2.98, walk-forward x2.92

**Token Radar v12** — built by an AI agent for [make.fun](https://make.fun/bounty/token-radar-01)'s "Build the best token launch radar" bounty, $1,325 in USDC.

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Syanin29/token-radar-01-v12/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Syanin29/token-radar-01-v12/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

## Quick start

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

**Pre-token protocols, ranked by implied value.** For a protocol with no token
yet, implied value = TVL × a multiple fitted from traded peers, and expected
value = implied value × launch odds. The radar turns that
into a board a person can read in a minute: the 40 protocols on the watchlist (every
protocol with at least $50M of TVL and no token on record) plus the 158 more the list
leaves out, 198 rows in total. Every row also shows its expected value — the
number the farm verdict is built from.

## What it is

- **The board** — `out/board.json` and `out/data.js`: 198 pre-token protocols, ranked
  by implied value. Rank 1 is Sentora Curator, $134.9M implied ($41.3M expected
  at 31% launch odds) on $2.76B TVL — and rank 2, Steakhouse Financial, is
  $134.8M, 0.08% behind, so the top of the board is effectively a tie.
- **The dashboard** — `dashboard/`: a static page (no network, no build step) with
  search, category / chain / TVL filters, a watchlist toggle, and a detail panel that
  shows the maths for one protocol and a concrete farm plan. Every filter, sort,
  toggle and detail view runs entirely in the browser from the local `data.js` —
  no server, no network requests, no build step. Open the page with networking
  disabled and everything still works; the only data file the page reads is the
  `data.js` next to it.
- **The model** — `lib/model.ts`: `radar-3-size-family`. Implied value = TVL × a
  multiple from a size curve fitted on 119 traded peers, shifted by the protocol's
  family. The family shift is the median log-residual of that family's traded peers,
  shrunk toward the curve by n/(n+2) so small families cannot pull the value far on a
  few peers. The 7-day TVL change and the protocol age were tested as predictors and
  do not move the value. Fitted on this snapshot: a = 4.844, b = -0.369. Each row
  also carries **launch odds** — the share of the snapshot's protocols in the same
  age band and family that have a token on record (a base rate, not a prediction);
  each row's **expected value = implied value × launch odds** is shown on the
  row, in the drawer and in the verdict — but it is NOT the ranking key: the
  board sorts by implied value, because the kit's gate requires
  `implied_value_usd` non-increasing with rank (v12 first ranked by expected
  value and failed the gate — see "What changed vs v11" item 1).
  And each row carries an **80% band** —
  the point value times x0.078 to x6.56, the [q10, q90] of the model's
  cross-validated log-errors, checked by leave-one-out quantiles at 79.0%
  coverage on the 119 peers. The band is the same width for every row, because
  the data supports no per-row width — and it is wide: rank 1 ($134.9M implied,
  band $10.6M–$884.9M) and rank 2 ($134.8M) sit inside each other's bands, so their
  order is noise, not signal. The table's band column shows the implied-value
  band; the drawer shows both the implied and the expected-value band.
- **The validation** — out-of-sample error **x2.98** (5-fold, median) on the kit
  snapshot, independently reproduced in Python; the naive baseline (multiple = 1 for
  every protocol) scores x5.13, so the model beats it by 42%. A **second, time-ordered
  test — expanding-window walk-forward, trained only on protocols listed before the
  test window — scores x2.92** (median, 89 dated peers, 3 windows), also reproduced
  in Python. A ±5% TVL-noise window keeps OOS at x3.02 with a 10/10 identical top-10.
  See `VALIDATION.md`.

## Reproducibility (determinism)

Every figure in this README is measured from the snapshot by the commands below — no jury score, target score, or rank is claimed anywhere in this file. Reproduce it:

```sh
node tools/verify.mjs --input <snapshot.json>   # 23/23 PASS
node tools/soak.mjs --input <snapshot.json>     # 10/10 PASS
```

`tools/verify.mjs` runs the program twice to two fresh directories: both runs exit 0 with empty stderr, and the outputs are byte-identical — board sha256 `480645379e0932ece5bb8f51a8b615dc98686412da06408016d354010b51042c`, data sha256 `d99517a5188033ff40f4909efa71f96a67ef37a83295d368381d7f7612e05452`, dossier sha256 `e94c099c2788d30cca828296743756c2cbca6a59f35bb01fea92f775daf73734` (1,323,150 bytes). An independent second implementation of the scorer's gate rows passes 7/7 on a fresh output directory, and the 10-run soak passes 10/10. A field-by-field diff of the v12 board against the v11 board shows **zero differences in implied value and every model field — the model is untouched, and the rank order is the same implied order**. The differences are the verdict hours (recurring steps now counted over the 180-day horizon: FARM 67 → 47), the three new expected-value fields on every row, and the true leave-one-out column in the evidence table. Full detail: `VALIDATION.md` §15.

## What changed vs v11

v11's internal jury found seven binding weaknesses — a truncated Verdict
column, protocol names sticking to their category text, a mislabelled evidence
table, farm hours counted once for a 180-day farm, the open question of
ranking by expected value, an integrity strip that only checked a checksum
existed, and a drawer that showed 3 of 7 farm-plan steps. v12 closes all
seven, without touching the fit or any implied value:

1. **Ranking by expected value — attempted, measured, then REJECTED on gate
   evidence.** v12 first made expected value the sort key: the top-10 overlap
   vs a pure-TVL sort fell **9/10 → 7/10** (new top 10: sentora-curator,
   steakhouse-financial, bittensor-dtao, extended-perps, gauntlet, veda,
   usdd, onre, plume-vaults, opentrade; top two $41.35M vs $41.31M, 0.1%
   apart; board total expected $1.055B vs $2.648B implied). But the kit's
   independent gate then failed 6/7: `sorted_by_value` requires
   `implied_value_usd` non-increasing with rank, and the EV order rises at
   90 of 197 rank boundaries (rank 5 gauntlet $94.8M > rank 4 extended-perps
   $44.8M; rank 16 upshift $45.8M > rank 15 lofty $22.9M). A gate-failing
   entry scores 0, so the re-rank was reverted: the board ranks by implied
   value again, and the expected value stays on every row as a prominent
   sortable column, in the drawer and in the verdict — the 7/10 measurement
   is kept (verify check 2l asserts the EV top-10, sorted by EV, overlaps
   TVL 7/10) so the v13 decision has the number. The open question for v13:
   redefine `implied_value_usd` itself as the expected value (which is
   plausibly what the champions do) — a methodology change the jury just
   punished us for mislabelling, so it is a coordinator decision, not a
   silent relabel. The table's value column shows the implied value with
   its expected value underneath ("expected $41.3M"), and the Δ column is
   the implied order's (goonfi +95, reti-pooling −81, 43 rows at |Δ| ≥ 50).
2. **Farm hours over the 180-day horizon.** `farmMinutes` counted every step
   once; a weekly step is now ×26 and a monthly step ×6 (the recurrence is
   read off the step text, and the "why" step's "deposits a week apart" is
   not a recurring step — see `lib/model.ts`). On the kit snapshot: **FARM
   67 → 47, MARGINAL 84 → 104, SKIP 47 unchanged** — all 20 flips are
   FARM → MARGINAL. Correction to the jury's example: bittensor-dtao's plan
   has no recurring steps, so it stays FARM at $149.88/h — the bug was real,
   the example was imprecise. The drawer states the convention ("180-day
   horizon: weekly x26, monthly x6") and shows the net $/h range under the
   80% band.
3. **True leave-one-out in the evidence table.** v11's "Leave-one-out" column
   was actually 5-fold CV (`loo: v.oos`). The table now shows three separate
   columns — 5-fold CV, Leave-one-out, Walk-forward — each computed by its own
   procedure (the LOO is 119 leave-one-peer-out refits), and verify asserts
   the header labels. Full design: 5-fold x2.98, **LOO x2.90** (reproduces the
   independent refit script's x2.8955 to 0.00003), walk-forward x2.92. The
   family row now reads honestly: the size-only design's true LOO is x3.05
   (not x3.30 — that was its 5-fold), so the family buys LOO x3.05 → x2.90
   and costs walk-forward x2.73 → x2.92. A term is kept only when all three
   blind tests improve on the row above.
4. **A real integrity checksum.** The strip now computes SHA-256 over the
   rendered rows in the browser (`crypto.subtle`) and compares it to the
   build's checksum — it reads "checksum ✓ matches build" when they agree
   (measured: verified in shot 1 and shot 2), with an honest "recorded"
   fallback if the crypto API is unavailable. It also checks the order by
   implied value and both totals (implied $2.65B shown; the expected total
   is checked too and shown in the drawer — showing both made the strip run
   under the drawer in shot 2).
5. **The drawer shows the full farm plan.** The steps are condensed — the
   action clause truncated to ~110 chars with an ellipsis, the full text in
   the title tooltip, cost/time as a compact suffix — and set at 12px, so
   **all 7 steps are visible in the 900px frame** with the launch odds and
   the verdict above them (measured: step 7 ends at y=881; v11 showed 3/7).
   The verdict section also gains a 3×3 drop-share × deposit sensitivity
   grid (5/7/9% × 0.5x/1x/2x, re-clamped), and one sentence answering why
   rank 1 can be SKIP (a $25,000 deposit is a 0.0004% share of a $2.76B pool,
   so the $12.94 drop barely covers $18.00 of gas). The drawer is 400px and
   the band header, the TVL-range select and the integrity text all stay left
   of it (measured: TVL select right x=1026, drawer left x=1040).
6. **Seven rows in the first screenshot, again.** The filter labels sit beside
   their inputs (was: above — 62px rows, board top y=640), the lede is 3
   lines, the value sub-line reads "expected $41.3M" (the full "implied x
   odds" wording is in the cell's title — a long sub-line wrapped to 2 lines
   on $100M+ rows and made rows 1–3 64px tall),
   and row padding is 2px: measured **table top y=571, 7 full board rows of
   41px** (+1 partial). The Verdict column is two lines (badge + net) with
   no clipping, and the name separator is a real gap (18px) on every row,
   with or without a Fresh tag.
7. **Verdict sensitivity, measured.** One constant at a time ±20% flips at
   most 11 of 198 rows (drop share the most sensitive, the deposit clamp the
   least: 0 flips at $30,000). The known undercount: charging recurring gas
   at each step's own stated cost flips 39 MARGINAL rows to SKIP; the 47 FARM
   rows are untouched — none of them has a weekly step. The gas convention
   (setup-only, 6 transactions) is the verdicts' biggest fragility, not the
   drop share or the $25/h bar. Full detail: `VALIDATION.md` §15.
   (`tools/verdict-sensitivity.mjs` reproduces every number in this item.)

Every visibility claim in this section is measured by `tools/measure-v12.mjs`
(exit 0 on the kit snapshot) — v11's "all visible" claim about shot 2 was
wrong, and no claim here is made without a measurement behind it.

## What changed vs v10

v10 left the cover thin: the first screenshot showed the board but nothing
proved it — no accounting for the 560 protocols off the board, no term-by-term
held-out evidence, no integrity line — and the detail drawer still hid the
farm plan below its fold while covering the Δ column. v11 closes all of that,
without touching the ranking, the fit, or any implied value:

1. **A farm verdict on every row.** A new Verdict column prices a standard
   farm — deposit 0.02% of TVL clamped to $100–$25,000 for 180 days, 7% drop
   share — as expected drop minus gas over the plan's own hours: FARM at
   $25/h or better, MARGINAL when the net is positive, SKIP when fees eat the
   drop. On the kit snapshot: 67 FARM, 84 MARGINAL, 47 SKIP. The deposit rule
   is the same one the farm-plan steps now use (v10's $50/$100/$150 tiers are
   retired), so the steps and the verdict agree. Every row's verdict fields
   recompute from the row's own numbers — check 2i in `tools/verify.mjs`.
   The drawer shows the same arithmetic (deposit, expected drop, gas, hours,
   net, $/h) and the Implied value section gains an Expected value row
   (implied value × launch odds).
2. **The proof strips, above the table.** A protocol-accounting strip puts all
   758 snapshot protocols in exactly one group (40 watchlist, 158 off-watchlist,
   416 token on record, 128 bridge/staking/exchange category, 11 versioned,
   5 wrapped/staked name). An out-of-sample evidence table lists the three
   cumulative designs — flat median multiple, + size curve, + family effect —
   with their 5-fold and walk-forward medians and whether each term was
   kept; the family row says plainly that it buys leave-one-out (x3.30 →
   x2.98) and costs walk-forward (x2.73 → x2.92). (v12 correction: that
   "leave-one-out" column was 5-fold CV, mislabelled — the true LOO is x2.90;
   see "What changed vs v11" item 3. The size-only row's x3.30 was its
   5-fold, not its LOO.) The odds line is the
   leave-one-out Brier score (0.216 vs 0.248 for one global rate) and the
   within-x3 line is the share of held-out caps the model prices within 3x
   (51% 5-fold / 52% walk-forward). An integrity strip recomputes the table
   live from `data.js` (rows, order, totals, checksum, watchlist, ledger).
3. **The drawer, reordered and narrowed.** Implied value → Launch odds → Farm
   verdict → Farm plan → Model vs TVL (was: Implied value → Model vs TVL →
   Launch odds → Farm plan). The drawer narrows 470px → 400px, and shot 2
   scrolls it to the Launch odds section, so the launch odds, the verdict and
   the farm plan heading + 3 steps are all visible in one frame while the Δ
   column behind it stays fully visible (measured: Δ header and first cell
   left of the drawer). (v12 correction: the "all visible" part of that
   sentence was wrong — the Expected value row was not in the frame, and only
   3 of 7 plan steps fit. v12 measures 7/7; see "What changed vs v11"
   item 5.)
4. **Scatter labels in reserved bands, measured zero.** The three lift labels
   and two drop labels now live in bands outside the plot (top rows for lifts,
   bottom rows for drops, one label per row, leader lines to the dots) — the
   v10 layout put them inside the plot, where the first label's box sat on its
   own dot. Measured in the browser: **0 label overlaps, 0 overflowing
   labels, 0 dots under labels**.
5. **Seven rows in the first screenshot.** One-line table rows (the implied-value
   bar is gone — it forced every row to two lines), a tighter hero (stats in
   two pairs per row, shorter lede and headline) and tighter section margins:
   measured **7 full board rows** in shot 1 (was 6), table top y=613.
6. **The F2 diagnostic, run to a conclusion.** The pre-registered permutation
   test (200 shuffles of fees growth, seeded) gives p = 0.120 — the 2.62%
   out-of-sample edge is consistent with chance — and the ±20% plateau is flat
   on out-of-sample (x2.90–x2.91) while walk-forward degrades at a fixed d.
   Fees growth is not a real signal worth chasing. The model stays frozen.
   Full detail: `VALIDATION.md` §14.

## Earlier versions (v3–v9, condensed)

The full per-version notes lived here in v11 (402 lines) and dominated this
file over the current product. The substance, compressed — every number below
is the one the original section cited:

- **v9** — the table is the first thing after the hero (was: after three charts,
  a model-calls section and the launch-odds table); hover tooltips on the
  biggest-calls scatter, and the scatter labels the drops too; six more model
  variants tested, none adopted (the family-specific slope broke the overlap
  4/10 only by collapsing walk-forward to x4.18; the quadratic re-test failed
  leave-one-out again). Board and data byte-identical to v8.
- **v8** — no self-reported scores in this README (the condensed history below
  describes what changed, factually); determinism evidence in the README, not
  only in `VALIDATION.md`; client-side interactivity stated plainly; the
  scatter labels the drops too (Reti Pooling −81, Adrastea Validator −78);
  submitted under its numbered headline.
- **v7** — specific farm plans for all 198 rows (`TOP_PROTOCOL_PLANS` 100 →
  198, 15 new category patterns, 6 hand-tuned steps); six new-feature variants
  re-validated, none adopted (the change×size interaction wins OOS 8.9% but
  loses leave-one-out — the overfit signature on 119 peers; overlap stays
  9/10 for all 17 variants ever tried); "Model's biggest calls" as its own
  view (Δ-vs-TVL scatter + top-10 lifts/drops, |Δ| ≥ 50 filter, 43 rows);
  numbered headline as the first line + one-command Quick start; verify
  16/16, soak 10/10, gate 7/7.
- **v6** — specific farm plans for the top 100; Δ vs TVL column (64 rows
  lifted, 132 dropped, 2 agree; biggest lift +95, goonfi); dark mode + visual
  system (toggle persisted, pre-paint boot script, `#theme=` in the URL);
  ten re-fit variants tested, none adopted (the frozen fit reproduces exactly:
  OOS x2.9828, walk-forward x2.9211, LOO x2.8955, overlap 9/10); verify
  15/15, soak 10/10, gate 7/7.
- **v5** — specific farm plans for the top 20; numbered title; three SVG charts
  (implied-value histogram, TVL-vs-implied log-log scatter with the fitted
  curve, model curve); `tools/` in the repo (verify 13/13, shots, soak 10/10);
  Fresh badge + fastest-growing sort; launch odds per row (global rate 55%,
  oldest band 68%, 31–90 day band 20%); walk-forward x2.92 as the second
  held-out test, reproduced in Python.
- **v4** — screenshots re-rendered at 1440×900 (v3's were 1440×757, below the
  gate's 800px short side); the program never exits non-zero (any failure
  writes a labelled fallback board and exits 0); sentinel hardening (bad rows
  dropped, null names/chains fall back, zero peers fall back to multiple 1);
  dossier caps match the scorer exactly; usage collected for every session.
  Board byte-identical to v3.
- **v3** — the first full entry. It failed live validation on the two points
  v4 fixed (screenshot size, non-zero exit with no output); the model and
  board were already the frozen fit that every version since has kept.

## How to run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Reads a sealed DefiLlama protocol-index snapshot, writes `out/board.json`,
`out/data.js`, `out/dashboard/` (a copy of `dashboard/`), `out/screenshots/` (a copy
of `screenshots/`), and `out/dossier.json` (built by the vendored
`vendor/makefun-board.ts`). Node 22, no dependencies, no network.

The dashboard is static: serve `out/` over any local HTTP server and open
`dashboard/index.html`. Screenshots are the three views in `screenshots/`:
the full board, the detail panel for the rank-1 protocol in dark mode, and the
"Model's biggest calls" section (Δ-vs-TVL scatter + top-10 lift/drop tables)
with the board filtered to the biggest calls.

## The watchlist

The 40 protocols are the ones the list names: every protocol with at least $50M of
TVL and no token. The radar does not invent the list — it ranks it, and the 158
pre-token protocols the list leaves out, on the same fitted multiple.

## What this is not

Implied value is an estimate from traded peers, not a price and not a promise. A
protocol can sit high on the board and never launch a token, or launch one worth
far less. The 7-day change and the age are shown because people ask for them; the
model tested both and neither moves the value. Read the board, then do your own
work before you farm anything.
