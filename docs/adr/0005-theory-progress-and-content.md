# ADR-0005 — Theory: quick test, progress and the question bank

Status: proposed, 2026-12-13. The owner approved building it; the assumptions below still need a yes.

## Context

M5 needs a timed quick test, ticket practice, Mistakes and Saved lists and road-sign progress (STU-12–14, 40, 41),
following the app screens. The real question bank does not exist yet.

## Decision

- **Question bank behind a port** (`ContentCatalog`): versioned, read-only, held in memory. Today a placeholder adapter
  whose texts say they are samples; it is served only on the emulator or with `LEARNING_SAMPLE_CONTENT=true`.
- **A test keeps a copy of its 30 questions**, so publishing new content cannot change a running test.
- **One progress document per student** (tickets per licence category, signs apart): the screens read one document.
  Its maps are excluded from indexing.
- **The server decides**: correct answers are revealed only after answering; the deadline is the server's clock.
  Expiry is applied when the test is next touched, so no timer job is needed.
- **One open test per student**; starting another abandons it.
- **Ever-increasing timestamps are not indexed** unless a query needs them (`firestore.indexes.json`): such an index
  caps writes to a collection at about 500 per second.

Not chosen: a document per answered ticket (many reads for one screen), tickets in Firestore (a read per question for
data that rarely changes), a Cloud Task per test deadline.

## Assumptions to confirm

- A test whose time runs out is **failed**.
- Quick-test answers count towards ticket progress and the Mistakes list.
- A test ends at the sixth mistake (open question #8; `stopWhenOverLimit` in the definition).
- Theory is open to every student with a verified phone number (open question #9; one policy rule). Guests are not
  served (#1).
- The last 10 finished tests are listed.
- Sign quiz: the app builds the round; the server only compares the two codes and stores the result.

## Not built

Topic filter for the quick test (not on the screens), other licence categories, course video progress, sign codes as
part of the content bank (today a list copied from the app's data). Old test attempts are kept for ever: how long to
keep them is **open**.

## When to revisit

A progress document nears 1 MiB, or content is edited from the admin panel (M8).
