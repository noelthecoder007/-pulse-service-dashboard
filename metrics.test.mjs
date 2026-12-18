import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {clean, summarize, regression} from './metrics.mjs'

const rows = clean(JSON.parse(readFileSync(new URL('service-usage.json', import.meta.url))))
const days = [...new Set(rows.map(row => row.date))]

test('daily snapshots count once and the ambiguous gateway day remains missing', () => {
  assert.equal(rows.length,239)
  assert.equal(new Set(rows.map(r=>r.service)).size,8)
  const payments = rows.filter(r=>r.service==='payments-api')
  assert.equal(payments.length,30)
  assert.equal(payments.find(r=>r.date==='2026-10-19').requests,95398)
  assert.equal(rows.filter(r=>r.service==='web-gateway').length,29)
})

test('unknown costs and latency do not remove valid traffic', () => {
  assert.equal(rows.filter(r=>r.p95_ms==null).length,2)
  const missing = rows.filter(r=>r.cost_usd==null)
  assert.equal(summarize(missing).cost,null)
  assert.equal(summarize(missing).requests,273809)
  assert.equal(summarize(rows).cost,16713.25)
})

test('weight rates by requests and handle zero traffic', () => {
  assert.equal(summarize([{requests:1,errors:1},{requests:99,errors:0}]).rate,1)
  assert.equal(summarize([]).rate,null)
})

test('flag search deterioration and skip incomplete comparisons', () => {
  const search = rows.filter(r=>r.service==='search')
  const alert = regression(search,days)
  assert.equal(alert.before.toFixed(2),'0.84')
  assert.equal(alert.after.toFixed(2),'2.70')
  assert.equal(regression(search.slice(0,-1),days),null)
})
