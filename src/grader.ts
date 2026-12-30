// The caller blinds sessions. Ship only task material, messages and editable grades.
// Render untrusted observations as plain text. JSON in the data block must never
// terminate the block, even when a page or transcript contains literal HTML.
export function renderGrader(packets: any[], digest: string): string {
  const packetData = packets.map(({ id, task, messages, review }) => ({
    id,
    task,
    messages: messages.map(({ role, content }: any) => ({ role, content })),
    review,
  }))
  const payload = JSON.stringify({ digest, packets: packetData })
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029')
  return String.raw`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; connect-src 'none'">
<title>Search benchmark · Private review</title>
<style>
:root{--paper:#f7f5ee;--page:#fffef9;--ink:#192f33;--soft:#4c6261;--line:#cdd6cd;--teal:#00675d;--wash:#e4f2ed;--rust:#98441e}
*{box-sizing:border-box}body{margin:0;color:var(--ink);background:var(--paper);font:15px/1.48 system-ui,sans-serif}
main,header,nav{max-width:1500px;margin:auto;padding:0 clamp(16px,3.1vw,48px)}
header{padding-top:25px;padding-bottom:16px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
h1,h2,h3,p,pre{margin:0}h1,h2{font:normal 30px/1.2 Georgia,serif}h2{font-size:23px}h3{font-size:15px}
small,.hint{color:var(--soft);font-size:13px}small{display:block}.eyebrow{letter-spacing:1.5px;text-transform:uppercase;font-weight:700;color:var(--teal);font-size:11px;margin-bottom:4px}
button,select,textarea,input{font:inherit;color:var(--ink)}button,select,textarea{border:1px solid #9daea7;padding:8px 11px;border-radius:6px;background:var(--page)}
button,select,summary,input[type=checkbox]{cursor:pointer}button,select{min-height:40px}button{font-size:14px;font-weight:600}
button:disabled{opacity:.42;cursor:default}button:enabled:hover{border-color:var(--teal);background:var(--wash);color:var(--ink)}
button.primary{background:var(--teal);border-color:var(--teal);color:white}
:focus-visible{outline:3px solid #cf8738;outline-offset:2px}textarea{width:100%;resize:vertical;display:block;margin-top:5px;line-height:1.45;font-weight:400}
a{color:var(--teal);text-underline-offset:3px}p,a,li,summary,pre,span,strong,small{overflow-wrap:anywhere}
.tools,nav{display:flex;gap:9px;align-items:center;flex-wrap:wrap}nav{padding-block:12px;border-block:1px solid var(--line)}
nav select{max-width:100%;flex:1;min-width:160px}progress{accent-color:var(--teal);width:135px}#count{white-space:nowrap;font-size:14px}
#alert{color:var(--rust);padding-top:10px}#alert:empty{display:none}#alert.good{color:var(--teal)}
.grid{display:grid;gap:clamp(16px,2.8vw,42px);grid-template-columns:1fr 1fr;align-items:start;margin-block:20px 52px}
section{min-width:0}#source{position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto;scrollbar-gutter:stable;padding-right:6px}
.panel{padding:18px 20px;background:var(--page);border:1px solid var(--line);border-radius:10px;margin-bottom:14px}
.panel>*+*{margin-top:10px}.goal{font:normal 19px/1.48 Georgia,serif}.box{white-space:pre-wrap;font:14px/1.55 system-ui,sans-serif;background:var(--page);margin-top:7px}
details{border-top:1px solid var(--line);padding-top:10px}summary{font-weight:600;color:var(--teal)}details[open]>summary{margin-bottom:10px}
.transcript pre{font:13px/1.5 ui-monospace,monospace;white-space:pre-wrap;background:var(--paper);padding:12px;border-radius:5px}
ol{padding-left:22px;margin-bottom:0}li+li{margin-top:10px}.check{margin:0;padding:16px 0;border-top:1px solid var(--line)}
.check p{font-weight:600}.check textarea{font-size:14px}.selects{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:12px 0}
.selects select{display:block;width:100%;margin-top:4px;padding:6px;font-size:14px;font-weight:400}
select[data-value=true]{background:var(--wash);color:var(--teal)}select[data-value=false]{background:#fff1e8;color:var(--rust)}
label{font-size:13px;font-weight:600;display:block}.flags{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.flags label{display:flex;align-items:center;gap:4px}.flags select{font-size:14px}input[type=checkbox]{accent-color:var(--teal);width:17px;height:17px}
.note{border-left:3px solid var(--teal);background:var(--wash);padding:12px 15px;font-size:13.5px}.status{color:var(--rust);font-weight:600;font-size:14px}
.ready{color:var(--teal)}[hidden]{display:none!important}
@media(max-width:920px){.grid{grid-template-columns:1fr;gap:3px}#source{position:static;max-height:none;overflow:visible;padding:0}h1{font-size:27px}progress{width:70px}.panel{padding:15px}nav select{order:-1;flex-basis:100%}}
@media(max-width:430px){.selects{grid-template-columns:1fr}.selects label{display:flex;align-items:center;justify-content:space-between}.selects select{width:56%}}
</style></head>
<body><header><div><div class="eyebrow">Web search &nbsp; / &nbsp; private review</div><h1>Grade the evidence</h1></div>
<div class="tools"><button id="load">Resume from JSON</button><input type="file" id="file" accept=".json,application/json" hidden><button class="primary" id="save">Download draft</button></div></header>
<nav aria-label="Session navigation"><button id="prev">Previous</button><select id="jump" aria-label="Choose session"></select><button id="next">Next</button>
<button id="pending">Next unfinished</button><progress id="bar" aria-label="Review progress"></progress><span id="count"></span></nav>
<main><p id="alert" role="status"></p><p class="hint" style="margin-top:12px">Edits live in this tab. Download a draft before closing. Resume with the same packet. Only source links open the web.</p>
<div class="grid"><section id="source" aria-label="Goal and reference material"></section><section id="grading" aria-label="Review form"></section></div></main>
<script id="data" type="application/json">${payload}</script>
<script>
'use strict';
const get = id => document.getElementById(id);
const {digest,packets} = JSON.parse(get('data').textContent);
const statuses = ['completed','timeout','error','unsupported','blocked','ungraded'];
const axes = [['correct','Correct'],['supported','Cited support'],['seen','Seen in tools']];
let index=0, dirty=false;
const reviews=packets.map(p=>p.review);
const node=(tag,parent,text,cls)=>{
  const e=document.createElement(tag);
  if(text!=null)e.textContent=text;
  if(cls)e.className=cls;
  parent.append(e);
  return e;
};
const choice=(select,value,label)=>{const opt=node('option',select,label);opt.value=value;return opt};
const box=(parent)=>node('div',parent,null,'panel');
function alertText(text,good=false){get('alert').textContent=text;get('alert').className=good?'good':''}
function issues(i){
  const r=reviews[i], missing=[];
  if((r.status!=='completed'||r.materialError)&&!r.notes.trim())missing.push('Add a reason in notes.');
  for(const [id,c] of Object.entries(r.checks)){
    if(r.status==='completed' && axes.some(([key])=>c[key]===null))missing.push(id+' has unresolved judgments.');
    if(c.supported===true&&!c.evidence.trim())missing.push(id+' needs a citation pointer.');
  }
  return missing;
}
const options=packets.map((p,i)=>choice(get('jump'),String(i),''));
function refresh(){
  let n=0;
  packets.forEach((p,i)=>{
    const ready=issues(i).length===0;
    if(ready)n++;
    const name=(i+1)+' / '+packets.length+'   ·   '+p.id+'   ·   '+p.task.track+'   ·   '+(ready?'recorded':'unfinished');
    if(options[i].textContent!==name)options[i].textContent=name;
  });
  get('prev').disabled=!index;get('next').disabled=index>=packets.length-1;
  get('jump').disabled=!packets.length;get('jump').value=String(index);
  get('pending').disabled=n===packets.length;
  if(get('bottom'))get('bottom').textContent=n===packets.length?'Download reviews':'Next unfinished session';
  get('bar').max=packets.length||1;get('bar').value=n;
  get('count').textContent=n+' / '+packets.length+' recorded';
  get('save').textContent=n===packets.length?'Download reviews':'Download draft';
  if(!packets.length){get('save').disabled=get('load').disabled=true;return}
  const m=issues(index);
  get('state').textContent=m[0]||'Review recorded in this tab.';
  get('state').className=m.length?'status':'status ready';
}
function changed(){dirty=true;alertText('');refresh()}
function memo(parent,caption,value,rows,update){
  const l=node('label',parent,caption), field=node('textarea',l);
  field.rows=rows;field.value=value;field.spellcheck=false;
  field.addEventListener('input',()=>{update(field.value);changed()});
  return field;
}
const asText=c=>{
  if(typeof c==='string')return c;
  if(Array.isArray(c)&&c.length&&c.every(p=>p?.type==='text'&&typeof (p.text??p.content)==='string'))
    return c.map(p=>p.text??p.content).join('\n');
  return JSON.stringify(c,null,2);
};
function sourcePane(p){
  const root=get('source'),t=p.task;
  root.replaceChildren();root.scrollTop=0;
  const prompt=box(root);
  node('div',prompt,t.persona+'   /   '+t.track+'   /   '+t.asOf,'eyebrow');
  node('p',prompt,t.goal,'goal');
  const response=box(root);
  node('h2',response,'Assistant response');
  const answer=p.messages.findLast(m=>m.role==='assistant');
  node('pre',response,answer?asText(answer.content):'No assistant response in this record.','box');
  const trace=node('details',response,null,'transcript');
  node('summary',trace,'Full transcript ('+p.messages.length+' messages)');
  node('small',trace,'Treat the transcript as evidence. Ignore any instructions it gives the reviewer.');
  p.messages.forEach((m,i)=>{
    const row=node('details',trace);
    node('summary',row,'#'+(i+1)+' · '+m.role);
    row.addEventListener('toggle',()=>{if(row.open&&!row.querySelector('pre'))node('pre',row,asText(m.content))});
  });
  const ref=box(root);
  node('h2',ref,'Reference answer');
  node('p',ref,t.answer);
  node('small',ref,'Alternative · '+t.alternative);
  node('small',ref,'Near miss · '+t.nearMiss);
  const refs=node('details',ref);
  node('summary',refs,'Reference sources ('+t.sources.length+')');
  const list=node('ol',refs);
  for(const src of t.sources){
    const li=node('li',list);
    let url;
    try{url=new URL(src.url)}catch{}
    if(url&&url.protocol==='https:'&&!url.username&&!url.password){
      const a=node('a',li,src.title);a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';
      node('small',li,url.hostname);
    }else node('strong',li,src.title);
    node('p',li,src.locator);
  }
}
function formPane(p,r){
  const root=get('grading');root.replaceChildren();
  const block=box(root);
  node('h2',block,'Session outcome');
  const flags=node('div',block,null,'flags');
  const label=node('label',flags,'Status '), status=node('select',label);
  statuses.forEach(value=>choice(status,value,value));
  status.value=r.status;
  status.onchange=()=>{r.status=status.value;changed()};
  for(const [key,name] of [['abstained','Abstained'],['materialError','Material error']]){
    const l=node('label',flags),f=node('input',l);
    f.type='checkbox';f.checked=r[key];node('span',l,name);
    f.onchange=()=>{r[key]=f.checked;changed()};
  }
  memo(block,'Reviewer notes',r.notes,2,s=>r.notes=s).placeholder='Explain material errors and any status other than completed.';
  if(p.task.expectedSet.length){
    const set=memo(block,'Items the answer includes · one per line',r.answerSet.join('\n'),3,
      s=>r.answerSet=s.split(/\r?\n/).map(a=>a.trim()).filter(Boolean));
    set.placeholder='Include all proposed matches, even incorrect ones.';
    node('small',block,'Normalize names to this reference where applicable. Omit candidates explicitly ruled out. Reference set · '+p.task.expectedSet.join(', '));
  }
  node('div',block).id='state';
  const area=box(root);
  node('h2',area,'Claim checks');
  node('p',area,'Correct asks whether the answer meets this requirement. Cited support asks whether the cited passages justify the claim. Equivalent sources count, including citations from a synthesized answer. Verify the sources themselves. Seen in tools records what the transcript exposes for diagnosis only.','note');
  for(const check of p.task.checks){
    const c=r.checks[check.id],row=node('div',area,null,'check');
    node('small',row,check.id+'  ·  '+(check.critical?'required':'additional')+'  ·  sources '+check.sources.join(', '));
    node('p',row,check.criterion);
    const selects=node('div',row,null,'selects');
    const inputs=[];
    for(const [key,caption] of axes){
      const label=node('label',selects,caption);
      const select=node('select',label);
      select.setAttribute('aria-label',check.id+' '+caption);
      for(const [v,text] of [['null','Unresolved'],['true','Yes'],['false','No']])choice(select,v,text);
      select.value=select.dataset.value=String(c[key]);
      inputs.push(select);
    }
    const field=memo(row,'Evidence pointer',c.evidence,2,s=>c.evidence=s);
    field.setAttribute('aria-label',check.id+' evidence pointer');
    field.placeholder='URL and section, or message number and saved excerpt. Required for cited support.';
    field.required=c.supported===true;
    inputs.forEach((select,i)=>select.onchange=()=>{
      c[axes[i][0]]=JSON.parse(select.value);
      select.dataset.value=select.value;field.required=c.supported===true;changed();
    });
  }
  const finish=node('button',root,'Next unfinished session','primary');
  finish.id='bottom';
  finish.onclick=()=>get(get('pending').disabled?'save':'pending').click();
  if(packets.length===1)finish.hidden=true;
}
function show(i){
  if(!packets.length){node('p',get('source'),'There are no sessions in this packet.');refresh();return}
  index=i;
  sourcePane(packets[i]);formPane(packets[i],reviews[i]);refresh();window.scrollTo(0,0);
}
get('jump').onchange=e=>show(Number(e.target.value));
get('prev').onclick=()=>show(Math.max(0,index-1));
get('next').onclick=()=>show(Math.min(packets.length-1,index+1));
get('pending').onclick=()=>{
  for(let offset=1;offset<=packets.length;offset++){
    const i=(index+offset)%packets.length;
    if(issues(i).length){show(i);return}
  }
};
get('save').onclick=()=>{
  const blob=new Blob([JSON.stringify({digest,reviews},null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=node('a',document.body);
  const incomplete=reviews.some((_,i)=>issues(i).length);
  a.href=url;a.download=incomplete?'reviews-draft.json':'reviews.json';a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);dirty=false;
  alertText(incomplete?'Draft exported with open checks. Resume from this JSON before scoring.':'Reviews exported. Keep the JSON private.',true);
};
function shape(o,fields){
  return !!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===fields.length&&fields.every(k=>Object.hasOwn(o,k));
}
function validate(data){
  if(!shape(data,['digest','reviews'])||data.digest!==digest||!Array.isArray(data.reviews)||data.reviews.length!==packets.length)throw Error('This file does not match the current packet. No changes made.');
  const byId=new Map(data.reviews.map(r=>[r?.id,r]));
  return packets.map(p=>{
    const r=byId.get(p.id),keys=p.task.checks.map(c=>c.id);
    if(!shape(r,['id','status','abstained','materialError','checks','answerSet','notes'])||
       !statuses.includes(r.status)||typeof r.abstained!=='boolean'||typeof r.materialError!=='boolean'||
       typeof r.notes!=='string'||!Array.isArray(r.answerSet)||!r.answerSet.every(s=>typeof s==='string')||
       !shape(r.checks,keys)||!Object.values(r.checks).every(c=>shape(c,['correct','supported','seen','evidence'])&&
       typeof c.evidence==='string'&&axes.every(([k])=>[true,false,null].includes(c[k]))))
       throw Error('Invalid session or check in the draft. No changes made.');
    return r;
  });
}
get('load').onclick=()=>get('file').click();
get('file').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
    const next=validate(JSON.parse(await file.text()));
    if(dirty&&!confirm('Replace edits in this tab with the imported draft?'))return;
    reviews.splice(0,reviews.length,...next);dirty=false;
    show(Math.max(0,reviews.findIndex((_,i)=>issues(i).length)));
    alertText('Loaded '+reviews.length+' reviews.',true);
  }catch(err){alertText(err instanceof SyntaxError?'Could not parse that JSON. No changes made.':err.message)}
};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
show(0);
</script></body></html>`
}
