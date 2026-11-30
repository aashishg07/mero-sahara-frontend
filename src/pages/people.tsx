import { Link, useParams } from 'react-router'
import { ActionButton, DataTable, useDetail } from '../components/data'
import { Badge, Card, Empty, ErrorBox, KV, PageHeader, Spinner } from '../components/ui'
import { fmtDate, fmtDateTime, label } from '../lib/format'

export function AccountList() {
  return (
    <>
      <PageHeader title="Accounts" subtitle="Every customer, parent and assistant login." />
      <DataTable<any>
        path="/admin/accounts/"
        rowLink={(r) => `/accounts/${r.id}`}
        filters={[
          { key: 'search', label: 'Search name, email, phone', type: 'search' },
          { key: 'user_type', label: 'Type', type: 'select', options: ['customer', 'parent', 'assistant'] },
          { key: 'is_active', label: 'State', type: 'select', options: [['true', 'Active'], ['false', 'Suspended']] },
        ]}
        columns={[
          {
            header: 'Name',
            cell: (r) => (
              <div>
                <div className="font-medium">{r.full_name || '—'}</div>
                <div className="text-xs text-muted">{r.email || r.phone_number}</div>
              </div>
            ),
          },
          { header: 'Type', cell: (r) => <Badge value={r.user_type} tone="neutral" /> },
          { header: 'State', cell: (r) => <Badge value={r.is_active ? 'active' : 'suspended'} /> },
          { header: 'Last login', className: 'hidden md:table-cell', cell: (r) => fmtDateTime(r.last_login) },
          { header: 'Joined', className: 'hidden lg:table-cell', cell: (r) => fmtDateTime(r.created_at) },
        ]}
      />
    </>
  )
}

export function AccountDetail() {
  const { id } = useParams()
  const base = `/admin/accounts/${id}/`
  const { data: a, isLoading, error } = useDetail<any>(base)
  if (isLoading) return <Spinner />
  if (error || !a) return <ErrorBox error={error} />
  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {a.full_name || a.email} <Badge value={a.is_active ? 'active' : 'suspended'} />
          </span>
        }
        subtitle={<Link to="/accounts" className="hover:underline">← All accounts</Link>}
        actions={
          a.is_active ? (
            <ActionButton
              label="Suspend account"
              variant="danger"
              size="md"
              description="The user is signed out everywhere and cannot sign in until reactivated."
              path={`${base}status/`}
              fields={[{ name: 'reason', type: 'textarea', label: 'Reason', required: true }]}
              transform={(v) => ({ is_active: false, reason: v.reason })}
              success="Account suspended"
            />
          ) : (
            <ActionButton
              label="Reactivate"
              variant="primary"
              size="md"
              path={`${base}status/`}
              fields={[{ name: 'reason', type: 'textarea', label: 'Note (optional)' }]}
              transform={(v) => ({ is_active: true, reason: v.reason ?? '' })}
              success="Account reactivated"
            />
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Account">
            <KV
              items={[
                ['Type', label(a.user_type)],
                ['Email', <span>{a.email} {a.email && <Badge value={a.is_email_verified ? 'verified' : 'unverified'} tone={a.is_email_verified ? 'good' : 'neutral'} />}</span>],
                ['Phone', <span>{a.phone_number ?? '—'} {a.phone_number && <Badge value={a.is_phone_verified ? 'verified' : 'unverified'} tone={a.is_phone_verified ? 'good' : 'neutral'} />}</span>],
                ['Last login', fmtDateTime(a.last_login)],
                ['Joined', fmtDateTime(a.created_at)],
              ]}
            />
          </Card>
          <Card title="Recent activity">
            {a.recent_audit?.length ? (
              <ul className="divide-y divide-line text-sm">
                {a.recent_audit.map((x: any, i: number) => (
                  <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>
                      {x.action} <span className="text-muted">{x.entity_type} #{x.entity_id}</span>
                    </span>
                    <span className="text-muted">{fmtDateTime(x.created_at)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No activity.</Empty>
            )}
          </Card>
        </div>
        <Card title="Families">
          {a.families?.length ? (
            <ul className="space-y-1 text-sm">
              {a.families.map((f: any) => (
                <li key={f.id}>
                  <Link to={`/families/${f.id}`} className="text-brand-600 hover:underline">{f.name}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-sm text-muted">Not in any family.</div>
          )}
        </Card>
      </div>
    </>
  )
}

export function FamilyList() {
  return (
    <>
      <PageHeader title="Families" />
      <DataTable<any>
        path="/admin/families/"
        rowLink={(r) => `/families/${r.id}`}
        filters={[{ key: 'search', label: 'Search', type: 'search' }]}
        columns={[
          { header: 'Family', cell: (r) => <span className="font-medium">{r.name}</span> },
          { header: 'Owner', cell: (r) => r.owner_name },
          { header: 'Members', cell: (r) => r.member_count },
          { header: 'Parents', cell: (r) => r.parent_count },
          { header: 'Created', className: 'hidden md:table-cell', cell: (r) => fmtDateTime(r.created_at) },
        ]}
      />
    </>
  )
}

export function FamilyDetail() {
  const { id } = useParams()
  const { data: f, isLoading, error } = useDetail<any>(`/admin/families/${id}/`)
  if (isLoading) return <Spinner />
  if (error || !f) return <ErrorBox error={error} />
  return (
    <>
      <PageHeader title={f.name} subtitle={<Link to="/families" className="hover:underline">← All families</Link>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Members" className="lg:col-span-2">
          <ul className="divide-y divide-line">
            {(f.members ?? []).map((m: any) => (
              <li key={m.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/accounts/${m.user_id}`} className="font-medium text-brand-600 hover:underline">{m.full_name || m.email}</Link>
                  <Badge value={m.role} tone="info" />
                  {m.status !== 'active' && <Badge value={m.status} />}
                </div>
                <div className="text-xs text-muted">{[m.email, m.phone_number].filter(Boolean).join(' · ')} · joined {fmtDateTime(m.joined_at)}</div>
                <div className="mt-1 text-xs text-muted">{m.permissions?.map(label).join(', ')}</div>
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-6">
          <Card title="Parents">
            {f.parents?.length ? (
              <ul className="space-y-1 text-sm">
                {f.parents.map((p: any) => (
                  <li key={p.id}>
                    <Link to={`/parents/${p.id}`} className="text-brand-600 hover:underline">{p.full_name}</Link>
                    {!p.is_active && <span className="text-muted"> (inactive)</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-muted">No parents.</div>
            )}
          </Card>
          <Card title="Invitations">
            {f.invitations?.length ? (
              <ul className="space-y-2 text-sm">
                {f.invitations.map((iv: any) => (
                  <li key={iv.id}>
                    {iv.email || iv.phone_number} <Badge value={iv.status} /> <span className="text-xs text-muted">{label(iv.role)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-muted">None.</div>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}

export function ParentList() {
  return (
    <>
      <PageHeader title="Parents" />
      <DataTable<any>
        path="/admin/parents/"
        rowLink={(r) => `/parents/${r.id}`}
        filters={[{ key: 'search', label: 'Search', type: 'search' }]}
        columns={[
          { header: 'Name', cell: (r) => <span className="font-medium">{r.full_name}</span> },
          { header: 'Phone', cell: (r) => r.phone_number || '—' },
          { header: 'Address', className: 'hidden md:table-cell', cell: (r) => <span className="text-muted">{r.address || '—'}</span> },
          { header: 'State', cell: (r) => <Badge value={r.is_active ? 'active' : 'inactive'} /> },
        ]}
      />
    </>
  )
}

export function ParentDetail() {
  const { id } = useParams()
  const { data: p, isLoading, error } = useDetail<any>(`/admin/parents/${id}/`)
  if (isLoading) return <Spinner />
  if (error || !p) return <ErrorBox error={error} />
  return (
    <>
      <PageHeader title={p.full_name} subtitle={<Link to="/parents" className="hover:underline">← All parents</Link>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Profile">
            <KV
              items={[
                ['Date of birth', fmtDate(p.date_of_birth)],
                ['Gender', label(p.gender)],
                ['Phone', p.phone_number],
                ['Email', p.email],
                ['Address', p.address],
                ['Language', p.preferred_language === 'ne' ? 'Nepali' : 'English'],
                ['Accessibility needs', p.accessibility_needs],
                ['Notes for assistants', p.assistance_notes],
              ]}
            />
          </Card>
          <Card title="Emergency contacts">
            {p.emergency_contacts?.length ? (
              <ul className="space-y-1 text-sm">
                {p.emergency_contacts.map((c: any) => (
                  <li key={c.id}>
                    {c.name} ({c.relationship}) · {c.phone_number}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-muted">None.</div>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Families">
            {p.families?.length ? (
              <ul className="space-y-1 text-sm">
                {p.families.map((f: any) => (
                  <li key={f.family_id}>
                    <Link to={`/families/${f.family_id}`} className="text-brand-600 hover:underline">{f.family__name}</Link>
                    {f.relationship && <span className="text-muted"> · {f.relationship}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-muted">None.</div>
            )}
          </Card>
          <Card title="Own login">
            {p.login_access?.length ? (
              <ul className="space-y-2 text-sm">
                {p.login_access.map((l: any, i: number) => (
                  <li key={l.id ?? i}>
                    {Object.entries(l)
                      .filter(([k, v]) => k.startsWith('can_') && v === true)
                      .map(([k]) => label(k.replace('can_', '')))
                      .join(', ') || 'No permissions'}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-muted">The parent has no login.</div>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}
