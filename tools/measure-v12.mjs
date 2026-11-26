// tools/measure-v12.mjs — layout measurements for the v12 jury fixes.
// (Node 22, stdlib + playwright-core from the workspace, like tools/shots.mjs.)
// Usage: node tools/measure-v12.mjs <out-dir>
//   <out-dir> must exist and hold data.js (a built board output dir).
// Reports, at 1440x900:
//   * shot 1: table top y + fully visible board rows (v12 target still 7 —
//     the verdict cell is now two lines, so the hero/evidence/accounting
//     sections above the table were tightened to pay for it); the verdict
//     cell shows the full badge + net (no clipping); the protocol name and
//     its category sub-text have a visible separator; the evidence table
//     carries three correctly-labelled blind-test columns (5-fold CV,
//     Leave-one-out, Walk-forward); the accounting legend fits on one line;
//     the value column shows the implied value with its "expected $X"
//     sub-line (the expected value; the full "implied x odds" wording is in
//     the cell's title — a long sub-line wrapped to 2 lines on $100M+ rows
//     and made rows 1–3 64px tall). v12 first made the expected value the
//     bold number; the gate requires the rank order to be implied, so the
//     bold number is implied again.
//   * shot 2 (dark detail): the drawer covers no topbar text; the Δ, 80%
//     band and TVL-range controls sit fully left of the 400px drawer; the
//     integrity strip's text ends left of the drawer AND its checksum is
//     really verified (data-checksum="verified"); launch odds + farm
//     verdict + ALL 7 farm plan steps are inside the drawer body after the
//     scroll (v11 showed 3/7); the verdict-sensitivity grid is present.
//   * shot 3: scatter-label bounding boxes — pairwise overlaps (want 0),
//     labels overflowing the SVG (want 0), label-vs-dot overlaps (want 0),
//     and BOTH lift/drop tables' 10th rows fully inside the 900px frame
//     (v11 clipped drops row 10 at y=947, lifts at y=924).
// Exit 0 when all of the above hold; exit 1 otherwise.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = process.argv[2];
if (!outDir) {
  console.error('usage: node tools/measure-v12.mjs <out-dir>');
  console.error('  <out-dir> is the built board output dir (it must hold data.js).');
  process.exit(1);
}
if (!existsSync(join(outDir, 'data.js'))) {
  console.error(`tools/measure-v12.mjs: ${outDir} holds no data.js — pass the built board output dir, not the dashboard/ dir.`);
  process.exit(1);
}

let firefox;
try {
  ({ firefox } = await import('playwright-core'));
} catch {
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  const here = fileURLToPath(new URL('.', import.meta.url));
  const candidates = [join(here, '..', '..', 'shot-tools'), join(here, '..', '..'), join(here, '..')];
  let resolved = null;
  for (const dir of candidates) {
    try { resolved = require.resolve('playwright-core', { paths: [dir] }); break; } catch { /* next */ }
  }
  if (resolved === null) { console.error('playwright-core not found'); process.exit(1); }
  ({ firefox } = require(resolved));
}

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
  const file = join(outDir, path === '' ? 'index.html' : path);
  try {
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const browser = await firefox.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const jsErrors = [];
page.on('pageerror', (e) => jsErrors.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') jsErrors.push(m.text().slice(0, 200)); });

let failed = false;
// Shot 1: hero + table.
await page.goto(`http://127.0.0.1:${port}/dashboard/index.html`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelectorAll('#rows tr').length > 0, null, { timeout: 30000 });
// The checksum is verified async (crypto.subtle); wait for it to settle so
// shot 1's strip is measured in its final state.
await page.waitForFunction(() => document.getElementById('integrity')?.dataset.checksum === 'verified', null, { timeout: 5000 }).catch(() => {});
const s1 = await page.evaluate(() => {
  const topbar = document.querySelector('.topbar').getBoundingClientRect();
  const thead = document.querySelector('#board thead').getBoundingClientRect();
  const rows = [...document.querySelectorAll('#rows tr')].map((tr) => tr.getBoundingClientRect());
  const full = rows.filter((r) => r.bottom <= 900 && r.top >= 0).length;
  const partial = rows.filter((r) => r.top < 900 && r.bottom > 900).length;
  const rowHeights = rows.slice(0, 8).map((r) => Math.round(r.height));
  // v12 — the verdict cell: badge + net must both be fully visible (no
  // clipping). The cell's scrollWidth must not exceed its clientWidth, and
  // the net span's right edge must sit inside the cell.
  const verdict = [...document.querySelectorAll('#rows tr td.verdict')].slice(0, 8).map((td) => {
    const badge = td.querySelector('.vbadge');
    const net = td.querySelector('.vnet');
    const badgeRect = badge?.getBoundingClientRect();
    const netRect = net?.getBoundingClientRect();
    return {
      badge: badge?.textContent ?? '',
      badgeFull: Boolean(badgeRect) && badgeRect.right <= td.getBoundingClientRect().right + 1,
      netText: net?.textContent ?? '',
      netFull: Boolean(netRect) && netRect.right <= td.getBoundingClientRect().right + 1,
      twoLines: Boolean(badgeRect && netRect) && netRect.top > badgeRect.bottom - 2,
    };
  });
  // v12 — the name separator: the " · " is its own text node between the
  // <b> and the category <span> (the last span in the cell), so the gap
  // between the name and the category must be > 0 and the cell text must
  // contain " · " — on every row, with or without a Fresh tag.
  const nameGap = [...document.querySelectorAll('#rows tr td.name')].slice(0, 8).map((td) => {
    const b = td.querySelector('b').getBoundingClientRect();
    const spans = [...td.querySelectorAll('span')];
    const s = spans[spans.length - 1].getBoundingClientRect();
    return { gap: Math.round(s.left - b.right), sep: td.textContent.includes(' · ') };
  });
  // v12 — the evidence headers name all three blind tests, as separate
  // columns; the accounting legend fits on one line (no overflow).
  const evHeaders = [...document.querySelectorAll('.evidence-table thead th')].map((th) => th.textContent.trim());
  const legend = document.querySelector('.acct-legend');
  const legendFits = Boolean(legend) && legend.scrollWidth <= legend.clientWidth + 1;
  const legendLines = legend ? Math.round(legend.getBoundingClientRect().height / 19) : 0;
  // v12 — the value column shows the implied value (bold) with the
  // "expected $X" sub-line (the expected value, one line).
  const evCell = document.querySelector('#rows tr td.ev');
  const evText = evCell?.textContent ?? '';
  const bandCells = [...document.querySelectorAll('#rows tr td.band')].length;
  const bandSample = document.querySelector('#rows tr td.band')?.textContent ?? '';
  const evidenceRows = document.querySelectorAll('.evidence-table tbody tr').length;
  const evidenceNote = document.querySelector('.evidence .chart-note')?.textContent ?? '';
  return {
    topbarHeight: Math.round(topbar.height),
    tableTop: Math.round(thead.top),
    fullRows: full, partialRows: partial, rowHeights,
    verdict, nameGap, evHeaders, legendFits, legendLines,
    evText, bandCells, bandSample,
    evidenceRows, evidenceHasBrier: /Brier/.test(evidenceNote),
  };
});
console.log(`shot 1: topbar ${s1.topbarHeight}px, table top y=${s1.tableTop}, fully visible rows=${s1.fullRows} (+${s1.partialRows} partial), row heights=${JSON.stringify(s1.rowHeights)}`);
console.log(`  verdict cells: ${s1.verdict.map((v) => `${v.badge}${v.badgeFull ? '' : ' CLIPPED'} / ${v.netText}${v.netFull ? '' : ' CLIPPED'}${v.twoLines ? '' : ' NOT-2-LINE'}`).join(' | ')}`);
console.log(`  name gaps: ${s1.nameGap.map((g) => `${g.gap}px${g.sep ? '' : ' NO-SEP'}`).join(', ')}`);
console.log(`  evidence headers: ${JSON.stringify(s1.evHeaders)}; legend fits one line=${s1.legendFits} (~${s1.legendLines} lines); EV cell="${s1.evText}"; band cells=${s1.bandCells} (sample "${s1.bandSample}"), evidence rows=${s1.evidenceRows}, Brier line=${s1.evidenceHasBrier}`);
if (s1.fullRows < 7) { console.log('  FAIL: fewer than 7 fully visible rows'); failed = true; }
if (s1.verdict.some((v) => !v.badgeFull || !v.netFull || !v.twoLines)) { console.log('  FAIL: a verdict badge or net is clipped, or the cell is not two lines'); failed = true; }
if (s1.nameGap.some((g) => g.gap <= 0 || !g.sep)) { console.log('  FAIL: a protocol name still sticks to its category sub-text'); failed = true; }
if (!(s1.evHeaders.includes('5-fold CV') && s1.evHeaders.includes('Leave-one-out') && s1.evHeaders.includes('Walk-forward'))) { console.log('  FAIL: evidence headers do not name all three blind tests'); failed = true; }
if (!s1.legendFits) { console.log('  FAIL: accounting legend still overflows its line'); failed = true; }
if (!/expected \$/.test(s1.evText)) { console.log('  FAIL: value column has no "expected $X" sub-line'); failed = true; }
if (s1.evidenceRows !== 3 || !s1.evidenceHasBrier) { console.log('  FAIL: evidence table missing or incomplete above the board'); failed = true; }

// Shot 2: dark detail — is topbar text covered by the drawer?
await page.goto(`http://127.0.0.1:${port}/dashboard/index.html#detail=sentora-curator&theme=dark`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !document.getElementById('drawer').hidden, null, { timeout: 30000 });
await page.waitForFunction(() => document.getElementById('integrity')?.dataset.checksum === 'verified', null, { timeout: 5000 }).catch(() => {});
// (f) v11 — same scroll as shots.mjs: drawer to the Launch odds section.
await page.evaluate(() => {
  const h = [...document.querySelectorAll('.drawer-body h3')].find((el) => el.textContent === 'Launch odds');
  h?.scrollIntoView({ block: 'start' });
});
await page.waitForTimeout(300);
const s2 = await page.evaluate(() => {
  const drawer = document.getElementById('drawer').getBoundingClientRect();
  const topbar = document.querySelector('.topbar').getBoundingClientRect();
  // Every topbar child: is its box overlapped by the drawer box?
  const covered = [];
  document.querySelectorAll('.topbar *').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const overlapX = Math.max(0, Math.min(r.right, drawer.right) - Math.max(r.left, drawer.left));
    const overlapY = Math.max(0, Math.min(r.bottom, drawer.bottom) - Math.max(r.top, drawer.top));
    if (overlapX > 2 && overlapY > 2) covered.push(`${el.tagName}.${el.className || el.id} (${Math.round(overlapX)}x${Math.round(overlapY)}px)`);
  });
  const head = document.querySelector('.drawer-head').getBoundingClientRect();
  const rank = document.getElementById('drawer-rank').textContent;
  const bandRow = [...document.querySelectorAll('.drawer-body .kv dt')].some((dt) => dt.textContent === '80% band');
  const note = document.querySelector('.drawer-body')?.textContent.includes('within noise') ?? false;
  // v12 drawer checks: Δ + 80% band columns fully left of the drawer; the
  // TVL-range select fully left of the drawer; the integrity strip's text
  // ends left of the drawer; the checksum is really verified; launch odds
  // + verdict + ALL 7 plan steps visible inside the drawer body; the
  // sensitivity grid is present.
  const body = document.querySelector('.drawer-body');
  const bodyBox = body.getBoundingClientRect();
  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top >= bodyBox.top - 2 && r.bottom <= bodyBox.bottom + 2 && r.height > 0;
  };
  const h3s = [...document.querySelectorAll('.drawer-body h3')].map((el) => el.textContent);
  const farmPlanH = [...document.querySelectorAll('.drawer-body h3')].find((el) => el.textContent === 'Farm plan');
  const steps = [...document.querySelectorAll('.drawer-body ol.plan li')];
  const stepsVisible = steps.filter(visible).length;
  const launchOddsVisible = [...document.querySelectorAll('.drawer-body p.note')].some((p) => /base rate/.test(p.textContent) && visible(p));
  const verdictSection = h3s.some((t) => t.startsWith('Farm verdict'));
  const expectedValueRow = [...document.querySelectorAll('.drawer-body .kv dt')].some((dt) => dt.textContent === 'Expected value');
  const deltaTh = [...document.querySelectorAll('#board thead th')].find((th) => /Δ/.test(th.textContent));
  const deltaCell = document.querySelector('#rows tr td.delta');
  const bandTh = [...document.querySelectorAll('#board thead th')].find((th) => /80% band/.test(th.textContent));
  const bandCell = document.querySelector('#rows tr td.band');
  const tvlSel = document.getElementById('tvl');
  const integ = document.getElementById('integrity');
  const range = document.createRange();
  range.selectNodeContents(integ);
  const integrityTextRight = Math.round(range.getBoundingClientRect().right);
  const checksumState = integ?.dataset.checksum ?? 'missing';
  const sensGrid = document.querySelector('.sens-table');
  const sensRows = sensGrid ? sensGrid.querySelectorAll('tbody tr').length : 0;
  const leftOfDrawer = (el) => Boolean(el) && el.getBoundingClientRect().right <= drawer.left + 1;
  return {
    drawerTop: Math.round(drawer.top), drawerLeft: Math.round(drawer.left), topbarBottom: Math.round(topbar.bottom),
    covered, rank, bandRow, note,
    drawerWidth: Math.round(drawer.width),
    deltaHeaderVisible: leftOfDrawer(deltaTh), deltaCellVisible: leftOfDrawer(deltaCell),
    bandHeaderVisible: leftOfDrawer(bandTh), bandCellVisible: leftOfDrawer(bandCell),
    tvlSelectVisible: leftOfDrawer(tvlSel), tvlSelectRight: Math.round(tvlSel?.getBoundingClientRect().right ?? 0),
    integrityTextRight, checksumState,
    farmPlanVisible: visible(farmPlanH), stepsVisible, totalSteps: steps.length,
    launchOddsVisible, verdictSection, expectedValueRow,
    sensRows,
  };
});
console.log(`shot 2: drawer top=${s2.drawerTop} (topbar bottom=${s2.topbarBottom}), width=${s2.drawerWidth}px, topbar elements covered by drawer: ${s2.covered.length ? s2.covered.join(' | ') : 'none'}, drawer rank="${s2.rank}", band row=${s2.bandRow}, noise note=${s2.note}`);
console.log(`  drawer v12: Δ header visible=${s2.deltaHeaderVisible}, Δ cell visible=${s2.deltaCellVisible}, band header visible=${s2.bandHeaderVisible}, band cell visible=${s2.bandCellVisible}, TVL select visible=${s2.tvlSelectVisible} (right=${s2.tvlSelectRight}), integrity text right=${s2.integrityTextRight} (drawer left=${s2.drawerLeft}), checksum=${s2.checksumState}`);
console.log(`  drawer content: farm plan heading visible=${s2.farmPlanVisible}, plan steps visible=${s2.stepsVisible}/${s2.totalSteps}, launch odds visible=${s2.launchOddsVisible}, verdict section=${s2.verdictSection}, expected-value row=${s2.expectedValueRow}, sensitivity grid rows=${s2.sensRows}`);
if (s2.covered.length > 0) { console.log('  FAIL: drawer still covers topbar text'); failed = true; }
if (!s2.deltaHeaderVisible || !s2.deltaCellVisible) { console.log('  FAIL: drawer still covers the Δ column'); failed = true; }
if (!s2.bandHeaderVisible || !s2.bandCellVisible) { console.log('  FAIL: drawer still covers the 80% band column'); failed = true; }
if (!s2.tvlSelectVisible) { console.log('  FAIL: drawer still covers the TVL-range select'); failed = true; }
if (s2.integrityTextRight > s2.drawerLeft) { console.log('  FAIL: integrity strip text still runs under the drawer'); failed = true; }
if (s2.checksumState !== 'verified') { console.log(`  FAIL: checksum is "${s2.checksumState}", not verified in the browser`); failed = true; }
if (!s2.farmPlanVisible || s2.stepsVisible < 7 || !s2.launchOddsVisible || !s2.verdictSection || !s2.expectedValueRow) { console.log('  FAIL: drawer content not fully visible after scroll (want all 7 plan steps)'); failed = true; }
if (s2.sensRows !== 3) { console.log('  FAIL: verdict-sensitivity grid missing or incomplete'); failed = true; }

// Shot 3: biggest-calls labels.
await page.goto(`http://127.0.0.1:${port}/dashboard/index.html#big=1&theme=light`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelectorAll('#rows tr').length > 0, null, { timeout: 30000 });
await page.evaluate(() => document.querySelector('#biggest')?.scrollIntoView());
await page.waitForTimeout(400);
const s3 = await page.evaluate(() => {
  const svg = document.querySelector('#biggest-scatter svg');
  const svgBox = svg.getBoundingClientRect();
  const labels = [...document.querySelectorAll('#biggest-scatter .scatter-label')].map((t) => {
    const r = t.getBoundingClientRect();
    return { name: t.dataset.name, x: r.left - svgBox.left, y: r.top - svgBox.top, w: r.width, h: r.height, right: r.right - svgBox.left, bottom: r.bottom - svgBox.top };
  });
  const overlaps = [];
  for (let i = 0; i < labels.length; i++) {
    for (let j = i + 1; j < labels.length; j++) {
      const a = labels[i]; const b = labels[j];
      if (a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom) overlaps.push(`${a.name} x ${b.name}`);
    }
  }
  const overflow = labels.filter((l) => l.x < 0 || l.right > svgBox.width || l.y < 0 || l.bottom > svgBox.height).map((l) => l.name);
  // Label rect vs dot centres (dots r=3.5): count dots whose centre falls
  // inside a label's box — informational, dots are dense at the top.
  const dots = [...document.querySelectorAll('#biggest-scatter svg circle')].map((c) => {
    const r = c.getBoundingClientRect();
    return { x: r.left + r.width / 2 - svgBox.left, y: r.top + r.height / 2 - svgBox.top };
  });
  let dotHits = 0;
  for (const d of dots) {
    if (labels.some((l) => d.x >= l.x - 2 && d.x <= l.right + 2 && d.y >= l.y - 2 && d.y <= l.bottom + 2)) dotHits++;
  }
  // v12 — both lift/drop tables' 10th rows must end inside the 900px frame.
  const tables = [...document.querySelectorAll('#biggest-tables .calls-table')].map((t) => {
    const rows = [...t.querySelectorAll('tbody tr')];
    const last = rows[rows.length - 1].getBoundingClientRect();
    return { rows: rows.length, lastBottom: Math.round(last.bottom) };
  });
  return { labels: labels.map((l) => `${l.name} (${Math.round(l.x)},${Math.round(l.y)} ${Math.round(l.w)}x${Math.round(l.h)})`), overlaps, overflow, dotHits, dots: dots.length, tables };
});
console.log(`shot 3: ${s3.labels.length} labels: ${s3.labels.join(' | ')}`);
console.log(`  label overlaps: ${s3.overlaps.length ? s3.overlaps.join(', ') : '0'}; overflowing labels: ${s3.overflow.length ? s3.overflow.join(', ') : '0'}; dots under labels: ${s3.dotHits}/${s3.dots}`);
console.log(`  tables: ${s3.tables.map((t) => `${t.rows} rows, 10th row bottom=${t.lastBottom}`).join(' | ')}`);
if (s3.overlaps.length > 0 || s3.overflow.length > 0 || s3.dotHits > 0) { console.log('  FAIL: label collision, overflow, or a dot under a label (v12 bands must keep labels off the plot)'); failed = true; }
if (s3.tables.some((t) => t.rows !== 10 || t.lastBottom > 900)) { console.log('  FAIL: a lift/drop table 10th row is clipped below the 900px fold'); failed = true; }

console.log(`JS errors: ${jsErrors.length}${jsErrors.length ? ' — ' + jsErrors.slice(0, 5).join(' | ') : ''}`);
if (jsErrors.length > 0) failed = true;
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
