import { Navigate, Route, Routes } from 'react-router'
import { NAV, Layout } from './components/layout'
import { Empty, Spinner } from './components/ui'
import { useAuth } from './lib/auth'
import { AssistantDetail, AssistantList } from './pages/assistants'
import Dashboard from './pages/Dashboard'
import { EmergencyDetail, EmergencyList, ReviewsPage, TicketDetail, TicketList } from './pages/desk'
import { CompensationList, ExpenseList, InvoiceDetail, InvoiceList, PaymentList, PayoutList, RefundList } from './pages/finance'
import Login from './pages/Login'
import { AccountDetail, AccountList, FamilyDetail, FamilyList, ParentDetail, ParentList } from './pages/people'
import { RequestDetail, RequestList } from './pages/requests'
import { AuditPage, CatalogPage, ReportsPage, SettingsPage, StaffPage } from './pages/setup'
import { TaskDetail, TaskList, WorkingHoursQueue } from './pages/tasks'

/** Staff without the dashboard permission land on their first allowed section. */
function Home() {
  const { can } = useAuth()
  if (can('view_dashboard')) return <Dashboard />
  const first = NAV.flatMap((g) => g.items).find((it) => can(...([] as string[]).concat(it.perm)))
  return first ? <Navigate to={first.to} replace /> : <Empty>Your account has no admin permissions yet. Ask a super administrator to assign a role.</Empty>
}

export default function App() {
  const { me, loading } = useAuth()
  if (loading) return <Spinner className="h-full" />
  if (!me) return <Login />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="emergencies" element={<EmergencyList />} />
        <Route path="emergencies/:id" element={<EmergencyDetail />} />
        <Route path="requests" element={<RequestList />} />
        <Route path="requests/:id" element={<RequestDetail />} />
        <Route path="tasks" element={<TaskList />} />
        <Route path="tasks/:id" element={<TaskDetail />} />
        <Route path="working-hours" element={<WorkingHoursQueue />} />
        <Route path="expenses" element={<ExpenseList />} />
        <Route path="assistants" element={<AssistantList />} />
        <Route path="assistants/:id" element={<AssistantDetail />} />
        <Route path="accounts" element={<AccountList />} />
        <Route path="accounts/:id" element={<AccountDetail />} />
        <Route path="families" element={<FamilyList />} />
        <Route path="families/:id" element={<FamilyDetail />} />
        <Route path="parents" element={<ParentList />} />
        <Route path="parents/:id" element={<ParentDetail />} />
        <Route path="invoices" element={<InvoiceList />} />
        <Route path="invoices/:id" element={<InvoiceDetail />} />
        <Route path="payments" element={<PaymentList />} />
        <Route path="refunds" element={<RefundList />} />
        <Route path="compensations" element={<CompensationList />} />
        <Route path="payouts" element={<PayoutList />} />
        <Route path="support" element={<TicketList />} />
        <Route path="support/:id" element={<TicketDetail />} />
        <Route path="reviews" element={<ReviewsPage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="audit" element={<AuditPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Empty>Page not found.</Empty>} />
      </Route>
    </Routes>
  )
}
