import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ActionButton, DataTable, Timeline, useDetail, useRefresh } from '../components/data'
import { Badge, Button, Card, ErrorBox, KV, PageHeader, Select, Spinner, Textarea, useToast } from '../components/ui'
import { api } from '../lib/api'
import { fmtDateTime, label } from '../lib/format'

/* ---------- emergencies ---------- */

const EMERGENCY_STATUSES = ['reported', 'acknowledged', 'in_progress', 'resolved', 'closed']
const EMERGENCY_CATEGORIES = ['medical_emergency', 'parent_unreachable', 'accident_injury', 'hospital_admission', 'assistant_safety', 'other_urgent']
const EMERGENCY_ACTIONS: [string, string][] = [
  ['acknowledged', 'Acknowledge'],
  ['contacted_parent', 'Contacted parent'],
  ['contacted_family', 'Contacted family'],
  ['contacted_emergency_services', 'Contacted emergency services'],
  ['assistant_dispatched', 'Assistant dispatched'],
  ['note', 'Add note'],
  ['resolved', 'Resolve'],
  ['closed', 'Close'],
]

export function EmergencyList() {
  return (
    <>
      <PageHeader title="Emergencies" subtitle="Reporting and coordination — act on open incidents first." />
      <DataTable<any>
        path="/admin/emergencies/"
        rowLink={(r) => `/emergencies/${r.id}`}
        filters={[
          { key: 'open', label: 'Open only', type: 'select', options: [['true', 'Open incidents']] },
          { key: 'status', label: 'Status', type: 'select', options: EMERGENCY_STATUSES },
          { key: 'category', label: 'Category', type: 'select', options: EMERGENCY_CATEGORIES },
        ]}
        empty="No emergency incidents."
        columns={[
          {
            header: 'Incident',
            cell: (r) => (
              <div>
                <div className="font-medium">{label(r.category)}</div>
                <div className="max-w-md truncate text-xs text-muted">{r.description}</div>
              </div>
            ),
          },
          { header: 'Parent', cell: (r) => r.parent_name ?? '—' },
          { header: 'Reported by', className: 'hidden md:table-cell', cell: (r) => r.reporter_name },
          { header: 'Status', cell: (r) => <Badge value={r.status} /> },
          { header: 'Reported', cell: (r) => fmtDateTime(r.created_at) },
        ]}
      />
    </>
  )
}

export function EmergencyDetail() {
  const { id } = useParams()
  const base = `/admin/emergencies/${id}/`
  const { data: e, isLoading, error } = useDetail<any>(base)
  if (isLoading) return <Spinner />
  if (error || !e) return <ErrorBox error={error} />
  const closed = e.status === 'closed'
  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {label(e.category)} <Badge value={e.status} />
          </span>
        }
        subtitle={<Link to="/emergencies" className="hover:underline">← All emergencies</Link>}
        actions={
          !closed &&
          EMERGENCY_ACTIONS.filter(([k]) => !(k === 'acknowledged' && e.status !== 'reported')).map(([k, l]) => (
            <ActionButton
              key={k}
              label={l}
              size="md"
              variant={k === 'acknowledged' ? 'primary' : k === 'closed' ? 'ghost' : 'outline'}
              path={`${base}actions/`}
              fields={[
                {
                  name: 'description',
                  type: 'textarea',
                  label: k === 'resolved' || k === 'closed' ? 'What happened / outcome' : 'Details (optional)',
                  required: k === 'resolved' || k === 'closed' || k === 'note',
                },
              ]}
              transform={(v) => ({ action_type: k, description: v.description ?? '' })}
              success="Action recorded"
            />
          ))
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Incident">
            <KV
              items={[
                ['Parent', e.parent ? <Link to={`/parents/${e.parent}`} className="text-brand-600 hover:underline">{e.parent_name}</Link> : null],
                ['Task', e.task ? <Link to={`/tasks/${e.task}`} className="text-brand-600 hover:underline">#{e.task}</Link> : null],
                ['Reported by', e.reporter_name],
                ['Reported', fmtDateTime(e.created_at)],
                ['Acknowledged', fmtDateTime(e.acknowledged_at)],
                ['Resolved', fmtDateTime(e.resolved_at)],
                [
                  'Location',
                  e.latitude != null ? (
                    <a href={`https://www.google.com/maps/search/?api=1&query=${e.latitude},${e.longitude}`} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
                      {Number(e.latitude).toFixed(5)}, {Number(e.longitude).toFixed(5)}
                    </a>
                  ) : null,
                ],
              ]}
            />
            <div className="mt-4 border-t border-line pt-4 text-sm whitespace-pre-wrap">{e.description}</div>
          </Card>
          {e.disclaimer && <div className="rounded-lg bg-brand-50 px-4 py-3 text-xs text-muted">{e.disclaimer}</div>}
        </div>
        <Card title="Response log">
          <Timeline
            items={(e.actions ?? []).map((a: any) => ({
              key: a.id,
              title: label(a.action_type),
              meta: `${a.performed_by_name ?? 'System'} · ${fmtDateTime(a.created_at)}`,
              body: a.description,
            }))}
          />
        </Card>
      </div>
    </>
  )
}

/* ---------- support ---------- */

const TICKET_STATUSES = ['open', 'in_progress', 'waiting_on_user', 'resolved', 'closed']
const PRIORITIES = ['low', 'normal', 'high', 'urgent']
const TICKET_CATEGORIES = ['account', 'family_access', 'parent_profile', 'assistant', 'service_request', 'payment', 'refund', 'task_dispute', 'other']

export function TicketList() {
  return (
    <>
      <PageHeader title="Support tickets" />
      <DataTable<any>
        path="/admin/support/tickets/"
        rowLink={(r) => `/support/${r.id}`}
        filters={[
          { key: 'status', label: 'Status', type: 'select', options: TICKET_STATUSES },
          { key: 'priority', label: 'Priority', type: 'select', options: PRIORITIES },
          { key: 'category', label: 'Category', type: 'select', options: TICKET_CATEGORIES },
          { key: 'unassigned', label: 'Assignment', type: 'select', options: [['true', 'Unassigned']] },
        ]}
        empty="No tickets."
        columns={[
          {
            header: 'Subject',
            cell: (r) => (
              <div>
                <div className="font-medium">{r.subject}</div>
                <div className="text-xs text-muted">{r.created_by_name} · {label(r.category)}</div>
              </div>
            ),
          },
          { header: 'Priority', cell: (r) => <Badge value={r.priority} tone={r.priority === 'urgent' ? 'bad' : r.priority === 'high' ? 'warn' : 'neutral'} /> },
          { header: 'Status', cell: (r) => <Badge value={r.status} /> },
          { header: 'Updated', className: 'hidden md:table-cell', cell: (r) => fmtDateTime(r.updated_at) },
        ]}
      />
    </>
  )
}

export function TicketDetail() {
  const { id } = useParams()
  const base = `/admin/support/tickets/${id}/`
  const { data: t, isLoading, error } = useDetail<any>(base)
  const [reply, setReply] = useState('')
  const [internal, setInternal] = useState(false)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const refresh = useRefresh()
  if (isLoading) return <Spinner />
  if (error || !t) return <ErrorBox error={error} />

  const patch = async (body: Record<string, unknown>) => {
    try {
      await api.patch(base, body)
      toast.ok('Ticket updated')
      refresh()
    } catch (e) {
      toast.error(e)
    }
  }
  const send = async () => {
    if (!reply.trim()) return
    setBusy(true)
    try {
      await api.post(`${base}messages/`, { message: reply, internal })
      setReply('')
      toast.ok(internal ? 'Internal note added' : 'Reply sent')
      refresh()
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title={t.subject}
        subtitle={<Link to="/support" className="hover:underline">← All tickets</Link>}
        actions={!t.assigned_to && <Button variant="outline" onClick={() => patch({ assign_to_me: true })}>Assign to me</Button>}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Conversation">
            <div className="mb-4 rounded-lg bg-brand-50 p-3 text-sm whitespace-pre-wrap">
              <div className="mb-1 text-xs text-muted">{t.created_by_name} · {fmtDateTime(t.created_at)}</div>
              {t.description}
            </div>
            <ul className="space-y-3">
              {(t.messages ?? []).map((m: any) => (
                <li key={m.id} className={`rounded-lg border p-3 text-sm ${m.is_internal ? 'border-amber-200 bg-amber-50' : 'border-line'}`}>
                  <div className="mb-1 text-xs text-muted">
                    {m.sender_name} · {fmtDateTime(m.created_at)} {m.is_internal && '· internal note'}
                  </div>
                  <div className="whitespace-pre-wrap">{m.message}</div>
                  {m.attachment_url && (
                    <a href={m.attachment_url} target="_blank" rel="noreferrer" className="text-xs text-brand-600 hover:underline">
                      Attachment
                    </a>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-2 border-t border-line pt-4">
              <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply…" aria-label="Reply" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="accent-brand-500" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
                  Internal note (hidden from the user)
                </label>
                <Button onClick={send} busy={busy} disabled={!reply.trim()}>
                  {internal ? 'Add note' : 'Send reply'}
                </Button>
              </div>
            </div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Ticket">
            <div className="space-y-3">
              <label className="block text-sm">
                <span className="mb-1 block text-xs uppercase tracking-wide text-muted">Status</span>
                <Select value={t.status} onChange={(e) => patch({ status: e.target.value })}>
                  {TICKET_STATUSES.map((s) => (
                    <option key={s} value={s}>{label(s)}</option>
                  ))}
                </Select>
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-xs uppercase tracking-wide text-muted">Priority</span>
                <Select value={t.priority} onChange={(e) => patch({ priority: e.target.value })}>
                  {PRIORITIES.map((s) => (
                    <option key={s} value={s}>{label(s)}</option>
                  ))}
                </Select>
              </label>
              <KV
                items={[
                  ['Category', label(t.category)],
                  ['Parent', t.parent ? <Link to={`/parents/${t.parent}`} className="text-brand-600 hover:underline">#{t.parent}</Link> : null],
                  ['Task', t.task ? <Link to={`/tasks/${t.task}`} className="text-brand-600 hover:underline">#{t.task}</Link> : null],
                  ['Assigned to', t.assigned_to ? `Staff #${t.assigned_to}` : 'Unassigned'],
                ]}
              />
            </div>
          </Card>
          <Card title="History">
            <Timeline items={(t.events ?? []).map((ev: any) => ({ key: ev.id, title: label(ev.event), meta: fmtDateTime(ev.created_at), body: ev.detail }))} />
          </Card>
        </div>
      </div>
    </>
  )
}

/* ---------- reviews & complaints ---------- */

export function ReviewsPage() {
  const [tab, setTab] = useState<'complaints' | 'reviews'>('complaints')
  return (
    <>
      <PageHeader title="Reviews & complaints" />
      <div className="mb-4 flex gap-1 rounded-lg border border-line bg-white p-1 text-sm" role="tablist">
        {(['complaints', 'reviews'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-md px-3 py-1.5 ${tab === t ? 'bg-brand-100 font-medium text-brand-700' : 'text-muted hover:bg-brand-50'}`}
          >
            {label(t)}
          </button>
        ))}
      </div>
      {tab === 'complaints' ? (
        <DataTable<any>
          path="/admin/complaints/"
          filters={[
            { key: 'status', label: 'Status', type: 'select', options: ['open', 'under_review', 'resolved', 'dismissed'] },
            { key: 'category', label: 'Category', type: 'select', options: ['service_quality', 'conduct', 'punctuality', 'billing', 'safety', 'other'] },
          ]}
          empty="No complaints."
          columns={[
            { header: 'Task', cell: (r) => <Link to={`/tasks/${r.task}`} className="text-brand-600 hover:underline">#{r.task}</Link> },
            {
              header: 'Complaint',
              cell: (r) => (
                <div className="max-w-md">
                  <div className="font-medium">{label(r.category)} {r.is_dispute && <Badge value="dispute" tone="bad" />}</div>
                  <div className="text-xs text-muted">{r.description}</div>
                  {r.resolution && <div className="text-xs">Resolution: {r.resolution}</div>}
                </div>
              ),
            },
            { header: 'Status', cell: (r) => <Badge value={r.status} /> },
            { header: 'Raised', className: 'hidden md:table-cell', cell: (r) => fmtDateTime(r.created_at) },
            {
              header: '',
              cell: (r) =>
                !['resolved', 'dismissed'].includes(r.status) && (
                  <ActionButton
                    label="Resolve"
                    path={`/admin/complaints/${r.id}/resolve/`}
                    fields={[
                      { name: 'status', type: 'select', label: 'Status', options: ['under_review', 'resolved', 'dismissed'], required: true },
                      { name: 'resolution', type: 'textarea', label: 'Resolution', hint: 'Required to resolve or dismiss' },
                    ]}
                    success="Complaint updated"
                  />
                ),
            },
          ]}
        />
      ) : (
        <DataTable<any>
          path="/admin/reviews/"
          filters={[{ key: 'max_rating', label: 'Rating', type: 'select', options: [['2', '2 stars or less'], ['3', '3 stars or less']] }]}
          empty="No reviews yet."
          columns={[
            { header: 'Rating', cell: (r) => <span className="font-medium">{'★'.repeat(r.rating)}<span className="text-line">{'★'.repeat(5 - r.rating)}</span></span> },
            { header: 'Assistant', cell: (r) => <Link to={`/assistants/${r.assistant}`} className="text-brand-600 hover:underline">#{r.assistant}</Link> },
            { header: 'Feedback', cell: (r) => <div className="max-w-md text-sm">{r.feedback || '—'}<div className="text-xs text-muted">by {r.reviewer_name}</div></div> },
            { header: 'Task', className: 'hidden md:table-cell', cell: (r) => <Link to={`/tasks/${r.task}`} className="hover:underline">#{r.task}</Link> },
            { header: 'Date', className: 'hidden md:table-cell', cell: (r) => fmtDateTime(r.created_at) },
          ]}
        />
      )}
    </>
  )
}
