import Base
import ./model.bend as M

# Helper lemma: appending an event keeps the old log as its prefix.
law append_ev_prefix:
  for +log: +List<M.LogEvent>
  for ev: M.LogEvent
  {
    M.take_n(M.append_ev(log, ev), M.len(log)) == log
      : +List<M.LogEvent>
  }

# 1. Append-only: old log is a prefix of the new log.
law append_prefix:
  for +log: +List<M.LogEvent>
  for actor: Nat
  for issue: Nat
  for kind: M.EventKind
  {
    M.take_n(M.append(log, actor, issue, kind), M.len(log)) == log
      : +List<M.LogEvent>
  }

# ---- lemmas used by the append-seq proof ----

law nat_lt_succ_self:
  for a: Nat
  {Nat.is_lt(a, 1n+a) == True{} : Bool}

law bool_or_true_r:
  for x: Bool
  {Bool.or(x, True{}) == True{} : Bool}

law nat_lt_trans_imp:
  for a: Nat
  for b: Nat
  for c: Nat
  {
    Bool.or(
      Bool.not(Nat.is_lt(a, b)),
      Bool.or(Bool.not(Nat.is_lt(b, c)), Nat.is_lt(a, c))
    ) == True{} : Bool
  }

law implies_true:
  for p: Bool
  for q: Bool
  for pq: {Bool.or(Bool.not(p), q) == True{} : Bool}
  for ptrue: {p == True{} : Bool}
  {q == True{} : Bool}

law nat_lt_trans:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  for ab: {Nat.is_lt(a, b) == True{} : Bool}
  for bc: {Nat.is_lt(b, c) == True{} : Bool}
  {Nat.is_lt(a, c) == True{} : Bool}

# 1 (continued). Append-only: the new event's seq is greater than every old seq.
law append_seq_greater:
  for +log: +List<M.LogEvent>
  for ok: M.Strict(log)
  M.AllLt(log, 1n+M.last_seq(log))

# ---- move lemmas ----

law nat_eq_refl:
  for a: Nat
  {Nat.is_eq(a, a) == True{} : Bool}

law remove_len:
  for +order: +List<Nat>
  for +id: Nat
  {
    Bool.or(
      Bool.not(M.mem(order, id)),
      Nat.is_eq(M.len_nat(order), 1n+M.len_nat(M.remove_first(order, id)))
    ) == True{} : Bool
  }

law insert_id_len:
  for +events: +List<Nat>
  for +id: Nat
  for +after: Nat
  {
    Nat.is_eq(
      M.len_nat(M.insert_after_id(events, id, after)),
      1n+M.len_nat(events)
    ) == True{} : Bool
  }

law insert_len:
  for +events: +List<Nat>
  for +id: Nat
  for after: Maybe<Nat>
  {
    Nat.is_eq(
      M.len_nat(M.insert_after(events, id, after)),
      1n+M.len_nat(events)
    ) == True{} : Bool
  }

law nat_eq_sym_imp:
  for a: Nat
  for b: Nat
  {
    Bool.or(Bool.not(Nat.is_eq(a, b)), Nat.is_eq(b, a)) == True{} : Bool
  }

law nat_eq_trans_imp:
  for a: Nat
  for b: Nat
  for c: Nat
  {
    Bool.or(
      Bool.not(Nat.is_eq(a, b)),
      Bool.or(Bool.not(Nat.is_eq(b, c)), Nat.is_eq(a, c))
    ) == True{} : Bool
  }

law nat_eq_sym:
  for +a: Nat
  for +b: Nat
  for ab: {Nat.is_eq(a, b) == True{} : Bool}
  {Nat.is_eq(b, a) == True{} : Bool}

law nat_eq_trans:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  for ab: {Nat.is_eq(a, b) == True{} : Bool}
  for bc: {Nat.is_eq(b, c) == True{} : Bool}
  {Nat.is_eq(a, c) == True{} : Bool}

law move_len:
  for +order: +List<Nat>
  for +id: Nat
  for after: Maybe<Nat>
  {
    Bool.or(
      Bool.not(M.mem(order, id)),
      Nat.is_eq(M.len_nat(M.move(order, id, after)), M.len_nat(order))
    ) == True{} : Bool
  }

law insert_after_id_no_id_erase:
  for +events: +List<Nat>
  for +id: Nat
  for +after: Nat
  for nid: M.NoId(events, id)
  {
    M.remove_first(M.insert_after_id(events, id, after), id) == events
      : +List<Nat>
  }

law insert_no_id_erase:
  for +events: +List<Nat>
  for +id: Nat
  for after: Maybe<Nat>
  for nid: M.NoId(events, id)
  {
    M.remove_first(M.insert_after(events, id, after), id) == events
      : +List<Nat>
  }

law move_erase:
  for +order: +List<Nat>
  for +id: Nat
  for after: Maybe<Nat>
  for unique: M.NoId(M.remove_first(order, id), id)
  {
    M.remove_first(M.move(order, id, after), id) == M.remove_first(order, id)
      : +List<Nat>
  }

law insert_followed:
  for +events: +List<Nat>
  for +id: Nat
  for +a: Nat
  {
    Bool.or(
      Bool.not(M.mem(events, a)),
      M.followed_by(M.insert_after_id(events, id, a), a, id)
    ) == True{} : Bool
  }

law move_first:
  for +order: +List<Nat>
  for +id: Nat
  {
    M.head_is(M.move(order, id, None{}), id) == True{} : Bool
  }

law move_after_some:
  for +order: +List<Nat>
  for +id: Nat
  for +a: Nat
  {
    Bool.or(
      Bool.not(M.mem(M.remove_first(order, id), a)),
      M.followed_by(M.move(order, id, Some{a}), a, id)
    ) == True{} : Bool
  }

# ---- feed cursor laws ----

law feed_page_prefix:
  for +log: +List<M.LogEvent>
  for +x: Nat
  for +after: Nat
  for limit: Nat
  {
    M.page_events(M.feed(log, x, after, Some{limit})) ==
    M.take_n(M.page_events(M.feed(log, x, after, None{})), limit)
      : +List<M.LogEvent>
  }

law last_seq_or_nonempty:
  for +events: +List<M.LogEvent>
  for +a: Nat
  for +b: Nat
  {
    Bool.or(
      Bool.not(M.nonempty(events)),
      Nat.is_eq(M.last_seq_or(a, events), M.last_seq_or(b, events))
    ) == True{} : Bool
  }

law page_next_is_last:
  for +events: +List<M.LogEvent>
  for +after: Nat
  {
    Bool.or(
      Bool.not(M.nonempty(events)),
      Nat.is_eq(M.last_seq_or(after, events), M.last_seq(events))
    ) == True{} : Bool
  }

law feed_next_finite:
  for +log: +List<M.LogEvent>
  for +x: Nat
  for +after: Nat
  for limit: Nat
  {
    Bool.or(
      Bool.not(M.nonempty(M.page_events(M.feed(log, x, after, Some{limit})))),
      Nat.is_eq(
        M.page_next(M.feed(log, x, after, Some{limit})),
        M.last_seq(M.page_events(M.feed(log, x, after, Some{limit})))
      )
    ) == True{} : Bool
  }

law feed_next_all:
  for +log: +List<M.LogEvent>
  for +x: Nat
  for +after: Nat
  {
    Bool.or(
      Bool.not(M.nonempty(M.page_events(M.feed(log, x, after, None{})))),
      Nat.is_eq(
        M.page_next(M.feed(log, x, after, None{})),
        M.last_seq(M.page_events(M.feed(log, x, after, None{})))
      )
    ) == True{} : Bool
  }

# Combined form of law 3's permutation part: same length and same members
# (the latter witnessed by removing one id from each side, assuming the order
# did not already contain a second id).
law move_perm:
  for +order: +List<Nat>
  for +id: Nat
  for after: Maybe<Nat>
  for present: {M.mem(order, id) == True{} : Bool}
  for unique: M.NoId(M.remove_first(order, id), id)
  {Nat.is_eq(M.len_nat(M.move(order, id, after)), M.len_nat(order))
    == True{} : Bool} &
  {M.remove_first(M.move(order, id, after), id)
    == M.remove_first(order, id) : +List<Nat>}

law feed_cursor:
  for +log: +List<M.LogEvent>
  for +x: Nat
  for limit: Nat
  for positive: {Nat.is_lt(0n, limit) == True{} : Bool}
  for st: M.Strict(log)
  {
    M.read_all(log, x, 0n, limit, M.len(log)) ==
    M.page_events(M.feed(log, x, 0n, None{}))
      : +List<M.LogEvent>
  }
