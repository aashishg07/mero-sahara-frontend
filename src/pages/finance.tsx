import { Download } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ActionButton, DataTable, useDetail } from '../components/data'
import { Badge, Button, Card, ErrorBox, KV, PageHeader, Spinner, useToast } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fmtDateTime, label, money } from '../lib/format'

const stop = (e: React.MouseEvent) => e.stopPropagation()

/* ---------- expenses ---------- */

export function ExpenseList() {
  return (
    <>
      <PageHeader title="Expenses" subtitle="Approve or reject what assistants spent during tasks. Decisions are final." />
      <DataTable<any>
        path="/admin/expenses/"
        filters={[{ key: 'approval_status', label: 'Status', type: 'select', options: ['pending', 'approved', 'rejected'] }]}
        empty="No expenses."
        columns={[
          { header: 'Task', cell: (r) => <Link to={`/tasks/${r.task}`} className="text-brand-600 hover:underline">#{r.task}</Link> },
          {
            header: 'Expense',
            cell: (r) => (
              <div>
                <div className="font-medium">{r.category_name}</div>
                <div className="text-xs text-muted">{r.description}</div>
                {r.rejection_reason && <div className="text-xs text-red-700">{r.rejection_reason}</div>}
              </div>
            ),
          },
          { header: 'Amount', cell: (r) => <span className="tabular-nums">{money(r.amount, r.currency)}</span> },
          {
            header: 'Receipt',
            cell: (r) =>
              r.receipt_url ? (
                <a href={r.receipt_url} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
                  View
                </a>
              ) : (
                '—'
              ),
          },
          { header: 'Status', cell: (r) => <Badge value={r.approval_status} /> },
          {
            header: '',
            cell: (r) =>
              r.approval_status === 'pending' && (
                <div className="flex gap-1">
                  <ActionButton
                    label="Approve"
                    variant="primary"
                    path={`/admin/expenses/${r.id}/approve/`}
                    description={`${r.category_name}: ${money(r.amount, r.currency)}`}
                    fields={[{ name: 'notes', type: 'textarea', label: 'Notes (optional)' }]}
                    success="Expense approved"
                  />
                  <ActionButton
                    label="Reject"
                    variant="ghost"
                    path={`/admin/expenses/${r.id}/reject/`}
                    fields={[
                      { name: 'reason', type: 'textarea', label: 'Reason', required: true },
                      { name: 'notes', type: 'textarea', label: 'Internal notes' },
                    ]}
                    success="Expense rejected"
                  />
                </div>
              ),
          },
        ]}
      />
    </>
  )
}

/* ---------- invoices ---------- */

const INVOICE_STATUSES = ['invoice_generated', 'payment_pending', 'partially_paid', 'paid', 'overdue', 'refund_requested', 'refunded', 'disputed']

export function InvoiceList() {
  return (
    <>
      <PageHeader title="Invoices" subtitle="Customer receivables. Generated automatically after hours approval." />
      <DataTable<any>
        path="/admin/invoices/"
        rowLink={(r) => `/invoices/${r.id}`}
        filters={[
          { key: 'search', label: 'Search invoice number', type: 'search' },
          { key: 'status', label: 'Status', type: 'select', options: INVOICE_STATUSES },
        ]}
        columns={[
          { header: 'Invoice', cell: (r) => <span className="font-medium">{r.invoice_number}</span> },
          { header: 'Customer', cell: (r) => <div>{r.customer_name}<div className="text-xs text-muted">for {r.parent_name}</div></div> },
          { header: 'Total', cell: (r) => <span className="tabular-nums">{money(r.total_amount, r.currency)}</span> },
          { header: 'Balance', cell: (r) => <span className="tabular-nums">{money(r.balance_due, r.currency)}</span> },
          { header: 'Status', cell: (r) => <Badge value={r.status} /> },
          { header: 'Due', className: 'hidden md:table-cell', cell: (r) => fmtDateTime(r.due_at) },
        ]}
      />
    </>
  )
}

export function InvoiceDetail() {
  const { id } = useParams()
  const { data: inv, isLoading, error } = useDetail<any>(`/admin/invoices/${id}/`)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  if (isLoading) return <Spinner />
  if (error || !inv) return <ErrorBox error={error} />
  const download = async () => {
    setBusy(true)
    try {
      await api.download(`/admin/invoices/${id}/download/`, undefined, `${inv.invoice_number}.pdf`)
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {inv.invoice_number} <Badge value={inv.status} />
          </span>
        }
        subtitle={<Link to="/invoices" className="hover:underline">← All invoices</Link>}
        actions={
          <Button variant="outline" onClick={download} busy={busy}>
            <Download className="size-4" /> PDF
          </Button>
        }
      />
      {inv.exceeds_quotation && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          This invoice is higher than the approved quotation ({money(inv.quoted_total, inv.currency)}).
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Line items" className="lg:col-span-2">
          <table className="w-full text-sm">
            <thead className="text-xs uppercase text-muted">
              <tr>
                <th className="py-2 text-left font-medium">Item</th>
                <th className="py-2 text-right font-medium">Qty</th>
                <th className="py-2 text-right font-medium">Unit</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {(inv.line_items ?? []).map((li: any) => (
                <tr key={li.id} className="border-t border-line">
                  <td className="py-2">{li.description}</td>
                  <td className="py-2 text-right tabular-nums">{li.quantity}</td>
                  <td className="py-2 text-right tabular-nums">{money(li.unit_price, inv.currency)}</td>
                  <td className="py-2 text-right tabular-nums">{money(li.amount, inv.currency)}</td>
                </tr>
              ))}
              <tr className="border-t border-line">
                <td colSpan={3} className="py-2 text-right text-muted">
                  {inv.tax_rate_percent}% tax
                </td>
                <td className="py-2 text-right tabular-nums">{money(inv.tax_amount, inv.currency)}</td>
              </tr>
              <tr className="border-t border-line font-semibold">
                <td colSpan={3} className="py-2 text-right">Total</td>
                <td className="py-2 text-right tabular-nums">{money(inv.total_amount, inv.currency)}</td>
              </tr>
              <tr>
                <td colSpan={3} className="py-1 text-right text-muted">Paid</td>
                <td className="py-1 text-right tabular-nums">{money(inv.amount_paid, inv.currency)}</td>
              </tr>
              <tr className="font-semibold">
                <td colSpan={3} className="py-1 text-right">Balance due</td>
                <td className="py-1 text-right tabular-nums">{money(inv.balance_due, inv.currency)}</td>
              </tr>
            </tbody>
          </table>
        </Card>
        <Card title="Details">
          <KV
            items={[
              ['Customer', inv.customer_name],
              ['Parent', inv.parent_name],
              ['Task', <Link to={`/tasks/${inv.task}`} className="text-brand-600 hover:underline">#{inv.task}</Link>],
              ['Approved hours', inv.approved_hours],
              ['Issued', fmtDateTime(inv.issued_at)],
              ['Due', fmtDateTime(inv.due_at)],
              ['Paid', fmtDateTime(inv.paid_at)],
            ]}
          />
          <div className="mt-4">
            <Link to={`/payments?invoice=${inv.id}`} className="text-sm text-brand-600 hover:underline">
              View payments for this invoice →
            </Link>
          </div>
        </Card>
      </div>
    </>
  )
}

/* ---------- payments ---------- */

export function PaymentList() {
  const { can } = useAuth()
  return (
    <>
      <PageHeader title="Payments" subtitle="Online payments are confirmed by the provider. Only bank transfers are confirmed by hand." />
      <DataTable<any>
        path="/admin/payments/"
        filters={[
          { key: 'status', label: 'Status', type: 'select', options: ['initiated', 'pending', 'succeeded', 'failed', 'cancelled'] },
          { key: 'invoice', label: 'Invoice id', type: 'search' },
        ]}
        columns={[
          { header: 'Invoice', cell: (r) => <Link to={`/invoices/${r.invoice}`} onClick={stop} className="text-brand-600 hover:underline">{r.invoice_number}</Link> },
          { header: 'Amount', cell: (r) => <span className="tabular-nums">{money(r.amount)}</span> },
          { header: 'Method', cell: (r) => <div>{label(r.provider)}<div className="text-xs text-muted">{label(r.payment_method)}</div></div> },
          { header: 'Reference', className: 'hidden md:table-cell', cell: (r) => <span className="text-xs">{r.provider_transaction_id || r.provider_reference || '—'}</span> },
          { header: 'Status', cell: (r) => <div><Badge value={r.status} />{r.failure_reason && <div className="text-xs text-red-700">{r.failure_reason}</div>}</div> },
          { header: 'Created', className: 'hidden lg:table-cell', cell: (r) => fmtDateTime(r.created_at) },
          {
            header: '',
            cell: (r) =>
              can('manage_payments') &&
              ['initiated', 'pending'].includes(r.status) && (
                <div className="flex gap-1">
                  {r.provider === 'bank_transfer' ? (
                    <ActionButton
                      label="Confirm"
                      variant="primary"
                      title="Confirm bank transfer"
                      description="Only confirm after you have seen the money in the bank account."
                      path={`/admin/payments/${r.id}/confirm/`}
                      fields={[
                        { name: 'confirm', type: 'select', label: 'Decision', options: [['true', 'Received — confirm'], ['false', 'Not received — fail']], required: true },
                        { name: 'transaction_reference', label: 'Bank transaction reference', required: true },
                        { name: 'reason', type: 'textarea', label: 'Reason (if failing)' },
                      ]}
                      transform={(v) => ({ ...v, confirm: v.confirm === 'true' })}
                    />
                  ) : (
                    <ActionButton label="Re-check" path={`/admin/payments/${r.id}/reverify/`} description="Ask the payment provider for the latest status." />
                  )}
                </div>
              ),
          },
        ]}
      />
    </>
  )
}

export function RefundList() {
  return (
    <>
      <PageHeader title="Refunds" />
      <DataTable<any>
        path="/admin/refunds/"
        filters={[{ key: 'status', label: 'Status', type: 'select', options: ['requested', 'processed', 'rejected'] }]}
        empty="No refund requests."
        columns={[
          { header: 'Payment', cell: (r) => `#${r.payment}` },
          { header: 'Amount', cell: (r) => <span className="tabular-nums">{money(r.amount)}</span> },
          { header: 'Reason', cell: (r) => <div className="max-w-sm">{r.reason}{r.decision_note && <div className="text-xs text-muted">Decision: {r.decision_note}</div>}</div> },
          { header: 'Status', cell: (r) => <Badge value={r.status} /> },
          { header: 'Requested', className: 'hidden md:table-cell', cell: (r) => fmtDateTime(r.created_at) },
          {
            header: '',
            cell: (r) =>
              r.status === 'requested' && (
                <div className="flex gap-1">
                  <ActionButton
                    label="Approve"
                    variant="primary"
                    path={`/admin/refunds/${r.id}/decide/`}
                    description={`Refund ${money(r.amount)}.`}
                    fields={[
                      { name: 'provider_refund_id', label: 'Provider/bank refund reference' },
                      { name: 'note', type: 'textarea', label: 'Note' },
                    ]}
                    transform={(v) => ({ ...v, approve: true })}
                    success="Refund approved"
                  />
                  <ActionButton
                    label="Reject"
                    variant="ghost"
                    path={`/admin/refunds/${r.id}/decide/`}
                    fields={[{ name: 'note', type: 'textarea', label: 'Reason', required: true }]}
                    transform={(v) => ({ ...v, approve: false })}
                    success="Refund rejected"
                  />
                </div>
              ),
          },
        ]}
      />
    </>
  )
}

/* ---------- assistant payables ---------- */

export function CompensationList() {
  const { can } = useAuth()
  return (
    <>
      <PageHeader title="Compensation" subtitle="What assistants are owed. Created as payable when hours are approved." />
      <DataTable<any>
        path="/admin/compensations/"
        filters={[{ key: 'status', label: 'Status', type: 'select', options: ['payable', 'partially_paid', 'paid', 'disputed', 'adjusted'] }]}
        empty="No compensation yet."
        columns={[
          { header: 'Assistant', cell: (r) => <Link to={`/assistants/${r.assistant}`} className="text-brand-600 hover:underline">{r.assistant_name}</Link> },
          { header: 'Task', cell: (r) => <div><Link to={`/tasks/${r.task}`} className="hover:underline">#{r.task}</Link><div className="text-xs text-muted">{r.service_name}</div></div> },
          { header: 'Hours × rate', className: 'hidden md:table-cell', cell: (r) => `${r.approved_hours} h × ${money(r.hourly_rate)}` },
          { header: 'Total', cell: (r) => <span className="tabular-nums">{money(r.effective_amount ?? r.total_amount)}</span> },
          { header: 'Outstanding', cell: (r) => <span className="tabular-nums font-medium">{money(r.outstanding_amount)}</span> },
          { header: 'Status', cell: (r) => <Badge value={r.status} /> },
          {
            header: '',
            cell: (r) =>
              can('manage_payouts') &&
              Number(r.outstanding_amount) > 0 && (
                <ActionButton
                  label="Pay out"
                  variant="primary"
                  title={`Pay ${r.assistant_name}`}
                  description={`Outstanding: ${money(r.outstanding_amount)}. Partial amounts are allowed.`}
                  path="/admin/payouts/"
                  fields={[
                    { name: 'amount', type: 'number', label: 'Amount (NPR)', required: true, initial: r.outstanding_amount },
                    { name: 'payment_method', type: 'select', label: 'Method', options: ['bank_transfer', 'cash', 'esewa', 'khalti', 'other'], required: true },
                    { name: 'transaction_reference', label: 'Transaction reference', hint: 'Required to mark as paid' },
                    { name: 'notes', type: 'textarea', label: 'Notes' },
                    { name: 'mark_paid', type: 'checkbox', label: 'Already paid — mark as paid now' },
                  ]}
                  transform={(v) => ({ ...v, compensation: r.id, mark_paid: !!v.mark_paid })}
                  success="Payout recorded"
                />
              ),
          },
        ]}
      />
    </>
  )
}

export function PayoutList() {
  return (
    <>
      <PageHeader title="Payouts" />
      <DataTable<any>
        path="/admin/payouts/"
        filters={[{ key: 'payout_status', label: 'Status', type: 'select', options: ['pending', 'paid', 'failed', 'cancelled'] }]}
        empty="No payouts yet."
        columns={[
          { header: 'Assistant', cell: (r) => <Link to={`/assistants/${r.assistant}`} className="text-brand-600 hover:underline">{r.assistant_name}</Link> },
          { header: 'Amount', cell: (r) => <span className="tabular-nums">{money(r.amount)}</span> },
          { header: 'Method', cell: (r) => label(r.payment_method) },
          { header: 'Reference', className: 'hidden md:table-cell', cell: (r) => r.transaction_reference || '—' },
          { header: 'Status', cell: (r) => <Badge value={r.payout_status} /> },
          { header: 'Paid', className: 'hidden lg:table-cell', cell: (r) => fmtDateTime(r.paid_at) },
          {
            header: '',
            cell: (r) =>
              r.payout_status === 'pending' && (
                <div className="flex gap-1">
                  <ActionButton
                    label="Mark paid"
                    variant="primary"
                    path={`/admin/payouts/${r.id}/mark-paid/`}
                    fields={[{ name: 'transaction_reference', label: 'Transaction reference', required: !r.transaction_reference, initial: r.transaction_reference ?? '' }]}
                    success="Marked paid"
                  />
                  <ActionButton
                    label="Cancel"
                    variant="ghost"
                    path={`/admin/payouts/${r.id}/cancel/`}
                    fields={[
                      { name: 'status', type: 'select', label: 'Outcome', options: ['cancelled', 'failed'], required: true },
                      { name: 'notes', type: 'textarea', label: 'Notes' },
                    ]}
                    success="Payout updated"
                  />
                </div>
              ),
          },
        ]}
      />
    </>
  )
}
