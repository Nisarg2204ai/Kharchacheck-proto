# KharchaCheck Security Specification

## Data Invariants
1. Every document under `/users/{uid}/...` belongs strictly to `uid`, and `request.auth.token.email_verified == true`.
2. All monetary amounts (`amountPaise`, `overallBudgetPaise`) are strictly positive integers `<= 99999999999` (never negative, zero, float, or string).
3. `type === 'income'` requires `category === 'Income'`; `type === 'expense'` requires one of `Food | Travel | Rent | Shopping | Bills | Other`.
4. All dates (`date`, `nextRenewalDate`, `dateOverride`) match `^\d{4}-\d{2}-\d{2}$`; budget keys match `^\d{4}-\d{2}$`.
5. `createdAt` and `ownerId` are immutable on update; `updatedAt` must equal `request.time`.
6. Shadow fields are blocked via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.
7. Informational profile amounts (`monthlyIncomeEstimatePaise`, `savingsGoalPaise`) are nullable non-negative integers `<= 99999999999`; optional emails match `^[^\s@]+@[^\s@]+\.[^\s@]+$` (max 120 chars).
8. `reminderDaysBefore` is bounded to integer `0..30`; `savedItems` title is `1..100` chars, details `<= 500` chars, optional date `YYYY-MM-DD`.

## Red Team Payload Matrix ("Dirty Dozen")
1. Unauthenticated read on `/users/{uid}/transactions` → DENIED (no auth)
2. Cross-user read (`uidA` reading `/users/{uidB}/transactions`) → DENIED (`isVerifiedOwner`)
3. Unverified email user writing transaction → DENIED (`email_verified == true`)
4. Negative `amountPaise: -500` → DENIED (`isPositivePaise`)
5. Zero `amountPaise: 0` → DENIED (`isPositivePaise`)
6. Income transaction with category `"Food"` → DENIED (type-category coupling)
7. Expense transaction with category `"Income"` → DENIED (type-category coupling)
8. Shadow field `isAdmin: true` injected on create → DENIED (`hasOnly`)
9. Overlong note (`300` chars) → DENIED (`note.size() <= 280`)
10. Spoofed `ownerId` on create/update → DENIED (`ownerId == uid` & immutability)
11. Invalid ID with path-poisoning characters (`../bad` or >128 chars) → DENIED (`isValidId`)
12. Client-forged `createdAt` timestamp on create or update → DENIED (`request.time` & immutability)
13. Cross-user read/write on `/users/{uidB}/profile/details` or `/users/{uidB}/savedItems/{itemId}` → DENIED (`isVerifiedOwner`)
14. Out-of-range `reminderDaysBefore: 99` or negative `monthlyIncomeEstimatePaise: -1` → DENIED (bounds check)
