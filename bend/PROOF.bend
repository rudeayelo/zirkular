import Base
import ./model.bend as M
import ./LAWS.bend as Laws

def Laws.append_ev_prefix(log, ev):
  match log:
    case Nil{}:
      {==}
    case h <> t:
      %Laws.append_ev_prefix(t, ev) : {
        h <> M.take_n(M.append_ev(t, ev), M.len(t)) == h <> _
          : +List<M.LogEvent>
      }
      {==}

def Laws.append_prefix(log, actor, issue, kind):
  %Laws.append_ev_prefix(log, M.Ev{1n+M.last_seq(log), actor, issue, kind}) : {
    M.take_n(M.append_ev(log, M.Ev{1n+M.last_seq(log), actor, issue, kind}), M.len(log)) == _
      : +List<M.LogEvent>
  }
  {==}

def Laws.nat_lt_succ_self(a):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %Laws.nat_lt_succ_self(p) : {Nat.is_lt(p, 1n+p) == _ : Bool}
      {==}

def Laws.bool_or_true_r(x):
  match x:
    case False{}:
      {==}
    case True{}:
      {==}

def Laws.nat_lt_trans_imp(a, b, c):
  match a b c:
    case 0n 0n 0n:
      {==}
    case 0n 0n 1n+cp:
      {==}
    case 0n 1n+bp 0n:
      {==}
    case 0n 1n+bp 1n+cp:
      %Laws.bool_or_true_r(Bool.not(Cmp.is_lt(Nat.cmp(bp, cp)))) : {
        Bool.or(Bool.not(Cmp.is_lt(Nat.cmp(bp, cp))), True{}) == _ : Bool
      }
      {==}
    case 1n+ap 0n 0n:
      {==}
    case 1n+ap 0n 1n+cp:
      {==}
    case 1n+ap 1n+bp 0n:
      %Laws.bool_or_true_r(Bool.not(Cmp.is_lt(Nat.cmp(ap, bp)))) : {
        Bool.or(Bool.not(Cmp.is_lt(Nat.cmp(ap, bp))), True{}) == _ : Bool
      }
      {==}
    case 1n+ap 1n+bp 1n+cp:
      Laws.nat_lt_trans_imp(ap, bp, cp)

def Laws.implies_true(p, q, pq, ptrue):
  match p q:
    case False{} False{}:
      ptrue
    case False{} True{}:
      {==}
    case True{} False{}:
      pq
    case True{} True{}:
      {==}

def Laws.nat_lt_trans(a, b, c, ab, bc):
  Laws.implies_true(
    Nat.is_lt(b, c),
    Nat.is_lt(a, c),
    Laws.implies_true(
      Nat.is_lt(a, b),
      Bool.or(Bool.not(Nat.is_lt(b, c)), Nat.is_lt(a, c)),
      Laws.nat_lt_trans_imp(a, b, c),
      ab
    ),
    bc
  )

def seq_cons_step(
  s: Nat, n: Nat, bound: Nat, rest: +List<M.LogEvent>,
  hlt: {Nat.is_lt(s, n) == True{} : Bool},
  tail_proof: {Nat.is_lt(n, bound) == True{} : Bool} & M.AllLt(rest, bound)
) -> {Nat.is_lt(s, bound) == True{} : Bool} &
     {Nat.is_lt(n, bound) == True{} : Bool} & M.AllLt(rest, bound):
  (+nlt, rest_all) = tail_proof
  (Laws.nat_lt_trans(s, n, bound, hlt, nlt), (nlt, rest_all))

def Laws.append_seq_greater(log, ok):
  match log:
    case Nil{}:
      Unit{}
    case M.Ev{s, _, _, _} <> Nil{}:
      (Laws.nat_lt_succ_self(s), Unit{})
    case M.Ev{s, a1, i1, k1} <> M.Ev{n, a2, i2, k2} <> rest:
      (hlt, ok_tail) = ok
      seq_cons_step(
        s, n,
        1n+M.last_seq(M.Ev{n, a2, i2, k2} <> rest),
        rest,
        hlt,
        Laws.append_seq_greater(M.Ev{n, a2, i2, k2} <> rest, ok_tail)
      )

def Laws.nat_eq_refl(a):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %Laws.nat_eq_refl(p) : {Nat.is_eq(p, p) == _ : Bool}
      {==}

def remove_len_if(
  h: Nat, t: +List<Nat>, +id: Nat, same: Bool,
  rest_proof: {
    Bool.or(
      Bool.not(M.mem(t, id)),
      Nat.is_eq(M.len_nat(t), 1n+M.len_nat(M.remove_first(t, id)))
    ) == True{} : Bool
  }
) -> {
  Bool.or(
    Bool.not(Bool.or(same, M.mem(t, id))),
    Nat.is_eq(
      1n+M.len_nat(t),
      1n+M.len_nat(M.remove_step(h, t, M.remove_first(t, id), same))
    )
  ) == True{} : Bool
}:
  match same:
    case True{}:
      Laws.nat_eq_refl(M.len_nat(t))
    case False{}:
      rest_proof

def Laws.remove_len(order, id):
  match order:
    case Nil{}:
      {==}
    case h <> t:
      remove_len_if(h, t, id, Nat.is_eq(h, id), Laws.remove_len(t, id))

def insert_len_if(
  h: Nat, t: +List<Nat>, +id: Nat, +after: Nat, same: Bool,
  rest_proof: {
    Nat.is_eq(
      M.len_nat(M.insert_after_id(t, id, after)),
      1n+M.len_nat(t)
    ) == True{} : Bool
  }
) -> {
  Nat.is_eq(
    M.len_nat(M.insert_step(h, t, id, M.insert_after_id(t, id, after), same)),
    1n+(1n+M.len_nat(t))
  ) == True{} : Bool
}:
  match same:
    case True{}:
      Laws.nat_eq_refl(M.len_nat(t))
    case False{}:
      rest_proof

def Laws.insert_id_len(events, id, after):
  match events:
    case Nil{}:
      {==}
    case h <> t:
      insert_len_if(h, t, id, after, Nat.is_eq(h, after),
        Laws.insert_id_len(t, id, after))

def Laws.insert_len(events, id, after):
  match after:
    case None{}:
      Laws.nat_eq_refl(M.len_nat(events))
    case Some{+a}:
      Laws.insert_id_len(events, id, a)

def Laws.nat_eq_sym_imp(a, b):
  match a b:
    case 0n 0n:
      {==}
    case 0n 1n+bp:
      {==}
    case 1n+ap 0n:
      {==}
    case 1n+ap 1n+bp:
      Laws.nat_eq_sym_imp(ap, bp)

def Laws.nat_eq_trans_imp(a, b, c):
  match a b c:
    case 0n 0n 0n:
      {==}
    case 0n 0n 1n+cp:
      {==}
    case 0n 1n+bp 0n:
      {==}
    case 0n 1n+bp 1n+cp:
      {==}
    case 1n+ap 0n 0n:
      {==}
    case 1n+ap 0n 1n+cp:
      {==}
    case 1n+ap 1n+bp 0n:
      %Laws.bool_or_true_r(Bool.not(Cmp.is_eq(Nat.cmp(ap, bp)))) : {
        Bool.or(Bool.not(Cmp.is_eq(Nat.cmp(ap, bp))), True{}) == _ : Bool
      }
      {==}
    case 1n+ap 1n+bp 1n+cp:
      Laws.nat_eq_trans_imp(ap, bp, cp)

def Laws.nat_eq_sym(a, b, ab):
  Laws.implies_true(
    Nat.is_eq(a, b),
    Nat.is_eq(b, a),
    Laws.nat_eq_sym_imp(a, b),
    ab
  )

def Laws.nat_eq_trans(a, b, c, ab, bc):
  Laws.implies_true(
    Nat.is_eq(b, c),
    Nat.is_eq(a, c),
    Laws.implies_true(
      Nat.is_eq(a, b),
      Bool.or(Bool.not(Nat.is_eq(b, c)), Nat.is_eq(a, c)),
      Laws.nat_eq_trans_imp(a, b, c),
      ab
    ),
    bc
  )

def move_len_if(
  +order: +List<Nat>, +r: +List<Nat>, +inserted: +List<Nat>,
  present: Bool,
  pR: {
    Bool.or(
      Bool.not(present),
      Nat.is_eq(M.len_nat(order), 1n+M.len_nat(r))
    ) == True{} : Bool
  },
  pI: {
    Nat.is_eq(M.len_nat(inserted), 1n+M.len_nat(r)) == True{} : Bool
  }
) -> {
  Bool.or(
    Bool.not(present),
    Nat.is_eq(M.len_nat(inserted), M.len_nat(order))
  ) == True{} : Bool
}:
  match present:
    case True{}:
      Laws.nat_eq_trans(
        M.len_nat(inserted), 1n+M.len_nat(r), M.len_nat(order),
        pI,
        Laws.nat_eq_sym(M.len_nat(order), 1n+M.len_nat(r), pR)
      )
    case False{}:
      {==}

def move_len_none(+order: +List<Nat>, +id: Nat) -> {
  Bool.or(
    Bool.not(M.mem(order, id)),
    Nat.is_eq(
      M.len_nat(M.insert_after(M.remove_first(order, id), id, None{})),
      M.len_nat(order)
    )
  ) == True{} : Bool
}:
  move_len_if(
    order,
    M.remove_first(order, id),
    M.insert_after(M.remove_first(order, id), id, None{}),
    M.mem(order, id),
    Laws.remove_len(order, id),
    Laws.insert_len(M.remove_first(order, id), id, None{})
  )

def move_len_some(+order: +List<Nat>, +id: Nat, +a: Nat) -> {
  Bool.or(
    Bool.not(M.mem(order, id)),
    Nat.is_eq(
      M.len_nat(M.insert_after(M.remove_first(order, id), id, Some{a})),
      M.len_nat(order)
    )
  ) == True{} : Bool
}:
  move_len_if(
    order,
    M.remove_first(order, id),
    M.insert_after(M.remove_first(order, id), id, Some{a}),
    M.mem(order, id),
    Laws.remove_len(order, id),
    Laws.insert_len(M.remove_first(order, id), id, Some{a})
  )

def Laws.move_len(order, id, after):
  match after:
    case None{}:
      move_len_none(order, id)
    case Some{+a}:
      move_len_some(order, id, a)

def absurd_motive(P: Type, b: Bool) -> Type:
  match b:
    case False{}:
      Unit
    case True{}:
      P

def false_eq_true_elim(P: Type, e: {False{} == True{} : Bool}) -> P:
  %e : absurd_motive(P, _)
  Unit{}

def remove_head_same(+id: Nat, +t: +List<Nat>) -> {
  M.remove_first(id <> t, id) == t : +List<Nat>
}:
  %Equal.sym(Bool, Nat.is_eq(id, id), True{}, Laws.nat_eq_refl(id)) : {
    M.remove_step(id, t, M.remove_first(t, id), _) == t : +List<Nat>
  }
  {==}

def remove_first_skip(
  +h: Nat, +t: +List<Nat>, +id: Nat,
  neq: {Nat.is_eq(h, id) == False{} : Bool}
) -> {
  M.remove_first(h <> t, id) == h <> M.remove_first(t, id) : +List<Nat>
}:
  %Equal.sym(Bool, Nat.is_eq(h, id), False{}, neq) : {
    M.remove_step(h, t, M.remove_first(t, id), _)
      == h <> M.remove_first(t, id) : +List<Nat>
  }
  {==}

def erase_insert_step(
  +h: Nat, +t: +List<Nat>, +id: Nat, +rt: +List<Nat>,
  same_ins: Bool,
  hfalse: {Nat.is_eq(h, id) == False{} : Bool},
  rest_proof: {M.remove_first(rt, id) == t : +List<Nat>}
) -> {
  M.remove_first(M.insert_step(h, t, id, rt, same_ins), id) == h <> t
    : +List<Nat>
}:
  match same_ins:
    case True{}:
      %Equal.sym(
        +List<Nat>,
        M.remove_first(h <> id <> t, id),
        h <> M.remove_first(id <> t, id),
        remove_first_skip(h, id <> t, id, hfalse)
      ) : {
        _ == h <> t : +List<Nat>
      }
      %remove_head_same(id, t) : {
        h <> M.remove_first(id <> t, id) == h <> _
          : +List<Nat>
      }
      {==}
    case False{}:
      %Equal.sym(
        +List<Nat>,
        M.remove_first(h <> rt, id),
        h <> M.remove_first(rt, id),
        remove_first_skip(h, rt, id, hfalse)
      ) : {
        _ == h <> t : +List<Nat>
      }
      %rest_proof : {
        h <> M.remove_first(rt, id) == h <> _
          : +List<Nat>
      }
      {==}

def Laws.insert_after_id_no_id_erase(events, id, after, nid):
  match events:
    case Nil{}:
      remove_head_same(id, Nil{})
    case h <> t:
      (hfalse, nid_t) = nid
      erase_insert_step(
        h, t, id,
        M.insert_after_id(t, id, after),
        Nat.is_eq(h, after),
        hfalse,
        Laws.insert_after_id_no_id_erase(t, id, after, nid_t)
      )

def Laws.insert_no_id_erase(events, id, after, nid):
  match after:
    case None{}:
      remove_head_same(id, events)
    case Some{+a}:
      Laws.insert_after_id_no_id_erase(events, id, a, nid)

def Laws.move_erase(order, id, after, unique):
  Laws.insert_no_id_erase(M.remove_first(order, id), id, after, unique)

def insert_followed_if(
  +t: +List<Nat>, +id: Nat, +a: Nat, same: Bool,
  rest_proof: {
    Bool.or(
      Bool.not(M.mem(t, a)),
      M.followed_by(M.insert_after_id(t, id, a), a, id)
    ) == True{} : Bool
  }
) -> {
  Bool.or(
    Bool.not(Bool.or(same, M.mem(t, a))),
    Bool.or(
      Bool.and(same, M.head_is(M.insert_tail(t, id, M.insert_after_id(t, id, a), same), id)),
      M.followed_by(M.insert_tail(t, id, M.insert_after_id(t, id, a), same), a, id)
    )
  ) == True{} : Bool
}:
  match same:
    case True{}:
      %Equal.sym(Bool, Nat.is_eq(id, id), True{}, Laws.nat_eq_refl(id)) : {
        Bool.or(_, M.followed_by(id <> t, a, id)) == True{} : Bool
      }
      {==}
    case False{}:
      rest_proof

def Laws.insert_followed(events, id, a):
  match events:
    case Nil{}:
      {==}
    case h <> t:
      insert_followed_if(t, id, a, Nat.is_eq(h, a),
        Laws.insert_followed(t, id, a))

def Laws.move_first(order, id):
  Laws.nat_eq_refl(id)

def Laws.move_after_some(order, id, a):
  Laws.insert_followed(M.remove_first(order, id), id, a)

def Laws.feed_page_prefix(log, x, after, limit):
  {==}

def Laws.last_seq_or_nonempty(events, a, b):
  match events:
    case Nil{}:
      {==}
    case M.Ev{s, _, _, _} <> Nil{}:
      Laws.nat_eq_refl(s)
    case e <> n <> rest:
      Laws.last_seq_or_nonempty(n <> rest, a, b)

def Laws.page_next_is_last(events, after):
  Laws.last_seq_or_nonempty(events, after, 0n)

def Laws.feed_next_finite(log, x, after, limit):
  Laws.last_seq_or_nonempty(
    M.page_events(M.feed(log, x, after, Some{limit})),
    after,
    0n
  )

def Laws.feed_next_all(log, x, after):
  Laws.last_seq_or_nonempty(
    M.page_events(M.feed(log, x, after, None{})),
    after,
    0n
  )

def Laws.move_perm(order, id, after, present, unique):
  match after:
    case None{}:
      (
        Laws.implies_true(
          M.mem(order, id),
          Nat.is_eq(
            M.len_nat(M.move(order, id, None{})),
            M.len_nat(order)
          ),
          Laws.move_len(order, id, None{}),
          present
        ),
        Laws.move_erase(order, id, None{}, unique)
      )
    case Some{+a}:
      (
        Laws.implies_true(
          M.mem(order, id),
          Nat.is_eq(
            M.len_nat(M.move(order, id, Some{a})),
            M.len_nat(order)
          ),
          Laws.move_len(order, id, Some{a}),
          present
        ),
        Laws.move_erase(order, id, Some{a}, unique)
      )

# ---- additional helpers for the multi-page feed proof ----

def nat_not_lt_self(a: Nat) -> {Nat.is_lt(a, a) == False{} : Bool}:
  match a:
    case 0n:
      {==}
    case 1n+p:
      nat_not_lt_self(p)

def nat_not_lt_rev(+a: Nat, +b: Nat, ab: {Nat.is_lt(a, b) == True{} : Bool}) -> {
  Nat.is_lt(b, a) == False{} : Bool
}:
  match a b:
    case 0n 0n:
      false_eq_true_elim(
        {Nat.is_lt(0n, 0n) == False{} : Bool},
        ab
      )
    case 0n 1n+bp:
      {==}
    case 1n+ap 0n:
      false_eq_true_elim(
        {Nat.is_lt(0n, 1n+ap) == False{} : Bool},
        ab
      )
    case 1n+ap 1n+bp:
      nat_not_lt_rev(ap, bp, ab)

def last_seq_or_same(
  +a: Nat, +b: Nat, events: +List<M.LogEvent>,
  ne: {M.nonempty(events) == True{} : Bool}
) -> {
  M.last_seq_or(a, events) == M.last_seq_or(b, events) : Nat
}:
  match events:
    case Nil{}:
      false_eq_true_elim(
        {M.last_seq_or(a, Nil{}) == M.last_seq_or(b, Nil{}) : Nat},
        ne
      )
    case M.Ev{_, _, _, _} <> Nil{}:
      {==}
    case M.Ev{_, _, _, _} <> e2 <> rest:
      last_seq_or_same(a, b, e2 <> rest, {==})

def all_gt_weaken(
  events: +List<M.LogEvent>, +prev: Nat, +s: Nat,
  +p: {Nat.is_lt(prev, s) == True{} : Bool},
  ag: M.AllGt(events, s)
) -> M.AllGt(events, prev):
  match events:
    case Nil{}:
      Unit{}
    case M.Ev{tseq, _, _, _} <> rest:
      (es, ag_rest) = ag
      (
        Laws.nat_lt_trans(prev, s, tseq, p, es),
        all_gt_weaken(rest, prev, s, p, ag_rest)
      )

def strict_from_all_gt(
  events: +List<M.LogEvent>, +prev: Nat,
  st: M.StrictFrom(prev, events)
) -> M.AllGt(events, prev):
  match events:
    case Nil{}:
      Unit{}
    case M.Ev{+s, _, _, _} <> +rest:
      (+pfirst, st_rest) = st
      (
        pfirst,
        all_gt_weaken(
          rest, prev, s, pfirst,
          strict_from_all_gt(rest, s, st_rest)
        )
      )

def filter_after_if_gt(
  +e: M.LogEvent, +after: Nat, +rest: +List<M.LogEvent>,
  keep: Bool,
  keep_eq: {keep == Nat.is_lt(after, M.seq_of(e)) : Bool},
  ag: M.AllGt(rest, after)
) -> M.AllGt(M.filter_after_if(e, rest, keep), after):
  match keep:
    case True{}:
      (
        Equal.sym(Bool, True{}, Nat.is_lt(after, M.seq_of(e)), keep_eq),
        ag
      )
    case False{}:
      ag

def filter_after_all_gt(
  events: +List<M.LogEvent>, +after: Nat
) -> M.AllGt(M.filter_after(events, after), after):
  match events:
    case Nil{}:
      Unit{}
    case +e <> +t:
      filter_after_if_gt(
        e, after,
        M.filter_after(t, after),
        M.seq_is_after(e, after),
        {==},
        filter_after_all_gt(t, after)
      )

def filter_after_if_eq(
  +e: M.LogEvent, +rest: +List<M.LogEvent>, keep: Bool,
  keep_true: {keep == True{} : Bool}
) -> {
  M.filter_after_if(e, rest, keep) == e <> rest : +List<M.LogEvent>
}:
  match keep:
    case True{}:
      {==}
    case False{}:
      false_eq_true_elim(
        {M.filter_after_if(e, rest, False{}) == e <> rest : +List<M.LogEvent>},
        keep_true
      )

def filter_after_eq_of_all_gt(
  events: +List<M.LogEvent>, +n: Nat, ag: M.AllGt(events, n)
) -> {M.filter_after(events, n) == events : +List<M.LogEvent>}:
  match events:
    case Nil{}:
      {==}
    case +e <> +rest:
      (p, ag_rest) = ag
      %filter_after_eq_of_all_gt(rest, n, ag_rest) : {
        M.filter_after_if(e, M.filter_after(rest, n), M.seq_is_after(e, n))
          == e <> _ : +List<M.LogEvent>
      }
      filter_after_if_eq(
        e, M.filter_after(rest, n), M.seq_is_after(e, n), p
      )

def nat_not_lt_of_lt_left(
  +a: Nat, +b: Nat, +s: Nat,
  ab: {Nat.is_lt(a, b) == True{} : Bool},
  af: {Nat.is_lt(a, s) == False{} : Bool}
) -> {Nat.is_lt(b, s) == False{} : Bool}:
  match a b s:
    case 0n 0n _:
      false_eq_true_elim({Nat.is_lt(0n, s) == False{} : Bool}, ab)
    case 0n 1n+bp 0n:
      {==}
    case 0n 1n+bp 1n+sp:
      false_eq_true_elim(
        {Nat.is_lt(1n+bp, 1n+sp) == False{} : Bool},
        Equal.sym(Bool, True{}, False{}, af)
      )
    case 1n+ap 0n _:
      false_eq_true_elim({Nat.is_lt(0n, s) == False{} : Bool}, ab)
    case 1n+ap 1n+bp 0n:
      {==}
    case 1n+ap 1n+bp 1n+sp:
      nat_not_lt_of_lt_left(ap, bp, sp, ab, af)

def filter_after_compose_step(
  +e: M.LogEvent, +a: Nat, +b: Nat,
  +rta: +List<M.LogEvent>, +rtb: +List<M.LogEvent>,
  ka: Bool, kb: Bool,
  eq_ka: {ka == Nat.is_lt(a, M.seq_of(e)) : Bool},
  eq_kb: {kb == Nat.is_lt(b, M.seq_of(e)) : Bool},
  ab: {Nat.is_lt(a, b) == True{} : Bool},
  h: {rtb == M.filter_after(rta, b) : +List<M.LogEvent>}
) -> {
  M.filter_after_if(e, rtb, kb) ==
  M.filter_after(M.filter_after_if(e, rta, ka), b)
    : +List<M.LogEvent>
}:
  match ka kb:
    case True{} True{}:
      %eq_kb : {
        M.filter_after_if(e, rtb, True{}) ==
        M.filter_after_if(e, M.filter_after(rta, b), _)
          : +List<M.LogEvent>
      }
      %h : {
        M.filter_after_if(e, rtb, True{}) == e <> _
          : +List<M.LogEvent>
      }
      {==}
    case True{} False{}:
      %eq_kb : {
        rtb == M.filter_after_if(e, M.filter_after(rta, b), _)
          : +List<M.LogEvent>
      }
      h
    case False{} True{}:
      false_eq_true_elim(
        {
          M.filter_after_if(e, rtb, True{}) ==
          M.filter_after(M.filter_after_if(e, rta, False{}), b)
            : +List<M.LogEvent>
        },
        Equal.trans(
          Bool, False{}, Nat.is_lt(a, M.seq_of(e)), True{},
          eq_ka,
          Laws.nat_lt_trans(
            a, b, M.seq_of(e), ab,
            Equal.sym(Bool, True{}, Nat.is_lt(b, M.seq_of(e)), eq_kb)
          )
        )
      )
    case False{} False{}:
      h

def filter_after_compose(
  events: +List<M.LogEvent>, +a: Nat, +b: Nat,
  +ab: {Nat.is_lt(a, b) == True{} : Bool}
) -> {
  M.filter_after(events, b) ==
  M.filter_after(M.filter_after(events, a), b)
    : +List<M.LogEvent>
}:
  match events:
    case Nil{}:
      {==}
    case +e <> +t:
      filter_after_compose_step(
        e, a, b,
        M.filter_after(t, a),
        M.filter_after(t, b),
        M.seq_is_after(e, a),
        M.seq_is_after(e, b),
        {==},
        {==},
        ab,
        filter_after_compose(t, a, b, ab)
      )

def filter_after_if_false(
  +e: M.LogEvent, +rest: +List<M.LogEvent>, keep: Bool,
  keep_false: {keep == False{} : Bool}
) -> {
  M.filter_after_if(e, rest, keep) == rest : +List<M.LogEvent>
}:
  match keep:
    case True{}:
      false_eq_true_elim(
        {M.filter_after_if(e, rest, True{}) == rest : +List<M.LogEvent>},
        Equal.sym(Bool, True{}, False{}, keep_false)
      )
    case False{}:
      {==}

def all_gt_take_n(
  events: +List<M.LogEvent>, k: Nat, +n: Nat,
  ag: M.AllGt(events, n)
) -> M.AllGt(M.take_n(events, k), n):
  match events k:
    case Nil{} _:
      Unit{}
    case _ 0n:
      Unit{}
    case +e <> +rest 1n+kp:
      (p, ag_rest) = ag
      (
        p,
        all_gt_take_n(rest, kp, n, ag_rest)
      )

def all_gt_last(
  events: +List<M.LogEvent>, +n: Nat,
  ag: M.AllGt(events, n),
  ne: {M.nonempty(events) == True{} : Bool}
) -> {Nat.is_lt(n, M.last_seq(events)) == True{} : Bool}:
  match events:
    case Nil{}:
      false_eq_true_elim(
        {Nat.is_lt(n, M.last_seq(Nil{})) == True{} : Bool},
        ne
      )
    case M.Ev{s, _, _, _} <> Nil{}:
      (p, _) = ag
      p
    case M.Ev{_, _, _, _} <> e2 <> rest:
      (_, ag_rest) = ag
      all_gt_last(e2 <> rest, n, ag_rest, {==})

def all_gt_cons_step(
  +prev: Nat, +n: Nat, +s: Nat,
  +a1: Nat, +i1: Nat, +k1: M.EventKind,
  +tail: +List<M.LogEvent>,
  +p_head_prev: {Nat.is_lt(prev, s) == True{} : Bool},
  tail_pair: {Nat.is_lt(n, M.last_seq(tail)) == True{} : Bool} &
            M.AllGt(tail, prev)
) -> {Nat.is_lt(n, M.last_seq(tail)) == True{} : Bool} &
     M.AllGt(M.Ev{s, a1, i1, k1} <> tail, prev):
  (p_last, ag_rest_prev) = tail_pair
  (
    p_last,
    (
      p_head_prev,
      ag_rest_prev
    )
  )

def all_gt_last_and_weaken(
  events: +List<M.LogEvent>, +n: Nat, +prev: Nat,
  +p: {Nat.is_lt(prev, n) == True{} : Bool},
  ag: M.AllGt(events, n),
  ne: {M.nonempty(events) == True{} : Bool}
) -> {Nat.is_lt(n, M.last_seq(events)) == True{} : Bool} &
     M.AllGt(events, prev):
  match events:
    case Nil{}:
      false_eq_true_elim(
        {Nat.is_lt(n, M.last_seq(Nil{})) == True{} : Bool} &
        M.AllGt(Nil{}, prev),
        ne
      )
    case M.Ev{+s, _, _, _} <> Nil{}:
      (+p_ns, _) = ag
      (
        p_ns,
        (
          Laws.nat_lt_trans(prev, n, s, p, p_ns),
          Unit{}
        )
      )
    case M.Ev{+s, a1, i1, k1} <> +e2 <> +rest:
      (p_ns, ag_rest) = ag
      all_gt_cons_step(
        prev, n, s, a1, i1, k1,
        e2 <> rest,
        Laws.nat_lt_trans(prev, n, s, p, p_ns),
        all_gt_last_and_weaken(
          e2 <> rest, n, prev, p, ag_rest, {==}
        )
      )

def split_strong_finish(
  +s: Nat, +a1: Nat, +i1: Nat, +k1: M.EventKind,
  +n: Nat, +a2: Nat, +i2: Nat, +k2: M.EventKind,
  +rest: +List<M.LogEvent>, +lm2: Nat, +prev: Nat,
  +p_prev_h: {Nat.is_lt(prev, s) == True{} : Bool},
  eq_t: {
    M.filter_after(
      M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ) == M.drop_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2)
      : +List<M.LogEvent>
  },
  last_pair: {Nat.is_lt(
        s,
        M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
      ) == True{} : Bool} &
    M.AllGt(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2), prev)
) -> {M.filter_after(
      M.Ev{s, a1, i1, k1} <> M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ) == M.drop_n(
      M.Ev{s, a1, i1, k1} <> M.Ev{n, a2, i2, k2} <> rest,
      1n+(1n+lm2)
    ) : +List<M.LogEvent>} &
  {Nat.is_lt(prev, s) == True{} : Bool} &
  M.AllGt(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2), prev):
  (h_lt_last, ag_q_prev) = last_pair
  +kf = nat_not_lt_rev(
    s,
    M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2)),
    h_lt_last
  )
  eq_false : {
    M.filter_after_if(
      M.Ev{s, a1, i1, k1},
      M.filter_after(
        M.Ev{n, a2, i2, k2} <> rest,
        M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
      ),
      M.seq_is_after(
        M.Ev{s, a1, i1, k1},
        M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
      )
    ) == M.filter_after(
      M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ) : +List<M.LogEvent>
  } = filter_after_if_false(
    M.Ev{s, a1, i1, k1},
    M.filter_after(
      M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ),
    M.seq_is_after(
      M.Ev{s, a1, i1, k1},
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ),
    kf
  )
  +eq_parent = Equal.trans(
    +List<M.LogEvent>,
    M.filter_after_if(
      M.Ev{s, a1, i1, k1},
      M.filter_after(
        M.Ev{n, a2, i2, k2} <> rest,
        M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
      ),
      M.seq_is_after(
        M.Ev{s, a1, i1, k1},
        M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
      )
    ),
    M.filter_after(
      M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ),
    M.drop_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2),
    eq_false,
    eq_t
  )
  (eq_parent, (p_prev_h, ag_q_prev))

def split_strong_cons_step(
  +s: Nat, +a1: Nat, +i1: Nat, +k1: M.EventKind,
  +n: Nat, +a2: Nat, +i2: Nat, +k2: M.EventKind,
  +rest: +List<M.LogEvent>, +lm2: Nat, +prev: Nat,
  +p_prev_h: {Nat.is_lt(prev, s) == True{} : Bool},
  tail_pair: {M.filter_after(
      M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ) == M.drop_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2)
      : +List<M.LogEvent>} &
    M.AllGt(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2), s)
) -> {M.filter_after(
      M.Ev{s, a1, i1, k1} <> M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ) == M.drop_n(
      M.Ev{s, a1, i1, k1} <> M.Ev{n, a2, i2, k2} <> rest,
      1n+(1n+lm2)
    ) : +List<M.LogEvent>} &
  {Nat.is_lt(prev, s) == True{} : Bool} &
  M.AllGt(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2), prev):
  (eq_t, ag_q_s) = tail_pair
  split_strong_finish(
    s, a1, i1, k1, n, a2, i2, k2, rest, lm2, prev, p_prev_h,
    eq_t,
    all_gt_last_and_weaken(
      M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2),
      s, prev, p_prev_h, ag_q_s, {==}
    )
  )

def filter_after_take_drop_strong(
  events: +List<M.LogEvent>, lm: Nat, +prev: Nat,
  st: M.StrictFrom(prev, events)
) -> {M.filter_after(events, M.last_seq(M.take_n(events, 1n+lm)))
        == M.drop_n(events, 1n+lm) : +List<M.LogEvent>} &
     M.AllGt(M.take_n(events, 1n+lm), prev):
  match events lm:
    case Nil{} _:
      ({==}, Unit{})
    case M.Ev{+s, +a1, +i1, +k1} <> Nil{} _:
      (p_prev_s, _) = st
      (
        filter_after_if_false(
          M.Ev{s, a1, i1, k1},
          M.filter_after(Nil{}, s),
          M.seq_is_after(M.Ev{s, a1, i1, k1}, s),
          nat_not_lt_self(s)
        ),
        (p_prev_s, Unit{})
      )
    case M.Ev{+s, +a1, +i1, +k1} <> M.Ev{+n, +a2, +i2, +k2} <> +rest 0n:
      (+p_prev_h, st_rest) = st
      ag_tail_s = strict_from_all_gt(
        M.Ev{n, a2, i2, k2} <> rest, s, st_rest
      )
      +eq_tail_s = filter_after_eq_of_all_gt(
        M.Ev{n, a2, i2, k2} <> rest, s, ag_tail_s
      )
      +kf0 = nat_not_lt_self(s)
      +eq_false0 = filter_after_if_false(
        M.Ev{s, a1, i1, k1},
        M.filter_after(M.Ev{n, a2, i2, k2} <> rest, s),
        M.seq_is_after(M.Ev{s, a1, i1, k1}, s),
        kf0
      )
      (
        Equal.trans(
          +List<M.LogEvent>,
          M.filter_after_if(
            M.Ev{s, a1, i1, k1},
            M.filter_after(M.Ev{n, a2, i2, k2} <> rest, s),
            M.seq_is_after(M.Ev{s, a1, i1, k1}, s)
          ),
          M.filter_after(M.Ev{n, a2, i2, k2} <> rest, s),
          M.Ev{n, a2, i2, k2} <> rest,
          eq_false0,
          eq_tail_s
        ),
        (p_prev_h, Unit{})
      )
    case M.Ev{+s, +a1, +i1, +k1} <> M.Ev{+n, +a2, +i2, +k2} <> +rest 1n++lm2:
      (+p_prev_h, st_rest) = st
      split_strong_cons_step(
        s, a1, i1, k1, n, a2, i2, k2, rest, lm2, prev, p_prev_h,
        filter_after_take_drop_strong(
          M.Ev{n, a2, i2, k2} <> rest, lm2, s, st_rest
        )
      )

def split_top_finish(
  +s: Nat, +a1: Nat, +i1: Nat, +k1: M.EventKind,
  +n: Nat, +a2: Nat, +i2: Nat, +k2: M.EventKind,
  +rest: +List<M.LogEvent>, +lm2: Nat,
  eq_t: {
    M.filter_after(
      M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ) == M.drop_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2)
      : +List<M.LogEvent>
  },
  h_lt_last: {
    Nat.is_lt(
      s,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ) == True{} : Bool
  }
) -> {
  M.filter_after(
    M.Ev{s, a1, i1, k1} <> M.Ev{n, a2, i2, k2} <> rest,
    M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
  ) == M.drop_n(
    M.Ev{s, a1, i1, k1} <> M.Ev{n, a2, i2, k2} <> rest,
    1n+(1n+lm2)
  ) : +List<M.LogEvent>
}:
  kf = nat_not_lt_rev(
    s,
    M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2)),
    h_lt_last
  )
  eq_false : {
    M.filter_after_if(
      M.Ev{s, a1, i1, k1},
      M.filter_after(
        M.Ev{n, a2, i2, k2} <> rest,
        M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
      ),
      M.seq_is_after(
        M.Ev{s, a1, i1, k1},
        M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
      )
    ) == M.filter_after(
      M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ) : +List<M.LogEvent>
  } = filter_after_if_false(
    M.Ev{s, a1, i1, k1},
    M.filter_after(
      M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ),
    M.seq_is_after(
      M.Ev{s, a1, i1, k1},
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ),
    kf
  )
  Equal.trans(
    +List<M.LogEvent>,
    M.filter_after_if(
      M.Ev{s, a1, i1, k1},
      M.filter_after(
        M.Ev{n, a2, i2, k2} <> rest,
        M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
      ),
      M.seq_is_after(
        M.Ev{s, a1, i1, k1},
        M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
      )
    ),
    M.filter_after(
      M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ),
    M.drop_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2),
    eq_false,
    eq_t
  )

def split_top_cons_step(
  +s: Nat, +a1: Nat, +i1: Nat, +k1: M.EventKind,
  +n: Nat, +a2: Nat, +i2: Nat, +k2: M.EventKind,
  +rest: +List<M.LogEvent>, +lm2: Nat,
  tail_pair: {M.filter_after(
      M.Ev{n, a2, i2, k2} <> rest,
      M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
    ) == M.drop_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2)
      : +List<M.LogEvent>} &
    M.AllGt(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2), s)
) -> {
  M.filter_after(
    M.Ev{s, a1, i1, k1} <> M.Ev{n, a2, i2, k2} <> rest,
    M.last_seq(M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2))
  ) == M.drop_n(
    M.Ev{s, a1, i1, k1} <> M.Ev{n, a2, i2, k2} <> rest,
    1n+(1n+lm2)
  ) : +List<M.LogEvent>
}:
  (eq_t, ag_q_s) = tail_pair
  split_top_finish(
    s, a1, i1, k1, n, a2, i2, k2, rest, lm2,
    eq_t,
    all_gt_last(
      M.take_n(M.Ev{n, a2, i2, k2} <> rest, 1n+lm2),
      s, ag_q_s, {==}
    )
  )

def filter_after_take_drop(
  events: +List<M.LogEvent>, lm: Nat, st: M.Strict(events)
) -> {
  M.filter_after(events, M.last_seq(M.take_n(events, 1n+lm)))
    == M.drop_n(events, 1n+lm)
    : +List<M.LogEvent>
}:
  match events lm:
    case Nil{} _:
      {==}
    case M.Ev{+s, +a1, +i1, +k1} <> Nil{} _:
      filter_after_if_false(
        M.Ev{s, a1, i1, k1},
        M.filter_after(Nil{}, s),
        M.seq_is_after(M.Ev{s, a1, i1, k1}, s),
        nat_not_lt_self(s)
      )
    case M.Ev{+s, +a1, +i1, +k1} <> M.Ev{+n, +a2, +i2, +k2} <> +rest 0n:
      ag_tail_s = strict_from_all_gt(
        M.Ev{n, a2, i2, k2} <> rest, s, st
      )
      eq_tail_s = filter_after_eq_of_all_gt(
        M.Ev{n, a2, i2, k2} <> rest, s, ag_tail_s
      )
      eq_false0 = filter_after_if_false(
        M.Ev{s, a1, i1, k1},
        M.filter_after(M.Ev{n, a2, i2, k2} <> rest, s),
        M.seq_is_after(M.Ev{s, a1, i1, k1}, s),
        nat_not_lt_self(s)
      )
      Equal.trans(
        +List<M.LogEvent>,
        M.filter_after_if(
          M.Ev{s, a1, i1, k1},
          M.filter_after(M.Ev{n, a2, i2, k2} <> rest, s),
          M.seq_is_after(M.Ev{s, a1, i1, k1}, s)
        ),
        M.filter_after(M.Ev{n, a2, i2, k2} <> rest, s),
        M.Ev{n, a2, i2, k2} <> rest,
        eq_false0,
        eq_tail_s
      )
    case M.Ev{+s, +a1, +i1, +k1} <> M.Ev{+n, +a2, +i2, +k2} <> +rest 1n++lm2:
      split_top_cons_step(
        s, a1, i1, k1, n, a2, i2, k2, rest, lm2,
        filter_after_take_drop_strong(
          M.Ev{n, a2, i2, k2} <> rest, lm2, s, st
        )
      )

def strict_cons_full(
  +e: M.LogEvent, +ft: +List<M.LogEvent>, +prev: Nat,
  +p_prev_e: {Nat.is_lt(prev, M.seq_of(e)) == True{} : Bool},
  ag_ft: M.AllGt(ft, M.seq_of(e)),
  st_ft: M.Strict(ft)
) -> M.Strict(e <> ft) & M.AllGt(e <> ft, prev):
  match ft:
    case Nil{}:
      (Unit{}, (p_prev_e, Unit{}))
    case M.Ev{q, _, _, _} <> rest:
      (+p_eq_q, ag_rest) = ag_ft
      (
        (p_eq_q, st_ft),
        (
          p_prev_e,
          (
            Laws.nat_lt_trans(prev, M.seq_of(e), q, p_prev_e, p_eq_q),
            all_gt_weaken(rest, prev, M.seq_of(e), p_prev_e, ag_rest)
          )
        )
      )

def strict_filter_cons_step(
  +e: M.LogEvent, +prev: Nat, +ft: +List<M.LogEvent>, keep: Bool,
  +p_prev_e: {Nat.is_lt(prev, M.seq_of(e)) == True{} : Bool},
  tail_pair: M.Strict(ft) & M.AllGt(ft, M.seq_of(e))
) -> M.Strict(M.select_if(e, ft, keep)) &
     M.AllGt(M.select_if(e, ft, keep), prev):
  match keep:
    case True{}:
      (st_ft, ag_ft) = tail_pair
      strict_cons_full(e, ft, prev, p_prev_e, ag_ft, st_ft)
    case False{}:
      (st_ft, ag_ft) = tail_pair
      (
        st_ft,
        all_gt_weaken(ft, prev, M.seq_of(e), p_prev_e, ag_ft)
      )

def strict_from_ag(
  +e: M.LogEvent, +ft: +List<M.LogEvent>,
  ag: M.AllGt(ft, M.seq_of(e)),
  st: M.Strict(ft)
) -> M.Strict(e <> ft):
  match ft:
    case Nil{}:
      Unit{}
    case M.Ev{q, _, _, _} <> rest:
      (p_eq_q, _) = ag
      (p_eq_q, st)

def strict_filter_top_step(
  +e: M.LogEvent, +ft: +List<M.LogEvent>, keep: Bool,
  tail_pair: M.Strict(ft) & M.AllGt(ft, M.seq_of(e))
) -> M.Strict(M.select_if(e, ft, keep)):
  match keep:
    case True{}:
      (st_ft, ag_ft) = tail_pair
      strict_from_ag(e, ft, ag_ft, st_ft)
    case False{}:
      (st_ft, _) = tail_pair
      st_ft

def strict_filter_after_strong(
  events: +List<M.LogEvent>, +after: Nat, +prev: Nat,
  st: M.StrictFrom(prev, events)
) -> M.Strict(M.filter_after(events, after)) &
     M.AllGt(M.filter_after(events, after), prev):
  match events:
    case Nil{}:
      (Unit{}, Unit{})
    case +e <> +t:
      (+p_prev_e, st_tail) = st
      strict_filter_cons_step(
        e, prev,
        M.filter_after(t, after),
        M.seq_is_after(e, after),
        p_prev_e,
        strict_filter_after_strong(
          t, after, M.seq_of(e), st_tail
        )
      )

def strict_filter_rel_strong(
  events: +List<M.LogEvent>, +full: +List<M.LogEvent>, +x: Nat,
  +prev: Nat,
  st: M.StrictFrom(prev, events)
) -> M.Strict(M.filter_rel(events, full, x)) &
     M.AllGt(M.filter_rel(events, full, x), prev):
  match events:
    case Nil{}:
      (Unit{}, Unit{})
    case +e <> +t:
      (+p_prev_e, st_tail) = st
      strict_filter_cons_step(
        e, prev,
        M.filter_rel(t, full, x),
        M.relevant(full, x, e),
        p_prev_e,
        strict_filter_rel_strong(
          t, full, x, M.seq_of(e), st_tail
        )
      )

def strict_filter_after(
  events: +List<M.LogEvent>, +after: Nat,
  st: M.Strict(events)
) -> M.Strict(M.filter_after(events, after)):
  match events:
    case Nil{}:
      Unit{}
    case +e <> +t:
      strict_filter_top_step(
        e,
        M.filter_after(t, after),
        M.seq_is_after(e, after),
        strict_filter_after_strong(
          t, after, M.seq_of(e), st
        )
      )

def strict_filter_rel(
  events: +List<M.LogEvent>, +full: +List<M.LogEvent>, +x: Nat,
  st: M.Strict(events)
) -> M.Strict(M.filter_rel(events, full, x)):
  match events:
    case Nil{}:
      Unit{}
    case +e <> +t:
      strict_filter_top_step(
        e,
        M.filter_rel(t, full, x),
        M.relevant(full, x, e),
        strict_filter_rel_strong(
          t, full, x, M.seq_of(e), st
        )
      )

def strict_stream(
  +log: +List<M.LogEvent>, +x: Nat,
  st: M.Strict(log)
) -> M.Strict(M.stream(log, x)):
  strict_filter_rel(log, log, x, st)

def strict_feed_events(
  +log: +List<M.LogEvent>, +x: Nat, +after: Nat,
  st: M.Strict(log)
) -> M.Strict(M.feed_events(log, x, after)):
  strict_filter_after(
    M.stream(log, x), after, strict_stream(log, x, st)
  )

def take_n_zero(
  events: +List<M.LogEvent>
) -> {M.take_n(events, 0n) == Nil{} : +List<M.LogEvent>}:
  match events:
    case Nil{}:
      {==}
    case h <> t:
      {==}

def drop_n_zero(
  events: +List<M.LogEvent>
) -> {M.drop_n(events, 0n) == events : +List<M.LogEvent>}:
  match events:
    case Nil{}:
      {==}
    case h <> t:
      {==}

def take_drop_concat(
  events: +List<M.LogEvent>, lm: Nat
) -> {
  M.concat(M.take_n(events, 1n+lm), M.drop_n(events, 1n+lm)) == events
    : +List<M.LogEvent>
}:
  match events lm:
    case Nil{} _:
      {==}
    case +h <> +t 0n:
      %Equal.sym(
        +List<M.LogEvent>,
        M.take_n(t, 0n), Nil{},
        take_n_zero(t)
      ) : {
        h <> M.concat(_, M.drop_n(t, 0n)) == h <> t : +List<M.LogEvent>
      }
      %drop_n_zero(t) : {
        h <> M.drop_n(t, 0n) == h <> _ : +List<M.LogEvent>
      }
      {==}
    case +h <> +t 1n+lm2:
      %take_drop_concat(t, lm2) : {
        h <> M.concat(M.take_n(t, 1n+lm2), M.drop_n(t, 1n+lm2))
          == h <> _ : +List<M.LogEvent>
      }
      {==}

def feed_page_split_nonempty(
  +log: +List<M.LogEvent>, +x: Nat, +after: Nat, +lm: Nat,
  st: M.Strict(log),
  +ne_page: {
    M.nonempty(M.take_n(M.feed_events(log, x, after), 1n+lm))
      == True{} : Bool
  }
) -> {
  M.feed_events(log, x, after) ==
  M.concat(
    M.take_n(M.feed_events(log, x, after), 1n+lm),
    M.feed_events(
      log, x,
      M.last_seq_or(after, M.take_n(M.feed_events(log, x, after), 1n+lm))
    )
  ) : +List<M.LogEvent>
}:
  st_R = strict_feed_events(log, x, after, st)
  eq_drop = filter_after_take_drop(
    M.feed_events(log, x, after), lm, st_R
  )
  ag_R_after = filter_after_all_gt(M.stream(log, x), after)
  ag_p_after = all_gt_take_n(
    M.feed_events(log, x, after), 1n+lm, after, ag_R_after
  )
  lt_after_lastp = all_gt_last(
    M.take_n(M.feed_events(log, x, after), 1n+lm),
    after, ag_p_after, ne_page
  )
  eq_comp = filter_after_compose(
    M.stream(log, x), after,
    M.last_seq(M.take_n(M.feed_events(log, x, after), 1n+lm)),
    lt_after_lastp
  )
  eq_last_arg = last_seq_or_same(
    after, 0n,
    M.take_n(M.feed_events(log, x, after), 1n+lm),
    ne_page
  )
  eq_filter_next_last = Equal.cong(
    Nat, +List<M.LogEvent>,
    y => M.filter_after(M.stream(log, x), y),
    M.last_seq_or(after, M.take_n(M.feed_events(log, x, after), 1n+lm)),
    M.last_seq(M.take_n(M.feed_events(log, x, after), 1n+lm)),
    eq_last_arg
  )
  eq_filter_last_drop = Equal.trans(
    +List<M.LogEvent>,
    M.filter_after(
      M.stream(log, x),
      M.last_seq(M.take_n(M.feed_events(log, x, after), 1n+lm))
    ),
    M.filter_after(
      M.feed_events(log, x, after),
      M.last_seq(M.take_n(M.feed_events(log, x, after), 1n+lm))
    ),
    M.drop_n(M.feed_events(log, x, after), 1n+lm),
    eq_comp,
    eq_drop
  )
  eq_filter_next_drop = Equal.trans(
    +List<M.LogEvent>,
    M.filter_after(
      M.stream(log, x),
      M.last_seq_or(after, M.take_n(M.feed_events(log, x, after), 1n+lm))
    ),
    M.filter_after(
      M.stream(log, x),
      M.last_seq(M.take_n(M.feed_events(log, x, after), 1n+lm))
    ),
    M.drop_n(M.feed_events(log, x, after), 1n+lm),
    eq_filter_next_last,
    eq_filter_last_drop
  )
  eq_concat = take_drop_concat(M.feed_events(log, x, after), lm)
  eq_concat_filter = Equal.cong(
    +List<M.LogEvent>, +List<M.LogEvent>,
    y => M.concat(M.take_n(M.feed_events(log, x, after), 1n+lm), y),
    M.drop_n(M.feed_events(log, x, after), 1n+lm),
    M.filter_after(
      M.stream(log, x),
      M.last_seq_or(after, M.take_n(M.feed_events(log, x, after), 1n+lm))
    ),
    Equal.sym(
      +List<M.LogEvent>,
      M.filter_after(
        M.stream(log, x),
        M.last_seq_or(after, M.take_n(M.feed_events(log, x, after), 1n+lm))
      ),
      M.drop_n(M.feed_events(log, x, after), 1n+lm),
      eq_filter_next_drop
    )
  )
  Equal.trans(
    +List<M.LogEvent>,
    M.feed_events(log, x, after),
    M.concat(
      M.take_n(M.feed_events(log, x, after), 1n+lm),
      M.drop_n(M.feed_events(log, x, after), 1n+lm)
    ),
    M.concat(
      M.take_n(M.feed_events(log, x, after), 1n+lm),
      M.feed_events(
        log, x,
        M.last_seq_or(after, M.take_n(M.feed_events(log, x, after), 1n+lm))
      )
    ),
    Equal.sym(
      +List<M.LogEvent>,
      M.concat(
        M.take_n(M.feed_events(log, x, after), 1n+lm),
        M.drop_n(M.feed_events(log, x, after), 1n+lm)
      ),
      M.feed_events(log, x, after),
      eq_concat
    ),
    eq_concat_filter
  )

def empty_elim(P: Type, e: Empty) -> P:
  match e:

def fuel_for_plus(
  events: +List<M.LogEvent>, fuel: Nat,
  p: M.FuelFor(events, fuel)
) -> M.FuelFor(events, 1n+fuel):
  match events fuel:
    case Nil{} _:
      Unit{}
    case _ <> t 0n:
      empty_elim(M.FuelFor(t, 0n), p)
    case _ <> +t 1n+f:
      fuel_for_plus(t, f, p)

def fuel_filter_select(
  +e: M.LogEvent, +ft: +List<M.LogEvent>, +len_tail: Nat, keep: Bool,
  p_tail: M.FuelFor(ft, len_tail)
) -> M.FuelFor(M.select_if(e, ft, keep), 1n+len_tail):
  match keep:
    case True{}:
      p_tail
    case False{}:
      fuel_for_plus(ft, len_tail, p_tail)

def fuel_filter_after_len(
  events: +List<M.LogEvent>, +after: Nat
) -> M.FuelFor(M.filter_after(events, after), M.len(events)):
  match events:
    case Nil{}:
      Unit{}
    case +e <> +t:
      fuel_filter_select(
        e, M.filter_after(t, after), M.len(t),
        M.seq_is_after(e, after),
        fuel_filter_after_len(t, after)
      )

def fuel_filter_rel_len(
  events: +List<M.LogEvent>, +full: +List<M.LogEvent>, +x: Nat
) -> M.FuelFor(M.filter_rel(events, full, x), M.len(events)):
  match events:
    case Nil{}:
      Unit{}
    case +e <> +t:
      fuel_filter_select(
        e, M.filter_rel(t, full, x), M.len(t),
        M.relevant(full, x, e),
        fuel_filter_rel_len(t, full, x)
      )

def fuel_drop_prefix(
  prefix: +List<M.LogEvent>, fuel: Nat, +rest: +List<M.LogEvent>,
  p: M.FuelFor(M.concat(prefix, rest), fuel)
) -> M.FuelFor(rest, fuel):
  match prefix fuel:
    case Nil{} _:
      p
    case _ <> t 0n:
      empty_elim(M.FuelFor(rest, 0n), p)
    case _ <> +t 1n++g:
      fuel_for_plus(
        rest, g,
        fuel_drop_prefix(t, g, rest, p)
      )

def fuel_consume_concat(
  page: +List<M.LogEvent>, +rest: +List<M.LogEvent>, f: Nat,
  p: M.FuelFor(M.concat(page, rest), 1n+f),
  ne: {M.nonempty(page) == True{} : Bool}
) -> M.FuelFor(rest, f):
  match page:
    case Nil{}:
      false_eq_true_elim(M.FuelFor(rest, f), ne)
    case _ <> t:
      fuel_drop_prefix(t, f, rest, p)

def fuel_transport(
  +a: +List<M.LogEvent>, +b: +List<M.LogEvent>, +fuel: Nat,
  eq: {a == b : +List<M.LogEvent>},
  p: M.FuelFor(a, fuel)
) -> M.FuelFor(b, fuel):
  %eq : M.FuelFor(_, fuel)
  p

def fuel_page_step(
  +events: +List<M.LogEvent>, +page: +List<M.LogEvent>,
  +rest: +List<M.LogEvent>, +f: Nat,
  split_eq: {
    events == M.concat(page, rest) : +List<M.LogEvent>
  },
  p: M.FuelFor(events, 1n+f),
  ne: {M.nonempty(page) == True{} : Bool}
) -> M.FuelFor(rest, f):
  p_concat = fuel_transport(events, M.concat(page, rest), 1n+f, split_eq, p)
  fuel_consume_concat(page, rest, f, p_concat, ne)

def fuel_zero_nil(
  events: +List<M.LogEvent>, p: M.FuelFor(events, 0n)
) -> {events == Nil{} : +List<M.LogEvent>}:
  match events:
    case Nil{}:
      {==}
    case h <> t:
      empty_elim({h <> t == Nil{} : +List<M.LogEvent>}, p)

def fuel_filter_after_step(
  +e: M.LogEvent, +ft: +List<M.LogEvent>, f: Nat, keep: Bool,
  p_tail: M.FuelFor(ft, f)
) -> M.FuelFor(M.select_if(e, ft, keep), 1n+f):
  match keep:
    case True{}:
      p_tail
    case False{}:
      fuel_for_plus(ft, f, p_tail)

def fuel_filter_after_fuel(
  events: +List<M.LogEvent>, +after: Nat, fuel: Nat,
  p: M.FuelFor(events, fuel)
) -> M.FuelFor(M.filter_after(events, after), fuel):
  match events fuel:
    case Nil{} _:
      Unit{}
    case +h <> +t 0n:
      empty_elim(M.FuelFor(M.filter_after(h <> t, after), 0n), p)
    case +e <> +t 1n++f:
      fuel_filter_after_step(
        e, M.filter_after(t, after), f,
        M.seq_is_after(e, after),
        fuel_filter_after_fuel(t, after, f, p)
      )

def fuel_feed_events_len(
  +log: +List<M.LogEvent>, +x: Nat, +after: Nat
) -> M.FuelFor(M.feed_events(log, x, after), M.len(log)):
  p_stream = fuel_filter_rel_len(log, log, x)
  fuel_filter_after_fuel(
    M.stream(log, x), after, M.len(log), p_stream
  )

def read_all_go_eq(
  fuel: Nat, events: +List<M.LogEvent>, +after: Nat, +lm: Nat,
  bound: M.FuelFor(events, fuel)
) -> {
  M.read_all_go(fuel, events, after, 1n+lm) == events : +List<M.LogEvent>
}:
  match fuel events:
    case 0n _:
      Equal.sym(
        +List<M.LogEvent>, events, Nil{},
        fuel_zero_nil(events, bound)
      )
    case 1n+f Nil{}:
      {==}
    case 1n++f +h <> +t:
      +eq_concat = take_drop_concat(h <> t, lm)
      eq_concat_sym = Equal.sym(
        +List<M.LogEvent>,
        M.concat(
          M.take_n(h <> t, 1n+lm),
          M.drop_n(h <> t, 1n+lm)
        ),
        h <> t,
        eq_concat
      )
      p_concat = fuel_transport(
        h <> t,
        M.concat(
          M.take_n(h <> t, 1n+lm),
          M.drop_n(h <> t, 1n+lm)
        ),
        1n+f,
        eq_concat_sym,
        bound
      )
      p_drop = fuel_consume_concat(
        M.take_n(h <> t, 1n+lm),
        M.drop_n(h <> t, 1n+lm),
        f,
        p_concat,
        {==}
      )
      rec_eq = read_all_go_eq(
        f,
        M.drop_n(h <> t, 1n+lm),
        M.last_seq_or(after, M.take_n(h <> t, 1n+lm)),
        lm,
        p_drop
      )
      eq_concat_rec = Equal.cong(
        +List<M.LogEvent>, +List<M.LogEvent>,
        y => M.concat(M.take_n(h <> t, 1n+lm), y),
        M.read_all_go(
          f,
          M.drop_n(h <> t, 1n+lm),
          M.last_seq_or(after, M.take_n(h <> t, 1n+lm)),
          1n+lm
        ),
        M.drop_n(h <> t, 1n+lm),
        rec_eq
      )
      Equal.trans(
        +List<M.LogEvent>,
        M.concat(
          M.take_n(h <> t, 1n+lm),
          M.read_all_go(
            f,
            M.drop_n(h <> t, 1n+lm),
            M.last_seq_or(after, M.take_n(h <> t, 1n+lm)),
            1n+lm
          )
        ),
        M.concat(
          M.take_n(h <> t, 1n+lm),
          M.drop_n(h <> t, 1n+lm)
        ),
        h <> t,
        eq_concat_rec,
        eq_concat
      )

def Laws.feed_cursor(log, x, limit, positive, st):
  match limit:
    case 0n:
      false_eq_true_elim(
        {
          M.read_all(log, x, 0n, 0n, M.len(log)) ==
          M.page_events(M.feed(log, x, 0n, None{}))
            : +List<M.LogEvent>
        },
        positive
      )
    case 1n+lm:
      p_fuel = fuel_feed_events_len(log, x, 0n)
      read_all_go_eq(
        M.len(log), M.feed_events(log, x, 0n), 0n, lm, p_fuel
      )
