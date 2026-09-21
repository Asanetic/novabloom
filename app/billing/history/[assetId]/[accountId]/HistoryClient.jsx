"use client";

// app/billing/history/[assetId]/[accountId]/HistoryClient.jsx
//
// Public, read-only payment history for one asset+account pair — the
// billing-side counterpart to the admin PaymentsList grid
// (app/novabloomv3/payments/uiControl/PaymentsList.jsx), scoped down to
// exactly the pair in the URL so it can sit alongside /paused and
// /billing/pay with no admin auth. Same "payments" table, same columns,
// just a simple list instead of the full manage/filter/export grid.

import { BillingCard, SupportLine } from '../../../BillingShell';

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatDateTime(dateValue) {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return String(dateValue);
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function statusClass(status) {
  const s = (status || '').toLowerCase();
  if (s === 'failed' || s === 'reversed' || s === 'declined') return 'billing_history_status is_failed';
  return 'billing_history_status';
}

export default function HistoryClient({ snapshot, payments = [] }) {
  if (!snapshot?.found) {
    return (
      <BillingCard>
        <div className="billing_headline">We couldn&apos;t find this account</div>
        <div className="billing_subtext">
          This history link looks incomplete or out of date. Please reopen it from the app you were using.
        </div>
        <SupportLine text="Need help?" />
      </BillingCard>
    );
  }

  const { subscription, asset } = snapshot;
  const totalPaid = payments.reduce((sum, row) => sum + toNumber(row.amount), 0);
  const currency = payments[0]?.currency || subscription?.currency || '';

  return (
    <BillingCard asset={asset} wide>
      <div className="billing_headline">Payment History</div>
      <div className="billing_subtext">
        {subscription?.subscription_name ? `All payments recorded for ${subscription.subscription_name}.` : 'All payments recorded for this account.'}
      </div>

      {payments.length === 0 ? (
        <div className="billing_history_empty">No payments have been recorded yet.</div>
      ) : (
        <div className="billing_history_table_wrap">
          <table className="billing_history_table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Amount</th>
                <th scope="col">Method</th>
                <th scope="col">Reference</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((row) => (
                <tr key={row.record_id || row.primkey}>
                  <td>{formatDateTime(row.paid_at || row.created_at)}</td>
                  <td>{row.currency || currency} {toNumber(row.amount).toFixed(2)}</td>
                  <td>{row.payment_method || '—'}</td>
                  <td>{row.external_reference || '—'}</td>
                  <td><span className={statusClass(row.payment_status)}>{row.payment_status || 'recorded'}</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td>{currency} {totalPaid.toFixed(2)}</td>
                <td />
                <td />
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <SupportLine />
    </BillingCard>
  );
}
