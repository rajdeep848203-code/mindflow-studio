# Security Specification — MindFlow Studio Firestore Rules

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}` and `/users/{userId}/projects/{projectId}` can only be read, created, updated, or deleted when `request.auth != null && request.auth.uid == userId`.
2. **No Cross-User Listing or PII Leakage**: `list` on `/users/{userId}` is denied; `list` on `/users/{userId}/projects` enforces `resource.data.ownerId == request.auth.uid` on the rule side rather than trusting client query filters.
3. **Immutable Identity & Creation Audit Fields**: On update, `uid`, `id`, `ownerId`, `shareId`, `projectId`, and `createdAt` cannot change.
4. **Strict Timestamp Integrity**: `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
5. **Path & Payload Bounds**: Every document ID (`userId`, `projectId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters. Share capability IDs (`shareId`) must be 16–128 characters matching `^[a-zA-Z0-9_\-]+$`. All strings and arrays have explicit type and bounded `.size()` limits.
6. **Zero Ghost Fields**: Both `create` (`hasAll` + `hasOnly`) and `update` (`affectedKeys().hasOnly`) reject unexpected shadow fields.
7. **Capability-Based Read-Only Sharing Without PII**: `/sharedProjects/{shareId}` contains zero user emails or profile PII. Public `get` is permitted only for a specific valid capability token when `resource.data.isEnabled == true`. Unauthenticated or non-owner `list`, `create`, `update`, and `delete` on `/sharedProjects` are denied. Creating a shared document requires `exists()` verification that the caller owns the referenced parent project.
8. **Owner-Only User Templates**: Every custom template stored under `/users/{userId}/templates/{templateId}` is strictly scoped to `request.auth.uid == userId`, validates bounded `nodes`/`edges` arrays, enforces `ownerId == request.auth.uid`, and rejects ghost fields or cross-user reads/writes.

## 2. Adversarial ("Dirty Dozen") Payloads
1. Unauthenticated read on `/users/userA/projects/proj1` -> **PERMISSION_DENIED**
2. Authenticated `userB` attempting `get` on `/users/userA/projects/proj1` -> **PERMISSION_DENIED**
3. Authenticated `userB` attempting `list` on `/users/userA/projects` -> **PERMISSION_DENIED**
4. Authenticated `userA` attempting `list` on `/users` -> **PERMISSION_DENIED**
5. `userA` creating a project with `ownerId: "userB"` (identity spoofing) -> **PERMISSION_DENIED**
6. `userA` creating a project with mismatched `id` vs `{projectId}` path -> **PERMISSION_DENIED**
7. `userA` creating a project with an oversized or invalid `{projectId}` (e.g., 500 chars or `.` characters) -> **PERMISSION_DENIED**
8. `userA` creating a project or shared project with a ghost field `isAdmin: true` or `ownerEmail: "x@y.com"` -> **PERMISSION_DENIED**
9. `userA` creating a project with forged `createdAt` timestamp not equal to `request.time` -> **PERMISSION_DENIED**
10. Unauthenticated or `userB` attempting `list` on `/sharedProjects` -> **PERMISSION_DENIED**
11. Unauthenticated or `userB` attempting `get` on a disabled `/sharedProjects/{shareId}` (`isEnabled: false`) -> **PERMISSION_DENIED**
12. `userB` attempting to update or disable `userA`'s `/sharedProjects/{shareId}`, or `userA` creating a share referencing a nonexistent/non-owned `projectId` -> **PERMISSION_DENIED**
13. Authenticated `userB` attempting to read, list, create, or delete `/users/userA/templates/{templateId}` -> **PERMISSION_DENIED**
