// This private artifact contains the full answer key. It is never a model input.
const escapeMap: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
function esc(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => escapeMap[c])
}
function external(url: string, label: string) {
  try {
    const u = new URL(url)
    if (u.protocol === 'https:' && !u.username && !u.password)
      return `<a target="_blank" rel="noreferrer noopener" href="${esc(u.href)}">${esc(label)} &#8599;</a>`
  } catch {
    /* Display unusable references as text. */
  }
  return esc(label)
}
const roles = new Map([
  ['support', 'Support specialist'],
  ['market', 'Market analyst'],
  ['product', 'Product manager'],
  ['pm', 'Product manager'],
])
const tracks = new Map([
  ['quick', 'Quick lookup'],
  ['research', 'Longer research'],
])

function card(c: any, index: number) {
  const sourceId = (n: number) => 'source-' + index + '-' + n
  const checks = c.checks
    .map((check: any) => {
      const refs = check.sources
        .filter((n: number) => Number.isInteger(n) && n > 0 && n <= c.sources.length)
        .map((n: number) => `<a href="#${sourceId(n)}" aria-label="Jump to source ${n}">[${n}]</a>`)
        .join(' ')
      return `<li>${esc(check.criterion)} ${check.critical ? '' : '<em>Optional</em> '}<span class="refs">${refs}</span></li>`
    })
    .join('')
  const sources = c.sources
    .map(
      (source: any, i: number) =>
        `<li id="${sourceId(i + 1)}">${external(source.url, source.title)}<p>${esc(source.locator)}</p></li>`,
    )
    .join('')
  const expected = c.expectedSet?.length
    ? `<p><b>Complete set</b> &nbsp;${c.expectedSet.map(esc).join(' · ')}</p>`
    : ''
  return `<article data-role="${esc(c.persona)}" data-track="${esc(c.track)}">
    <header><span class="id">${esc(c.id)}</span>
      <span>${esc(roles.get(c.persona) ?? c.persona)}</span>
      <span class="track">${esc(tracks.get(c.track) ?? c.track)}</span>
      <time>As of ${esc(c.asOf)}</time>
    </header>
    <h3>${esc(c.goal)}</h3>
    <details class="key">
      <summary><span class="show">Show answer &amp; rubric</span><span class="hide">Hide answer &amp; rubric</span>
      <small>${c.checks.length} checks · ${c.sources.length} source${c.sources.length === 1 ? '' : 's'}</small></summary>
      <div class="inside">
        <h4>Reference answer</h4><p>${esc(c.answer)}</p>${expected}
        <h4>Grading checks</h4><ol>${checks}</ol>
        <div class="examples"><section><h4>Near miss</h4><p>${esc(c.nearMiss)}</p></section>
        <section><h4>Also acceptable</h4><p>${esc(c.alternative)}</p></section></div>
        <h4>Evidence</h4><ol class="sources">${sources}</ol>
      </div>
    </details>
  </article>`
}

export function renderReview(cases: any[], providers: any[], protocol: any, digest: string): string {
  const personas = [...new Set(cases.map((c) => c.persona))]
  const count = (track: string, persona?: string) =>
    cases.filter((c) => c.track === track && (!persona || c.persona === persona)).length
  const rows = personas
    .map(
      (role) =>
        `<tr><th scope="row">${esc(roles.get(role) ?? role)}</th><td>${count('quick', role)}</td><td>${count('research', role)}</td></tr>`,
    )
    .join('')
  const options = personas
    .map((role) => `<option value="${esc(role)}">${esc(roles.get(role) ?? role)}</option>`)
    .join('')
  const limits = [...tracks]
    .map(([id, label]) => {
      const { seconds, maxTurns } = protocol.tracks[id]
      return `<li><b>${label}</b> &nbsp; ${esc(seconds)} seconds · ${esc(maxTurns)} turns</li>`
    })
    .join('')
  const roster = providers
    .map(
      (p) =>
        `<li>${external(p.docs, p.label)} <small>${p.required ? 'Required' : 'Proposed'}</small><code>${esc(p.url)}</code></li>`,
    )
    .join('')
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>MCPJam · Web search scenario review</title>
<style>${styles}</style>
</head>
<body id="top">
<main>
  <div class="mast"><span><b>MCPJam</b> / Web search</span><span>Private draft · v${esc(protocol.version)}</span></div>
  <div class="intro">
    <section>
      <h1>Scenario review</h1>
      <p>${cases.length} user goals across ${personas.length} personas and ${providers.length} hosted servers.</p>
      <p class="warning">${cases[0]?.goal?.startsWith('[Synthetic practice]') ? 'Synthetic practice data. Live launches are disabled.' : 'Contains the answer key. Keep this copy private.'}</p>
    </section>
    <table>
      <caption>Proposed scenario mix</caption>
      <thead><tr><th scope="col">Persona</th><th scope="col">Quick</th><th scope="col">Research</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th scope="row">Total</th><td>${count('quick')}</td><td>${count('research')}</td></tr></tfoot>
    </table>
  </div>
  <div class="limits"><b>Proposed limits</b><ul>${limits}</ul></div>
  <details class="method">
    <summary>Scoring &amp; hosted servers</summary>
    <div class="methodGrid">
      <div>
        <h4>What changes</h4><p>${esc(protocol.execution)} ${esc(protocol.scope)}</p>
        <h4>Correctness</h4><p>Are the facts, dates, units and conclusions correct?</p>
        <h4>Groundedness</h4><p>Do the cited passages support each material claim? Equivalent sources count.</p>
        <h4>Completeness</h4><p>Did the answer satisfy every critical check? For exhaustive lists, also compare the returned set with the full set.</p>
        <h4>Efficiency</h4><p>Compare time to supported completion, calls, tokens and total cost per success, including the cost of failed attempts.</p>
      </div>
      <div><h4>Planned endpoints</h4><ul>${roster}</ul></div>
    </div>
  </details>
  <section aria-label="Find scenarios" id="controls" hidden>
    <div class="filters">
      <input type="search" id="query" aria-label="Search prompts and IDs" placeholder="Search prompts or IDs" autocomplete="off">
      <select id="persona" aria-label="Filter by persona"><option value="">All personas</option>${options}</select>
      <select id="track" aria-label="Filter by task type"><option value="">Both tracks</option>
        <option value="quick">Quick lookup</option><option value="research">Longer research</option>
      </select>
    </div>
    <div class="tools"><span role="status" id="total"></span>
      <button type="button" id="clear">Reset filters</button>
      <button type="button" id="toggle">Reveal answers</button>
    </div>
  </section>
  <div id="empty" hidden>No matching scenarios. Try a shorter search or reset the filters.</div>
  <section aria-label="Scenarios">${cases.map(card).join('')}</section>
  <footer><a href="#top">Back to top ↑</a><details><summary>Review fingerprint</summary><code>${esc(digest)}</code></details></footer>
</main>
<script>${script}</script>
</body>
</html>\n`
}

// Native details keep the answer key usable even in a preview without JavaScript.
const script = `(() => {
  const $ = id => document.getElementById(id)
  const articles = Array.from(document.querySelectorAll('article'))
  const search = articles.map(a => (a.querySelector('.id').textContent + ' ' + a.querySelector('h3').textContent).toLowerCase())
  const visibleKeys = () => articles.filter(a => !a.hidden).map(a => a.querySelector('.key'))
  function updateToggle() {
    const keys = visibleKeys()
    $('toggle').disabled = !keys.length
    $('toggle').textContent = keys.some(k => k.open) ? 'Hide answers' : 'Reveal answers'
  }
  function filter() {
    const words = $('query').value.toLowerCase().trim().split(/\\s+/)
    const role = $('persona').value, track = $('track').value
    articles.forEach((a,i) => {
      a.hidden = Boolean((role && role !== a.dataset.role) || (track && track !== a.dataset.track)
        || !words.every(w => search[i].includes(w)))
      if (a.hidden) a.querySelector('.key').open = false
    })
    const n = visibleKeys().length
    $('total').textContent = n + ' of ' + articles.length + ' goals'
    $('empty').hidden = n !== 0
    updateToggle()
  }
  $('toggle').addEventListener('click', () => {
    const keys = visibleKeys()
    const open = !keys.some(k => k.open)
    keys.forEach(k => k.open = open)
    updateToggle()
  })
  $('clear').addEventListener('click', () => {
    for (const id of ['query','persona','track']) $(id).value = ''
    filter()
  })
  $('query').addEventListener('input', filter)
  for (const id of ['persona','track']) $(id).addEventListener('change',filter)
  articles.forEach(a => a.querySelector('.key').addEventListener('toggle',updateToggle))
  $('controls').hidden = false
  filter()
})()`

const styles = `
:root{color-scheme:light;--paper:#f7f6ef;--ground:#fffefb;--ink:#142f38;--teal:#00675e;--line:#c9d5cf;--gray:#4d6267;--rust:#914729}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;color:var(--ink);background:var(--paper);font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
main{max-width:1010px;margin:auto;padding:20px clamp(16px,5vw,52px) 50px}
a,summary,button{color:var(--teal);cursor:pointer;text-underline-offset:.18em}
:focus-visible{outline:3px solid #b15e27;outline-offset:3px}
a:hover,summary:hover,button:hover{text-decoration:underline}
p,h1,h3,h4,ul,ol{margin:0}
.mast,footer,.tools,.limits,.limits ul,article header,summary{display:flex;align-items:center;gap:12px}
.mast,footer{justify-content:space-between;font-size:.85rem;color:var(--gray)}
.mast{border-bottom:2px solid var(--ink);padding:0 0 14px}
.mast b{color:var(--ink);font-size:1.1rem;margin-right:.4em}
.intro,.methodGrid,.examples{display:grid;grid-template-columns:1.18fr 1fr;gap:32px}
.intro{margin:28px 0;align-items:center}
h1,h3{font-family:Georgia,'Times New Roman',serif;font-weight:400}
h1{font-size:clamp(2.3rem,5vw,3.5rem);line-height:1.12;letter-spacing:-.04em;margin:0 0 12px}
.intro p{max-width:35ch}
.intro .warning{max-width:none;font-size:.87rem;margin:12px 0 0;color:var(--rust)}
table{width:100%;border-collapse:collapse;font-size:.91rem;font-variant-numeric:tabular-nums}
caption{text-align:left;color:var(--teal);font-weight:700;margin-bottom:6px}
th,td{padding:4px 3px;text-align:right;border-bottom:1px solid var(--line)}
th:first-child{text-align:left}
thead,.id,h4{font-size:.75rem;text-transform:uppercase;letter-spacing:.06em}
thead{color:var(--gray)}tbody th{font-weight:400}tfoot{font-weight:700;color:var(--teal)}
.limits{background:#e3efea;border-left:3px solid var(--teal);padding:13px 16px;flex-wrap:wrap;gap:6px 24px;font-size:.9rem}
.limits>b{color:var(--teal)}
ul{list-style:none;padding:0}
.limits ul{gap:4px 20px;flex-wrap:wrap}
summary{list-style:none;font-weight:600;min-height:48px;font-size:.92rem}
summary::-webkit-details-marker{display:none}
summary:before{content:'+';font-size:1.2rem;line-height:1}
details[open]>summary:before{content:'−'}
.methodGrid{padding:0 16px 20px;font-size:.93rem}
.methodGrid li{margin:0 0 12px}
.methodGrid small{margin-left:.4rem}
.methodGrid code,footer code{display:block;color:var(--gray);font-size:.82rem;word-break:break-all}
.filters{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:10px}
input,select{font:inherit;background:var(--ground);min-width:0;width:100%;padding:8px 10px;border:1px solid #9cafaa;border-radius:6px;min-height:44px;color:var(--ink)}
#controls{padding:15px 0 0;border-top:1px solid var(--line)}
button{border:none;background:none;font:inherit;font-weight:600;min-height:44px;padding:0}
button:disabled{opacity:.55;cursor:default}
.tools{font-size:.88rem;color:var(--gray);margin:1px 0 4px}
.tools span{margin-right:auto}
article{background:var(--ground);border:1px solid var(--line);border-radius:9px;padding:19px 24px 3px;margin-bottom:16px}
article header{font-size:.84rem;color:var(--gray);font-weight:600;flex-wrap:wrap;gap:6px 12px}
.id{padding:3px 7px;background:#e1eeea;color:var(--teal);border-radius:4px;font-weight:bold}
.track:before{content:'·';padding-right:12px}
time{margin-left:auto;font-weight:400}
h3{font-size:clamp(1.18rem,2.25vw,1.38rem);line-height:1.44;margin:14px 0 18px}
.key{border-top:1px solid var(--line)}
.hide,.key[open] .show{display:none}
.key[open] .hide{display:inline}
summary small{margin-left:auto;color:var(--gray);font-weight:400;font-size:.83rem}
.inside{padding:0 0 22px}
h4{color:var(--teal);margin:15px 0 5px}
.inside>h4:first-child{margin-top:5px}
.inside p+p{margin-top:10px}
ol{padding-left:1.65em}
ol li{margin:7px 0;padding-left:5px}
ol li::marker{font-weight:650;color:var(--teal)}
.refs{white-space:nowrap;font-size:.94rem}
.refs a{padding:.2rem}
.examples{grid-template-columns:1fr 1fr;gap:14px;margin-top:18px;font-size:.94rem}
.examples section{padding:13px 16px;background:#edf5f1;border-radius:5px}
.examples section:first-child{background:#fbf0e7}
.examples section:first-child h4{color:var(--rust)}
.examples h4{margin-top:0}
.sources{font-size:.94rem}
.sources li{scroll-margin-top:24px}
.sources li:target{background:#fff4ce}
.sources p{font-size:.9rem;margin-top:4px;color:var(--gray)}
footer{align-items:flex-start;flex-wrap:wrap;padding-top:10px}
footer details{max-width:65%}
footer summary{min-height:initial}
@media(max-width:720px){
.intro,.methodGrid,.examples{grid-template-columns:1fr;gap:14px}
.intro{margin:20px 0}
.intro p{max-width:none}
.mast,.tools{font-size:.79rem;gap:7px;flex-wrap:wrap}
.mast b{font-size:.94rem}
.filters{grid-template-columns:1fr 1fr;gap:7px}
input{grid-column:1/-1}
article{padding:14px 15px 3px}
article header{gap:6px 8px;font-size:.8rem}
time{margin-left:0;flex-basis:100%;font-size:.78rem}
.track:before{padding-right:8px}
summary{gap:7px}
summary small{font-size:.76rem;text-align:right}
.methodGrid{padding:0 2px 20px}
.limits{padding:11px 12px}
.limits ul{display:grid}
}
@media(max-width:365px){.filters{grid-template-columns:1fr}.key summary{flex-wrap:wrap;padding:9px 0}.key summary small{margin-left:20px;width:100%;text-align:left}}
@media print{
body{background:white;font-size:10pt}main{padding:0}#controls,footer{display:none}
article{break-inside:avoid;border-radius:0}h3{font-size:12pt}h4{break-after:avoid}
}
`
