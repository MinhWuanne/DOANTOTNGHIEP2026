# Referral 2.0 — Acceptance Test Plan

## Scope

Referral 2.0 upgrades the MEMBER referral experience while preserving the existing referral attribution rules.

- Each MEMBER keeps the existing unique `MemberProfile.referralCode`.
- Registration links continue to use `/register?affiliateCode=<code>`.
- Existing registration logic remains responsible for validating the code and creating the immutable referral relationship.
- The member dashboard reads only relationships where the authenticated account is the source and `sourceType = MEMBER`.
- No database migration is required.
- No referral bonus, commission, or wallet credit is created; the current project has no approved reward policy for this feature.

## New API

### `GET /referrals/me/dashboard`

Authentication: MEMBER bearer token.

Returns:
- `summary.totalMembers`: number of directly referred MEMBER accounts.
- `summary.activeMembers`: referred accounts currently ACTIVE.
- `summary.totalOrders`: all orders placed by directly referred members.
- `summary.paidOrders`: orders with payment status PAID, excluding CANCELLED and RETURNED orders.
- `summary.paidRevenue`: sum of eligible paid order totals.
- `members[]`: referred member display name, account status, registration/referral dates, order count, eligible paid order count, paid revenue and latest order date.

Authorization:
- The account ID is derived from the verified bearer token, never from a request parameter.
- Non-MEMBER accounts receive HTTP 403.
- A member cannot request another member's referral dashboard by changing an account ID.

## Frontend

Member portal → **Mã giới thiệu**:
- Display the member's existing referral code.
- Copy the code and registration link.
- Show live aggregate member, order and paid revenue statistics.
- Show the directly referred member list and each member's order performance.
- Show loading, error and empty states.

## Acceptance scenarios

1. Sign in as Member A and open **Tài khoản của tôi → Mã giới thiệu**. Confirm code and registration link match Member A's profile.
2. Copy the link, open it in a private browser, and register Member B. Confirm the registration form receives the invite code.
3. Sign in as Member A again. Confirm Member B appears exactly once in the referral list and the member count increases.
4. Create orders as Member B. Confirm total order count updates.
5. Complete payment for an eligible order. Confirm paid order count and paid revenue update.
6. Cancel or return an order. Confirm it is excluded from eligible paid orders and paid revenue.
7. Sign in as Member C, who did not refer Member B. Confirm Member B is not visible in Member C's dashboard.
8. Call the dashboard endpoint using a Franchise token. Confirm HTTP 403.
9. Register without an invite code. Confirm registration still succeeds and the account is not attributed to a member.
10. Try an invalid invite code and a self-referral code. Confirm the existing registration safeguards remain effective.

## Build and local verification

From repository root:

```powershell
git pull --ff-only origin release/v1.3.0
npm run build
cd frontend
npm run build
cd ..
```

Then run the acceptance scenarios against the local environment.
