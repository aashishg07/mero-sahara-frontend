import { useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { api, ApiError, type Page } from '../lib/api'
import { label } from '../lib/format'
import { Button, Empty, ErrorBox, Field, Input, Modal, Select, Spinner, Textarea, useToast } from './ui'

/* ---------- paginated, filterable list bound to the URL ---------- */

export type Column<T> = {
  header: string
  cell: (row: T) => ReactNode
  className?: string
}

export type Filter =
  | { key: string; label: string; type: 'search' }
  | { key: string; label: string; type: 'select'; options: (string | [string, string])[] }
  | { key: string; label: string; type: 'date' }

export function DataTable<T extends { id?: number | string }>({
  path,
  columns,
  filters = [],
  rowLink,
  empty = 'Nothing here yet.',
  queryKey,
  fixed,
}: {
  path: string
  columns: Column<T>[]
  filters?: Filter[]
  rowLink?: (row: T) => string
  empty?: string
  queryKey?: string
  /** Query params always sent (not shown as filters). */
  fixed?: Record<string, string>
}) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const page = Number(params.get('page') ?? '1') || 1
  const q: Record<string, string> = { ...fixed, page: String(page), page_size: '20' }
  for (const f of filters) {
    const v = params.get(f.key)
    if (v) q[f.key] = v
  }
  const { data, isLoading, error } = useQuery({
    queryKey: [queryKey ?? path, q],
    queryFn: () => api.get<Page<T> | T[]>(path, q),
  })
  const rows = Array.isArray(data) ? data : (data?.results ?? [])
  const total = Array.isArray(data) ? 1 : (data?.total_pages ?? 1)
  const count = Array.isArray(data) ? data.length : (data?.count ?? 0)

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    if (k !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }

  return (
    <div className="rounded-xl border border-line bg-white">
      {filters.length > 0 && (
        <div className="flex flex-wrap gap-2 border-b border-line p-3">
          {filters.map((f) =>
            f.type === 'search' ? (
              <SearchBox key={f.key} label={f.label} value={params.get(f.key) ?? ''} onChange={(v) => set(f.key, v)} />
            ) : f.type === 'select' ? (
              <Select
                key={f.key}
                aria-label={f.label}
                value={params.get(f.key) ?? ''}
                onChange={(e) => set(f.key, e.target.value)}
                className="w-auto min-w-40"
              >
                <option value="">{f.label}: all</option>
                {f.options.map((o) => {
                  const [v, l] = Array.isArray(o) ? o : [o, label(o)]
                  return (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  )
                })}
              </Select>
            ) : (
              <label key={f.key} className="flex items-center gap-2 text-sm text-muted">
                {f.label}
                <Input type="date" value={params.get(f.key) ?? ''} onChange={(e) => set(f.key, e.target.value)} className="w-auto" />
              </label>
            ),
          )}
        </div>
      )}
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <div className="p-4">
          <ErrorBox error={error} />
        </div>
      ) : rows.length === 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-brand-50/60 text-xs uppercase tracking-wide text-muted">
              <tr>
                {columns.map((c) => (
                  <th key={c.header} className={clsx('px-4 py-2.5 font-medium', c.className)}>
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr
                  key={r.id ?? i}
                  onClick={rowLink ? () => navigate(rowLink(r)) : undefined}
                  className={clsx('border-t border-line', rowLink && 'cursor-pointer hover:bg-brand-50/50')}
                >
                  {columns.map((c) => (
                    <td key={c.header} className={clsx('px-4 py-3 align-top', c.className)}>
                      {c.cell(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!isLoading && !error && (
        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-sm text-muted">
          <span>
            {count} {count === 1 ? 'item' : 'items'}
          </span>
          {total > 1 && (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => set('page', String(page - 1))} aria-label="Previous page">
                <ChevronLeft className="size-4" />
              </Button>
              <span>
                Page {page} of {total}
              </span>
              <Button variant="ghost" size="sm" disabled={page >= total} onClick={() => set('page', String(page + 1))} aria-label="Next page">
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SearchBox({ label: l, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  useEffect(() => {
    if (v === value) return
    const t = setTimeout(() => onChange(v), 350)
    return () => clearTimeout(t)
  }, [v]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="relative min-w-56 flex-1 sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <Input aria-label={l} placeholder={l} value={v} onChange={(e) => setV(e.target.value)} className="pl-9" />
    </div>
  )
}

/* ---------- detail loader ---------- */

export function useDetail<T = any>(path: string, enabled = true) {
  return useQuery({ queryKey: [path], queryFn: () => api.get<T>(path), enabled })
}

/** Refetch everything — server state changed (also the 409 rule: refresh the screen). */
export function useRefresh() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries()
}

/* ---------- action button → form dialog → POST ---------- */

export type FieldSpec =
  | { name: string; label: string; type?: 'text' | 'number' | 'date' | 'datetime-local' | 'email' | 'password'; required?: boolean; hint?: string; placeholder?: string; initial?: string }
  | { name: string; label: string; type: 'textarea'; required?: boolean; hint?: string; placeholder?: string; initial?: string }
  | { name: string; label: string; type: 'select'; options: (string | [string, string])[]; required?: boolean; hint?: string; initial?: string }
  | { name: string; label: string; type: 'checkbox'; hint?: string; initial?: boolean }

export function ActionButton({
  label: text,
  title,
  description,
  fields = [],
  path,
  method = 'post',
  transform,
  confirmText = 'Confirm',
  variant = 'outline',
  size = 'sm',
  success,
  onDone,
  icon,
  disabled,
}: {
  label: string
  title?: string
  description?: ReactNode
  fields?: FieldSpec[]
  path: string
  method?: 'post' | 'patch' | 'put' | 'del'
  transform?: (v: Record<string, any>) => unknown
  confirmText?: string
  variant?: 'primary' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
  success?: string
  onDone?: (result: any) => void
  icon?: ReactNode
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<Record<string, any>>({})
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const refresh = useRefresh()

  const start = () => {
    const init: Record<string, any> = {}
    for (const f of fields) init[f.name] = f.initial ?? (f.type === 'checkbox' ? false : '')
    setValues(init)
    setErrors({})
    setOpen(true)
  }

  const submit = async () => {
    const missing: Record<string, string[]> = {}
    for (const f of fields) {
      if (f.type !== 'checkbox' && f.required && !String(values[f.name] ?? '').trim()) missing[f.name] = ['Required']
    }
    if (Object.keys(missing).length) return setErrors(missing)
    setBusy(true)
    try {
      const clean: Record<string, any> = {}
      for (const [k, v] of Object.entries(values)) if (v !== '') clean[k] = v
      const body = transform ? transform(clean) : clean
      const r = method === 'del' ? await api.del(path) : await api[method](path, body)
      toast.ok(success ?? r?.message ?? 'Done')
      setOpen(false)
      onDone?.(r)
      refresh()
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.errors).length) setErrors(e.errors)
      toast.error(e)
      if (e instanceof ApiError && e.status === 409) refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button variant={variant} size={size} onClick={start} disabled={disabled}>
        {icon}
        {text}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={title ?? text}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant={variant === 'danger' ? 'danger' : 'primary'} busy={busy} onClick={submit}>
              {confirmText}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {description && <div className="text-sm text-muted">{description}</div>}
          {fields.map((f) => {
            const err = errors[f.name]?.join(' ')
            const set = (v: any) => setValues((x) => ({ ...x, [f.name]: v }))
            if (f.type === 'checkbox')
              return (
                <label key={f.name} className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 accent-brand-500" checked={!!values[f.name]} onChange={(e) => set(e.target.checked)} />
                  <span>
                    {f.label}
                    {f.hint && <span className="block text-xs text-muted">{f.hint}</span>}
                  </span>
                </label>
              )
            const lbl = f.label + ('required' in f && f.required ? ' *' : '')
            return (
              <Field key={f.name} label={lbl} error={err} hint={f.hint}>
                {f.type === 'textarea' ? (
                  <Textarea value={values[f.name] ?? ''} placeholder={f.placeholder} onChange={(e) => set(e.target.value)} />
                ) : f.type === 'select' ? (
                  <Select value={values[f.name] ?? ''} onChange={(e) => set(e.target.value)}>
                    <option value="">Choose…</option>
                    {f.options.map((o) => {
                      const [v, l] = Array.isArray(o) ? o : [o, label(o)]
                      return (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      )
                    })}
                  </Select>
                ) : (
                  <Input
                    type={f.type ?? 'text'}
                    step={f.type === 'number' ? 'any' : undefined}
                    value={values[f.name] ?? ''}
                    placeholder={f.placeholder}
                    onChange={(e) => set(e.target.value)}
                  />
                )}
              </Field>
            )
          })}
          {errors.non_field_errors && <ErrorBox error={new Error(errors.non_field_errors.join(' '))} />}
        </div>
      </Modal>
    </>
  )
}

/* ---------- simple history list ---------- */

export function Timeline({ items }: { items: { key: string | number; title: ReactNode; meta?: ReactNode; body?: ReactNode }[] }) {
  if (!items.length) return <Empty>No activity yet.</Empty>
  return (
    <ol className="space-y-4">
      {items.map((it) => (
        <li key={it.key} className="relative border-l-2 border-brand-200 pl-4">
          <span className="absolute -left-[5px] top-1.5 size-2 rounded-full bg-brand-500" />
          <div className="text-sm font-medium">{it.title}</div>
          {it.meta && <div className="text-xs text-muted">{it.meta}</div>}
          {it.body && <div className="mt-1 text-sm">{it.body}</div>}
        </li>
      ))}
    </ol>
  )
}
