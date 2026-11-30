import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { Link } from 'react-router'
import { Card, ErrorBox, PageHeader, Spinner } from '../components/ui'
import { api } from '../lib/api'
import { fmtDateTime, money } from '../lib/format'

type Kpis = Record<string, string | number> & { currency: string; generated_at: string }

type Tile = { key: string; label: string; to?: string; money?: boolean; alert?: boolean }

const GROUPS: { title: string; tiles: Tile[] }[] = [
  {
    title: 'Needs attention',
    tiles: [
      { key: 'open_emergency_incidents', label: 'Open emergencies', to: '/emergencies?open=true', alert: true },
      { key: 'pending_assistant_verifications', label: 'Assistants to verify', to: '/assistants?verification_status=submitted' },
      { key: 'pending_service_requests', label: 'Requests to review', to: '/requests?status=submitted' },
      { key: 'open_job_requests', label: 'Open jobs (no assistant yet)', to: '/requests?status=open' },
      { key: 'tasks_awaiting_assignment', label: 'Tasks to assign', to: '/tasks?status=awaiting_assignment' },
      { key: 'open_support_tickets', label: 'Open support tickets', to: '/support?status=open' },
      { key: 'pending_quotations', label: 'Quotations awaiting customer', to: '/requests?status=awaiting_approval' },
    ],
  },
  {
    title: 'Tasks',
    tiles: [
      { key: 'active_tasks', label: 'Active', to: '/tasks' },
      { key: 'completed_tasks', label: 'Completed', to: '/tasks?status=completed' },
      { key: 'cancelled_tasks', label: 'Cancelled', to: '/tasks?status=cancelled' },
      { key: 'disputed_tasks', label: 'Disputed', to: '/tasks?status=disputed' },
    ],
  },
  {
    title: 'Money',
    tiles: [
      { key: 'total_revenue', label: 'Total revenue', money: true, to: '/invoices?status=paid' },
      { key: 'outstanding_customer_invoices', label: 'Outstanding invoices', money: true, to: '/invoices' },
      { key: 'assistant_compensation_payable', label: 'Compensation payable', money: true, to: '/compensations?status=payable' },
      { key: 'pending_assistant_payouts', label: 'Pending payouts', to: '/payouts?payout_status=pending' },
    ],
  },
  {
    title: 'People',
    tiles: [
      { key: 'total_customers', label: 'Customers', to: '/accounts?user_type=customer' },
      { key: 'total_parents', label: 'Parents', to: '/parents' },
      { key: 'total_assistants', label: 'Assistants', to: '/assistants' },
    ],
  },
]

export default function Dashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<Kpis>('/admin/dashboard/'),
    refetchInterval: 60_000,
  })
  return (
    <>
      <PageHeader title="Dashboard" subtitle={data ? `Updated ${fmtDateTime(data.generated_at)}` : undefined} />
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="space-y-6">
          {GROUPS.map((g) => (
            <Card key={g.title} title={g.title}>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                {g.tiles.map((t) => {
                  const v = data![t.key]
                  const hot = t.alert && Number(v) > 0
                  const body = (
                    <div
                      className={clsx(
                        'h-full rounded-lg border p-3 transition-colors',
                        hot ? 'border-red-300 bg-red-50' : 'border-line hover:border-brand-200 hover:bg-brand-50/50',
                      )}
                    >
                      <div className={clsx('text-xs', hot ? 'text-red-800' : 'text-muted')}>{t.label}</div>
                      <div className={clsx('mt-1 font-semibold tabular-nums', t.money ? 'text-lg' : 'text-2xl', hot && 'text-red-800')}>
                        {t.money ? money(String(v), data!.currency) : (v ?? '—')}
                      </div>
                    </div>
                  )
                  return t.to ? (
                    <Link key={t.key} to={t.to}>
                      {body}
                    </Link>
                  ) : (
                    <div key={t.key}>{body}</div>
                  )
                })}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
