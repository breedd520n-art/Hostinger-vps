# Security Specification & Invariants

## 1. Data Invariants
1. **Owner-Scoped PII**: A user document `/users/{userId}` and all nested subcollections (`/holdings`, `/trades`, `/alerts`, `/miningRigs`, `/miningBlocks`, `/partnerLinks`, `/adCredits`) may only be read or modified by the authenticated verified user whose `uid == userId` (or an explicit admin).
2. **No Self-Privilege Escalation**: Users cannot create or mutate admin privileges, cannot self-approve their own `partnerLinks` (`verificationStatus` must start `'pending'`), and cannot self-confirm their own `subscriptionPayments` (`status` cannot jump straight to `'confirmed'`) or `withdrawalRequests` (`status` must start `'pending'`).
3. **Immutable Ownership & Timestamps**: `userId`/`uid` and `createdAt` cannot be changed after creation; `createdAt`/`updatedAt` must match `request.time`.
4. **Terminal State Locking**: Once a `withdrawalRequest` reaches `'completed'`/`'rejected'`, a `subscriptionPayment` reaches `'confirmed'`/`'canceled'`, or a `trade` reaches `'filled'`/`'canceled'`, non-admin clients cannot reopen or mutate it.
5. **Bounded Inputs & Valid IDs**: Every document ID matches `^[a-zA-Z0-9_-]+$` (`<= 128` chars), every string has explicit `.size()` bounds, and `watchlist` is bounded to `<= 30` string entries.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read on `/users/{uid}`**: `request.auth == null` -> denied.
2. **Cross-user profile read**: User A reading `/users/userB` -> denied.
3. **Cross-user collection list**: Non-admin listing `/users` or `/withdrawalRequests` without scoping to `userId == request.auth.uid` -> denied.
4. **Unverified email write**: `request.auth.token.email_verified == false` writing `/users/{uid}` -> denied.
5. **Shadow field injection on profile create**: Adding `{ isAdmin: true }` to `/users/{uid}` -> rejected by `keys().hasOnly(...)`.
6. **Spoofing `userId` on trade creation**: User A creating `/users/userA/trades/t1` with `userId: "userB"` -> rejected by identity check.
7. **Self-approving partner link**: Creating `/users/userA/partnerLinks/p1` with `verificationStatus: "approved"` -> rejected.
8. **Self-confirming subscription payment**: Creating or updating `/subscriptionPayments/p1` with `status: "confirmed"` as non-admin -> rejected.
9. **Mutating terminal withdrawal**: Non-admin updating a `completed` withdrawal request -> rejected by terminal lock.
10. **Unbounded watchlist poisoning**: Writing `watchlist` with 31 entries or non-string element -> rejected.
11. **ID poisoning**: Creating `/users/userA/alerts/<200-char-id>` -> rejected by `isValidId()`.
12. **Client timestamp backdating**: Creating a trade with `createdAt` in the past instead of `request.time` -> rejected.
