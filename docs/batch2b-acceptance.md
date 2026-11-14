# Batch 2B accepted foundation and authorized continuation

## Consolidated Batch 2B conditional acceptance — November 14, 2026

The owner conditionally accepts Batch 2B for development continuation. This does
not authorize production launch, deployment, redesign, or acceptance of a future batch.
Protected remote checkpoints: foundation df17b1692f18b2f542b7e31f57c6b74a07ff4b08;
interface 07abb4fbf31c115845e0c7d18601e1efebfaa829;
visual evidence 176080477ab8248084662dccd6b1bd9b68ec780f.
Existing evidence: 33/33 functional tests, 590/590 final expectations, 47/47
visual expectations, production build and disposable database restart passed.
Interactive desktop/physical-mobile owner testing remains pending; screenshots
are not interactive acceptance. ECONNRESET remains unresolved. Original database
ownership and ACL recovery remain unverified. Existing lint warnings and moderate
development dependency findings remain tracked. Experimental a391640 stays disabled
and unmerged. Retained databases and backups remain protected.

The CI gate now allows reduced verification only for verified modifications to
the existing tests/dispatch/visual-preview.spec.ts file. Workflow/gate changes,
docs, mixed changes, application, migrations, dependencies, renames, deletions,
mode changes, forced/new branches, missing history, failed gate tests, failed
validation and ambiguous comparisons require full regressions. Every commit in
the push is inspected, including subsequently reverted changes. Commit messages
have no effect. The independent visual workflow must also succeed for visual-only
evidence; a skipped regression job alone is not acceptance evidence.

The historical foundation/continuation record below is retained for provenance;
its then-pending continuation status is superseded by this conditional acceptance.

The owner accepted and locked Batch 2B-1 on November 14, 2026.

- Local checkpoint: 6de1aec599697ff7a362e52cc55413db20413901
- Remote checkpoint: df17b1692f18b2f542b7e31f57c6b74a07ff4b08
- Matching tree: c2ac739eda0cc0ccde6fc6d13e63b922b4d7c23f
- Successful CI: https://github.com/jegglmac/tms/actions/runs/43582295714
- Final integrated suite: 31 passed (17 assignments, 14 existing regressions).

These historical commits are protected. Acceptance does not rewrite the historical
pending-verification notes in earlier commits.

The owner authorized the consolidated assignment interface and verification
preparation (Batch 2B-2/2B-3). Implementation and acceptance of that continuation
are NOT established by this record.

Required continuation: eligible selections, current reservations, atomic assignment
changes through tms_set_load_assignment, history, responsive forms, safe conflict
and uncertain-write handling, actual desktop/mobile database tests, clearer polling
expectation reporting, and a bounded manual checklist. No direct table writes or
automatic write retries are permitted.

Verification integration concern: the existing CI runs browser regressions before
the assignment migration. An interface that reads assignment tables must not be
tested against that earlier schema. Preserve migration fingerprint checks while
running the new interface tests only after all accepted migrations are applied;
do not hide missing-table errors as empty assignments in application code.

Carry forward: unresolved ECONNRESET, original ownership/ACL recovery unverified,
265 existing lint warnings, 8 moderate development-dependency findings. Keep
a391640 excluded and disabled. Retained Windows databases and backups are protected.
No merge, deployment, existing PR modification, or next dispatch-operations batch
is authorized. Reverify branch-specific deployment suppression before publication.
