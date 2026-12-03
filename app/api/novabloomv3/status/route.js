import {
  mmres,
  mosyQuickSel
} from '../../apiUtils/dataControl/dataUtils';

// ─────────────────────────────────────────────────────────────
// POLICY CONSTANTS — these are business decisions, not technical
// ones. Confirm both before relying on this in production.
// ─────────────────────────────────────────────────────────────

// Days past next_billing_date before a lapsed subscription moves from
// active to a full "/paused" block. Set to 0 for instant hard block
// with no grace at all.
const GRACE_PERIOD_DAYS = 0;

// Where the hosted takeover pages live. Same host that will serve
// /paused/[assetId]/[accountId] and /billing/pay/[assetId]/[accountId].
const BILLING_BASE_URL = 'https://novabloom.asanetic.com';

function daysOverdue(dateStr) {
  // Returns how many days PAST dateStr we are right now. Negative or
  // null means not yet due (or no date to check against at all).
  if (!dateStr) return null;
  const then = new Date(dateStr);
  if (Number.isNaN(then.getTime())) return null;
  const diffMs = Date.now() - then.getTime();
  return diffMs / (1000 * 60 * 60 * 24);
}

function buildUrls(assetId, accountId) {
  const suffix = `${encodeURIComponent(assetId)}/${encodeURIComponent(accountId)}`;
  return {
    pausedUrl: `${BILLING_BASE_URL}/paused/${suffix}`,
    payUrl: `${BILLING_BASE_URL}/billing/pay/${suffix}`,
    userNoteUrl: `${BILLING_BASE_URL}/thebase/usersuspendednote/${suffix}`
  };
}

// This endpoint's entire job: say whether the account is blocked, and
// hand back the three URLs (paused UI, payment flow, public note).
// What any given app DOES with block/pay_url/expired_url/usernoteurl —
// which button to swap, whether to show a notice, whether to keep its
// shell up — is entirely up to that app. Not this endpoint's concern.
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const assetId = searchParams.get('asset_id') || '';
    const accountId = searchParams.get('account_id') || '';

    if (!assetId || !accountId) {
      return Response.json(
        { status: 'error', message: 'asset_id and account_id are required' },
        { status: 400 }
      );
    }

    const safeAssetId = mmres(String(assetId));
    const safeAccountId = mmres(String(accountId));

    // Same lookup pattern loadaccount already uses — exact pair match,
    // most recent row wins if somehow more than one exists.
    const subscription = await mosyQuickSel(
      'subscriptions',
      `WHERE account_id='${safeAccountId}' AND asset_id='${safeAssetId}' ORDER BY primkey DESC LIMIT 1`,
      'r'
    );

    const { pausedUrl, payUrl, userNoteUrl } = buildUrls(safeAssetId, safeAccountId);

    // ── No subscription row at all for this pair ────────────────
    // Treat as blocked rather than silently letting an unregistered
    // asset/account through. If this fires unexpectedly for a real
    // customer, it usually means loadaccount was never called for
    // this asset+account pair yet.
    if (!subscription) {
      return Response.json({
        block: true,
        state: 'not_found',
        expired_url: pausedUrl,
        usernoteurl: userNoteUrl,
        pay_url: payUrl
      });
    }

    const storedStatus = (subscription.status || '').toLowerCase();

    // Admin-written messages: subscription value wins, else the asset-wide default.
    const asset = await mosyQuickSel('assets', `WHERE record_id='${safeAssetId}' LIMIT 1`, 'r').catch(() => null);
    const str = (v) => (v === null || v === undefined ? '' : String(v).trim());
    const pick = (k) => str(subscription[k]) || str(asset && asset[k]) || null;
    const rd = parseInt(pick('reminder_days'), 10);
    const msgs = { pause_message: pick('pause_message'), banner_message: pick('banner_message'), banner_button: pick('banner_button'), reminder_days: rd > 0 ? rd : null, amount: subscription.amount ?? null, currency: subscription.currency || null };

    // ── Manually suspended/paused by an admin (any reason: arrears, onboarding fees…) ──
    if (storedStatus === 'suspended' || storedStatus === 'paused') {
      return Response.json({
        block: true,
        state: 'suspended',
        expired_url: pausedUrl,
        usernoteurl: userNoteUrl,
        pay_url: payUrl,
        ...msgs
      });
    }

    // ── Explicitly cancelled — always hard block regardless of dates ──
    if (storedStatus === 'cancelled') {
      return Response.json({
        block: true,
        state: 'cancelled',
        expired_url: pausedUrl,
        usernoteurl: userNoteUrl,
        pay_url: payUrl,
        ...msgs
      });
    }

    // ── Compute lapse directly from next_billing_date — do NOT trust
    //    the stored status field alone, since it's only updated as a
    //    side effect of loadaccount being called (see markAccountExpiredIfNeeded).
    //    This endpoint needs to be correct even if that never ran. ──
    const overdueDays = daysOverdue(subscription.next_billing_date);

    // Not overdue yet (or no next_billing_date to check) — active.
    // days_left (whole days until the billing date, 0 = due today) lets apps show an
    // "expiring soon" banner; null when there is no date to count down to.
    if (overdueDays === null || overdueDays <= 0) {
      return Response.json({
        block: false,
        state: 'active',
        pay_url: payUrl,
        next_billing_date: subscription.next_billing_date || null,
        days_left: overdueDays === null ? null : Math.max(0, Math.ceil(-overdueDays)),
        ...msgs
      });
    }

    // Overdue but within grace window.
    if (overdueDays <= GRACE_PERIOD_DAYS) {
      return Response.json({
        block: false,
        state: 'grace',
        pay_url: payUrl,
        next_billing_date: subscription.next_billing_date || null,
        days_left: 0,
        ...msgs
      });
    }

    // Past grace — hard block.
    return Response.json({
      block: true,
      state: 'expired',
      expired_url: pausedUrl,
      usernoteurl: userNoteUrl,
      pay_url: payUrl,
      ...msgs
    });
  } catch (err) {
    console.error('status GET failed:', err);
    return Response.json(
      { status: 'error', message: err?.message || 'Request failed' },
      { status: 500 }
    );
  }
}