import { useQuery } from '@tanstack/react-query'
import { MapPin, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ActionButton, DataTable, Timeline, useDetail, useRefresh } from '../components/data'
import { Badge, Button, Card, Empty, ErrorBox, Field, KV, Modal, PageHeader, Spinner, Textarea, useToast } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fmtDateTime, label, localToIso } from '../lib/format'

export const TASK_STATUSES = [
  'awaiting_assignment',
  'assigned',
  'accepted',
  'scheduled',
  'in_progress',
  'paused',
  'awaiting_completion_review',
  'completed',
  'cancelled',
  'disputed',
]
const PRE_WORK = ['awaiting_assignment', 'assigned', 'accepted', 'scheduled']
const HOURS_STATUSES = ['submitted', 'awaiting_confirmation', 'confirmed', 'returned', 'approved', 'disputed']

export function TaskList() {
  return (
    <>
      <PageHeader title="Tasks" subtitle="Assign assistants, monitor work and close tasks." />
      <DataTable<any>
        path="/admin/tasks/"
        rowLink={(r) => `/tasks/${r.id}`}
        filters={[
          { key: 'status', label: 'Status', type: 'select', options: TASK_STATUSES },
          { key: 'from', label: 'From', type: 'date' },
          { key: 'to', label: 'To', type: 'date' },
        ]}
        columns={[
          { header: '#', cell: (r) => <span className="text-muted">{r.id}</span>, className: 'w-12' },
          {
            header: 'Service',
            cell: (r) => (
              <div>
                <div className="font-medium">{r.service_name}</div>
                <div className="text-xs text-muted">For {r.parent_name}</div>
              </div>
            ),
          },
          {
            header: 'Assistant',
            cell: (r) => r.assistant_info?.full_name ?? <span className="text-amber-700">Unassigned</span>,
          },
          { header: 'Scheduled', className: 'hidden md:table-cell', cell: (r) => fmtDateTime(r.scheduled_start) },
          { header: 'Status', cell: (r) => <Badge value={r.status} /> },
        ]}
      />
    </>
  )
}

export function TaskDetail() {
  const { id } = useParams()
  const base = `/admin/tasks/${id}/`
  const { data: t, isLoading, error } = useDetail<any>(base)
  const { can } = useAuth()

  if (isLoading) return <Spinner />
  if (error || !t) return <ErrorBox error={error} />
  const s: string = t.status
  const a = t.assistant_info

  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {t.service_name} <Badge value={s} />
          </span>
        }
        subtitle={
          <span>
            <Link to="/tasks" className="hover:underline">← All tasks</Link> · Task #{t.id}
            {t.request && (
              <>
                {' · '}
                <Link to={`/requests/${t.request}`} className="hover:underline">Request #{t.request}</Link>
              </>
            )}
          </span>
        }
        actions={
          can('manage_tasks') && (
            <>
              {s === 'awaiting_assignment' && <AssignButton taskId={t.id} mode="assign" />}
              {['assigned', 'accepted', 'scheduled'].includes(s) && <AssignButton taskId={t.id} mode="reassign" />}
              {PRE_WORK.includes(s) && (
                <ActionButton
                  label="Reschedule"
                  size="md"
                  path={`${base}schedule/`}
                  fields={[
                    { name: 'scheduled_start', type: 'datetime-local', label: 'Start (Kathmandu time)', required: true },
                    { name: 'scheduled_end', type: 'datetime-local', label: 'End (Kathmandu time)', required: true },
                  ]}
                  transform={(v) => ({ scheduled_start: localToIso(v.scheduled_start), scheduled_end: localToIso(v.scheduled_end) })}
                  success="Schedule updated"
                />
              )}
              {s === 'awaiting_completion_review' && (
                <ActionButton label="Mark complete" variant="primary" size="md" path={`${base}complete/`} success="Task completed" />
              )}
              {['awaiting_completion_review', 'completed'].includes(s) && (
                <ActionButton
                  label="Open dispute"
                  size="md"
                  path={`${base}dispute/`}
                  fields={[{ name: 'reason', type: 'textarea', label: 'Reason', required: true }]}
                  success="Dispute opened"
                />
              )}
              {s === 'disputed' && (
                <ActionButton
                  label="Resolve dispute"
                  variant="primary"
                  size="md"
                  path={`${base}resolve-dispute/`}
                  fields={[
                    { name: 'outcome', type: 'select', label: 'Outcome', options: ['completed', 'cancelled'], required: true },
                    { name: 'note', type: 'textarea', label: 'Resolution note', required: true },
                  ]}
                  success="Dispute resolved"
                />
              )}
              {s === 'completed' && !t.invoice_id && can('manage_invoices') && (
                <ActionButton
                  label="Generate invoice"
                  size="md"
                  path={`/admin/tasks/${t.id}/invoice/`}
                  description="Normally automatic once hours are approved and expenses reviewed. The server lists anything still blocking it."
                  success="Invoice generated"
                />
              )}
              {!['completed', 'cancelled'].includes(s) && (
                <ActionButton
                  label="Cancel task"
                  variant="danger"
                  size="md"
                  path={`${base}cancel/`}
                  fields={[{ name: 'reason', type: 'textarea', label: 'Reason', required: true }]}
                  success="Task cancelled"
                />
              )}
            </>
          )
        }
      />

      {t.status_note && <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{t.status_note}</div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Task">
            <KV
              items={[
                ['Parent', <Link to={`/parents/${t.parent}`} className="text-brand-600 hover:underline">{t.parent_name}</Link>],
                ['Location', t.location_address],
                ['Scheduled', `${fmtDateTime(t.scheduled_start)} → ${fmtDateTime(t.scheduled_end)}`],
                ['Actual', t.actual_start ? `${fmtDateTime(t.actual_start)} → ${fmtDateTime(t.actual_end)}` : null],
                ['Trip started', fmtDateTime(t.trip_started_at)],
                ['Arrived', fmtDateTime(t.arrived_at)],
                ['Arrival confirmed', fmtDateTime(t.arrival_confirmed_at)],
                ['Completion submitted', fmtDateTime(t.completion_submitted_at)],
                ['Completion confirmed', fmtDateTime(t.completion_confirmed_at)],
                ['Invoice', t.invoice_id ? <Link to={`/invoices/${t.invoice_id}`} className="text-brand-600 hover:underline">#{t.invoice_id}</Link> : null],
              ]}
            />
            {t.completion_report && (
              <div className="mt-4 border-t border-line pt-4">
                <KV items={[['Completion report', <span className="whitespace-pre-wrap">{t.completion_report}</span>]]} />
              </div>
            )}
          </Card>

          <Card title="Assistant">
            {a ? (
              <KV
                items={[
                  ['Name', <Link to={`/assistants/${a.id}`} className="text-brand-600 hover:underline">{a.full_name}</Link>],
                  ['Phone', a.phone_number],
                  ['Specialties', a.specialty_tags?.join(', ')],
                  ['Experience', a.years_of_experience != null ? `${a.years_of_experience} years` : null],
                ]}
              />
            ) : (
              <div className="text-sm text-muted">No assistant assigned yet.</div>
            )}
          </Card>

          {!PRE_WORK.includes(s) && s !== 'cancelled' && <WorkingHours taskId={t.id} canApprove={can('manage_attendance')} />}

          <Card title="Activity">
            <Timeline
              items={(t.events ?? []).map((e: any) => ({
                key: e.id,
                title: e.new_status && e.previous_status !== e.new_status ? `${label(e.event_type)}: ${label(e.previous_status)} → ${label(e.new_status)}` : label(e.event_type),
                meta: `${e.actor_name ?? 'System'} · ${fmtDateTime(e.created_at)}`,
                body: e.description,
              }))}
            />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Assignment history">
            {t.assignments?.length ? (
              <ul className="space-y-3 text-sm">
                {t.assignments.map((x: any) => (
                  <li key={x.id}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{x.assistant_name}</span>
                      <Badge value={x.status} />
                    </div>
                    <div className="text-xs text-muted">
                      {fmtDateTime(x.assigned_at)} by {x.assigned_by_name ?? 'system'}
                    </div>
                    {(x.assignment_note || x.reassignment_reason) && <div className="text-xs">{x.reassignment_reason || x.assignment_note}</div>}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No assignments yet.</Empty>
            )}
          </Card>
          <Attachments base={base} />
          <Locations base={base} />
        </div>
      </div>
    </>
  )
}

/** Assign/reassign with the server's ranked eligible list (best match first). */
function AssignButton({ taskId, mode }: { taskId: number; mode: 'assign' | 'reassign' }) {
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const refresh = useRefresh()
  const eligible = useQuery({
    queryKey: ['eligible', taskId],
    queryFn: () => api.get<any[]>(`/admin/tasks/${taskId}/eligible-assistants/`),
    enabled: open,
  })
  const submit = async () => {
    if (!pick) return toast.error('Choose an assistant')
    if (mode === 'reassign' && !note.trim()) return toast.error('A reason is required to reassign')
    setBusy(true)
    try {
      await api.post(
        `/admin/tasks/${taskId}/${mode}/`,
        mode === 'assign' ? { assistant: pick, note } : { assistant: pick, reason: note },
      )
      toast.ok(mode === 'assign' ? 'Assistant assigned' : 'Task reassigned')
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
      <Button variant={mode === 'assign' ? 'primary' : 'outline'} onClick={() => { setPick(null); setNote(''); setOpen(true) }}>
        <UserPlus className="size-4" /> {mode === 'assign' ? 'Assign assistant' : 'Reassign'}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={mode === 'assign' ? 'Assign an assistant' : 'Reassign task'}
        wide
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button busy={busy} onClick={submit} disabled={!pick}>{mode === 'assign' ? 'Assign' : 'Reassign'}</Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-muted">
          Verified, available assistants with no schedule clash, best match first. Hints are advisory.
        </p>
        {eligible.isLoading ? (
          <Spinner />
        ) : eligible.error ? (
          <ErrorBox error={eligible.error} />
        ) : !eligible.data?.length ? (
          <Empty>No eligible assistants. Check verifications, availability and schedules.</Empty>
        ) : (
          <ul className="max-h-80 space-y-2 overflow-y-auto">
            {eligible.data.map((a) => (
              <li key={a.id}>
                <label className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${pick === a.id ? 'border-brand-500 bg-brand-50' : 'border-line hover:bg-brand-50/50'}`}>
                  <input type="radio" name="assistant" className="mt-1 accent-brand-500" checked={pick === a.id} onChange={() => setPick(a.id)} />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{a.full_name}</span>
                      <Badge value={a.availability_status} tone="neutral" />
                      <span className="text-xs text-muted">{a.open_tasks} open tasks</span>
                    </div>
                    {a.matched_tags?.length > 0 && <div className="text-xs text-emerald-800">Matches: {a.matched_tags.join(', ')}</div>}
                    <div className="mt-1 flex flex-wrap gap-1">
                      {a.skill_match === false && <Badge value="no skill match" tone="warn" />}
                      {a.area_match === false && <Badge value="outside service area" tone="warn" />}
                      {a.within_availability === false && <Badge value="outside availability" tone="warn" />}
                    </div>
                  </div>
                </label>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <Field label={mode === 'assign' ? 'Note to assistant (optional)' : 'Reason for reassigning *'}>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </Field>
        </div>
      </Modal>
    </>
  )
}

function WorkingHours({ taskId, canApprove }: { taskId: number; canApprove: boolean }) {
  const base = `/admin/tasks/${taskId}/working-hours/`
  const { data, isLoading, error } = useDetail<any>(base)
  if (isLoading) return <Card title="Working hours"><Spinner className="py-4" /></Card>
  if (error) return <Card title="Working hours"><ErrorBox error={error} /></Card>
  const ap = data?.approval
  const sessions: any[] = data?.sessions ?? []
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          Working hours {ap && <Badge value={ap.status} />}
        </span>
      }
      actions={
        canApprove &&
        ap && (
          <>
            {['submitted', 'confirmed', 'awaiting_confirmation'].includes(ap.status) && (
              <>
                <ActionButton
                  label="Approve hours"
                  variant="primary"
                  path={`${base}approve/`}
                  description={`Calculated: ${ap.calculated_hours} h. Approval creates the assistant's compensation and, if no expenses are pending, the customer invoice.`}
                  fields={[
                    { name: 'approved_hours', type: 'number', label: 'Approved hours', hint: 'Leave empty to accept the calculated hours' },
                    { name: 'reason', type: 'textarea', label: 'Reason', hint: 'Required if you change the hours' },
                  ]}
                  success="Hours approved"
                />
                <ActionButton
                  label="Return"
                  path={`${base}return/`}
                  fields={[{ name: 'reason', type: 'textarea', label: 'What should the assistant fix?', required: true }]}
                  success="Returned to assistant"
                />
              </>
            )}
            {ap.status === 'approved' && (
              <ActionButton
                label="Adjust"
                path={`${base}adjust/`}
                description="Correct approved hours. Blocked once an invoice exists — use a refund instead."
                fields={[
                  { name: 'new_hours', type: 'number', label: 'New hours', required: true },
                  { name: 'reason', type: 'textarea', label: 'Reason', required: true },
                ]}
                success="Hours adjusted"
              />
            )}
          </>
        )
      }
    >
      {!ap && sessions.length === 0 ? (
        <div className="text-sm text-muted">No work recorded yet.</div>
      ) : (
        <>
          {ap && (
            <KV
              items={[
                ['Calculated', ap.calculated_hours && `${ap.calculated_hours} h`],
                ['Submitted', ap.submitted_hours && `${ap.submitted_hours} h`],
                ['Approved', ap.approved_hours && `${ap.approved_hours} h`],
                ['Assistant note', ap.assistant_note],
                ['Adjustment reason', ap.adjustment_reason],
                ['Reviewed', fmtDateTime(ap.reviewed_at)],
              ]}
            />
          )}
          {sessions.length > 0 && (
            <div className="mt-4 border-t border-line pt-4">
              <div className="mb-2 text-xs uppercase tracking-wide text-muted">Sessions (server-recorded)</div>
              <ul className="space-y-2 text-sm">
                {sessions.map((x) => (
                  <li key={x.id}>
                    {fmtDateTime(x.started_at)} → {x.ended_at ? fmtDateTime(x.ended_at) : 'running'}
                    <span className="text-muted"> · {x.calculated_duration ?? '—'}</span>
                    {x.breaks?.map((b: any) => (
                      <div key={b.id} className="pl-4 text-xs text-muted">
                        Break {fmtDateTime(b.started_at)} → {b.ended_at ? fmtDateTime(b.ended_at) : 'ongoing'} {b.reason && `· ${b.reason}`}
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {ap?.adjustments?.length > 0 && (
            <div className="mt-4 border-t border-line pt-4 text-sm">
              <div className="mb-2 text-xs uppercase tracking-wide text-muted">Adjustments</div>
              {ap.adjustments.map((x: any) => (
                <div key={x.id}>
                  {x.previous_hours} h → {x.new_hours} h by {x.adjusted_by_name} · {x.reason}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function Attachments({ base }: { base: string }) {
  const { data } = useDetail<any>(`${base}attachments/`)
  const items: any[] = Array.isArray(data) ? data : (data?.results ?? [])
  return (
    <Card title="Attachments">
      {items.length === 0 ? (
        <div className="text-sm text-muted">None.</div>
      ) : (
        <ul className="space-y-2 text-sm">
          {items.map((x) => (
            <li key={x.id}>
              <a href={x.url} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
                {label(x.attachment_type)}
              </a>
              <div className="text-xs text-muted">
                {x.description} · {fmtDateTime(x.created_at)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Location reads are audit-logged, so they load only after an explicit click. */
function Locations({ base }: { base: string }) {
  const [show, setShow] = useState(false)
  const { data, isLoading, error } = useDetail<any[]>(`${base}locations/`, show)
  return (
    <Card title="Assistant locations">
      {!show ? (
        <Button variant="outline" size="sm" onClick={() => setShow(true)}>
          <MapPin className="size-3.5" /> View locations (audited)
        </Button>
      ) : isLoading ? (
        <Spinner className="py-4" />
      ) : error ? (
        <ErrorBox error={error} />
      ) : !data?.length ? (
        <div className="text-sm text-muted">The assistant has not shared a location for this task.</div>
      ) : (
        <ul className="space-y-1 text-sm">
          {data.map((l, i) => (
            <li key={l.id ?? i}>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${l.latitude},${l.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="text-brand-600 hover:underline"
              >
                {Number(l.latitude).toFixed(5)}, {Number(l.longitude).toFixed(5)}
              </a>
              <span className="text-xs text-muted"> · {label(l.source)} · {fmtDateTime(l.recorded_at ?? l.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function WorkingHoursQueue() {
  return (
    <>
      <PageHeader title="Working hours" subtitle="Approve recorded hours. Approval creates compensation and triggers invoicing." />
      <DataTable<any>
        path="/admin/working-hours/"
        rowLink={(r) => `/tasks/${r.task}`}
        filters={[{ key: 'status', label: 'Status', type: 'select', options: HOURS_STATUSES }]}
        empty="No working hours to review."
        columns={[
          { header: 'Task', cell: (r) => <span className="font-medium">Task #{r.task}</span> },
          { header: 'Calculated', cell: (r) => (r.calculated_hours ? `${r.calculated_hours} h` : '—') },
          { header: 'Approved', cell: (r) => (r.approved_hours ? `${r.approved_hours} h` : '—') },
          { header: 'Status', cell: (r) => <Badge value={r.status} /> },
          { header: 'Submitted', className: 'hidden md:table-cell', cell: (r) => fmtDateTime(r.created_at) },
        ]}
      />
    </>
  )
}
