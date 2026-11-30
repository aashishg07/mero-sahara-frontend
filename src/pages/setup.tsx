import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ActionButton, DataTable, useDetail, useRefresh, type FieldSpec } from '../components/data'
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, useToast } from '../components/ui'
import { api, type Page } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fmtDate, fmtDateTime, label, money } from '../lib/format'

/* ---------- catalog ---------- */

type Tab = 'services' | 'categories' | 'areas' | 'expenses'

export function CatalogPage() {
  const [tab, setTab] = useState<Tab>('services')
  const { data: cats } = useQuery({
    queryKey: ['/admin/services/categories/', 'all'],
    queryFn: () => api.get<Page<any>>('/admin/services/categories/', { page_size: 100 }),
  })
  const catOptions: [string, string][] = (cats?.results ?? []).map((c) => [String(c.id), c.name])

  const tabs: [Tab, string][] = [
    ['services', 'Services'],
    ['categories', 'Categories'],
    ['areas', 'Service areas'],
    ['expenses', 'Expense categories'],
  ]
  return (
    <>
      <PageHeader title="Service catalog" subtitle="Deleting deactivates — rows are never removed." />
      <div className="mb-4 flex flex-wrap gap-1 rounded-lg border border-line bg-white p-1 text-sm" role="tablist">
        {tabs.map(([k, l]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 ${tab === k ? 'bg-brand-100 font-medium text-brand-700' : 'text-muted hover:bg-brand-50'}`}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === 'services' && (
        <Crud
          path="/admin/services/"
          noun="service"
          filters={[
            { key: 'search', label: 'Search', type: 'search' },
            { key: 'category', label: 'Category', type: 'select', options: catOptions },
          ]}
          fields={(r) => [
            { name: 'category', type: 'select', label: 'Category', options: catOptions, required: true, initial: r ? String(r.category) : '' },
            { name: 'name', label: 'Name (English)', required: true, initial: r?.name },
            { name: 'name_ne', label: 'Name (Nepali)', initial: r?.name_ne },
            { name: 'description', type: 'textarea', label: 'Description', initial: r?.description },
            { name: 'minimum_duration_minutes', type: 'number', label: 'Minimum duration (minutes)', initial: r?.minimum_duration_minutes != null ? String(r.minimum_duration_minutes) : '' },
            {
              name: 'specialty_tags',
              label: 'Specialty tags',
              hint: 'Comma-separated. Used to match requests to assistants with these specialties.',
              initial: r?.specialty_tags,
            },
          ]}
          transform={(v) => ({ ...v, category: Number(v.category), ...(v.minimum_duration_minutes && { minimum_duration_minutes: Number(v.minimum_duration_minutes) }) })}
          columns={[
            { header: 'Service', cell: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-muted">{r.category_name}</div></div> },
            { header: 'Rate / hour', cell: (r) => (r.current_hourly_rate ? money(r.current_hourly_rate) : <Badge value="no rate" tone="warn" />) },
            { header: 'Tags', className: 'hidden lg:table-cell', cell: (r) => <span className="text-xs text-muted">{r.specialty_tags || '—'}</span> },
          ]}
          extra={(r) => <ServiceRates service={r} />}
        />
      )}
      {tab === 'categories' && (
        <Crud
          path="/admin/services/categories/"
          noun="category"
          fields={(r) => [
            { name: 'name', label: 'Name (English)', required: true, initial: r?.name },
            { name: 'name_ne', label: 'Name (Nepali)', initial: r?.name_ne },
            { name: 'description', type: 'textarea', label: 'Description', initial: r?.description },
            { name: 'sort_order', type: 'number', label: 'Sort order', initial: r?.sort_order != null ? String(r.sort_order) : '0' },
          ]}
          transform={(v) => ({ ...v, sort_order: Number(v.sort_order ?? 0) })}
          columns={[
            { header: 'Category', cell: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-muted">{r.name_ne}</div></div> },
            { header: 'Order', cell: (r) => r.sort_order },
          ]}
        />
      )}
      {tab === 'areas' && (
        <Crud
          path="/admin/service-areas/"
          noun="service area"
          fields={(r) => [
            { name: 'name', label: 'Name', required: true, initial: r?.name },
            { name: 'city', label: 'City', initial: r?.city },
          ]}
          columns={[
            { header: 'Area', cell: (r) => <span className="font-medium">{r.name}</span> },
            { header: 'City', cell: (r) => r.city || '—' },
          ]}
        />
      )}
      {tab === 'expenses' && (
        <Crud
          path="/admin/expense-categories/"
          noun="expense category"
          fields={(r) => [
            { name: 'name', label: 'Name', required: true, initial: r?.name },
            { name: 'description', type: 'textarea', label: 'Description', initial: r?.description },
          ]}
          columns={[
            { header: 'Category', cell: (r) => <span className="font-medium">{r.name}</span> },
            { header: 'Description', className: 'hidden md:table-cell', cell: (r) => <span className="text-muted">{r.description || '—'}</span> },
          ]}
        />
      )}
    </>
  )
}

function Crud({
  path,
  noun,
  fields,
  columns,
  filters,
  transform,
  extra,
}: {
  path: string
  noun: string
  fields: (row?: any) => FieldSpec[]
  columns: { header: string; cell: (r: any) => React.ReactNode; className?: string }[]
  filters?: any[]
  transform?: (v: Record<string, any>) => unknown
  extra?: (row: any) => React.ReactNode
}) {
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ActionButton label={`Add ${noun}`} variant="primary" size="md" path={path} fields={fields()} transform={transform} success={`${label(noun)} added`} />
      </div>
      <DataTable<any>
        path={path}
        filters={filters}
        columns={[
          ...columns,
          { header: 'State', cell: (r) => <Badge value={r.is_active ? 'active' : 'inactive'} /> },
          {
            header: '',
            cell: (r) => (
              <div className="flex flex-wrap justify-end gap-1">
                {extra?.(r)}
                <ActionButton label="Edit" path={`${path}${r.id}/`} method="patch" fields={fields(r)} transform={transform} success="Saved" />
                {r.is_active ? (
                  <ActionButton
                    label="Deactivate"
                    variant="ghost"
                    path={`${path}${r.id}/`}
                    method="del"
                    description={`Hide this ${noun} from the apps. Existing records keep it.`}
                    success="Deactivated"
                  />
                ) : (
                  <ActionButton label="Reactivate" variant="ghost" path={`${path}${r.id}/`} method="patch" transform={() => ({ is_active: true })} success="Reactivated" />
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  )
}

function ServiceRates({ service }: { service: any }) {
  const [open, setOpen] = useState(false)
  const { can } = useAuth()
  const { data, isLoading } = useDetail<Page<any> | any[]>(`/admin/services/${service.id}/rates/`, open)
  const items = Array.isArray(data) ? data : (data?.results ?? [])
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Rates
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Customer rate: ${service.name}`}>
        <p className="mb-3 text-sm text-muted">What customers pay per hour. Assistant earnings are set on each assistant’s page.</p>
        {isLoading ? (
          <Spinner className="py-4" />
        ) : items.length === 0 ? (
          <Empty>No rate yet — requests for this service cannot be quoted.</Empty>
        ) : (
          <ul className="mb-4 space-y-1 text-sm">
            {items.map((r: any) => (
              <li key={r.id} className="flex justify-between">
                <span className="font-medium">{money(r.hourly_rate)}</span>
                <span className="text-muted">
                  {fmtDate(r.effective_from)} – {r.effective_until ? fmtDate(r.effective_until) : 'now'}
                </span>
              </li>
            ))}
          </ul>
        )}
        {can('manage_pricing') && (
          <ActionButton
            label="Set new rate"
            variant="primary"
            path={`/admin/services/${service.id}/rates/`}
            fields={[
              { name: 'hourly_rate', type: 'number', label: 'Hourly rate (NPR)', required: true },
              { name: 'effective_from', type: 'date', label: 'Effective from', hint: 'Leave empty for today' },
            ]}
            success="Rate saved"
          />
        )}
      </Modal>
    </>
  )
}

/* ---------- reports ---------- */

export function ReportsPage() {
  const { data: reports } = useQuery({ queryKey: ['reports'], queryFn: () => api.get<{ key: string; title: string; formats: string[] }[]>('/admin/reports/') })
  const [key, setKey] = useState('')
  const [from, setFrom] = useState(() => new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10))
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [busy, setBusy] = useState('')
  const toast = useToast()
  useEffect(() => {
    if (!key && reports?.length) setKey(reports[0].key)
  }, [reports, key])
  const { data, isLoading, error } = useQuery({
    queryKey: ['report', key, from, to],
    queryFn: () => api.get<{ title: string; columns: string[]; rows: any[][] }>(`/admin/reports/${key}/`, { from, to }),
    enabled: !!key,
  })
  const exportAs = async (fmt: string) => {
    setBusy(fmt)
    try {
      await api.download(`/admin/reports/${key}/`, { from, to, export: fmt }, `${key}.${fmt}`)
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy('')
    }
  }
  const fmts = reports?.find((r) => r.key === key)?.formats.filter((f) => f !== 'json') ?? []
  return (
    <>
      <PageHeader title="Reports" />
      <Card className="mb-6">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Report">
            <Select value={key} onChange={(e) => setKey(e.target.value)} className="min-w-60">
              {reports?.map((r) => (
                <option key={r.key} value={r.key}>{r.title}</option>
              ))}
            </Select>
          </Field>
          <Field label="From">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            {fmts.map((f) => (
              <Button key={f} variant="outline" onClick={() => exportAs(f)} busy={busy === f}>
                <Download className="size-4" /> {f.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">Exports are recorded in the audit log. Large date ranges can be slow.</p>
      </Card>
      <Card title={data?.title}>
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <ErrorBox error={error} />
        ) : !data?.rows?.length ? (
          <Empty>No data for this period.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted">
                <tr>
                  {data.columns.map((c) => (
                    <th key={c} className="px-3 py-2 font-medium">{label(c)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row, i) => (
                  <tr key={i} className="border-t border-line">
                    {row.map((v, j) => (
                      <td key={j} className="px-3 py-2 tabular-nums">{v === null ? '—' : String(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}

/* ---------- staff ---------- */

export function StaffPage() {
  const { data: roles } = useQuery({ queryKey: ['roles'], queryFn: () => api.get<{ name: string; permissions: string[] }[]>('/admin/staff/roles/') })
  const roleNames = roles?.map((r) => r.name) ?? []
  return (
    <>
      <PageHeader
        title="Staff & roles"
        actions={
          <ActionButton
            label="Add staff member"
            variant="primary"
            size="md"
            path="/admin/staff/"
            fields={[
              { name: 'full_name', label: 'Full name', required: true },
              { name: 'email', type: 'email', label: 'Email (used to sign in)', required: true },
              { name: 'phone_number', label: 'Phone' },
              { name: 'password', type: 'password', label: 'Temporary password', required: true, hint: 'At least 10 characters. Share it securely.' },
              { name: 'role', type: 'select', label: 'Role', options: roleNames, required: true },
            ]}
            transform={({ role, ...v }) => ({ ...v, roles: [role] })}
            success="Staff member added"
          />
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DataTable<any>
            path="/admin/staff/"
            columns={[
              { header: 'Name', cell: (r) => <div><div className="font-medium">{r.full_name}</div><div className="text-xs text-muted">{r.email}</div></div> },
              { header: 'Roles', cell: (r) => <div className="flex flex-wrap gap-1">{(r.roles ?? []).map((x: string) => <Badge key={x} value={x} tone="info" />)}</div> },
              { header: 'State', cell: (r) => <Badge value={r.is_active ? 'active' : 'inactive'} /> },
              { header: '', cell: (r) => <StaffEdit row={r} roleNames={roleNames} /> },
            ]}
          />
        </div>
        <Card title="Roles">
          <ul className="space-y-3 text-sm">
            {roles?.map((r) => (
              <li key={r.name}>
                <div className="font-medium">{r.name}</div>
                <div className="text-xs text-muted">{r.permissions.map(label).join(', ')}</div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}

function StaffEdit({ row, roleNames }: { row: any; roleNames: string[] }) {
  const [open, setOpen] = useState(false)
  const [roles, setRoles] = useState<string[]>(row.roles ?? [])
  const [active, setActive] = useState<boolean>(row.is_active)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const refresh = useRefresh()
  const save = async () => {
    setBusy(true)
    try {
      await api.patch(`/admin/staff/${row.id}/`, { roles, is_active: active })
      toast.ok('Staff member updated')
      setOpen(false)
      refresh()
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { setRoles(row.roles ?? []); setActive(row.is_active); setOpen(true) }}>
        Edit
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Edit ${row.full_name}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button busy={busy} onClick={save}>Save</Button>
          </>
        }
      >
        <div className="space-y-2">
          <div className="text-sm font-medium">Roles</div>
          {roleNames.map((n) => (
            <label key={n} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-brand-500"
                checked={roles.includes(n)}
                onChange={(e) => setRoles((x) => (e.target.checked ? [...x, n] : x.filter((y) => y !== n)))}
              />
              {n}
            </label>
          ))}
          <label className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-sm">
            <input type="checkbox" className="accent-brand-500" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Account active
          </label>
        </div>
      </Modal>
    </>
  )
}

/* ---------- audit ---------- */

export function AuditPage() {
  return (
    <>
      <PageHeader title="Audit log" subtitle="Read-only record of sensitive actions." />
      <DataTable<any>
        path="/admin/audit-logs/"
        filters={[
          { key: 'action', label: 'Action', type: 'search' },
          { key: 'entity_type', label: 'Entity type', type: 'search' },
          { key: 'from', label: 'From', type: 'date' },
          { key: 'to', label: 'To', type: 'date' },
        ]}
        columns={[
          { header: 'When', cell: (r) => <span className="whitespace-nowrap">{fmtDateTime(r.created_at)}</span> },
          { header: 'Who', cell: (r) => r.actor_username ?? 'System' },
          { header: 'Action', cell: (r) => <code className="text-xs">{r.action}</code> },
          { header: 'Entity', cell: (r) => `${r.entity_type} #${r.entity_id}` },
          { header: 'Change', cell: (r) => <Diff oldV={r.old_values} newV={r.new_values} note={r.note} /> },
        ]}
      />
    </>
  )
}

function Diff({ oldV, newV, note }: { oldV: any; newV: any; note?: string }) {
  const keys = Array.from(new Set([...Object.keys(oldV ?? {}), ...Object.keys(newV ?? {})]))
  if (!keys.length && !note) return <span className="text-muted">—</span>
  const show = (v: unknown) => (v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v))
  return (
    <div className="max-w-md space-y-0.5 text-xs">
      {keys.map((k) => (
        <div key={k} className="break-words">
          <span className="text-muted">{k}:</span>{' '}
          {oldV?.[k] !== undefined && <span className="text-red-700 line-through">{show(oldV[k])}</span>}{' '}
          <span className="text-emerald-800">{show(newV?.[k])}</span>
        </div>
      ))}
      {note && <div className="text-muted">{note}</div>}
    </div>
  )
}

/* ---------- platform settings ---------- */

const SETTINGS: { key: string; label: string; hint: string; type: 'number' | 'text' | 'select'; options?: string[] }[] = [
  { key: 'tax_rate_percent', label: 'Tax rate (%)', hint: 'Applied to quotations and invoices.', type: 'number' },
  { key: 'tax_label', label: 'Tax label', hint: 'Shown on invoices, e.g. VAT.', type: 'text' },
  { key: 'invoice_due_days', label: 'Invoice due (days)', hint: 'Days after issue before an invoice is overdue.', type: 'number' },
  { key: 'quotation_validity_days', label: 'Quotation validity (days)', hint: 'Default when staff do not set one.', type: 'number' },
  { key: 'minimum_billable_minutes', label: 'Minimum billable minutes', hint: 'Short tasks are billed at least this much.', type: 'number' },
  { key: 'billing_rounding_minutes', label: 'Billing rounding (minutes)', hint: 'Worked time is rounded up to this step.', type: 'number' },
  { key: 'hours_confirmation', label: 'Who confirms hours', hint: 'admin_only, or also the parent/customer before approval.', type: 'select', options: ['admin_only', 'parent', 'customer'] },
  { key: 'invitation_ttl_hours', label: 'Invitation lifetime (hours)', hint: 'How long family invitation links stay valid.', type: 'number' },
  { key: 'max_counter_offer_percent', label: 'Max assistant price increase (%)', hint: "How far above the family's offer an assistant may ask on the open job board.", type: 'number' },
]

export function SettingsPage() {
  const { data, isLoading, error } = useDetail<Record<string, any>>('/admin/settings/platform/')
  const [form, setForm] = useState<Record<string, any>>({})
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const refresh = useRefresh()
  useEffect(() => {
    if (data) setForm(data)
  }, [data])
  if (isLoading) return <Spinner />
  if (error || !data) return <ErrorBox error={error} />
  const save = async () => {
    setBusy(true)
    setErrors({})
    try {
      const body: Record<string, any> = {}
      for (const s of SETTINGS) if (String(form[s.key]) !== String(data[s.key])) body[s.key] = form[s.key]
      if (!Object.keys(body).length) return toast.ok('No changes')
      await api.patch('/admin/settings/platform/', body)
      toast.ok('Settings saved')
      refresh()
    } catch (e: any) {
      setErrors(e?.errors ?? {})
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <PageHeader title="Platform settings" subtitle={`Currency ${data.currency} · last updated ${fmtDateTime(data.updated_at)}`} />
      <Card>
        <div className="grid gap-5 md:grid-cols-2">
          {SETTINGS.map((s) => (
            <Field key={s.key} label={s.label} hint={s.hint} error={errors[s.key]?.join(' ')}>
              {s.type === 'select' ? (
                <Select value={form[s.key] ?? ''} onChange={(e) => setForm((f) => ({ ...f, [s.key]: e.target.value }))}>
                  {s.options!.map((o) => (
                    <option key={o} value={o}>{label(o)}</option>
                  ))}
                </Select>
              ) : (
                <Input
                  type={s.type}
                  step="any"
                  value={form[s.key] ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, [s.key]: e.target.value }))}
                />
              )}
            </Field>
          ))}
        </div>
        <div className="mt-6 flex justify-end border-t border-line pt-4">
          <Button onClick={save} busy={busy}>Save changes</Button>
        </div>
      </Card>
    </>
  )
}
