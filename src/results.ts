import { providers, tasks, protocol, usingFixtures } from './plan.ts'
import type { Row, summarize, paired } from './score.ts'

type Summary = ReturnType<typeof summarize>
type Pair = ReturnType<typeof paired> & { a: string; b: string }
const tracks = ['quick', 'research'] as const
const NA = '—'
// Short subject labels keep raw prompts, answer keys and session links out of the reports.
const subjects: Record<string, string> = usingFixtures
  ? Object.fromEntries(tasks.map((t) => [t.id, 'Practice · ' + protocol.personas[t.persona].role]))
  : {
      S01: 'Game storage',
      S02: 'Camera file support',
      S03: 'Parser compatibility',
      S04: 'Audio playback',
      S05: 'Earbud compatibility',
      S06: 'Build tool versions',
      S07: 'Database migration',
      M01: 'Audience metrics',
      M02: 'Airport traffic',
      M03: 'Crop estimates',
      M04: 'Tourism growth',
      M05: 'Vehicle deliveries',
      M06: 'Port cargo',
      M07: 'Retail footprint',
      P01: 'Seating policy',
      P02: 'Browser API',
      P03: 'Chat rollout',
      P04: 'Meeting translation',
      P05: 'Test phone',
      P06: 'Compute budget',
    }
const esc = (s: unknown) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const percentValue = (x: number) => Math.round(x * 1000) / 10
const pct = (x: number | null) => (x == null ? NA : percentValue(x) + '%')
const points = (x: number | null) => (x == null ? NA : (x > 0 ? '+' : '') + percentValue(x))
const seconds = (x: number | null) =>
  x == null ? NA : (x / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 }) + 's'
const num = (x: number | null) => (x == null ? NA : x.toLocaleString('en-US'))
const usd = (x: number | null) =>
  x == null
    ? NA
    : x > 0 && x < 0.0001
      ? '&lt;$0.0001'
      : x.toLocaleString('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 2,
          maximumFractionDigits: 4,
        })
const ratio = (a: number, b: number) => num(a) + '/' + num(b)
const stateLabels = new Map(
  Object.entries({
    timeout: 'Timeout',
    blocked: 'Blocked',
    unsupported: 'Unsupported',
    error: 'Error',
    ungraded: 'Ungraded',
  }),
)
const rowLabel = (r: Row | undefined): [string, string] => {
  if (!r) return ['Missing', 'muted']
  if (r.status !== 'completed')
    return [stateLabels.get(r.status) ?? 'Unknown', r.eligible ? 'miss' : 'muted']
  if (r.abstained) return ['Abstained', 'miss']
  if (r.materialError) return ['Material error', 'miss']
  if (r.set && !r.set.exact) return ['Set mismatch', 'miss']
  if (!r.correct) return ['Incorrect', 'miss']
  if (!r.supported) return ['Citation gap', 'miss']
  if (r.onTime == null) return ['Untimed', 'muted']
  return r.onTime ? ['On time', 'hit'] : ['Late', 'miss']
}
function outcome(r?: Row) {
  const [name, cls] = rowLabel(r)
  return `<span class="${cls}">${name}</span>`
}
function summaryRow(label: string, s: Summary) {
  const n = s.validStarts
  const met = (name: string, fmt: (v: number | null) => string = num) => {
    const m = s.metrics[name]
    return fmt(m.median) + ' <small>' + ratio(m.n, n) + '</small>'
  }
  const deadline = s.missingTimeForSuccess
    ? `${num(s.deadlineHits)} hits<small>${num(s.missingTimeForSuccess)} untimed</small>`
    : `${pct(s.byDeadline)}<small>${ratio(s.deadlineHits, n)}</small>`
  return `<tr><th scope="row">${esc(label)}<small>${num(s.recorded)} logged</small></th>
    <td class="primary">${deadline}</td>
    <td>${ratio(s.correct, n)}<small>${ratio(s.supported, n)} sourced</small></td>
    <td>${pct(s.meanCoverageCompleted)}<small>${num(s.counts.completed)} answers</small></td>
    <td>${met('elapsedMs', seconds)}</td>
    <td>${met('inputTokens')}</td><td>${met('outputTokens')}</td>
    <td>${met('calls')}</td><td>${met('toolErrors')}</td>
    <td>${usd(s.usdPerSupported)}<small>${ratio(s.costKnown, n)} priced</small></td></tr>`
}
function pairRow(p: Pair, name: (key: string) => string) {
  const ci = p.interval95
  return `<li><b>${esc(name(p.a))} / ${esc(name(p.b))}</b>
    <span>${p.n ? [p.win, p.tie, p.loss].map(num).join(' · ') : 'No pairs'}</span>
    <span>${p.n ? points(p.meanDifference) + ' pp' : NA}
    <small>${ci ? '[' + ci.map(points).join(', ') + ']' : 'No interval'}</small></span></li>`
}

export function renderResults(report: any, focus?: string): string {
  const mock = report.source === 'synthetic'
  if (focus !== undefined && !providers.some((p) => p.id === focus)) throw Error('Unknown provider')
  const selected = providers.filter((p) => focus === undefined || p.id === focus)
  function label(id: string) {
    const i = providers.findIndex((p) => p.id === id)
    return i < 0 ? 'Unknown' : mock ? String.fromCharCode(65 + i) : providers[i].label
  }
  const all: Row[] = report.rows
  const rows = all.filter((r) => selected.some((p) => p.id === r.provider))
  // The standard full and three-goal plans have known memberships. Do not
  // invent missing identifiers when the caller provides a custom batch.
  const full = report.expected === tasks.length * providers.length
  const sample =
    report.expected === protocol.samples.length * providers.length &&
    all.every((r) => protocol.samples.includes(r.task))
  const bank = tasks.filter(
    (t) => full || (sample ? protocol.samples.includes(t.id) : all.some((r) => r.task === t.id)),
  )
  const expected = focus ? (full || sample ? bank.length : null) : report.expected
  const missing = expected !== null ? Math.max(0, expected - rows.length) : null
  const excluded = rows.filter((r) => !r.eligible).length
  const untimed = rows.filter((r) => r.eligible && r.onTime == null).length
  const headline = focus ? 'Server ' + label(focus) + ' · task review' : 'Search outcomes by workload'
  const banner = mock ? 'OFFLINE REHEARSAL • FICTIONAL OUTCOMES' : 'SCORED RECORDS'
  const summaries = tracks
    .map((key) => {
      const track = report.tracks[key]
      const name = key === 'quick' ? 'Quick lookup' : 'Longer research'
      const rule = protocol.tracks[key]
      const members = bank.filter((t) => t.track === key)
      const forTask = (task: string, provider: string) =>
        rows.find((r) => r.task === task && r.provider === provider)
      const paired = !focus && track.pairs.some((p: Pair) => p.n)
      const pairs = paired
        ? `<details open><summary>Matched comparisons</summary>
        <p>Order in each row is left wins · ties · right wins. The gap is left minus right in percentage points (pp), followed by its 95% interval.</p>
        <ul class="pairs">${track.pairs.map((p: Pair) => pairRow(p, label)).join('')}</ul>
      </details>`
        : focus
          ? ''
          : '<p>No matched deadline outcomes for this track.</p>'
      const statuses = selected
        .map((p) => {
          const s: Summary = track.byProvider[p.id],
            n = s.counts
          const setNote = s.setTasksCompleted
            ? ` · Complete sets ${ratio(s.exactSets, s.setTasksCompleted)} · Mean set F1 ${pct(s.meanSetF1Completed)}`
            : ''
          return `<li><b>${esc(label(p.id))}</b> &nbsp; ${num(s.wrong)} wrong · ${num(s.abstained)} abstained · ${num(n.timeout)} timeouts · ${num(n.error)} errors · ${num(n.unsupported)} unsupported · ${num(n.blocked)} blocked · ${num(n.ungraded)} ungraded${setNote}</li>`
        })
        .join('')
      const detail = members
        .map((t) => {
          const role = protocol.personas[t.persona].role
          if (!focus)
            return `<li><b>${esc(t.id)} · ${esc(subjects[t.id])}</b>${selected.map((p) => outcome(forTask(t.id, p.id))).join('')}</li>`
          const r = forTask(t.id, focus)
          // Never include raw session identifiers, URLs or reviewer notes.
          const metrics = !r
            ? ''
            : `<p>Elapsed ${seconds(r.elapsedMs)} · First tool success ${seconds(r.firstSuccessMs)} · Calls ${num(r.calls)} · Tool errors ${num(r.toolErrors)} · Tokens in / out ${num(r.inputTokens)} / ${num(r.outputTokens)} · Cost ${usd(r.cost)}</p>
        ${r.status === 'completed' ? `<p>Correct checks ${pct(r.correctFraction)} · Cited support ${pct(r.supportFraction)} · Visible in tools ${pct(r.seenFraction)} · Supported and correct ${pct(r.coverage)}${r.set ? ' · Set F1 ' + pct(r.set.f1) : ''}</p>` : ''}`
          return `<li><b>${esc(t.id)} · ${esc(subjects[t.id])} · ${esc(role)}</b> &nbsp; ${outcome(r)}${metrics}</li>`
        })
        .join('')
      const grid =
        members.length === 0
          ? '<p>No tasks in this selection.</p>'
          : focus
            ? `<ul class="detail">${detail}</ul>`
            : `<div class="scroll" tabindex="0" role="region" aria-label="Task outcomes"><ul class="matrix">
          <li><b>Goal</b>${selected.map((p) => '<b>' + esc(label(p.id)) + '</b>').join('')}</li>${detail}
        </ul></div>`
      return `<section>
      <div class="head"><h2>${name}</h2><b>${esc(rule.seconds)}s deadline · ${esc(rule.maxTurns)} turns</b></div>
      <div class="scroll" tabindex="0" role="region" aria-label="${name} performance">
        <table aria-label="${name} results">
          <thead><tr>${['Server', 'On time', 'Correct', 'Coverage', 'Elapsed', 'Tokens in', 'Tokens out', 'Calls', 'Tool errors', 'USD / pass'].map((h) => '<th scope="col">' + h + '</th>').join('')}</tr></thead>
          <tbody>${selected.map((p) => summaryRow(label(p.id), track.byProvider[p.id])).join('')}</tbody>
        </table>
      </div>
      <details ${focus ? 'open' : ''}><summary>Failures, exclusions and sets</summary><ul class="causes">${statuses}</ul></details>
      ${pairs}
      <details open><summary>Task outcomes</summary>${grid}</details>
    </section>`
    })
    .join('')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${banner} · ${esc(headline)}</title>
<style>${styles}</style></head>
<body><main>
<div class="banner ${mock ? 'fiction' : ''}">${banner}</div>
<header><div class="eyebrow">MCPJam &nbsp; / &nbsp; Hosted search &nbsp; / &nbsp; v${esc(protocol.version)}</div>
<h1>${esc(headline)}</h1>
<nav>${focus ? '<a href="index.html">All five servers</a>' : 'Server reports ' + providers.map((p, i) => '<a href="' + (mock ? 'example-' + (i + 1) : esc(p.id)) + '.html">' + esc(label(p.id)) + '</a>').join(' ')}</nav>
${mock ? '<p class="notice">Invented values test the report format. Letters are placeholders. These figures provide no evidence about any service.</p>' : ''}
<ul class="counts"><li><b>${expected === null ? num(rows.length) : ratio(rows.length, expected)}</b> recorded</li>
<li><b>${num(missing)}</b> missing</li><li><b>${num(rows.length - excluded)}</b> valid starts</li>
<li><b>${num(excluded)}</b> excluded</li><li><b>${num(untimed)}</b> untimed successes</li></ul>
${rows.length ? '' : '<p class="notice">No recorded attempts in this selection. Missing measurements are shown as dashes.</p>'}
<p><b>On time</b> counts complete, correct and supported answers by the deadline among valid starts. A supported answer with no elapsed time leaves the rate unknown. Blocked and ungraded records are excluded. Timeouts, errors and unsupported tasks count as misses.</p>
<p><b>Coverage</b> averages the share of checks both correct and supported among completed answers. Elapsed time, tokens, calls and tool errors show medians with measured counts below. USD per supported answer includes spending on misses and requires complete pricing. A dash means unavailable.</p>
</header>
${summaries}
<footer>
<h2>Reading the evidence</h2>
<p>Match each goal ID to the private task bank. For a citation gap, check which supporting passages reached the agent. For a set mismatch, inspect omissions and extra items. For timeouts or errors, check the request sequence before attributing a cause. A late answer may still be correct and supported.</p>
${focus ? '' : '<p>Only goals with a known deadline outcome on both sides enter a pair. Ties include shared hits and shared misses. Intervals resample matched goals 10,000 times, with a minimum of two pairs. Small samples and overlap across comparisons limit inference. An interval containing zero does not establish equivalence.</p>'}
</footer>
</main></body></html>\n`
}

const styles = `
:root{--ink:#152f39;--paper:#f7f6ef;--page:#fffefa;--teal:#00675b;--muted:#4c6165;--rule:#cbd6d2;--rust:#973c1e}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1210px;margin:auto;padding:24px clamp(14px,4vw,40px) 52px}
.banner{background:var(--teal);padding:9px 14px;color:white;font-weight:bold;letter-spacing:.08em;font-size:.82rem}
.fiction{background:#873819}header{padding:20px 0 6px}.eyebrow{font-weight:bold;font-size:.8rem;color:var(--teal)}
h1,h2{font:normal 2.7rem/1.15 Georgia,serif;margin:7px 0 10px}h2{font-size:1.65rem}
p{margin:8px 0;color:var(--muted);max-width:110ch;font-size:.9rem}.notice,.miss{color:var(--rust)}.notice{font-weight:650}
nav{display:flex;flex-wrap:wrap;gap:8px 15px;align-items:center;font-size:.9rem}nav a{font-weight:650;color:var(--teal);padding:4px 0;text-underline-offset:3px}ul{margin:0;padding:0;list-style:none}.counts,.head{display:flex;align-items:baseline;gap:4px 22px;flex-wrap:wrap}
.counts{padding:11px 0;border-block:1px solid var(--rule);margin:14px 0}.counts b{font-size:1.23rem;color:var(--teal)}
section{margin:18px 0 26px;padding:13px 20px 10px;border:1px solid var(--rule);background:var(--page);border-radius:9px}
.head{justify-content:space-between;margin-bottom:7px}.head b{font-size:.85rem;color:var(--teal)}
.scroll{width:100%;overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.9rem}
td,th{text-align:right;white-space:nowrap;padding:9px 8px;border-bottom:1px solid var(--rule)}th:first-child{text-align:left;position:sticky;left:0;background:var(--page)}
thead th,thead th:first-child{background:var(--ink);color:white;font-size:.8rem;font-weight:600}
td small,th small,.pairs small{display:block;color:var(--muted);font-weight:400}
.primary{background:#e5f2ec;color:var(--teal);font-weight:bold}
details{border-bottom:1px solid var(--rule)}details:last-child{border:0}summary{color:var(--teal);font-weight:650;padding:11px 0;cursor:pointer}
details[open]>summary{padding-bottom:5px}details[open]{padding-bottom:10px}
.pairs{display:grid;grid-template-columns:1fr 1fr;column-gap:24px}
.pairs li,.causes li,.matrix li,.detail li{border-top:1px solid #dfe6e2;padding:7px 3px;font-size:.85rem;break-inside:avoid}
.pairs li,.matrix li{display:grid;gap:5px;align-items:center}.pairs li{grid-template-columns:1fr auto 98px}.pairs span:last-child{text-align:right}
.detail p{font-size:.84rem;margin:3px 0}.matrix{min-width:860px}.matrix li{grid-template-columns:190px repeat(5,1fr)}
.hit{font-weight:bold;color:var(--teal)}.muted{color:var(--muted)}footer h2{font-size:1.4rem}
:focus-visible{outline:2px solid var(--teal);outline-offset:-2px}
@media(max-width:800px){main{padding-top:12px}h1{font-size:2rem}.pairs{grid-template-columns:1fr}section{padding:12px}.head h2{margin:0}.head{margin-bottom:12px}.counts{font-size:.85rem}.counts b{font-size:1rem}}
@media print{
@page{size:landscape;margin:12mm}body{background:white;font-size:10pt}main{padding:0;max-width:none}
.banner,.fiction{background:white;color:var(--rust);border:1px solid currentColor}
section{padding:0;border:0}section+section{break-before:page}h1,h2,summary,.head{break-after:avoid}
.scroll{overflow:visible}table{font-size:9pt}th,td{padding:4px 5px}th:first-child{position:static}
thead th,thead th:first-child{background:white;color:var(--ink);font-size:8.5pt}
.pairs{grid-template-columns:1fr 1fr}.pairs li,.causes li,.matrix li,.detail li{padding:3px 0;font-size:8.5pt}
p,.detail p{font-size:9pt}.matrix{min-width:0}footer{break-inside:avoid}
}
`
