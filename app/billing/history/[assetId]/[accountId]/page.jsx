import { getBillingSnapshot, getBillingHistory } from '../../../../api/novabloomv3/billing/billingData';
import { BillingStyles } from '../../../BillingShell';
import HistoryClient from './HistoryClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return {
    title: 'Payment History',
    robots: { index: false, follow: false }
  };
}

export default async function BillingHistoryPage({ params }) {
  const { assetId, accountId } = await params;
  const [snapshot, payments] = await Promise.all([
    getBillingSnapshot(assetId, accountId),
    getBillingHistory(assetId, accountId)
  ]);

  return (
    <>
      <BillingStyles />
      <HistoryClient assetId={assetId} accountId={accountId} snapshot={snapshot} payments={payments} />
    </>
  );
}
