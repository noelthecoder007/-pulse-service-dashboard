import {summarize, regression} from './metrics.mjs'

const $ = selector => document.querySelector(selector)
const service = $('#service'), start = $('#start'), end = $('#end'), search = $('#search')
const chart = $('#chart')
const number = n => n.toLocaleString('en-US')
const percent = n => n.toFixed(2) + '%'
const money = n => '$' + n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const dateFormat = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
const range = days => dateFormat.formatRange(new Date(days[0]),new Date(days.at(-1)))
const label = day => dateFormat.format(new Date(day)).split(',')[0]
let data, dates, names, groups, days, daily
let metric = 'rate', sortKey = 'rate', direction = -1, index = 0

const paths = {
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  close:'M6 6l12 12M6 18L18 6',
  requests:'M2 12h5l4-9 4 18 3-9h4',
  rate:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v6m0 4v-.5',
  cost:'M12 2v20M17 6H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H6',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 17v-6m0-4v.5',
  rise:'M2 18l7-7 4 4 9-10m-7 0h7v7',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  db:'M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0',
  sort:'M8 9l4-4 4 4M8 15l4 4 4-4'
}
const icon = name => `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon))

const metrics = {
  rate:{title:'Error rate', format:percent, help:'Total errors divided by total requests, expressed as a percentage.'},
  requests:{title:'Requests', format:number, help:'Total requests across the selected services and dates, including failed requests.'},
  cost:{title:'Operating cost', format:money, help:'Sum of known charges in US dollars, added in cents.'}
}
const latencyHelp = '95% of requests finished within the daily p95 time. Peak p95 is the highest reported daily value.'
const info = help => `<button class="info" data-help="${help}" aria-label="${help}">${icon('info')}</button>`
const partial = why => why ? `<button class="partial" data-help="${why}" aria-label="Partial. ${why} Open Data Notes">Partial</button>` : ''
const formatted = (key,value) => value == null ? '—' : metrics[key].format(value)
const series = rows => days.map(day => {
  const sample = rows.filter(row => row.date === day)
  return sample.length ? {...summarize(sample), count:sample.length} : {}
})
const expected = () => service.value ? 1 : names.length
const reason = (missing, unpriced) => [
  missing && 'Missing service readings.',
  unpriced && 'Some charges are unknown.'
].filter(Boolean).join(' ')

// End each filled segment at a gap, keeping isolated observations visible.
function plot(values, width, height, low, high, id) {
  let line = '', area = '', points = ''
  const x = i => values.length === 1 ? width/2 : width*i/(values.length-1)
  const y = v => high === low ? height/2 : height*(high-v)/(high-low)
  values.forEach((v,i) => {
    if (v == null) return
    const first = values[i-1] == null, last = values[i+1] == null
    const point = x(i)+' '+y(v)
    line += (first?'M':'L')+point
    area += (first?'M'+x(i)+' '+height:'')+'L'+point
    if (last) area += 'L'+x(i)+' '+height+'Z'
    if (last && first || i === values.length-1)
      points += `<circle cx="${x(i)}" cy="${y(v)}" r="${id==='main'?4:2.4}" fill="currentColor"/>`
  })
  return `<svg aria-hidden="true" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="${id}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".29"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient>
      ${id==='main' ? '<linearGradient id="spectrum" gradientUnits="userSpaceOnUse" x2="100%"><stop stop-color="#ac8aff"/><stop offset=".55" stop-color="#978bff"/><stop offset="1" stop-color="#70e1ff"/></linearGradient>' : ''}
    </defs>
    <path d="${area}" fill="url(#${id})"/><path d="${line}" fill="none" stroke="${id==='main'?'url(#spectrum)':'currentColor'}" stroke-width="${id==='main'?2.6:2}" stroke-linejoin="round" stroke-linecap="round"/>${points}</svg>`
}
function spark(values,id) {
  const valid = values.filter(v=>v!=null)
  return valid.length ? plot(values,112,34,Math.min(...valid),Math.max(...valid),id) : ''
}

function renderCards(rows, selected) {
  const total = summarize(rows)
  const offset = dates.indexOf(days[0])
  const previous = offset >= days.length ? selected.filter(r=>r.date>=dates[offset-days.length] && r.date<days[0]) : []
  const prior = summarize(previous)
  const size = days.length*expected()
  const context = {
    requests:`${number(rows.length)} of ${size} service readings`,
    rate:`${number(total.errors)} errors`,
    cost:`${number(rows.filter(r=>r.cost_usd!=null).length)} of ${size} charges recorded`
  }
  $('#cards').innerHTML = ['requests','rate','cost'].map(key=>{
    const why = reason(rows.length<size,key==='cost' && total.partial)
    let detail = context[key]
    const rate = key==='rate'
    if (!why && previous.length===size && total[key]!=null && prior[key]!=null &&
        (rate || prior[key]!==0) && !(key==='cost' && prior.partial)) {
      const delta = (total[key]-prior[key])*(rate?1:100/prior[key])
      const tone = rate && delta ? (delta>0?'bad':'good') : ''
      detail = `<b class="${tone}">${delta>0?'+':''}${delta.toFixed(2)}${rate?' pp':'%'}</b> vs prior ${days.length}d`
    }
    return `<article class="panel ${key}">
      <div class="row"><span class="tile">${icon(key)}</span>${key==='requests'?'Total requests':metrics[key].title}${info(metrics[key].help)}${partial(why)}</div>
      <div class="row value">${formatted(key,total[key])}${spark(daily.map(d=>d[key]),key)}</div>
      <div class="detail">${detail}</div></article>`
  }).join('')
}

function renderInsight() {
  const worst = groups.filter(g=>g.alert).sort((a,b)=>b.alert.change-a.alert.change)[0]
  $('aside').hidden = !worst
  if (!worst) return
  const {before,after,n,change} = worst.alert
  $('aside').innerHTML = `<span class="tile">${icon('rise')}</span><div>
    <strong>${worst.name} error rate rose from ${percent(before)} to ${percent(after)}</strong>
    <b>+${change.toFixed(2)} pp</b>
    <div>${range(days.slice(-2*n,-n))} → ${range(days.slice(-n))} · Review the daily error trend for spikes.</div></div>
    <button class="box" data-name="${service.value?'':worst.name}">${service.value?'All services':'Inspect service'}${icon('arrow')}</button>`
}

function drawChart() {
  if (!daily || !chart.clientWidth || $('#results').hidden) return
  const width = chart.clientWidth, height = chart.clientHeight
  const values = daily.map(d=>d[metric])
  const peak = Math.max(0,...values.filter(v=>v!=null))
  const unit = metric==='rate' ? .01 : 1
  const step = Math.max(1,Math.ceil(peak/(4*unit)))*unit
  const max = step*4
  const axis = n => metric==='rate'?percent(n):(metric==='cost'?'$':'')+number(n)
  const grid = Array.from({length:5},(_,i)=>
    `<div class="grid" style="top:${i*25}%"><span>${axis(step*(4-i))}</span></div>`).join('')
  const count = Math.min(days.length,Math.max(2,Math.min(11,Math.floor(width/76)+1)))
  const ticks = Array.from({length:count},(_,i)=>{
    const at = Math.round(i*(days.length-1)/(count-1||1))
    return `<span class="tick" style="left:${position(at)}%">${label(days[at])}</span>`
  }).join('')
  $('#title').textContent = 'Daily '+metrics[metric].title.toLowerCase()
  $('#period').textContent = (service.value||'All services')+' · '+range(days)+
    (daily.some(d=>d.count!==expected() || metric==='cost' && d.partial)?' · Partial coverage':'')
  for (const btn of $('#metrics').children) btn.setAttribute('aria-pressed',btn.dataset.key===metric)
  chart.innerHTML = grid+ticks+plot(values,width,height,0,max,'main')+
    '<div class="guide"></div><div class="bubble"></div>'
  chart.setAttribute('aria-valuemax',days.length)
  function highlight(at) {
    index = at
    const d = daily[index], value = values[index]
    const left = position(index)
    const why = reason(d.count!==expected(),d.partial)
    const lines = [dateFormat.format(new Date(days[index])),
      ...[metric,...Object.keys(metrics).filter(k=>k!==metric)].map(k=>metrics[k].title+' '+formatted(k,d[k])),
      (d.errors==null?'No reading':number(d.errors)+' errors'),why].filter(Boolean)
    chart.setAttribute('aria-valuenow',index+1)
    chart.setAttribute('aria-valuetext',lines.join(', '))
    const guide = $('.guide'), bubble = $('.bubble')
    guide.style.left = left+'%'
    guide.innerHTML = value==null?'':`<i style="top:${100*(1-value/max)}%"></i>`
    bubble.innerHTML = lines.join('<br>')
    const px = left*width/100
    bubble.style.left = Math.max(-48,px+16+bubble.offsetWidth>width?px-bubble.offsetWidth-16:px+16)+'px'
  }
  highlight(index)
  chart.onpointermove = chart.onpointerdown = e=>{
    const fraction = (e.clientX-chart.getBoundingClientRect().left)/width
    highlight(Math.max(0,Math.min(days.length-1,Math.round(fraction*(days.length-1)))))
    chart.classList.add('active')
  }
  chart.onkeydown = e=>{
    const next = {ArrowLeft:index-1,ArrowRight:index+1,ArrowUp:index+1,ArrowDown:index-1,Home:0,End:days.length-1}[e.key]
    if (next==null) return
    e.preventDefault()
    highlight(Math.max(0,Math.min(days.length-1,next)))
    chart.classList.add('active')
  }
}
const position = i => days.length===1?50:100*i/(days.length-1)
chart.onfocus = ()=>chart.classList.add('active')
chart.onblur = chart.onpointerleave = e=>{
  if (e.pointerType!=='touch') chart.classList.remove('active')
}
new ResizeObserver(drawChart).observe(chart)

const columns = {name:'Service',requests:'Requests',errors:'Errors',rate:'Error rate',trend:'Daily error trend',latency:'Peak daily p95',cost:'Cost (USD)'}
$('thead tr').innerHTML = Object.entries(columns).map(([key,title])=>
  `<th scope="col">${key==='trend'?title:`<button data-sort="${key}">${title}<span></span></button>`}${key==='latency'?info(latencyHelp):''}</th>`).join('')
function renderTable() {
  $('#clear').hidden = !search.value
  for (const btn of document.querySelectorAll('[data-sort]')) {
    const active = btn.dataset.sort===sortKey
    btn.parentElement.setAttribute('aria-sort',active?(direction===1?'ascending':'descending'):'none')
    btn.querySelector('span').innerHTML = active?(direction===1?'↑':'↓'):icon('sort')
  }
  const matches = groups.filter(g=>g.name.includes(search.value.trim().toLowerCase()))
  matches.sort((a,b)=>{
    const x=a[sortKey], y=b[sortKey]
    if (x==null || y==null) return (x==null)-(y==null)
    return direction*(sortKey==='name'?x.localeCompare(y):x-y)
  })
  $('tbody').innerHTML = matches.map(g=>{
    const missing = g.list.length<days.length
    const selected = g.name===service.value
    return `<tr class="${selected?'selected':''}">
      <td><button data-name="${selected?'':g.name}">${g.name}${selected?' · Show all':''}</button>${partial(reason(missing,g.partial) + (g.noLatency?' Missing latency.':''))}</td>
      <td>${number(g.requests)}</td><td>${number(g.errors)}</td><td>${formatted('rate',g.rate)}</td>
      <td>${spark(series(g.list).map(d=>d.rate),'trend-'+g.name)}</td>
      <td>${g.latency==null?'—':number(g.latency)+' ms'}</td><td>${formatted('cost',g.cost)}</td></tr>`
  }).join('') || '<tr><td colspan="7">No matching services in this selection. <button data-clear>Clear search</button></td></tr>'
}

const presetStart = n => (n?dates.at(-n):dates[0])
function render() {
  days = dates.filter(d=>d>=start.value && d<=end.value)
  for (const btn of $('#presets').children) {
    const from = presetStart(+btn.dataset.days)
    btn.disabled = !from
    btn.setAttribute('aria-pressed',start.value===from && end.value===dates.at(-1))
  }
  $('[type=reset]').disabled = !service.value && !search.value && days.length===dates.length
  const selected = data.filter(r=>!service.value || service.value===r.service)
  const rows = selected.filter(r=>days.includes(r.date))
  $('#results').hidden = !rows.length
  $('#scope').textContent = days.length ? `Traffic, reliability and cost for ${service.value||'all '+names.length+' services'} · ${range(days)}` : ''
  $('#status').textContent = !days.length?'Choose a start date on or before the end date within dataset coverage.':!rows.length?'No readings for this selection.':''
  if (!rows.length) return
  groups = Object.entries(Object.groupBy(rows,r=>r.service)).map(([name,list])=>{
    const latency = list.map(r=>r.p95_ms).filter(v=>v!=null)
    return {name,list,...summarize(list),alert:regression(list,days),
      latency:latency.length?Math.max(...latency):null,noLatency:latency.length<list.length}
  })
  daily = series(rows)
  index = days.length-1
  renderInsight()
  renderCards(rows,selected)
  drawChart()
  renderTable()
}

$('#definitions').innerHTML = Object.values(metrics).map(m=>`<p><b>${m.title}.</b> ${m.help}</p>`).join('')+'<p>'+latencyHelp+'</p>'
$('#metrics').innerHTML = Object.entries(metrics).map(([key,m])=>`<button data-key="${key}">${m.title}</button>`).join('')
const hint = document.createElement('div')
hint.className = 'hint'
document.body.append(hint)
function showHint(e) {
  const target = e.target.closest('[data-help]')
  hint.textContent = target?.dataset.help || ''
  if (!target) return
  const rect = target.getBoundingClientRect()
  hint.style.left = Math.max(8,Math.min(innerWidth-hint.offsetWidth-8,rect.left-60))+'px'
  hint.style.top = (rect.bottom+hint.offsetHeight+10>innerHeight?rect.top-hint.offsetHeight-6:rect.bottom+6)+'px'
}
document.onpointerover = document.onfocusin = showHint
document.addEventListener('scroll',()=>hint.textContent='',true)
document.onkeydown = e=>{
  if (e.key==='Escape') {
    hint.textContent=''
    chart.classList.remove('active')
  }
}

try {
  data = await (await fetch('/api/usage')).json()
  dates = [...new Set(data.map(r=>r.date))]
  names = [...new Set(data.map(r=>r.service))].sort()
  $('#coverage').innerHTML = icon('db')+'Dataset · '+range(dates)
  names.forEach(name=>service.add(new Option(name,name)))
  for (const input of [start,end]) {
    input.min = dates[0]
    input.max = dates.at(-1)
    input.defaultValue = input===start?input.min:input.max
  }
  $('main form').onchange = ()=>{ search.value=''; render() }
  $('main form').onreset = ()=>{ search.value=''; setTimeout(render,0) }
  search.oninput = ()=>{
    $('[type=reset]').disabled = !service.value && !search.value && days.length===dates.length
    renderTable()
  }
  document.onclick = e=>{
    const btn = e.target.closest('button')
    if (!chart.contains(e.target)) chart.classList.remove('active')
    if (!btn) return
    const {days:n,key,name,sort} = btn.dataset
    if (btn.matches('#notes,.partial')) $('dialog').showModal()
    if (btn.matches('.info')) showHint(e)
    if (btn.matches('#clear,[data-clear]')) {
      search.value=''
      search.oninput()
      search.focus()
    }
    if (sort) {
      direction = sortKey===sort?-direction:sort==='name'?1:-1
      sortKey = sort
      renderTable()
    }
    if (key) { metric=key; drawChart() }
    if (n!=null) {
      start.value = presetStart(+n)
      end.value = dates.at(-1)
      render()
    }
    if (name!=null) {
      service.value=name
      search.value=''
      metric='rate'
      render()
      $('h1').focus()
      window.scrollTo(0,0)
    }
  }
  render()
} catch (error) {
  console.error(error)
  $('#status').textContent = 'Could not load usage. Reload to try again.'
}

