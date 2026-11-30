import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import {
  BadgeCheck,
  BarChart3,
  Banknote,
  ClipboardList,
  Clock,
  FileText,
  HandCoins,
  Headset,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Receipt,
  RotateCcw,
  ScrollText,
  Settings,
  ShieldAlert,
  Siren,
  Star,
  Store,
  UserCog,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { api, type Page } from '../lib/api'
import { useAuth } from '../lib/auth'

type Item = { to: string; label: string; icon: LucideIcon; perm: string | string[] }
type Group = { title?: string; items: Item[] }

export const NAV: Group[] = [
  {
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, perm: 'view_dashboard' },
      { to: '/emergencies', label: 'Emergencies', icon: Siren, perm: 'manage_emergencies' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { to: '/requests', label: 'Requests', icon: ClipboardList, perm: 'manage_requests' },
      { to: '/tasks', label: 'Tasks', icon: ListChecks, perm: 'manage_tasks' },
      { to: '/working-hours', label: 'Working hours', icon: Clock, perm: 'manage_attendance' },
      { to: '/expenses', label: 'Expenses', icon: Receipt, perm: 'manage_expenses' },
    ],
  },
  {
    title: 'People',
    items: [
      { to: '/assistants', label: 'Assistants', icon: BadgeCheck, perm: 'manage_assistants' },
      { to: '/accounts', label: 'Accounts', icon: Users, perm: 'manage_customers' },
      { to: '/families', label: 'Families', icon: Users, perm: 'manage_customers' },
      { to: '/parents', label: 'Parents', icon: Users, perm: 'manage_customers' },
    ],
  },
  {
    title: 'Finance',
    items: [
      { to: '/invoices', label: 'Invoices', icon: FileText, perm: 'manage_invoices' },
      { to: '/payments', label: 'Payments', icon: Banknote, perm: 'manage_payments' },
      { to: '/refunds', label: 'Refunds', icon: RotateCcw, perm: 'manage_refunds' },
      { to: '/compensations', label: 'Compensation', icon: HandCoins, perm: 'manage_compensation' },
      { to: '/payouts', label: 'Payouts', icon: Wallet, perm: 'manage_payouts' },
    ],
  },
  {
    title: 'Service desk',
    items: [
      { to: '/support', label: 'Support tickets', icon: Headset, perm: 'manage_support' },
      { to: '/reviews', label: 'Reviews & complaints', icon: Star, perm: 'manage_reviews' },
    ],
  },
  {
    title: 'Setup',
    items: [
      { to: '/catalog', label: 'Service catalog', icon: Store, perm: ['manage_services', 'manage_pricing'] },
      { to: '/reports', label: 'Reports', icon: BarChart3, perm: 'view_reports' },
      { to: '/staff', label: 'Staff & roles', icon: UserCog, perm: 'manage_staff' },
      { to: '/audit', label: 'Audit log', icon: ScrollText, perm: 'view_audit_logs' },
      { to: '/settings', label: 'Platform settings', icon: Settings, perm: 'manage_settings' },
    ],
  },
]

/** Open emergencies, polled — the most important badge in the app. */
function useOpenEmergencies(enabled: boolean) {
  return useQuery({
    queryKey: ['emergency-badge'],
    queryFn: () => api.get<Page<unknown>>('/admin/emergencies/', { open: 'true', page_size: 1 }).then((r) => r.count),
    refetchInterval: 30_000,
    enabled,
  })
}

export function Layout() {
  const { me, can, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const { data: openEmergencies = 0 } = useOpenEmergencies(can('manage_emergencies'))

  const nav = (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV.map((g, i) => {
        const items = g.items.filter((it) => can(...([] as string[]).concat(it.perm)))
        if (!items.length) return null
        return (
          <div key={i}>
            {g.title && <div className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-muted">{g.title}</div>}
            <ul className="space-y-0.5">
              {items.map((it) => (
                <li key={it.to}>
                  <NavLink
                    to={it.to}
                    end={it.to === '/'}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      clsx(
                        'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm',
                        isActive ? 'bg-brand-100 font-medium text-brand-700' : 'text-ink hover:bg-brand-50',
                      )
                    }
                  >
                    <it.icon className="size-4 shrink-0" />
                    <span className="flex-1">{it.label}</span>
                    {it.to === '/emergencies' && openEmergencies > 0 && (
                      <span className="rounded-full bg-red-600 px-1.5 text-xs font-semibold text-white">{openEmergencies}</span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )

  return (
    <div className="flex h-full">
      {/* sidebar */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-white transition-transform lg:static lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <div className="flex items-center gap-2 text-lg font-bold text-brand-700">
            <img src="/emblem.png" alt="" className="size-11" />
            Mero Sahara
          </div>
          <button className="rounded p-1 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>
        {nav}
        <div className="border-t border-line p-3">
          <div className="truncate px-2 text-sm font-medium">{me?.full_name || me?.email}</div>
          <div className="truncate px-2 text-xs text-muted">{me?.email}</div>
          <button onClick={logout} className="mt-2 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-muted hover:bg-brand-50">
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-line bg-white px-4 lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded p-1">
            <Menu className="size-5" />
          </button>
          <span className="font-semibold">Mero Sahara Admin</span>
        </header>
        {openEmergencies > 0 && (
          <NavLink to="/emergencies?open=true" className="flex items-center gap-2 bg-red-700 px-4 py-2 text-sm font-medium text-white">
            <ShieldAlert className="size-4" />
            {openEmergencies} open emergency {openEmergencies === 1 ? 'incident' : 'incidents'} — review now
          </NavLink>
        )}
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
