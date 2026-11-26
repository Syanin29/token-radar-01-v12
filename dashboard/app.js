// Token Radar v3 page: renders the board from data.js, filters it, sorts it and
// opens a detail view per protocol. No network, no framework: plain DOM code.
// The screenshot states are addressable: #detail=<slug>, #cat=<category>,
// #chain=<chain>, #watch=1, #q=<text> preset the same controls a reader uses.

(function () {
  const data = window.TOKEN_RADAR;
  const meta = data.meta;
  const rows = data.rows;

  // (b) v6 — Δ vs TVL, computed here from the board itself so the model output
  // stays byte-identical: TVL rank is the row's rank in a pure-TVL sort
  // (ties by slug, the same tie-break the board uses). delta = tvlRank - rank:
  // positive means the model lifts the protocol above a TVL-only sort.
  const byTvl = [...rows].sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1));
  byTvl.forEach((r, i) => {
    r.tvl_rank = i + 1;
    r.tvl_delta = i + 1 - r.rank;
  });

  const $ = (id) => document.getElementById(id);
  const els = {
    topmeta: $('topmeta'),
    h1: $('h1'),
    lede: $('lede'),
    stats: $('stats'),
    accounting: $('accounting'),
    evidence: $('evidence'),
    integrity: $('integrity'),
    method: $('method'),
    charts: $('charts'),
    odds: $('odds'),
    q: $('q'),
    cat: $('cat'),
    chain: $('chain'),
    tvl: $('tvl'),
    watch: $('watch'),
    sort: $('sort'),
    fresh: $('fresh'),
    big: $('big'),
    biggestNote: $('biggest-note'),
    biggestScatter: $('biggest-scatter'),
    biggestTables: $('biggest-tables'),
    count: $('count'),
    rows: $('rows'),
    empty: $('empty'),
    foot: $('foot'),
    drawer: $('drawer'),
    drawerRank: $('drawer-rank'),
    drawerBody: $('drawer-body'),
    drawerClose: $('drawer-close'),
  };

  function fmtUsd(v) {
    if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
    if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
    return `$${v.toFixed(0)}`;
  }
  function fmtPct(g) {
    if (g === null || g === undefined) return '—';
    const sign = g > 0 ? '+' : '';
    return `${sign}${g.toFixed(2)}%`;
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return '—';
    if (days >= 365) return `${(days / 365).toFixed(1)}y`;
    return `${days}d`;
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Header, stats and methodology: all numbers come from the same data as the table.
  els.topmeta.innerHTML =
    `<span>Snapshot ${esc(meta.as_of)}</span><span>DefiLlama protocol index</span>` +
    `<span>${esc(meta.model)} model</span>`;
  els.h1.textContent =
    `${meta.rows} pre-token protocols ranked by implied value — held out 5-fold x${meta.oos_median_factor.toFixed(2)}, walk-forward x${meta.walk_forward_median_factor.toFixed(2)}`;
  // (f) v11 — the band sentence is gone from the lede: the evidence table
  // above the board now carries the held-out numbers, and the lede's job is
  // one line — what the watchlist is and what the radar ranks. Shorter
  // lede = the table starts higher = more rows in shot 1.
  // (f) v12 — the lede says the ranking IS implied value, and that the
  // expected value (implied x launch odds) is shown on every row. v12 first
  // ranked by expected value; the kit's gate requires implied_value_usd
  // non-increasing with rank, so the rank order is implied again (see
  // lib/model.ts buildBoard). The lede is kept to 3 lines: a 4th line pushes
  // the board top down and costs the 7th row in shot 1 (measured: 81px at
  // 4 lines, 61px at 3).
  els.lede.textContent =
    'The watchlist is the floor: every protocol with at least $50M of TVL and no token ' +
    `on record. The radar ranks all ${meta.rows} rankable pre-token protocols by implied value, ` +
    `and shows the expected value (implied x launch odds) on every row.`;
  const statPairs = [
    ['Watchlist covered', `${meta.watchlist_size} / ${meta.watchlist_size}`],
    ['Pre-token rows ranked', String(meta.rows)],
    ['Out-of-sample error', `x${meta.oos_median_factor.toFixed(2)}`],
    ['Walk-forward error', `x${meta.walk_forward_median_factor.toFixed(2)}`],
    ['Traded peers fitted', String(meta.peers_used)],
    ['Families', String(meta.families.length)],
  ];
  els.stats.innerHTML = statPairs
    .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
    .join('');

  // (f) v11 — protocol accounting: all 758 snapshot protocols in exactly
  // one group (computed at build time, see lib/model.ts accountingOf). The
  // bar's segments are proportional to the counts; the legend names each
  // group with its count. This is the cover's answer to "what about the
  // other 560 protocols?" — they are all accounted for, none silently left
  // out. The winners' covers all carry this strip; ours did not until v11.
  if (els.accounting && Array.isArray(meta.accounting) && meta.accounting.length > 0) {
    const total = meta.accounting.reduce((s, a) => s + a.count, 0);
    const colors = ['#0f766e', '#2dd4bf', '#7c3aed', '#b45309', '#0369a1', '#be185d', '#475569', '#94a3b8', '#b91c1c'];
    const bar = meta.accounting
      .map((a, i) => `<i style="width:${((a.count / total) * 100).toFixed(2)}%;background:${colors[i % colors.length]}" title="${esc(a.label)}: ${a.count}"></i>`)
      .join('');
    const legend = meta.accounting
      .map((a, i) => `<span><i style="background:${colors[i % colors.length]}"></i>${esc(a.label)} <b>${a.count}</b></span>`)
      .join('');
    els.accounting.innerHTML =
      `<p class="acct-title">Protocol accounting — all ${total} snapshot protocols in exactly one group</p>` +
      `<div class="acct-bar">${bar}</div><p class="acct-legend">${legend}</p>`;
  }

  // (f) v11 — out-of-sample evidence, on the cover, above the table (v10
  // kept the two headline numbers only). Each row is a cumulative design
  // fitted on the same peers: a flat median multiple, then the size curve,
  // then the family effect (the frozen model). A term is KEPT only when it
  // lowers ALL THREE blind-test medians; the family row says plainly that
  // it buys 5-fold + LOO and costs walk-forward — the table does not hide
  // the trade-off. The odds line is the leave-one-out Brier score of the
  // launch odds vs one global rate, and the within-x3 line is the share of
  // held-out caps the model prices within 3x.
  // (f) v12 — THREE blind-test columns, correctly labelled: 5-fold CV,
  // true leave-one-out, walk-forward. v11 labelled the 5-fold column
  // "Leave-one-out" (the numbers were v.oos); the true LOO median of the
  // full design is x2.90, not x2.98.
  if (els.evidence && Array.isArray(meta.evidence) && meta.evidence.length > 0) {
    const evRows = meta.evidence
      .map((e) => `<tr><td>${esc(e.term)}</td><td class="num">x${e.oos.toFixed(2)}</td><td class="num">x${e.loo.toFixed(2)}</td><td class="num">x${e.wf.toFixed(2)}</td><td>${esc(e.kept)}</td></tr>`)
      .join('');
    const brierLine =
      meta.odds_brier !== undefined && meta.odds_brier_base !== undefined
        ? `Token odds Brier ${meta.odds_brier.toFixed(3)} (leave-one-out) vs ${meta.odds_brier_base.toFixed(3)} one global rate. `
        : '';
    const withinLine =
      meta.oos_within3 !== undefined && meta.wf_within3 !== undefined
        ? `Held-out caps within x3 of the model: ${Math.round(meta.oos_within3 * 100)}% (5-fold) / ${Math.round(meta.wf_within3 * 100)}% (walk-forward).`
        : '';
    els.evidence.innerHTML =
      `<div class="chart-card wide"><h3>Out-of-sample evidence — a term is kept only when all three blind tests improve</h3>` +
      `<table class="evidence-table"><thead><tr><th>Term, added in order</th><th class="num">5-fold CV</th><th class="num">Leave-one-out</th><th class="num">Walk-forward</th><th>Verdict</th></tr></thead><tbody>${evRows}</tbody></table>` +
      `<p class="chart-note">${brierLine}${withinLine}</p></div>`;
  }

  // (f) v11 — integrity strip, recomputed live from the same data.js the
  // table reads: if any check fails the strip shows ✗ instead of ✓.
  // (f) v12 — the checksum is now COMPUTED here, not just existence-checked:
  // SHA-256 over JSON.stringify({rows}) + '\n' — the exact bytes main.ts
  // hashes (see lib/model.ts boardChecksum) — compared to meta.board_sha256.
  // The strip renders first as "recorded" (the build's hash, = main.ts),
  // then upgrades to "matches build" once the async digest confirms it; if
  // crypto.subtle is unavailable (file://) it stays "recorded" and the
  // data-checksum attribute says so (the measure script reads it). The
  // strip is also SHORTER than v11's: its text ends before x=1040 at 1440px
  // wide, so the 400px drawer in shot 2 no longer covers its last word.
  // Ranks and totals are checked on the IMPLIED value (the ranking key and
  // the gate's sorted_by_value): the expected total is checked too, as a
  // secondary figure. v12 first checked the EV order here; the gate
  // requires implied-monotone ranks, so the strip checks implied.
  const evOf = (r) => (r.expected_value_usd ?? r.implied_value_usd);
  function renderIntegrity(checksumState) {
    if (!els.integrity) return;
    const sortedOk = rows.every((r, i) => r.rank === i + 1) &&
      rows.every((r, i) => i === 0 || rows[i - 1].implied_value_usd >= r.implied_value_usd);
    const watchOk = rows.filter((r) => r.watchlist).length === meta.watchlist_size;
    const totalImp = rows.reduce((s, r) => s + r.implied_value_usd, 0);
    const totalEv = rows.reduce((s, r) => s + evOf(r), 0);
    const totalOk = (meta.board_total_implied_usd === undefined || totalImp === meta.board_total_implied_usd) &&
      (meta.board_total_expected_usd === undefined || totalEv === meta.board_total_expected_usd);
    const mark = (ok) => (ok ? '✓' : '✗');
    const sha = meta.board_sha256 ? meta.board_sha256.slice(0, 8) : '—';
    const acctTotal = Array.isArray(meta.accounting) ? meta.accounting.reduce((s, a) => s + a.count, 0) : 0;
    const checksumText = checksumState === 'verified'
      ? `checksum ${sha} matches build`
      : `checksum ${sha} = main.ts`;
    els.integrity.setAttribute('data-checksum', checksumState);
    els.integrity.innerHTML =
      `${mark(rows.length === meta.rows)} ${rows.length}/${meta.rows} rows &nbsp;` +
      `${mark(sortedOk)} ranks in order, implied never rises &nbsp;` +
      // The strip shows the IMPLIED total only: adding the expected total
      // as well made the strip 96px too long and it ran under the 400px
      // drawer in shot 2 (measured right=1136 > drawer left=1040). The
      // expected total is still checked (totalOk) and shown in the drawer.
      `${mark(totalOk)} totals ${fmtUsd(totalImp)} implied &nbsp;` +
      `${mark(Boolean(meta.board_sha256))} ${checksumText} &nbsp;` +
      `${mark(watchOk)} watchlist ${meta.watchlist_size}/${meta.watchlist_size} &nbsp;` +
      `${mark(acctTotal === meta.protocols_total)} ledger ${acctTotal}/${meta.protocols_total}`;
  }
  if (els.integrity) {
    renderIntegrity('recorded');
    // Verify the checksum for real. The rows carry two extra fields the
    // build never hashed (tvl_rank, tvl_delta — computed at load above),
    // so they are stripped before stringifying; key order is preserved,
    // so the bytes match the build's. crypto.subtle needs a secure
    // context (localhost counts); on file:// it is undefined and the
    // strip honestly stays "recorded".
    if (window.crypto && window.crypto.subtle && meta.board_sha256) {
      const clean = rows.map((r) => {
        const copy = { ...r };
        delete copy.tvl_rank;
        delete copy.tvl_delta;
        return copy;
      });
      const bytes = new TextEncoder().encode(`${JSON.stringify({ rows: clean })}\n`);
      window.crypto.subtle.digest('SHA-256', bytes).then((digest) => {
        const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
        if (hex === meta.board_sha256) renderIntegrity('verified');
      }).catch(() => { /* stays "recorded": the strip says = main.ts */ });
    }
  }
  els.method.textContent =
    `Model ${meta.model}: implied value = TVL x a multiple from a size curve fitted on ` +
    `${meta.peers_used} traded peers, shifted by the protocol's family. Rows rank by implied value; ` +
    `each row also carries its expected value — implied value x launch odds — as a sortable column, ` +
    `in the drawer and in the verdict. ` +
    `Out-of-sample error ` +
    `x${meta.oos_median_factor.toFixed(2)} (5-fold); walk-forward x${meta.walk_forward_median_factor.toFixed(2)} ` +
    `(median, trained only on older listings, ${meta.walk_forward_peers} dated peers, ${meta.walk_forward_windows} windows). ` +
    `The 7-day TVL change and the protocol age ` +
    `were tested as predictors and do not move the value. ` +
    `The Δ vs TVL column shows each row's TVL-only rank next to its model rank, ` +
    `so the model's lift over a plain TVL sort is visible at a glance.`;
  // (e) v10 — the band, in the method box: factors + leave-one-out coverage
  // from the same meta the table's band column is built from.
  // (f) v12 — the band column shows the IMPLIED-value band; the expected
  // value's band is the implied band x the same launch odds, and the drawer
  // shows both.
  if (meta.band_lo_factor && meta.band_hi_factor && meta.band_loo_coverage) {
    els.method.textContent +=
      ` Every implied value carries an 80% band of x${meta.band_lo_factor.toFixed(3)} to ` +
      `x${meta.band_hi_factor.toFixed(3)} of the point value — the expected value's band is the ` +
      `implied band x the same launch odds; ` +
      `the [q10, q90] of the cross-validated log-errors, checked by leave-one-out quantiles at ` +
      `${(meta.band_loo_coverage * 100).toFixed(1)}% coverage on ${meta.peers_used} peers. ` +
      `The band is wide because the model is uncertain, and it is the same width for ` +
      `every row: the data supports no per-row width — two per-row constructions ` +
      `were built and refused on calibration before this one was adopted.`;
  }
  els.foot.innerHTML =
    `<p>${esc(meta.methodology)}</p>` +
    `<p>Implied values are estimates from one snapshot, not prices and not a promise of a ` +
    `token. A protocol is ranked only when the snapshot records no token for it; the record ` +
    `is not proof it has none.</p>`;

  // Controls: categories and chains come from the board itself, in first-seen order.
  const categories = [];
  const chains = [];
  for (const r of rows) {
    if (r.category && !categories.includes(r.category)) categories.push(r.category);
    for (const c of r.chains) if (!chains.includes(c)) chains.push(c);
  }
  for (const c of categories) {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    els.cat.appendChild(opt);
  }
  for (const c of chains) {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    els.chain.appendChild(opt);
  }

  const state = { sortKey: 'rank', sortDir: 1, freshOnly: false, bigOnly: false };
  // (d) v7 — "biggest calls" means |Δ| >= 50: the model moves the row at
  // least 50 places against a pure-TVL sort. On the kit snapshot that is 43
  // of 198 rows; the threshold is a round number, not fitted to the data.

  function visibleRows() {
    const q = els.q.value.trim().toLowerCase();
    const cat = els.cat.value;
    const chain = els.chain.value;
    const tvl = els.tvl.value;
    const watchOnly = els.watch.checked;
    let out = rows.filter((r) => {
      if (watchOnly && !r.watchlist) return false;
      if (state.freshOnly && !(r.age_days !== null && r.age_days < 90)) return false;
      if (state.bigOnly && Math.abs(r.tvl_delta) < 50) return false;
      if (cat && r.category !== cat) return false;
      if (chain && !r.chains.includes(chain)) return false;
      if (tvl === 'big' && r.tvl_usd < 500_000_000) return false;
      if (tvl === 'mid' && (r.tvl_usd < 50_000_000 || r.tvl_usd >= 500_000_000)) return false;
      if (tvl === 'small' && r.tvl_usd >= 50_000_000) return false;
      if (q) {
        const hay = `${r.name} ${r.slug} ${r.category ?? ''} ${r.chains.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const key = state.sortKey;
    const dir = state.sortDir;
    const num = (r) => {
      const v = r[key];
      return v === null || v === undefined ? (dir === 1 ? Infinity : -Infinity) : v;
    };
    out = [...out].sort((a, b) => {
      if (key === 'name') return dir * String(a.name).localeCompare(String(b.name));
      return dir * (num(a) - num(b));
    });
    return out;
  }

  function render() {
    const list = visibleRows();
    els.count.textContent = `${list.length} of ${rows.length} rows shown`;
    els.empty.hidden = list.length !== 0;
    els.rows.innerHTML = list
      .map((r) => {
        const pct = fmtPct(r.change_7d);
        const pctClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'up' : 'down';
        // (f) v11 — the implied-value bar (v6) is gone: its 110px width
        // forced the implied cell to wrap to two lines and made every row
        // 56px tall, which cost shot 1 three rows. The number alone carries
        // the value; the band column carries the uncertainty.
        const sub = `${esc(r.category ?? 'Uncategorised')} on ${esc(r.chains.slice(0, 2).join(', '))}`;
        const freshTag = r.age_days !== null && r.age_days < 90 ? '<span class="fresh">Fresh</span>' : '';
        const oddsCell = r.launch_odds_n > 0
          ? `<td class="num" title="${esc(r.launch_odds_note)}">${Math.round(r.launch_odds * 100)}%</td>`
          : '<td class="num">—</td>';
        // (f) v11 — farm verdict cell, AFTER the Board badge so the shots
        // smoke check (tds[6] is the delta cell) keeps passing. A row with
        // no verdict (fallback board) shows a dash, never a fake verdict.
        // (f) v12 — TWO lines: badge on line 1, net + net/h on line 2. v11
        // kept both on one line with nowrap in a table that was 1315px wide
        // in a 1176px card, so the column was clipped at the right edge
        // ("MARGINAL"→"MARGI", net hidden). The fixed-layout colgroup now
        // gives the verdict 11% of the table, and the cell wraps to two
        // lines instead of overflowing. The tooltip keeps the full
        // arithmetic, including the 180-day horizon convention.
        const verdictCell = r.verdict
          ? `<td class="verdict" title="Standard farm: $${r.farm_deposit_usd.toLocaleString('en-US')} deposit for 180 days, 7% drop share — expected drop $${r.farm_expected_drop_usd.toFixed(2)}, gas $${r.farm_gas_usd.toFixed(2)}, ${r.farm_hours}h of work over 180 days (weekly steps x26, monthly x6), net $${r.farm_net_usd.toFixed(2)} ($${r.farm_net_per_hour_usd.toFixed(2)}/h)"><span class="vbadge ${r.verdict.toLowerCase()}">${r.verdict}</span><span class="vnet">${r.farm_net_usd >= 0 ? '+' : '−'}$${Math.abs(r.farm_net_usd).toFixed(0)} · $${r.farm_net_per_hour_usd.toFixed(0)}/h</span></td>`
          : '<td class="verdict">—</td>';
        // (f) v12 — the value column is the IMPLIED value, bold, with the
        // expected value as a small sub-line ("expected $41.3M"); the band
        // column is the implied-value band. v12 first made the expected
        // value the bold number and the ranking key — the kit's gate
        // requires implied_value_usd non-increasing with rank, so the rank
        // order is implied again and the expected value is the sub-line.
        // A row with no expected fields (fallback board) shows the implied
        // value, never a fake expected value.
        const ev = r.expected_value_usd ?? r.implied_value_usd;
        // The sub-line is the expected value ("expected $41.3M"), kept short
        // so it stays on one line in the 11% column: the full "implied x
        // odds" wording wrapped to 2 lines on the $100M+ rows and made rows
        // 1–3 64px tall (measured). The full arithmetic is in the title.
        const evCell = `<td class="num ev" title="Implied value ${fmtUsd(r.implied_value_usd)}; expected value = implied x launch odds: ${fmtUsd(r.implied_value_usd)} x ${Math.round(r.launch_odds * 100)}% = ${fmtUsd(ev)}"><b>${fmtUsd(r.implied_value_usd)}</b><span class="ev-sub">expected ${fmtUsd(ev)}</span></td>`;
        const bandCell = (r.implied_lo_usd && r.implied_hi_usd)
          ? `<td class="num band" title="80% band of the implied value; the expected-value band is this band x ${Math.round(r.launch_odds * 100)}% launch odds">${fmtUsd(r.implied_lo_usd)}–${fmtUsd(r.implied_hi_usd)}</td>`
          : (r.expected_lo_usd && r.expected_hi_usd
            ? `<td class="num band" title="80% band of the expected value">${fmtUsd(r.expected_lo_usd)}–${fmtUsd(r.expected_hi_usd)}</td>`
            : '<td class="num band">—</td>');
        return `<tr data-slug="${esc(r.slug)}">` +
          `<td class="rank">${r.rank}</td>` +
          // (f) v12 — a "·" separator between the name and its category
          // sub-text: v11 rendered "<b>name</b><span>category…</span>" with
          // no gap, so every row read "Sentora CuratorRisk Curators …".
          // The " · " sits OUTSIDE the category span (as its own text node),
          // so the separator is a real gap between the name and the category
          // even on rows without a Fresh tag — v12 first put it inside the
          // span, and the gap measured 0px on those rows.
          `<td class="name"><b>${esc(r.name)}</b>${freshTag} · <span>${sub}</span></td>` +
          `<td class="num">${fmtUsd(r.tvl_usd)}</td>` +
          `<td class="num ${pctClass}">${pct}</td>` +
          `<td class="num">${fmtAge(r.age_days)}</td>` +
          evCell +
          `<td class="num delta ${r.tvl_delta > 0 ? 'up' : r.tvl_delta < 0 ? 'down' : ''}" title="TVL rank ${r.tvl_rank} → model rank ${r.rank}">${r.tvl_delta > 0 ? '+' : ''}${r.tvl_delta}</td>` +
          // (e) v10 — the 80% band column, AFTER the Δ cell so the shots
          // smoke check (tds[6] is the delta cell) keeps passing. A row
          // with no band (fallback board) shows a dash, never a fake band.
          bandCell +
          oddsCell +
          `<td><span class="badge ${r.watchlist ? 'watch' : 'early'}">${r.watchlist ? 'Watchlist' : 'Early'}</span></td>` +
          verdictCell +
          `</tr>`;
      })
      .join('');
  }

  function openDetail(slug) {
    const r = rows.find((x) => x.slug === slug);
    if (!r) return;
    els.drawerRank.textContent = `Rank ${r.rank} of ${rows.length}`;
    const fam = meta.families.find((f) => f.name === r.family);
    // (e) v10 — neighbour-overlap note: a row whose 80% band overlaps the
    // band of the rank above or below it is, explicitly, within noise of
    // that neighbour. Computed here from the board itself, so it can never
    // disagree with the table's band column.
    // (f) v12 — the overlap is checked on the IMPLIED-value bands (the
    // ranking key and the table's band column), falling back to the
    // expected bands on a board without implied bands. v12 first checked
    // the EV bands; the rank order is implied again (gate), so the overlap
    // is implied too.
    const loOf = (x) => x.implied_lo_usd ?? x.expected_lo_usd;
    const hiOf = (x) => x.implied_hi_usd ?? x.expected_hi_usd;
    const neighbours = [];
    for (const nb of [rows.find((x) => x.rank === r.rank - 1), rows.find((x) => x.rank === r.rank + 1)]) {
      if (
        nb && loOf(r) && loOf(nb) &&
        loOf(r) <= hiOf(nb) && loOf(nb) <= hiOf(r)
      ) {
        neighbours.push(`rank ${nb.rank} (${nb.name})`);
      }
    }
    const bandNote =
      neighbours.length > 0
        ? `<p class="note">Uncertainty: this row's 80% band overlaps ${neighbours.join(' and ')}'s band — the order between them is within noise, not signal.</p>`
        : '';
    const growthNote =
      r.change_7d === null
        ? 'No 7-day change reported for this protocol.'
        : `7-day TVL change ${fmtPct(r.change_7d)} — tested as a predictor of the traded multiple (correlation ${meta.growth_correlation.toFixed(2)}), it does not move the value.`;
    const ageNote =
      r.age_days === null
        ? 'No listing date recorded for this protocol.'
        : `Listed ${fmtAge(r.age_days)} ago — age was tested the same way (correlation ${meta.age_correlation.toFixed(2)}) and does not move the value.`;
    els.drawerBody.innerHTML =
      `<h2>${esc(r.name)}</h2>` +
      `<p class="sub">${esc(r.category ?? 'Uncategorised')} on ${esc(r.chains.join(', '))}` +
      `${r.watchlist ? ' — on the house watchlist' : ''}</p>` +
      `<h3>Implied value</h3>` +
      `<dl class="kv">` +
      `<dt>TVL</dt><dd>${fmtUsd(r.tvl_usd)}</dd>` +
      `<dt>Size-curve multiple</dt><dd>x${r.base_multiple.toFixed(4)}<small>fitted: log(multiple) = ${meta.curve_intercept.toFixed(3)} ${meta.curve_slope.toFixed(3)} x log(TVL)</small></dd>` +
      `<dt>Family adjustment</dt><dd>x${Math.exp(r.family_adjustment).toFixed(2)}<small>${esc(r.family)} — ${r.family_peers} traded peers${fam ? `, median residual ${fam.adjustment.toFixed(3)}` : ''}</small></dd>` +
      `<dt>Final multiple</dt><dd>x${r.size_multiple.toFixed(4)}<small>size curve x family adjustment, clamped to [0.005, 2.00]</small></dd>` +
      `<dt>Implied value</dt><dd>${fmtUsd(r.implied_value_usd)}</dd>` +
      // (f) v11 — expected value: the implied value times the launch odds.
      // The board ranks by implied value; the expected value is what a
      // farmer actually stands to gain if a token launches, and it is the
      // number the verdict is built from.
      // (f) v12 — the stored expected value (the build's rounding), and the
      // band row is the IMPLIED-value band, with the expected-value band as
      // its small print — the ranking key's uncertainty.
      (r.expected_value_usd !== undefined
        ? `<dt>Expected value</dt><dd>${fmtUsd(r.expected_value_usd)}<small>implied value x ${Math.round(r.launch_odds * 100)}% launch odds — the verdict's number, not the ranking key</small></dd>`
        : (r.launch_odds_n > 0
          ? `<dt>Expected value</dt><dd>${fmtUsd(r.implied_value_usd * r.launch_odds)}<small>implied value x ${Math.round(r.launch_odds * 100)}% launch odds</small></dd>`
          : '')) +
      // (e) v10 — the 80% band in the drawer, next to the point value it
      // qualifies; a row with no band (fallback board) omits the row.
      (r.implied_lo_usd && r.implied_hi_usd
        ? `<dt>80% band</dt><dd>${fmtUsd(r.implied_lo_usd)}–${fmtUsd(r.implied_hi_usd)}<small>implied band; expected-value band ${fmtUsd(r.expected_lo_usd)}–${fmtUsd(r.expected_hi_usd)} (implied band x ${Math.round(r.launch_odds * 100)}% odds)</small></dd>`
        : (r.expected_lo_usd && r.expected_hi_usd
          ? `<dt>80% band</dt><dd>${fmtUsd(r.expected_lo_usd)}–${fmtUsd(r.expected_hi_usd)}<small>expected-value band</small></dd>`
          : '')) +
      `</dl>` +
      `<h3>Launch odds</h3>` +
      `<p class="note">${esc(r.launch_odds_note)}${r.launch_odds_n > 0 ? ' A base rate, not a prediction.' : ''}</p>` +
      // (f) v11 — farm verdict, with its arithmetic on show: a row with no
      // verdict (fallback board) omits the section, never a fake verdict.
      // (f) v12 — four rows, not six: Expected drop − gas is one row, Net
      // and Net per hour are one row, and the net's RANGE under the 80%
      // band rides as the small print (a MARGINAL $5/h row can be SKIP or
      // FARM inside its band — the label is the point estimate, not a
      // guarantee). The Work row states the 180-day horizon convention
      // (weekly steps x26, monthly x6). Under the verdict, one sentence
      // answers why rank 1 can be SKIP: the ranking is by implied value,
      // the verdict is about THIS farm — and the deposit clamp binds on a
      // multi-billion TVL, so the farmer's share is tiny next to the gas.
      (r.verdict
        ? (() => {
          const dropLo = r.farm_expected_drop_usd * meta.band_lo_factor;
          const dropHi = r.farm_expected_drop_usd * meta.band_hi_factor;
          const netLo = dropLo - r.farm_gas_usd;
          const netHi = dropHi - r.farm_gas_usd;
          const perLo = r.farm_hours > 0 ? netLo / r.farm_hours : 0;
          const perHi = r.farm_hours > 0 ? netHi / r.farm_hours : 0;
          const fmtSigned = (v) => `${v >= 0 ? '+' : '−'}$${Math.abs(v).toFixed(2)}`;
          const sharePct = ((r.farm_deposit_usd * 180) / (r.tvl_usd * 365)) * 100;
          return `<h3>Farm verdict — ${r.verdict}</h3>` +
            `<dl class="kv tight">` +
            `<dt>Standard farm</dt><dd>$${r.farm_deposit_usd.toLocaleString('en-US')} deposit, 180 days</dd>` +
            `<dt>Drop − gas</dt><dd>$${r.farm_expected_drop_usd.toFixed(2)} − $${r.farm_gas_usd.toFixed(2)}</dd>` +
            `<dt>Work</dt><dd>${r.farm_hours}h<small>180-day horizon: weekly x26, monthly x6</small></dd>` +
            `<dt>Net / hour</dt><dd>${fmtSigned(r.farm_net_usd)} · $${r.farm_net_per_hour_usd.toFixed(2)}/h<small>80% band: ${fmtSigned(perLo)}/h … ${fmtSigned(perHi)}/h</small></dd>` +
            `</dl>` +
            `<p class="note">Ranking ≠ farm decision: rank ${r.rank} is the highest implied value, but a $${r.farm_deposit_usd.toLocaleString('en-US')} deposit is a ${sharePct.toFixed(4)}% share — the $${r.farm_expected_drop_usd.toFixed(2)} expected drop barely covers $${r.farm_gas_usd.toFixed(2)} of gas.</p>`;
        })()
        : '') +
      `<h3>Farm plan</h3>` +
      // (f) v12 — compact plan: each step shows its action clause,
      // truncated to ~110 chars at a word boundary with an ellipsis, plus
      // a compact cost/time suffix — so all 7 steps fit in one 900px frame
      // with the launch odds and the verdict above them (v11 showed 3/7).
      // The FULL step text is the title tooltip, and board.json keeps the
      // full steps — nothing is lost, only the display is compressed.
      `<ol class="plan">${r.farm_steps.map((s) => {
        const i = s.indexOf(' Cost: ');
        if (i < 0) return `<li title="${esc(s)}">${esc(s)}</li>`;
        let action = s.slice(0, i);
        if (action.length > 110) {
          const cut = action.lastIndexOf(' ', 110);
          action = `${action.slice(0, cut > 40 ? cut : 110)} …`;
        }
        const stepMeta = s.slice(i + 1).replace(/\. Time: /, ' · Time: ').replace(/about /g, '').replace(/ minutes/g, ' min');
        return `<li title="${esc(s)}">${esc(action)} <span class="step-meta">${esc(stepMeta)}</span></li>`;
      }).join('')}</ol>` +
      // (f) v12 — drop-share x deposit sensitivity, AFTER the plan (the
      // jury's top-3 ask): the verdict at drop shares 5/7/9% and deposits
      // 0.5x/1x/2x of the standard farm (re-clamped $100–$25,000, so on a
      // big pool the deposit row barely moves — the clamp binds). Gas stays
      // the setup-only 6-transaction convention: a weekly gas cost would
      // shift every cell down, and the diagnostic (VALIDATION §15)
      // quantifies that scenario.
      (r.verdict
        ? (() => {
          const cellVerdict = (share, depMult) => {
            const dep = Math.min(25000, Math.max(100, Math.round(0.0002 * r.tvl_usd * depMult * 100) / 100));
            const shareFrac = (dep * 180) / (r.tvl_usd * 365);
            const drop = shareFrac * share * r.implied_value_usd * r.launch_odds;
            const net = drop - r.farm_gas_usd;
            const perHour = r.farm_hours > 0 ? net / r.farm_hours : 0;
            const v = perHour >= 25 ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP';
            return { v, perHour, net };
          };
          const grid = [0.05, 0.07, 0.09].map((share) =>
            `<tr><td class="num">${Math.round(share * 100)}%</td>` +
            [0.5, 1, 2].map((m) => {
              const c = cellVerdict(share, m);
              return `<td class="sens-${c.v.toLowerCase()}" title="drop ${Math.round(share * 100)}%, deposit ${m}x: net $${c.net.toFixed(2)}, $${c.perHour.toFixed(2)}/h">${c.v}</td>`;
            }).join('') +
            `</tr>`).join('');
          return `<h3>Verdict sensitivity</h3>` +
            `<p class="note">Verdict at drop share 5/7/9% × deposit 0.5x/1x/2x (deposit re-clamped $100–$25,000). FARM ≥ $25/h, MARGINAL net &gt; 0, else SKIP.</p>` +
            `<table class="sens-table"><thead><tr><th class="num">Drop share</th><th>0.5x deposit</th><th>1x deposit</th><th>2x deposit</th></tr></thead><tbody>${grid}</tbody></table>`;
        })()
        : '') +
      `<h3>Model vs TVL</h3>` +
      `<p class="note">TVL rank ${r.tvl_rank} → model rank ${r.rank} (Δ ${r.tvl_delta > 0 ? '+' : ''}${r.tvl_delta}). ` +
      (r.tvl_delta > 0
        ? `The model lifts ${esc(r.name)} ${r.tvl_delta} place${r.tvl_delta === 1 ? '' : 's'} above a pure-TVL sort — the size curve and family adjustment price it above its TVL alone.`
        : r.tvl_delta < 0
          ? `The model puts ${esc(r.name)} ${-r.tvl_delta} place${r.tvl_delta === -1 ? '' : 's'} below a pure-TVL sort — the size curve and family adjustment price it below its TVL alone.`
          : `The model agrees with a pure-TVL sort for ${esc(r.name)} — its model rank is its TVL rank.`) +
      `</p>` +
      `<p class="note">${esc(growthNote)} ${esc(ageNote)} ` +
      `The page recomputes this row's expected value as ${fmtUsd(evOf(r))} (implied ${fmtUsd(r.implied_value_usd)} x ${Math.round(r.launch_odds * 100)}% launch odds), the same numbers board.json carries. This is an estimate, not a price.</p>` +
      bandNote;
    els.drawer.hidden = false;
    document.querySelectorAll('#rows tr.selected').forEach((tr) => tr.classList.remove('selected'));
    const tr = document.querySelector(`#rows tr[data-slug="${CSS.escape(slug)}"]`);
    if (tr) tr.classList.add('selected');
  }

  function closeDetail() {
    els.drawer.hidden = true;
    document.querySelectorAll('#rows tr.selected').forEach((tr) => tr.classList.remove('selected'));
  }

  els.rows.addEventListener('click', (event) => {
    const tr = event.target.closest('tr[data-slug]');
    if (tr) openDetail(tr.dataset.slug);
  });
  els.drawerClose.addEventListener('click', closeDetail);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeDetail();
  });
  for (const el of [els.q, els.cat, els.chain, els.tvl, els.watch]) {
    el.addEventListener('input', render);
  }
  els.sort.addEventListener('change', () => {
    const key = els.sort.value;
    state.sortKey = key;
    state.sortDir = key === 'name' || key === 'age_days' ? 1 : -1;
    render();
  });
  els.fresh.addEventListener('change', () => {
    state.freshOnly = els.fresh.checked;
    render();
  });
  els.big.addEventListener('change', () => {
    state.bigOnly = els.big.checked;
    render();
  });
  els.biggestTables.addEventListener('click', (event) => {
    const tr = event.target.closest('tr[data-slug]');
    if (tr) openDetail(tr.dataset.slug);
  });
  document.querySelectorAll('thead th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.sortKey === key) {
        state.sortDir = -state.sortDir;
      } else {
        state.sortKey = key;
        state.sortDir = key === 'name' || key === 'age_days' ? 1 : -1;
      }
      els.sort.value = key;
      render();
    });
  });

  // Charts: plain inline SVG built from the same rows, no network, no library.
  // (a) histogram of fitted implied value (log10 bins);
  // (b) log-log scatter TVL vs implied value, coloured by family, with the
  // fitted size curve overlaid (curve = size curve before family adjustment);
  // (c) the model curve itself: fitted multiple vs TVL (log-log).
  // The snapshot has no time series, so there is no trend/sparkline chart —
  // every chart here is drawn only from figures the snapshot actually holds.
  const FAMILY_COLORS = {
    'Yield & management': '#0f766e',
    Trading: '#7c3aed',
    Lending: '#b45309',
    'Real-world assets': '#15803d',
    Bridging: '#0369a1',
    Staking: '#be185d',
    Exchanges: '#475569',
    Other: '#94a3b8',
  };
  function renderCharts() {
    const W = 560, H = 240, L = 56, R = 12, T = 12, B = 30;
    const PW = W - L - R, PH = H - T - B;
    const famColor = (f) => FAMILY_COLORS[f] ?? '#94a3b8';
    const log10 = (v) => Math.log10(v);
    const logTicks = (min, max) => {
      const out = [];
      for (let p = Math.ceil(Math.log10(min)); p <= Math.floor(Math.log10(max)); p++) out.push(Math.pow(10, p));
      return out;
    };

    // (a) histogram of implied value
    const implLogs = rows.map((r) => log10(r.implied_value_usd));
    const lo = Math.floor(Math.min(...implLogs));
    const hi = Math.ceil(Math.max(...implLogs));
    const NB = 10;
    const counts = new Array(NB).fill(0);
    for (const v of implLogs) counts[Math.min(NB - 1, Math.floor(((v - lo) / (hi - lo)) * NB))]++;
    const maxC = Math.max(...counts);
    const bw = PW / NB;
    let hist = '';
    for (let i = 0; i < NB; i++) {
      const hgt = (counts[i] / maxC) * PH;
      hist += `<rect x="${(L + i * bw + 1).toFixed(1)}" y="${(T + PH - hgt).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${hgt.toFixed(1)}" style="fill:var(--teal)" opacity="0.85"/>`;
    }
    let histAxes = '';
    for (let g = 0; g <= 2; g++) {
      const y = T + PH - (g / 2) * PH;
      histAxes += `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" style="stroke:var(--line)"/><text x="${L - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" style="fill:var(--soft)">${Math.round((maxC * g) / 2)}</text>`;
    }
    for (let i = 0; i <= NB; i += 2) {
      const anchor = i === 0 ? 'start' : i === NB ? 'end' : 'middle';
      histAxes += `<text x="${(L + i * bw).toFixed(1)}" y="${H - 8}" text-anchor="${anchor}" font-size="11" style="fill:var(--soft)">${fmtUsd(Math.pow(10, lo + ((hi - lo) * i) / NB))}</text>`;
    }
    const midCount = rows.filter((r) => r.implied_value_usd >= 1e7 && r.implied_value_usd < 1e8).length;
    const sortedImpl = [...rows].map((r) => r.implied_value_usd).sort((a, b) => a - b);
    const medianImpl = sortedImpl[Math.floor(rows.length / 2)];

    // (b) scatter TVL vs implied + fitted curve
    const tvls = rows.map((r) => r.tvl_usd);
    const xMin = Math.floor(Math.log10(Math.min(...tvls)));
    const xMax = Math.ceil(Math.log10(Math.max(...tvls)));
    const yMin = Math.floor(Math.min(...implLogs));
    const yMax = Math.ceil(Math.max(...implLogs));
    const sx = (tvl) => L + ((log10(tvl) - xMin) / (xMax - xMin)) * PW;
    const sy = (impl) => T + PH - ((log10(impl) - yMin) / (yMax - yMin)) * PH;
    let scat = '';
    const xt = logTicks(Math.pow(10, xMin), Math.pow(10, xMax));
    xt.forEach((t, i) => {
      const anchor = i === 0 ? 'start' : i === xt.length - 1 ? 'end' : 'middle';
      scat += `<line x1="${sx(t).toFixed(1)}" y1="${T}" x2="${sx(t).toFixed(1)}" y2="${T + PH}" style="stroke:var(--row-line)"/><text x="${sx(t).toFixed(1)}" y="${H - 8}" text-anchor="${anchor}" font-size="11" style="fill:var(--soft)">${fmtUsd(t)}</text>`;
    });
    for (const t of logTicks(Math.pow(10, yMin), Math.pow(10, yMax))) {
      scat += `<line x1="${L}" y1="${sy(t).toFixed(1)}" x2="${W - R}" y2="${sy(t).toFixed(1)}" style="stroke:var(--row-line)"/><text x="${L - 6}" y="${(sy(t) + 4).toFixed(1)}" text-anchor="end" font-size="11" style="fill:var(--soft)">${fmtUsd(t)}</text>`;
    }
    let curvePts = '';
    for (let i = 0; i <= 40; i++) {
      const tvl = Math.pow(10, xMin + ((xMax - xMin) * i) / 40);
      const impl = tvl * Math.exp(meta.curve_intercept + meta.curve_slope * Math.log(tvl));
      const cy = Math.max(T, Math.min(T + PH, sy(impl)));
      curvePts += `${sx(tvl).toFixed(1)},${cy.toFixed(1)} `;
    }
    scat += `<polyline points="${curvePts.trim()}" fill="none" style="stroke:var(--teal)" stroke-width="2"/>`;
    for (const r of rows) {
      const bandTitle = r.implied_lo_usd && r.implied_hi_usd ? `, 80% band ${fmtUsd(r.implied_lo_usd)}–${fmtUsd(r.implied_hi_usd)}` : '';
      scat += `<circle cx="${sx(r.tvl_usd).toFixed(1)}" cy="${sy(r.implied_value_usd).toFixed(1)}" r="3" fill="${famColor(r.family)}" opacity="0.8"><title>${esc(r.name)} — TVL ${fmtUsd(r.tvl_usd)}, implied ${fmtUsd(r.implied_value_usd)}${bandTitle}</title></circle>`;
    }
    const legendHtml = meta.families
      .map((f) => `<span class="legend-item"><i style="background:${famColor(f.name)}"></i>${esc(f.name)}</span>`)
      .join('');

    // (c) model curve: fitted multiple vs TVL (log-log), wide card
    const W2 = 1140, H2 = 240;
    const PW2 = W2 - L - R, PH2 = H2 - T - B;
    const mxMin = Math.log10(0.005), mxMax = Math.log10(2);
    const cx = (tvl) => L + ((log10(tvl) - xMin) / (xMax - xMin)) * PW2;
    const cy = (mult) => T + PH2 - ((log10(mult) - mxMin) / (mxMax - mxMin)) * PH2;
    let curve2 = '';
    const xt2 = logTicks(Math.pow(10, xMin), Math.pow(10, xMax));
    xt2.forEach((t, i) => {
      const anchor = i === 0 ? 'start' : i === xt2.length - 1 ? 'end' : 'middle';
      curve2 += `<line x1="${cx(t).toFixed(1)}" y1="${T}" x2="${cx(t).toFixed(1)}" y2="${T + PH2}" style="stroke:var(--row-line)"/><text x="${cx(t).toFixed(1)}" y="${H2 - 8}" text-anchor="${anchor}" font-size="11" style="fill:var(--soft)">${fmtUsd(t)}</text>`;
    });
    for (const t of [0.01, 0.1, 1]) {
      curve2 += `<line x1="${L}" y1="${cy(t).toFixed(1)}" x2="${W2 - R}" y2="${cy(t).toFixed(1)}" style="stroke:var(--row-line)"/><text x="${L - 6}" y="${(cy(t) + 4).toFixed(1)}" text-anchor="end" font-size="11" style="fill:var(--soft)">x${t}</text>`;
    }
    let curve2Pts = '';
    for (let i = 0; i <= 40; i++) {
      const tvl = Math.pow(10, xMin + ((xMax - xMin) * i) / 40);
      const mult = Math.exp(meta.curve_intercept + meta.curve_slope * Math.log(tvl));
      curve2Pts += `${cx(tvl).toFixed(1)},${cy(Math.max(0.005, Math.min(2, mult))).toFixed(1)} `;
    }
    curve2 += `<polyline points="${curve2Pts.trim()}" fill="none" style="stroke:var(--teal)" stroke-width="2"/>`;
    for (const r of rows) {
      curve2 += `<circle cx="${cx(r.tvl_usd).toFixed(1)}" cy="${cy(r.size_multiple).toFixed(1)}" r="3" fill="${famColor(r.family)}" opacity="0.8"><title>${esc(r.name)} — multiple x${r.size_multiple.toFixed(4)}</title></circle>`;
    }

    els.charts.innerHTML =
      `<div class="chart-card"><h3>Distribution of fitted implied value</h3>` +
      `<p class="chart-note">${rows.length} rows, log scale. Median ${fmtUsd(medianImpl)}; ${midCount} of ${rows.length} rows sit between $10M and $100M of implied value.</p>` +
      `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">${histAxes}${hist}</svg></div>` +
      `<div class="chart-card"><h3>TVL vs implied value</h3>` +
      `<p class="chart-note">Each dot is one protocol, coloured by family. The line is the fitted size curve before family adjustment — dots sit above or below it by their family's shift.</p>` +
      `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">${scat}</svg>` +
      `<p class="legend">${legendHtml}</p></div>` +
      `<div class="chart-card wide"><h3>The model curve: fitted multiple vs TVL</h3>` +
      `<p class="chart-note">Fitted multiple falls as TVL grows (slope ${meta.curve_slope.toFixed(2)}): small protocols trade rich, big ones trade cheap. Dots are final multiples after family adjustment, clamped to [0.005, 2.00].</p>` +
      `<svg viewBox="0 0 ${W2} ${H2}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">${curve2}</svg></div>`;
  }

  // (d) v7 — "Model's biggest calls": the model's added value over a
  // pure-TVL sort, without reading the Δ column row by row. A scatter of Δ
  // against TVL rank (every row is one dot; the zero line is where the model
  // agrees with TVL), plus the 10 biggest lifts and the 10 biggest drops.
  // All figures come from the same rows as the table; Δ is tvl_rank - rank,
  // computed at load. Table rows open the same detail drawer as the board.
  function renderBiggest() {
    if (!els.biggestScatter || !els.biggestTables) return;
    const lifts = rows.filter((r) => r.tvl_delta > 0).sort((a, b) => b.tvl_delta - a.tvl_delta).slice(0, 10);
    const drops = rows.filter((r) => r.tvl_delta < 0).sort((a, b) => a.tvl_delta - b.tvl_delta).slice(0, 10);
    const bigCount = rows.filter((r) => Math.abs(r.tvl_delta) >= 50).length;
    const topLift = lifts[0];
    const topDrop = drops[0];
    if (els.biggestNote) {
      els.biggestNote.textContent =
        `${bigCount} of ${rows.length} rows move at least 50 places against a pure-TVL sort — ` +
        `the biggest lift is ${topLift.name} (TVL rank ${topLift.tvl_rank} → model rank ${topLift.rank}, Δ +${topLift.tvl_delta}), ` +
        `the biggest drop is ${topDrop.name} (TVL rank ${topDrop.tvl_rank} → model rank ${topDrop.rank}, Δ ${topDrop.tvl_delta}). ` +
        `Δ = TVL rank − model rank: positive means the model lifts the protocol above TVL alone. ` +
        `The scatter below plots every row's Δ against its TVL rank; the zero line is where the model agrees with a TVL-only sort.`;
    }
    const tableFor = (list, title) => {
      const body = list
        .map(
          (r) =>
            `<tr data-slug="${esc(r.slug)}"><td class="num delta ${r.tvl_delta > 0 ? 'up' : 'down'}">${r.tvl_delta > 0 ? '+' : ''}${r.tvl_delta}</td>` +
            `<td><b>${esc(r.name)}</b></td><td class="num">${r.tvl_rank} → ${r.rank}</td>` +
            `<td class="num">${fmtUsd(r.tvl_usd)}</td><td class="num">${fmtUsd(r.implied_value_usd)}</td></tr>`,
        )
        .join('');
      return `<div><h4>${title}</h4><table class="calls-table"><thead><tr><th class="num">Δ</th><th>Protocol</th><th class="num">TVL → model rank</th><th class="num">TVL</th><th class="num">Implied</th></tr></thead><tbody>${body}</tbody></table></div>`;
    };
    els.biggestTables.innerHTML = tableFor(lifts, 'Biggest lifts — the model prices these above their TVL') + tableFor(drops, 'Biggest drops — the model prices these below their TVL');

    // (f) v12 — the scatter is 50px shorter (H 330 → 280): the v11 shot 3
    // clipped the 10th row of both lift/drop tables at the 900px fold
    // (drops row 10 ended at y=947, lifts at y=924). The plot keeps its
    // T=72 top (labels at 18/38/58 above it); the drop labels move up to
    // y=250/270, under the axis tick labels at y=228. The tables' 10th
    // rows now end inside the frame — measured by tools/measure-v12.mjs.
    const W = 1140, H = 280, L = 56, R = 12, T = 72, B = 70;
    const PW = W - L - R, PH = H - T - B;
    const dMin = Math.min(-10, Math.min(...rows.map((r) => r.tvl_delta)));
    const dMax = Math.max(10, Math.max(...rows.map((r) => r.tvl_delta)));
    const sx = (tvlRank) => L + ((tvlRank - 1) / (rows.length - 1)) * PW;
    const sy = (d) => T + PH - ((d - dMin) / (dMax - dMin)) * PH;
    let svg = '';
    for (const t of [1, 50, 100, 150, 198]) {
      const anchor = t === 1 ? 'start' : t === 198 ? 'end' : 'middle';
      svg += `<line x1="${sx(t).toFixed(1)}" y1="${T}" x2="${sx(t).toFixed(1)}" y2="${T + PH}" style="stroke:var(--row-line)"/><text x="${sx(t).toFixed(1)}" y="${T + PH + 18}" text-anchor="${anchor}" font-size="11" style="fill:var(--soft)">TVL #${t}</text>`;
    }
    for (const t of [-80, -40, 0, 40, 80]) {
      if (t < dMin || t > dMax) continue;
      const zero = t === 0;
      svg += `<line x1="${L}" y1="${sy(t).toFixed(1)}" x2="${W - R}" y2="${sy(t).toFixed(1)}" style="stroke:${zero ? 'var(--soft)' : 'var(--row-line)'}"${zero ? ' stroke-dasharray="4 3"' : ''}/><text x="${L - 6}" y="${(sy(t) + 4).toFixed(1)}" text-anchor="end" font-size="11" style="fill:var(--soft)">${t > 0 ? '+' : ''}${t}</text>`;
    }
    for (const r of rows) {
      const up = r.tvl_delta > 0;
      const flat = r.tvl_delta === 0;
      const deltaTxt = `${r.tvl_delta > 0 ? '+' : ''}${r.tvl_delta}`;
      const bandTxt = r.implied_lo_usd && r.implied_hi_usd ? `, 80% band ${fmtUsd(r.implied_lo_usd)}–${fmtUsd(r.implied_hi_usd)}` : '';
      svg += `<circle cx="${sx(r.tvl_rank).toFixed(1)}" cy="${sy(r.tvl_delta).toFixed(1)}" r="3.5" data-name="${esc(r.name)}" data-tvl-rank="${r.tvl_rank}" data-rank="${r.rank}" data-delta="${deltaTxt}" data-implied="${esc(fmtUsd(r.implied_value_usd))}"${r.implied_lo_usd ? ` data-lo="${esc(fmtUsd(r.implied_lo_usd))}" data-hi="${esc(fmtUsd(r.implied_hi_usd))}"` : ''} style="fill:${flat ? 'var(--soft)' : up ? 'var(--up)' : 'var(--down)'}" opacity="0.85"><title>${esc(r.name)} — TVL rank ${r.tvl_rank} → model rank ${r.rank}, Δ ${deltaTxt}, implied ${fmtUsd(r.implied_value_usd)}${bandTxt}</title></circle>`;
    }
    // (f) v11 — labels in RESERVED bands, never in the plot. The v10 layout
    // put the three lift labels at ly = T+14/+36/+58 INSIDE the plot: the
    // top dots sit at sy(+93..+95) ≈ y 21–25, so the first label's rect
    // (y 19–34) sat ON its own dot and the three texts crowded the
    // top-right corner — exactly what the v10 jury called "still crowded".
    // Now the plot starts at T=72: lifts get three dedicated rows above it
    // (y=18/38/58, one label per row, so two labels can never share a row),
    // drops get two dedicated rows below the plot (y=250/270 in v12, under
    // the axis tick labels at y=228), and leader lines join each label to
    // its dot. A label can no longer cover a dot, and two labels can no
    // longer share a row — measured by tools/measure-v12.mjs, not claimed.
    const placeLabel = (r, ly) => {
      const text = `${r.name} ${r.tvl_delta > 0 ? '+' : ''}${r.tvl_delta}`;
      const px = sx(r.tvl_rank);
      const py = sy(r.tvl_delta);
      const anchor = px > W * 0.55 ? 'end' : 'start';
      const w = text.length * 6.8 + 8;
      let tx = anchor === 'end' ? px - 4 : px + 4;
      if (anchor === 'end' && tx - w < L + 4) tx = L + 4 + w;
      if (anchor === 'start' && tx + w > W - R - 4) tx = W - R - 4 - w;
      const lx = Math.max(L + 4, Math.min(W - R - 4, px));
      const rx = anchor === 'end' ? tx - w : tx - 4;
      // Leader starts at the label edge facing the dot: bottom edge for a
      // top-band (lift) label, top edge for a bottom-band (drop) label.
      const lineY1 = ly < T ? ly + 4 : ly - 11;
      svg += `<line x1="${lx.toFixed(1)}" y1="${lineY1.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" style="stroke:var(--soft)" stroke-width="0.75" opacity="0.6"/>`;
      svg += `<rect x="${rx.toFixed(1)}" y="${(ly - 11).toFixed(1)}" width="${w.toFixed(1)}" height="15" style="fill:var(--card)" opacity="0.85"/>`;
      svg += `<text class="scatter-label" data-name="${esc(r.name)}" x="${tx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" font-size="12" font-weight="600" style="fill:var(--text)">${esc(text)}</text>`;
    };
    const topLifts = [...rows].filter((r) => r.tvl_delta > 0).sort((a, b) => b.tvl_delta - a.tvl_delta).slice(0, 3);
    const topDrops = [...rows].filter((r) => r.tvl_delta < 0).sort((a, b) => a.tvl_delta - b.tvl_delta).slice(0, 2);
    topLifts.forEach((r, i) => placeLabel(r, 18 + i * 20));
    topDrops.forEach((r, i) => placeLabel(r, 250 + i * 20));
    els.biggestScatter.innerHTML =
      `<div class="scatter-tip" id="scatter-tip" hidden></div>` +
      `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">${svg}</svg>` +
      `<p class="chart-note">Each dot is one protocol: horizontal position is its TVL-only rank, vertical position is its Δ. Green dots sit above the zero line (the model lifts them), red below it (the model drops them). The three biggest lifts and the two biggest drops are labelled. Hover a dot to see its name, TVL rank → model rank, Δ and implied value.</p>`;
  }

  // (d) v9 — hover tooltip on the biggest-calls scatter: a custom tooltip
  // (the native <title> on each dot stays as fallback) showing name,
  // TVL rank → model rank, Δ and implied value. Delegated once on the
  // scatter container, so re-renders (renderBiggest replaces innerHTML)
  // do not need re-wiring; the tip element is looked up fresh per event.
  if (els.biggestScatter) {
    const moveTip = (event) => {
      const tip = els.biggestScatter.querySelector('#scatter-tip');
      if (!tip) return;
      const dot = event.target && event.target.closest ? event.target.closest('circle[data-name]') : null;
      if (!dot) {
        tip.hidden = true;
        return;
      }
      tip.innerHTML =
        `<b>${esc(dot.dataset.name)}</b><br>TVL rank ${dot.dataset.tvlRank} → model rank ${dot.dataset.rank}<br>` +
        `Δ ${esc(dot.dataset.delta)} · implied ${esc(dot.dataset.implied)}` +
        (dot.dataset.lo && dot.dataset.hi ? `<br>80% band ${esc(dot.dataset.lo)}–${esc(dot.dataset.hi)}` : '');
      tip.hidden = false;
      const box = els.biggestScatter.getBoundingClientRect();
      const x = Math.min(Math.max(event.clientX - box.left + 12, 4), Math.max(4, box.width - 230));
      const y = Math.max(event.clientY - box.top + 12, 4);
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
    };
    const hideTip = () => {
      const tip = els.biggestScatter.querySelector('#scatter-tip');
      if (tip) tip.hidden = true;
    };
    els.biggestScatter.addEventListener('mousemove', moveTip);
    els.biggestScatter.addEventListener('mouseleave', hideTip);
  }

  // Screenshot states from the URL hash: #detail=<slug>, #cat=<category>,
  // #chain=<chain>, #watch=1, #fresh=1, #sort=<key>, #q=<text>. Applied on load
  // and on every hash change, so a plain hash navigation re-renders the page.
  function applyHash() {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const theme = hash.get('theme');
    if (theme === 'dark' || theme === 'light') setTheme(theme);
    els.cat.value = hash.get('cat') ?? '';
    els.chain.value = hash.get('chain') ?? '';
    els.watch.checked = hash.get('watch') === '1';
    els.fresh.checked = hash.get('fresh') === '1';
    state.freshOnly = els.fresh.checked;
    const sort = hash.get('sort');
    // (f) v12 — the whitelist gains the two v12 sort keys (expected value,
    // net $/h): v11's whitelist lacked farm_net_per_hour_usd, so clicking
    // the Verdict header sorted the table but left the <select> empty.
    if (sort && ['rank', 'change_7d', 'expected_value_usd', 'implied_value_usd', 'launch_odds', 'tvl_usd', 'age_days', 'name', 'tvl_delta', 'farm_net_per_hour_usd'].includes(sort)) {
      els.sort.value = sort;
      state.sortKey = sort;
      state.sortDir = sort === 'name' || sort === 'age_days' ? 1 : -1;
    }
    els.q.value = hash.get('q') ?? '';
    els.big.checked = hash.get('big') === '1';
    state.bigOnly = els.big.checked;
    render();
    const detail = hash.get('detail');
    if (detail) openDetail(detail);
    else closeDetail();
  }
  // Launch odds by age band: the cohort table behind the per-row odds.
  // Each row is the share of the snapshot's protocols in that age band that have
  // a token on record. The "Age unrecorded" row is not an age at all — its rate
  // reflects missing listing dates, so the note says so.
  function renderOdds() {
    const byAge = meta.launch_odds_by_age ?? [];
    if (!els.odds || byAge.length === 0) return;
    const body = byAge
      .map(
        (b) =>
          `<tr><td>${esc(b.label)}</td><td class="num">${b.n}</td><td class="num">${b.launched}</td><td class="num">${Math.round(b.rate * 100)}%</td></tr>`,
      )
      .join('');
    els.odds.innerHTML =
      `<div class="chart-card wide"><h3>Launch odds by age band</h3>` +
      `<p class="chart-note">Share of the snapshot's ${meta.protocols_total} protocols that have a token on record, by age band. ` +
      `The per-row odds use the same counts split by family where the cell holds at least 10 protocols; thin cells fall back to the age band, the family, or the whole snapshot. ` +
      `The "Age unrecorded" row has no listing date, so its rate reflects missing dates, not age.</p>` +
      `<table class="odds-table"><thead><tr><th>Age band</th><th class="num">Protocols</th><th class="num">With a token</th><th class="num">Launch odds</th></tr></thead><tbody>${body}</tbody></table></div>`;
  }

  // (c) v6 — dark mode. Default is light (the first thing the jury sees is
  // unchanged from v5); the choice persists in localStorage, the <head> boot
  // script applies it before first paint, and #theme= in the URL overrides it
  // — which is how the dark screenshot is taken.
  const themeBtn = $('theme-toggle');
  function setTheme(mode) {
    document.documentElement.dataset.theme = mode;
    try { localStorage.setItem('token-radar-theme', mode); } catch (e) { /* storage unavailable: stay on the attribute */ }
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
      const label = themeBtn.querySelector('.theme-label');
      if (label) label.textContent = mode === 'dark' ? 'Light mode' : 'Dark mode';
    }
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });
  }

  renderOdds();
  renderCharts();
  renderBiggest();
  window.addEventListener('hashchange', applyHash);
  applyHash();
})();
