# Security Specification — iSecrets Firestore Rules

## 1. Data Invariants
1. **Strict Owner Isolation**: A user can only read, list, create, update, or delete documents under `/users/{userId}/...` when `request.auth != null`, `request.auth.uid == userId`, and `request.auth.token.email_verified == true`.
2. **Zero-Knowledge Encryption Storage**: Every secret document under `/users/{userId}/secrets/{secretId}` stores only base64-encoded AES-256-GCM `ciphertext` and `iv`, `keyVersion`, `ownerId`, `createdAt`, and `updatedAt`. No plaintext secret title, category, or value is ever allowed.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` can never change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **No Shadow Fields**: Both `VaultMeta` and `EncryptedSecret` strictly enforce `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.
5. **Path Variable & Size Hardening**: Every single-document operation validates `isValidId(userId)`, `isValidId(vaultDocId)`, and `isValidId(secretId)`. Every string field enforces strict `.size()` and regex bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-user read**: Authenticated user `alice` attempts `get /users/bob/secrets/sec1` -> DENIED.
2. **Cross-user list**: Authenticated user `alice` attempts `list /users/bob/secrets` -> DENIED.
3. **Unverified email write**: User with `email_verified: false` creates `/users/{uid}/secrets/sec1` -> DENIED.
4. **Identity spoofing**: User `alice` creates `/users/alice/secrets/sec1` with `ownerId: "bob"` -> DENIED.
5. **Shadow field injection on create**: User adds `isAdmin: true` or `plaintext: "leaked"` -> DENIED.
6. **Shadow field injection on update**: User updates `ciphertext` and injects `extra: "x"` -> DENIED.
7. **Immutable field mutation**: User attempts to alter `createdAt` or `ownerId` on update -> DENIED.
8. **Client timestamp forgery**: User passes arbitrary past timestamp for `createdAt` or `updatedAt` instead of `request.time` -> DENIED.
9. **Oversized ciphertext (Denial of Wallet)**: User writes a 1MB `ciphertext` string (> 32768 chars) -> DENIED.
10. **Invalid ID poisoning**: User writes to `/users/{uid}/secrets/invalid id with spaces!` or 200-char ID -> DENIED.
11. **Invalid vaultDocId**: User attempts to create `/users/{uid}/vault/other` instead of `meta` -> DENIED.
12. **Type poisoning on update**: User attempts to set `keyVersion: "one"` or `kdfIterations: 100` -> DENIED.
