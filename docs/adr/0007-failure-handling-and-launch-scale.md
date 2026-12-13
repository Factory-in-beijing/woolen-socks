# ADR-0007 — Failure handling, and sizing for launch

Status: proposed, 2026-12-13.

## Decision

- **A busy or unreachable database is a retryable 503**, not a bug: gRPC deadline, exhausted, aborted and unavailable.
- **Answers over 1 KB are gzipped in the service** (a small hook on Node's zlib, no library). If a load balancer is
  added later, compression can move there.
- **A token we could not check is a 503**, so an outage of Google's keys signs nobody out. A bad token stays a 401.
- **The answer survives a failed idempotency write.** The record is logged as not written and lapses by its lease.
- **No job stays unfinished in silence.** One out of attempts is not restarted; one the queue stopped delivering is
  failed after an hour; both alert. A job that still cannot be queued alerts too.
- **The app treats a plain-text 429 or 5xx** (Cloud Run's own answers) as worth retrying.
- **Alerts** on failed or stuck jobs, 5xx answers and slow responses. Thresholds are Terraform variables.

## Sizing: 100,000 active users, 5,000–10,000 at once

The owner's figures (2026-12-13), matching the peak in the v6 architecture document: roughly 1,000–2,000 requests a
second if each active student sends one every 5–10 seconds. **Nothing here is proven until a load test runs against
staging.** To check there:

- Cloud Run instances needed (ceiling 40), and concurrency per instance.
- The progress document, rewritten in full on every answer (about 180 KB with 1,800 tickets): acceptable on paper at
  this size; measure its CPU and cost.
- Firestore ramp-up: traffic to a new collection has to grow gradually.
- Cost per active student.
