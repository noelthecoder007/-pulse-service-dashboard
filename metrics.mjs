export function clean(input) {
  const records = new Map()
  for (const row of input) {
    const service = row.service.trim().toLowerCase()
    const key = [row.date, service, row.region].join('/')
    // Prefer canonical spelling on collision, never sum two daily snapshots.
    if (records.has(key) && row.service !== service) continue
    records.set(key, {...row, service, cost_usd: row.cost_usd < 0 ? null : row.cost_usd})
  }
  return [...records.values()].sort((a,b) => a.date.localeCompare(b.date))
}

export function summarize(rows) {
  let requests = 0, errors = 0, cents = 0, priced = 0
  for (const row of rows) {
    requests += row.requests
    errors += row.errors
    if (row.cost_usd != null) {
      cents += Math.round(row.cost_usd * 100)
      priced++
    }
  }
  return {requests, errors, rate: requests ? 100 * errors / requests : null,
    cost: priced ? cents / 100 : null, partial: priced < rows.length}
}

export function regression(rows, dates) {
  const n = Math.min(7, Math.floor(dates.length / 2))
  if (!n) return null
  const windowRate = days => {
    const sample = rows.filter(r => days.includes(r.date))
    return new Set(sample.map(r => r.date)).size === n ? summarize(sample).rate : null
  }
  const before = windowRate(dates.slice(-2*n, -n))
  const after = windowRate(dates.slice(-n))
  if (before == null || after == null || after - before < 0.5) return null
  return {before, after, n, change: after - before}
}
