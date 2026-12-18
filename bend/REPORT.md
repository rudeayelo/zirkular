# INC-8 Bend spike report

## Proven (`bend PROOF.bend` -> `ALL PROOFS CHECK`)

- **Law 1 - append-only.** `append_prefix` (via `append_ev_prefix`) proves
  `take_n(append(log, ...), len(log)) == log`, so the old log is a prefix.
  `append_seq_greater` proves that for a `Strict(log)`, every old event has
  `seq < 1 + last_seq(log)`, the `seq` used by `append`.
- **Law 3 - move.** `move_len` proves length preservation whenever `id` is in
  the order. `move_erase` proves `remove_first(move(order,id,after),id) ==
  remove_first(order,id)` whenever the removed prefix contains no further copy
  of `id` (`NoId`); `move_perm` combines length plus erase equality (same
  members for the usual unique-id order). Placement is proved by `move_first`
  (`after = None` puts `id` first) and `move_after_some` (`after = Some a`
  yields `a` immediately followed by `id` whenever `a` survives removal).
- **Law 2 - feed cursor (one page).** `feed_page_prefix` proves the finite page
  is `take_n` of the unbounded page's events. `feed_next_finite` /
  `feed_next_all` (via `last_seq_or_nonempty` / `page_next_is_last`) prove
  `next` is the `seq` of the last element whenever the page is non-empty.
- **Law 2 - full multi-page feed cursor.** `read_all(log,x,after,limit,fuel)` is
  defined; `read_all_go` slices remaining feed events into pages of `limit`,
  advances the cursor with `after = next` (`last_seq_or(after, page)`), and
  stops on an empty page. `feed_cursor` proves that for every `Strict(log)` and
  every positive `limit` (`{Nat.is_lt(0, limit) == True}`),
  `read_all(log, x, 0, limit, len(log)) == page_events(feed(log, x, 0, None{}))`.
  The proof uses a recursive `FuelFor(events, fuel)` bound, `fuel_feed_events_len`
  (the feed of a log fits in `len(log)`), and `read_all_go_eq`
  (`FuelFor(events,fuel)` implies the page fold returns `events`, via
  `take_drop_concat`). The fuel bound is needed because the fold is by pages,
  not by list cons.
- **Feed split lemma.** `feed_page_split_nonempty` proves the suggested strict-log
  identity: when the finite page is non-empty,
  `feed_events(log,x,after) == concat(page_events, feed_events(log,x,next))`.
  It uses the earlier one-page prefix, `filter_after_compose`, and strictness
  preservation through the relevance and cursor filters.
- **Example.** `bend bend/model.bend` runs a small log, one-page feed, multi-page
  `read_all`, involvement, and a move.

## Not proven / scope limits

- **Model scope.** The model is tiny: involvement is only
  `Created`/`Assigned`/`Commented` events with the actor as `x`; there are no
  mentions, requests, status changes, transactions, or concurrent writes.
- **Move permutation without a uniqueness premise.** `move_erase` / `move_perm`
  assume `NoId(remove_first(order, id), id)` (a unique-id status order). A
  duplicate-id multiset theorem was not attempted.
- `read_all_go` consumes the ordered feed event stream with `take_n`/`drop_n`
  while updating `after = next`; `feed_page_split_nonempty` proves that under
  `Strict` the dropped remainder equals the real `feed_events` at that cursor.

## Timing

- `bend bend/PROOF.bend`: ~0.15 s wall (`ALL PROOFS CHECK`).
- `bend bend/model.bend`: ~0.12 s wall (example passes).
- `bend bend/PROOF.bend --verdict`: could not run here - Lean v4.34.0 is not
  installed (`Executable not found in $PATH: "lean"`). The normal checker
  accepted all proofs; no `@unsafe` or foreign code is used.

## Bend bugs / limits hit

- No `if`; `match` refuses computed scrutinees, so every branch on a computed
  `Nat.is_eq`/comparison needs a helper `def` taking the Bool as a parameter.
- Affine/copy annotations are fussy (`+List<T>`, `+` pattern bindings, `+`
  parameters; field access is rejected). Type-valued proof pairs (for `Strict`)
  had to be rewritten from `A & B` (`Type`, affine) to
  `+Sigma<&2, &2, A, _ => B>` (`Data`) so strictness proofs could be reused
  across recursive calls.
- Defs are checked in file order only (no forward refs or mutual recursion), so
  proofs need many small step helpers and recursive-first definitions.
- `%e : P` rewriting needs an explicit `_` placeholder for the right-hand side,
  often `Equal.sym`, and contradictory paths need `false_eq_true_elim` /
  `empty_elim`; proof scripts are verbose and sensitive to reduction order.
- Minor friction: `Kind` and `Event` collide with Base names; IO `do`-block lets
  need type annotations; bare operators need type annotations; `--verdict`
  requires a separate Lean toolchain.

## Opinion

Keep these proofs as a small executable reference for the pure log/feed/order
core, but not as a replacement or gate for the Rust property tests. They now
cover the whole page-by-page feed law and caught real details (prefix vs
drop, cursor equality, fuel), yet the model is far from SQLite, transactions,
HTTP/SSE and the web reducer, and proof maintenance in Bend is expensive.
If the toolchain matures (especially `--verdict` in CI), a checked core model
alongside the proptests could be worthwhile; today I would spend the main
verification budget on the Rust laws.
