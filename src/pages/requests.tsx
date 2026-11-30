import { MapPin } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { ActionButton, DataTable, Timeline, useDetail } from '../components/data'
import { Badge, Card, Empty, ErrorBox, KV, PageHeader, Spinner } from '../components/ui'
import { type Page } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fmtDate, fmtDateTime, label, localToIso, money } from '../lib/format'

export const REQUEST_STATUSES = [
  'draft',
  'submitted',
  'open',
  'under_review',
  'clarification_required',
  'quotation_prepared',
  'awaiting_approval',
  'approved',
  'rejected',
  'cancelled',
  'converted_to_task',
]

export function RequestList() {
  return (
    <>
      <PageHeader title="Service requests" subtitle="Review requests, send quotations and turn approved ones into tasks." />
      <DataTable<any>
        path="/admin/requests/"
        rowLink={(r) => `/requests/${r.id}`}
        filters={[
          { key: 'search', label: 'Search', type: 'search' },
          { key: 'status', label: 'Status', type: 'select', options: REQUEST_STATUSES },
        ]}
        columns={[
          { header: '#', cell: (r) => <span className="text-muted">{r.id}</span>, className: 'w-12' },
          {
            header: 'Service',
            cell: (r) => (
              <div>
                <div className="font-medium">{r.service_name}</div>
                <div className="text-xs text-muted">For {r.parent_name} · by {r.requested_by_name}</div>
              </div>
            ),
          },
          {
            header: 'When',
            cell: (r) => (
              <span>
                {fmtDate(r.preferred_date)}
                {r.preferred_time && <span className="text-muted"> {r.preferred_time.slice(0, 5)}</span>}
              </span>
            ),
          },
          {
            header: 'Price',
            className: 'hidden md:table-cell',
            cell: (r) => <span className="tabular-nums">{money(r.agreed_amount ?? r.offered_amount)}</span>,
          },
          { header: 'Status', cell: (r) => <Badge value={r.status} /> },
          { header: 'Submitted', className: 'hidden lg:table-cell', cell: (r) => fmtDateTime(r.submitted_at) },
        ]}
      />
    </>
  )
}

export function RequestDetail() {
  const { id } = useParams()
  const base = `/admin/requests/${id}/`
  const { data: r, isLoading, error } = useDetail<any>(base)
  const { data: quotes } = useDetail<Page<any> | any[]>(`${base}quotations/`, !!r)
  const { data: suggested } = useDetail<any[]>(`${base}suggested-assistants/`, !!r && !r.task_id)
  const { can } = useAuth()
  const navigate = useNavigate()

  if (isLoading) return <Spinner />
  if (error || !r) return <ErrorBox error={error} />

  const s: string = r.status
  const q = r.current_quotation
  const quoteList: any[] = Array.isArray(quotes) ? quotes : (quotes?.results ?? [])
  const canQuote = ['submitted', 'open', 'under_review', 'quotation_prepared', 'awaiting_approval'].includes(s)
  const canReject = ['submitted', 'open', 'under_review', 'clarification_required', 'quotation_prepared', 'awaiting_approval'].includes(s)
  const draftQuote = quoteList.find((x) => x.status === 'draft')

  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {r.service_name} <Badge value={s} />
          </span>
        }
        subtitle={
          <span>
            <Link to="/requests" className="hover:underline">← All requests</Link> · Request #{r.id}
          </span>
        }
        actions={
          can('manage_requests') && (
            <>
              {s === 'submitted' && (
                <ActionButton label="Start review" variant="outline" size="md" path={`${base}review/`} success="Marked under review" />
              )}
              {s === 'open' && (
                <ActionButton
                  label="Take off job board"
                  variant="outline"
                  size="md"
                  path={`${base}review/`}
                  description="Stops assistants from taking it and moves it to staff review, so you can quote and assign it yourself. Pending price requests expire."
                  success="Moved to staff review"
                />
              )}
              {['submitted', 'under_review'].includes(s) && (
                <ActionButton
                  label="Ask a question"
                  size="md"
                  title="Ask the customer for clarification"
                  description="The request goes back to the customer, who answers and resubmits."
                  path={`${base}clarify/`}
                  fields={[{ name: 'message', type: 'textarea', label: 'Question', required: true }]}
                  success="Question sent"
                />
              )}
              {canQuote && <QuoteButton base={base} revise={!!q} canOverrideRate={can('manage_pricing')} />}
              {draftQuote && (
                <ActionButton
                  label={`Send quotation v${draftQuote.version}`}
                  variant="primary"
                  size="md"
                  path={`${base}quotations/${draftQuote.id}/send/`}
                  description="The customer is notified and can approve or decline."
                  success="Quotation sent"
                />
              )}
              {s === 'approved' && (
                <ActionButton
                  label="Convert to task"
                  variant="primary"
                  size="md"
                  description="Leave the times empty to use the preferred date/time and expected duration."
                  path={`${base}convert-to-task/`}
                  fields={[
                    { name: 'scheduled_start', type: 'datetime-local', label: 'Start (Kathmandu time)' },
                    { name: 'scheduled_end', type: 'datetime-local', label: 'End (Kathmandu time)' },
                  ]}
                  transform={(v) => ({
                    ...(v.scheduled_start && { scheduled_start: localToIso(v.scheduled_start) }),
                    ...(v.scheduled_end && { scheduled_end: localToIso(v.scheduled_end) }),
                  })}
                  success="Task created"
                  onDone={(res) => res?.task_id && navigate(`/tasks/${res.task_id}`)}
                />
              )}
              {canReject && (
                <ActionButton
                  label="Reject"
                  variant="danger"
                  size="md"
                  title="Reject request"
                  path={`${base}reject/`}
                  fields={[{ name: 'reason', type: 'textarea', label: 'Reason (shown to the customer)', required: true }]}
                  success="Request rejected"
                />
              )}
            </>
          )
        }
      />

      {r.status_note && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{r.status_note}</div>
      )}
      {r.task_id && (
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Converted to <Link to={`/tasks/${r.task_id}`} className="font-medium underline">task #{r.task_id}</Link>.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Request">
            <KV
              items={[
                ['Parent', <Link to={`/parents/${r.parent}`} className="text-brand-600 hover:underline">{r.parent_name}</Link>],
                ['Requested by', r.requested_by_name],
                ['Family', <Link to={`/families/${r.family}`} className="text-brand-600 hover:underline">Family #{r.family}</Link>],
                ['Preferred date', fmtDate(r.preferred_date)],
                ['Preferred time', r.preferred_time?.slice(0, 5)],
                ['Expected duration', r.expected_duration_minutes ? `${r.expected_duration_minutes} min` : null],
                ['Emergency contact', [r.emergency_contact_name, r.emergency_contact_phone].filter(Boolean).join(' · ')],
                ['Submitted', fmtDateTime(r.submitted_at)],
              ]}
            />
            <div className="mt-4 space-y-3 border-t border-line pt-4">
              <KV items={[['What they need', <span className="whitespace-pre-wrap">{r.description}</span>], ['Instructions', r.additional_instructions]]} />
            </div>
          </Card>

          {(r.offered_amount || r.agreed_amount) && (
            <Card title="Open job price">
              <KV
                items={[
                  ['Suggested (catalog rate × duration)', money(r.suggested_amount)],
                  ['Family offer', money(r.offered_amount)],
                  ['Agreed', r.agreed_amount ? <span className="font-semibold">{money(r.agreed_amount)}</span> : 'Not yet'],
                ]}
              />
              {r.offers?.length > 0 && (
                <div className="mt-4 border-t border-line pt-4">
                  <div className="mb-2 text-xs uppercase tracking-wide text-muted">Assistant price requests</div>
                  <ul className="space-y-2 text-sm">
                    {r.offers.map((o: any) => (
                      <li key={o.id} className="flex flex-wrap items-center gap-2">
                        <Link to={`/assistants/${o.assistant}`} className="font-medium text-brand-600 hover:underline">{o.assistant_name}</Link>
                        <span className="tabular-nums">{money(o.amount)}</span>
                        <Badge value={o.status} />
                        <span className="text-xs text-muted">{fmtDateTime(o.created_at)}</span>
                        {o.note && <span className="w-full text-xs text-muted">“{o.note}”</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}

          <Card title="Location">
            <div className="text-sm">{r.location_address || <span className="text-muted">No address given</span>}</div>
            {r.latitude != null && r.longitude != null && (
              <div className="mt-3 space-y-2">
                <iframe
                  title="Request location"
                  className="h-64 w-full rounded-lg border border-line"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${r.longitude - 0.004},${r.latitude - 0.003},${r.longitude + 0.004},${r.latitude + 0.003}&layer=mapnik&marker=${r.latitude},${r.longitude}`}
                />
                <a
                  className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline"
                  href={`https://www.google.com/maps/search/?api=1&query=${r.latitude},${r.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MapPin className="size-4" /> {r.latitude.toFixed(5)}, {r.longitude.toFixed(5)} — open in Google Maps
                </a>
              </div>
            )}
          </Card>

          <Card title="Quotations">
            {quoteList.length === 0 && !q ? (
              <Empty>No quotation yet.</Empty>
            ) : (
              <div className="space-y-4">
                {(quoteList.length ? quoteList : [q]).map((x) => (
                  <Quotation key={x.id} q={x} />
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {!r.task_id && (
            <Card title="Suggested assistants">
              {!suggested ? (
                <Spinner className="py-4" />
              ) : suggested.length === 0 ? (
                <div className="text-sm text-muted">No verified, available assistant matches yet.</div>
              ) : (
                <ul className="space-y-3">
                  {suggested.slice(0, 6).map((a) => (
                    <li key={a.id} className="text-sm">
                      <Link to={`/assistants/${a.id}`} className="font-medium text-brand-600 hover:underline">{a.full_name}</Link>
                      <div className="text-xs text-muted">
                        {a.matched_tags?.length ? `Matches: ${a.matched_tags.join(', ')}` : 'No specialty match'} · {a.open_tasks ?? 0} open tasks
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
          <Card title="Activity">
            <Timeline
              items={(r.events ?? []).map((e: any) => ({
                key: e.id,
                title: `${label(e.from_status)} → ${label(e.to_status)}`,
                meta: `${e.actor_name ?? 'System'} · ${fmtDateTime(e.created_at)}`,
                body: e.note,
              }))}
            />
          </Card>
        </div>
      </div>
    </>
  )
}

function QuoteButton({ base, revise, canOverrideRate }: { base: string; revise: boolean; canOverrideRate: boolean }) {
  return (
    <ActionButton
      label={revise ? 'Revise quotation' : 'Prepare quotation'}
      variant="primary"
      size="md"
      description={
        revise
          ? 'Creates a new version; the current live quotation is superseded.'
          : 'Totals and tax are calculated by the server from the service rate.'
      }
      path={`${base}quote/`}
      fields={[
        { name: 'estimated_hours', type: 'number', label: 'Estimated hours', required: true, placeholder: '2.5' },
        { name: 'estimated_expenses', type: 'number', label: 'Estimated expenses (NPR)', initial: '0' },
        { name: 'additional_charges', type: 'number', label: 'Additional charges (NPR)', initial: '0' },
        { name: 'additional_charges_note', label: 'Additional charges note' },
        { name: 'valid_days', type: 'number', label: 'Valid for (days)', hint: 'Leave empty for the platform default' },
        ...(canOverrideRate
          ? [{ name: 'hourly_service_rate', type: 'number' as const, label: 'Override hourly rate (NPR)', hint: 'Leave empty to use the catalog rate' }]
          : []),
        { name: 'conditions', type: 'textarea', label: 'Conditions' },
        { name: 'notes', type: 'textarea', label: 'Notes to customer' },
        { name: 'send', type: 'checkbox', label: 'Send to the customer now', hint: 'Untick to save as a draft', initial: true },
      ]}
      transform={(v) => ({ ...v, send: !!v.send, ...(v.valid_days && { valid_days: Number(v.valid_days) }) })}
      success="Quotation saved"
    />
  )
}

function Quotation({ q }: { q: any }) {
  return (
    <div className="rounded-lg border border-line p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="font-medium">Version {q.version}</div>
        <div className="flex items-center gap-2 text-xs text-muted">
          {q.valid_until && <span>Valid until {fmtDateTime(q.valid_until)}</span>}
          <Badge value={q.status} />
        </div>
      </div>
      <table className="w-full text-sm">
        <tbody className="[&_td]:py-1">
          <tr>
            <td className="text-muted">
              {q.estimated_hours} h × {money(q.hourly_service_rate)}
            </td>
            <td className="text-right tabular-nums">{money(q.estimated_service_amount)}</td>
          </tr>
          <tr>
            <td className="text-muted">Expenses</td>
            <td className="text-right tabular-nums">{money(q.estimated_expenses)}</td>
          </tr>
          {q.additional_charges && Number(q.additional_charges) !== 0 && (
            <tr>
              <td className="text-muted">{q.additional_charges_note || 'Additional charges'}</td>
              <td className="text-right tabular-nums">{money(q.additional_charges)}</td>
            </tr>
          )}
          <tr>
            <td className="text-muted">Tax</td>
            <td className="text-right tabular-nums">{money(q.estimated_tax)}</td>
          </tr>
          <tr className="border-t border-line font-semibold">
            <td className="pt-2">Total</td>
            <td className="pt-2 text-right tabular-nums">{money(q.estimated_total)}</td>
          </tr>
        </tbody>
      </table>
      {(q.conditions || q.notes) && (
        <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          {q.conditions && <div><span className="text-muted">Conditions:</span> {q.conditions}</div>}
          {q.notes && <div><span className="text-muted">Notes:</span> {q.notes}</div>}
        </div>
      )}
      {q.approvals?.length > 0 && (
        <div className="mt-3 border-t border-line pt-3 text-sm">
          {q.approvals.map((ap: any) => (
            <div key={ap.id}>
              <Badge value={ap.decision} /> by {ap.decided_by_name}
              {ap.decided_as_parent ? ' (parent)' : ''} · {fmtDateTime(ap.decided_at)}
              {ap.comments && <div className="text-muted">“{ap.comments}”</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
