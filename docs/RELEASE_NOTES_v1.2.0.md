# IconDenim v1.2.0 — Release Notes

**Release line:** 1.2  
**Version:** 1.2.0  
**Source branch:** `nichan_premium_icondenim`

## Summary

Version 1.2 consolidates the premium storefront, member experience, and administrative workspace updates completed and accepted during the current release cycle.

## Highlights

### Storefront and member experience
- Refined the storefront presentation with a restrained premium retail visual system.
- Improved product detail interactions, including separate color and size selection, image gallery behavior, zoom, and size guidance.
- Refined member navigation, dashboard, account, order, wallet, referral, and return-related screens.
- Improved responsive behavior across key member-facing pages.

### Administration
- Applied a consistent premium visual system across product and category management, inventory, order processing, customer support, member and franchise operations, payments, commissions, wallets, withdrawals, and returns/refunds.
- Improved table, filter, KPI, drawer, modal, and responsive layouts on the reviewed admin screens.
- Kept existing business workflows intact where the release work was presentation-only.

### Commission eligibility
Commission hold periods at successful delivery are:
- COD: 120 hours.
- Bank transfer: 72 hours.
- Member wallet: 72 hours.

Wallet orders now receive a `commissionEligibleAt` timestamp 72 hours after delivery, matching bank transfer. Existing commission calculation and admin approval/payout flow are retained.

**Important:** Previously delivered wallet orders that do not have `commissionEligibleAt` are not backfilled by this change. Review and backfill those historical orders separately, with duplicate prevention.

## Validation status

- The updated screens have been reviewed and accepted by the project owner.
- A fresh backend and frontend build has not been run as part of this GitHub packaging operation.
- The latest reported Vercel status was blocked by a deployment build-rate limit; it is not evidence of a source compilation failure.
- Run the commands below locally before deploying the release:

```powershell
# From repository root
npm run build

# Frontend
cd frontend
npm run build
```

## Release scope and limitations

- This release packaging updates version metadata and documentation; it does not alter database schema.
- No production deployment is claimed by this release note.
- This release is recorded from `nichan_premium_icondenim`; merge to `main` should be a deliberate release action after final build verification.
