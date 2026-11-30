const dtf = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kathmandu',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const df = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** ISO instant → Kathmandu local display. */
export function fmtDateTime(v?: string | null): string {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? v : dtf.format(d)
}

/** YYYY-MM-DD → display (no timezone shift). */
export function fmtDate(v?: string | null): string {
  if (!v) return '—'
  const [y, m, d] = v.split('-').map(Number)
  if (!y || !m || !d) return v
  return df.format(new Date(y, m - 1, d))
}

/** Money is a decimal string from the server — display only, never compute. */
export function money(v?: string | number | null, currency = 'NPR'): string {
  if (v === null || v === undefined || v === '') return '—'
  const [i, f = '00'] = String(v).split('.')
  const neg = i.startsWith('-')
  const digits = neg ? i.slice(1) : i
  // Nepali/Indian grouping: 12,34,567.00
  const last3 = digits.slice(-3)
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')
  return `${currency} ${neg ? '-' : ''}${rest ? `${rest},${last3}` : last3}.${f.padEnd(2, '0').slice(0, 2)}`
}

export function label(v?: string | null): string {
  if (!v) return '—'
  const s = v.replace(/[_-]/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** datetime-local input value (Kathmandu wall time) → ISO with +05:45 offset. */
export function localToIso(v: string): string {
  return v ? `${v.length === 16 ? `${v}:00` : v}+05:45` : ''
}
