import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, ExternalLink, FileText } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ActionButton, DataTable, Timeline, useDetail } from '../components/data'
import { Badge, Button, Card, ErrorBox, KV, PageHeader, Spinner, useToast } from '../components/ui'
import { api, type Page } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fmtDate, fmtDateTime, label, money } from '../lib/format'

const VERIFICATION = ['draft', 'submitted', 'under_review', 'additional_info_required', 'verified', 'rejected', 'suspended', 'deactivated']
const AVAILABILITY = ['available', 'assigned', 'busy', 'on_break', 'unavailable', 'suspended']
const IDENTITY = ['citizenship', 'passport', 'driving_license']

/** Mirrors ADMIN_TRANSITIONS in apps/assistants/usecases.py — offer only legal moves. */
const NEXT: Record<string, string[]> = {
  submitted: ['under_review', 'additional_info_required', 'verified', 'rejected'],
  under_review: ['additional_info_required', 'verified', 'rejected'],
  additional_info_required: ['rejected'],
  rejected: ['under_review'],
  verified: ['suspended', 'deactivated'],
  suspended: ['verified', 'deactivated'],
  draft: ['deactivated'],
}
const NEEDS_NOTE = new Set(['rejected', 'additional_info_required', 'suspended', 'deactivated'])

const DECISION_COPY: Record<string, { button: string; description: string; variant: 'primary' | 'outline' | 'danger' }> = {
  under_review: { button: 'Start review', description: 'Mark that you are reviewing this application.', variant: 'outline' },
  verified: { button: 'Verify', description: 'The assistant can start receiving tasks.', variant: 'primary' },
  additional_info_required: {
    button: 'Ask for more info',
    description: 'The assistant sees your note in the app and can update their profile and resubmit.',
    variant: 'outline',
  },
  rejected: { button: 'Reject', description: 'The assistant sees your reason. You can reopen the review later.', variant: 'danger' },
  suspended: { button: 'Suspend', description: 'The assistant stops receiving tasks until reinstated.', variant: 'danger' },
  deactivated: { button: 'Deactivate', description: 'Permanently close this assistant profile.', variant: 'danger' },
}

type Assistant = {
  id: number
  full_name: string
  email: string | null
  phone_number: string | null
  verification_status: string
  availability_status: string
  specialty_tags: string[]
  years_of_experience: number | null
  submitted_at: string | null
  [k: string]: any
}

export function AssistantList() {
  return (
    <>
      <PageHeader title="Assistants" subtitle="Verify new assistants and manage existing ones." />
      <DataTable<Assistant>
        path="/admin/assistants/"
        rowLink={(r) => `/assistants/${r.id}`}
        filters={[
          { key: 'search', label: 'Search name, email, phone', type: 'search' },
          { key: 'verification_status', label: 'Verification', type: 'select', options: VERIFICATION },
          { key: 'availability_status', label: 'Availability', type: 'select', options: AVAILABILITY },
          { key: 'specialty', label: 'Specialty tags', type: 'search' },
        ]}
        columns={[
          {
            header: 'Name',
            cell: (r) => (
              <div>
                <div className="font-medium">{r.full_name}</div>
                <div className="text-xs text-muted">{r.email ?? r.phone_number}</div>
              </div>
            ),
          },
          { header: 'Verification', cell: (r) => <Badge value={r.verification_status} /> },
          { header: 'Availability', cell: (r) => <Badge value={r.availability_status} tone="neutral" /> },
          {
            header: 'Specialties',
            className: 'hidden md:table-cell',
            cell: (r) => <div className="max-w-xs truncate text-muted">{r.specialty_tags?.join(', ') || '—'}</div>,
          },
          { header: 'Submitted', className: 'hidden lg:table-cell', cell: (r) => fmtDateTime(r.submitted_at) },
        ]}
      />
    </>
  )
}

export function AssistantDetail() {
  const { id } = useParams()
  const base = `/admin/assistants/${id}/`
  const { data: a, isLoading, error } = useDetail<Assistant>(base)
  const { can } = useAuth()
  const areas = useQuery({
    queryKey: ['areas-all'],
    queryFn: () => api.get<Page<{ id: number; name: string }>>('/admin/service-areas/', { page_size: 100 }),
    enabled: !!a,
  })

  if (isLoading) return <Spinner />
  if (error || !a) return <ErrorBox error={error} />

  const docs: any[] = a.documents ?? []
  const pendingDocs = docs.filter((d) => d.verification_status === 'pending').length
  const hasApprovedId = docs.some((d) => IDENTITY.includes(d.document_type) && d.verification_status === 'approved')
  const areaName = (aid: number) => areas.data?.results.find((x) => x.id === aid)?.name ?? `#${aid}`
  const next = NEXT[a.verification_status] ?? []
  const verifyBlocked =
    a.verification_status !== 'suspended' &&
    (pendingDocs > 0 ? `Review all documents first (${pendingDocs} pending).` : !hasApprovedId ? 'Approve at least one identity document first.' : null)

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {a.full_name} <Badge value={a.verification_status} />
          </span>
        }
        subtitle={<Link to="/assistants" className="hover:underline">← All assistants</Link>}
      />

      {next.length > 0 && can('manage_assistants') && (
        <Card title="Verification decision" className="mb-6">
          {a.status_note && (
            <div className="mb-3 rounded-lg bg-brand-50 px-3 py-2 text-sm">
              <span className="font-medium">Current note to assistant:</span> {a.status_note}
            </div>
          )}
          {next.includes('verified') && verifyBlocked && (
            <div className="mb-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <AlertTriangle className="size-4 shrink-0" /> {verifyBlocked}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {next.map((d) => {
              const c = DECISION_COPY[d]
              return (
                <ActionButton
                  key={d}
                  label={c.button}
                  size="md"
                  variant={c.variant}
                  disabled={d === 'verified' && !!verifyBlocked}
                  title={`${c.button}: ${a.full_name}`}
                  description={c.description}
                  path={`${base}verify/`}
                  fields={[
                    {
                      name: 'note',
                      type: 'textarea',
                      label: NEEDS_NOTE.has(d) ? 'Note to the assistant' : 'Note (optional)',
                      required: NEEDS_NOTE.has(d),
                      hint: d === 'additional_info_required' ? 'Say exactly what they need to add or fix.' : undefined,
                    },
                  ]}
                  transform={(v) => ({ decision: d, note: v.note ?? '' })}
                  success={`Assistant ${label(d).toLowerCase()}`}
                />
              )
            })}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Profile">
            <div className="flex flex-col gap-5 sm:flex-row">
              {a.profile_photo ? (
                <a href={a.profile_photo} target="_blank" rel="noreferrer" className="shrink-0">
                  <img src={a.profile_photo} alt={`${a.full_name}'s photo`} className="size-28 rounded-xl object-cover ring-1 ring-line" />
                </a>
              ) : (
                <div className="flex size-28 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-xs text-muted">No photo</div>
              )}
              <div className="flex-1">
                <KV
                  items={[
                    ['Email', a.email],
                    ['Phone', a.phone_number],
                    ['Address', a.address],
                    ['Availability', <Badge value={a.availability_status} tone="neutral" />],
                    ['Experience', a.years_of_experience != null ? `${a.years_of_experience} years` : null],
                    ['Submitted', fmtDateTime(a.submitted_at)],
                    ['Verified', fmtDateTime(a.verified_at)],
                    ['Joined', fmtDateTime(a.created_at)],
                  ]}
                />
              </div>
            </div>
            <div className="mt-5 space-y-4 border-t border-line pt-4">
              <KV items={[['Qualifications', <span className="whitespace-pre-wrap">{a.qualifications}</span>], ['Bio', a.bio]]} />
              <div>
                <div className="text-xs uppercase tracking-wide text-muted">Specialties</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {a.specialty_tags?.length ? a.specialty_tags.map((t: string) => <Badge key={t} value={t} tone="info" />) : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-muted">Skills</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {a.skills?.length ? a.skills.map((s: any) => <Badge key={s.category} value={s.category_name} tone="neutral" />) : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-muted">Service areas</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {a.service_areas?.length ? a.service_areas.map((x: number) => <Badge key={x} value={areaName(x)} tone="neutral" />) : '—'}
                </div>
              </div>
            </div>
          </Card>

          <Card title="Documents" actions={<span className="text-xs text-muted">Every document view is recorded in the audit log.</span>}>
            {docs.length === 0 ? (
              <div className="text-sm text-muted">No documents uploaded.</div>
            ) : (
              <ul className="divide-y divide-line">
                {docs.map((d) => (
                  <DocumentRow key={d.id} assistantId={a.id} doc={d} canReview={can('manage_assistants')} />
                ))}
              </ul>
            )}
          </Card>

          <Card title="Emergency contact">
            <KV
              items={[
                ['Name', a.emergency_contact_name],
                ['Phone', a.emergency_contact_phone],
                ['Relationship', a.emergency_contact_relationship],
              ]}
            />
          </Card>
        </div>

        <div className="space-y-6">
          {a.missing_for_submission?.length > 0 && (
            <Card title="Missing from profile">
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {a.missing_for_submission.map((m: string) => (
                  <li key={m}>{label(m)}</li>
                ))}
              </ul>
            </Card>
          )}
          {can('manage_assistant_rates') && <Rates base={base} current={a.current_hourly_rate} />}
          <Card title="Payout details">
            <KV
              items={[
                ['Method', a.payout_method],
                ['Account name', a.payout_account_name],
                ['Account number', a.payout_account_number],
                ['Bank', a.payout_bank_name],
              ]}
            />
          </Card>
          <Card title="Verification history">
            <Timeline
              items={(a.history ?? []).map((h: any) => ({
                key: h.id,
                title: (
                  <span>
                    {label(h.from_status)} → {label(h.to_status)}
                  </span>
                ),
                meta: `${h.actor_name ?? 'System'} · ${fmtDateTime(h.created_at)}`,
                body: h.note,
              }))}
            />
          </Card>
        </div>
      </div>
    </>
  )
}

function DocumentRow({ assistantId, doc, canReview }: { assistantId: number; doc: any; canReview: boolean }) {
  const [opening, setOpening] = useState(false)
  const toast = useToast()
  const base = `/admin/assistants/${assistantId}/documents/${doc.id}/`
  const open = async () => {
    // Fetched on click only: the URL is signed and each access is audited.
    const w = window.open('', '_blank')
    setOpening(true)
    try {
      const r = await api.get<{ url: string }>(`${base}url/`)
      if (w) w.location.href = r.url
      else window.location.href = r.url
    } catch (e) {
      w?.close()
      toast.error(e)
    } finally {
      setOpening(false)
    }
  }
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <FileText className="size-5 text-muted" />
      <div className="min-w-40 flex-1">
        <div className="text-sm font-medium">
          {label(doc.document_type)}
          {IDENTITY.includes(doc.document_type) && <span className="ml-2 text-xs font-normal text-muted">Identity</span>}
        </div>
        <div className="text-xs text-muted">Uploaded {fmtDateTime(doc.created_at)}</div>
        {doc.rejection_reason && <div className="text-xs text-red-700">Rejected: {doc.rejection_reason}</div>}
      </div>
      <Badge value={doc.verification_status} />
      <Button variant="outline" size="sm" onClick={open} busy={opening}>
        <ExternalLink className="size-3.5" /> View
      </Button>
      {canReview && doc.verification_status !== 'approved' && (
        <ActionButton
          label="Approve"
          icon={<CheckCircle2 className="size-3.5" />}
          title={`Approve ${label(doc.document_type)}`}
          description="Confirm you have opened and checked this document."
          path={`${base}review/`}
          transform={() => ({ status: 'approved' })}
          success="Document approved"
        />
      )}
      {canReview && doc.verification_status !== 'rejected' && (
        <ActionButton
          label="Reject"
          variant="ghost"
          title={`Reject ${label(doc.document_type)}`}
          path={`${base}review/`}
          fields={[{ name: 'rejection_reason', type: 'textarea', label: 'Reason', required: true, hint: 'e.g. Photo is blurry, document expired' }]}
          transform={(v) => ({ status: 'rejected', rejection_reason: v.rejection_reason })}
          success="Document rejected"
        />
      )}
    </li>
  )
}

function Rates({ base, current }: { base: string; current?: string | null }) {
  const { data } = useDetail<Page<any>>(`${base}rates/`)
  return (
    <Card
      title="Compensation rate"
      actions={
        <ActionButton
          label="Set rate"
          title="Set assistant hourly rate"
          description="What the assistant earns per approved hour. The previous rate is closed, never edited."
          path={`${base}rates/`}
          fields={[
            { name: 'hourly_rate', type: 'number', label: 'Hourly rate (NPR)', required: true },
            { name: 'effective_from', type: 'date', label: 'Effective from', hint: 'Leave empty for today' },
          ]}
          success="Rate saved"
        />
      }
    >
      <div className="text-2xl font-semibold">{current ? money(current) : '—'}</div>
      <div className="text-xs text-muted">per hour (assistant earnings)</div>
      {data?.results?.length ? (
        <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          {data.results.map((r) => (
            <li key={r.id} className="flex justify-between gap-2">
              <span>{money(r.hourly_rate)}</span>
              <span className="text-muted">
                {fmtDate(r.effective_from)} – {r.effective_until ? fmtDate(r.effective_until) : 'now'}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  )
}
