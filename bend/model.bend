import Base

# A tiny, pure model of Zirkular's event log, feed, and status order.

type EventKind is Data:
  Created{}
  Assigned{}
  Commented{}
  Ranked{}

type LogEvent is Data:
  Ev{seq: Nat, actor: Nat, issue: Nat, kind: EventKind}

def seq_of(e: LogEvent) -> Nat:
  match e:
    case Ev{s, _, _, _}:
      s

type Page is Data:
  Page{events: +List<LogEvent>, next: Nat}

# ---------- generic event-list helpers ----------

def last_seq_or(+d: Nat, events: +List<LogEvent>) -> Nat:
  match events:
    case Nil{}:
      d
    case Ev{s, _, _, _} <> Nil{}:
      s
    case Ev{_, _, _, _} <> +t:
      last_seq_or(d, t)

def last_seq(events: +List<LogEvent>) -> Nat:
  last_seq_or(0n, events)

def nonempty(events: +List<LogEvent>) -> Bool:
  match events:
    case Nil{}:
      False{}
    case _ <> _:
      True{}

def len(events: +List<LogEvent>) -> Nat:
  match events:
    case Nil{}:
      0n
    case _ <> t:
      1n+len(t)

def take_n(events: +List<LogEvent>, n: Nat) -> +List<LogEvent>:
  match events:
    case Nil{}:
      Nil{}
    case h <> t:
      match n:
        case 0n:
          Nil{}
        case 1n+p:
          h <> take_n(t, p)

def drop_n(events: +List<LogEvent>, n: Nat) -> +List<LogEvent>:
  match events:
    case Nil{}:
      Nil{}
    case h <> t:
      match n:
        case 0n:
          h <> t
        case 1n+p:
          drop_n(t, p)

def concat(
  events: +List<LogEvent>, +rest: +List<LogEvent>
) -> +List<LogEvent>:
  match events:
    case Nil{}:
      rest
    case h <> t:
      h <> concat(t, rest)

# ---------- append ----------

def append_ev(events: +List<LogEvent>, +ev: LogEvent) -> +List<LogEvent>:
  match events:
    case Nil{}:
      [ev]
    case h <> t:
      h <> append_ev(t, ev)

def append(
  +events: +List<LogEvent>, actor: Nat, issue: Nat, kind: EventKind
) -> +List<LogEvent>:
  ev : LogEvent = Ev{1n+last_seq(events), actor, issue, kind}
  append_ev(events, ev)

# ---------- order/seq predicates ----------

def is_strict_step(prev: Nat, s: Nat, rest_ok: Bool) -> Bool:
  Bool.and(Nat.is_lt(prev, s), rest_ok)

def is_strict_tail(events: +List<LogEvent>, prev: Nat) -> Bool:
  match events:
    case Nil{}:
      True{}
    case Ev{+s, _, _, _} <> t:
      is_strict_step(prev, s, is_strict_tail(t, s))

def is_strict(events: +List<LogEvent>) -> Bool:
  match events:
    case Nil{}:
      True{}
    case Ev{s, _, _, _} <> t:
      is_strict_tail(t, s)

def all_lt_step(s: Nat, n: Nat, rest_ok: Bool) -> Bool:
  Bool.and(Nat.is_lt(s, n), rest_ok)

def all_lt(events: +List<LogEvent>, +n: Nat) -> Bool:
  match events:
    case Nil{}:
      True{}
    case Ev{s, _, _, _} <> t:
      all_lt_step(s, n, all_lt(t, n))


# Proof-friendly (type-valued) versions of the predicates above.
def StrictFrom(+prev: Nat, events: +List<LogEvent>) -> Data:
  match events:
    case Nil{}:
      Unit
    case e <> rest:
      +Sigma<&2, &2, {Nat.is_lt(prev, seq_of(e)) == True{} : Bool}, _ => StrictFrom(seq_of(e), rest)>

def Strict(events: +List<LogEvent>) -> Data:
  match events:
    case Nil{}:
      Unit
    case e <> rest:
      StrictFrom(seq_of(e), rest)

def AllLt(events: +List<LogEvent>, +n: Nat) -> Type:
  match events:
    case Nil{}:
      Unit
    case Ev{+s, _, _, _} <> rest:
      {Nat.is_lt(s, n) == True{} : Bool} & AllLt(rest, n)

def AllGt(events: +List<LogEvent>, +n: Nat) -> Type:
  match events:
    case Nil{}:
      Unit
    case e <> rest:
      {Nat.is_lt(n, seq_of(e)) == True{} : Bool} & AllGt(rest, n)

def FuelFor(events: +List<LogEvent>, fuel: Nat) -> Type:
  match events:
    case Nil{}:
      Unit
    case _ <> rest:
      match fuel:
        case 0n:
          Empty
        case 1n+f:
          FuelFor(rest, f)

# ---------- feed ----------

def kind_involves(kind: EventKind) -> Bool:
  match kind:
    case Created{}:
      True{}
    case Assigned{}:
      True{}
    case Commented{}:
      True{}
    case Ranked{}:
      False{}

def involved_step(x: Nat, issue: Nat, e: LogEvent, rest: Bool) -> Bool:
  match e:
    case Ev{_, actor, e_issue, kind}:
      Bool.or(
        Bool.and(
          Bool.and(Nat.is_eq(actor, x), Nat.is_eq(e_issue, issue)),
          kind_involves(kind)
        ),
        rest
      )

def involved(events: +List<LogEvent>, +x: Nat, +issue: Nat) -> Bool:
  match events:
    case Nil{}:
      False{}
    case e <> t:
      involved_step(x, issue, e, involved(t, x, issue))

def keep_event(
  full: +List<LogEvent>, +x: Nat, +after: Nat, e: LogEvent
) -> Bool:
  match e:
    case Ev{s, actor, issue, kind}:
      Bool.and(
        Bool.and(Nat.is_gt(s, after), Bool.not(Nat.is_eq(actor, x))),
        involved(full, x, issue)
      )

def select_if(
  e: LogEvent, rest: +List<LogEvent>, keep: Bool
) -> +List<LogEvent>:
  match keep:
    case True{}:
      e <> rest
    case False{}:
      rest

def select_events(
  events: +List<LogEvent>, +full: +List<LogEvent>, +x: Nat, +after: Nat
) -> +List<LogEvent>:
  match events:
    case Nil{}:
      Nil{}
    case +e <> t:
      select_if(e, select_events(t, full, x, after), keep_event(full, x, after, e))

def relevant(full: +List<LogEvent>, +x: Nat, e: LogEvent) -> Bool:
  match e:
    case Ev{_, actor, issue, _}:
      Bool.and(Bool.not(Nat.is_eq(actor, x)), involved(full, x, issue))

def filter_rel(
  events: +List<LogEvent>, +full: +List<LogEvent>, +x: Nat
) -> +List<LogEvent>:
  match events:
    case Nil{}:
      Nil{}
    case +e <> t:
      select_if(e, filter_rel(t, full, x), relevant(full, x, e))

def stream(
  +log: +List<LogEvent>, +x: Nat
) -> +List<LogEvent>:
  filter_rel(log, log, x)

def seq_is_after(e: LogEvent, after: Nat) -> Bool:
  Nat.is_lt(after, seq_of(e))

def filter_after_if(
  e: LogEvent, rest: +List<LogEvent>, keep: Bool
) -> +List<LogEvent>:
  select_if(e, rest, keep)

def filter_after(
  events: +List<LogEvent>, +after: Nat
) -> +List<LogEvent>:
  match events:
    case Nil{}:
      Nil{}
    case +e <> t:
      select_if(e, filter_after(t, after), seq_is_after(e, after))

def feed_events(
  +log: +List<LogEvent>, +x: Nat, +after: Nat
) -> +List<LogEvent>:
  filter_after(stream(log, x), after)

def feed_page(+events: +List<LogEvent>, +after: Nat) -> Page:
  Page{events, last_seq_or(after, events)}

# limit = None{} means unbounded; Some{n} means at most n.
def feed(
  +log: +List<LogEvent>, +x: Nat, +after: Nat, limit: Maybe<Nat>
) -> Page:
  match limit:
    case None{}:
      feed_page(feed_events(log, x, after), after)
    case Some{n}:
      feed_page(take_n(feed_events(log, x, after), n), after)

def page_events(p: Page) -> +List<LogEvent>:
  match p:
    case Page{events, _}:
      events

def page_next(p: Page) -> Nat:
  match p:
    case Page{_, next}:
      next

def read_all_go(
  fuel: Nat, events: +List<LogEvent>, +after: Nat, +limit: Nat
) -> +List<LogEvent>:
  match fuel:
    case 0n:
      Nil{}
    case 1n+f:
      match events:
        case Nil{}:
          Nil{}
        case +h <> +t:
          concat(
            take_n(h <> t, limit),
            read_all_go(
              f,
              drop_n(h <> t, limit),
              last_seq_or(after, take_n(h <> t, limit)),
              limit
            )
          )

def read_all(
  +log: +List<LogEvent>, +x: Nat, +after: Nat, +limit: Nat, fuel: Nat
) -> +List<LogEvent>:
  read_all_go(fuel, feed_events(log, x, after), after, limit)

# ---------- move ----------

def remove_step(
  h: Nat, t: +List<Nat>, rest: +List<Nat>, same: Bool
) -> +List<Nat>:
  match same:
    case True{}:
      t
    case False{}:
      h <> rest

def remove_first(events: +List<Nat>, +id: Nat) -> +List<Nat>:
  match events:
    case Nil{}:
      Nil{}
    case +h <> +t:
      remove_step(h, t, remove_first(t, id), Nat.is_eq(h, id))

def insert_tail(
  +t: +List<Nat>, id: Nat, rest: +List<Nat>, same: Bool
) -> +List<Nat>:
  match same:
    case True{}:
      id <> t
    case False{}:
      rest

def insert_step(
  h: Nat, t: +List<Nat>, id: Nat, rest: +List<Nat>, same: Bool
) -> +List<Nat>:
  h <> insert_tail(t, id, rest, same)

def insert_after_id(
  events: +List<Nat>, +id: Nat, +after: Nat
) -> +List<Nat>:
  match events:
    case Nil{}:
      [id]
    case +h <> +t:
      insert_step(h, t, id, insert_after_id(t, id, after), Nat.is_eq(h, after))

def insert_after(
  events: +List<Nat>, +id: Nat, after: Maybe<Nat>
) -> +List<Nat>:
  match after:
    case None{}:
      id <> events
    case Some{a}:
      insert_after_id(events, id, a)

def move(
  order: +List<Nat>, +id: Nat, after: Maybe<Nat>
) -> +List<Nat>:
  insert_after(remove_first(order, id), id, after)

# ---------- move predicates ----------

def len_nat(events: +List<Nat>) -> Nat:
  match events:
    case Nil{}:
      0n
    case _ <> t:
      1n+len_nat(t)

def NoId(events: +List<Nat>, +id: Nat) -> Type:
  match events:
    case Nil{}:
      Unit
    case h <> rest:
      {Nat.is_eq(h, id) == False{} : Bool} & NoId(rest, id)

def mem(events: +List<Nat>, +x: Nat) -> Bool:
  match events:
    case Nil{}:
      False{}
    case h <> t:
      Bool.or(Nat.is_eq(h, x), mem(t, x))

def head_is(events: +List<Nat>, +id: Nat) -> Bool:
  match events:
    case Nil{}:
      False{}
    case h <> _:
      Nat.is_eq(h, id)

def followed_by(events: +List<Nat>, +a: Nat, +id: Nat) -> Bool:
  match events:
    case Nil{}:
      False{}
    case h <> +t:
      Bool.or(
        Bool.and(Nat.is_eq(h, a), head_is(t, id)),
        followed_by(t, a, id)
      )

# ---------- example ----------

def show_kind(k: EventKind) -> String:
  match k:
    case Created{}:
      "created"
    case Assigned{}:
      "assigned"
    case Commented{}:
      "commented"
    case Ranked{}:
      "ranked"

def show_event(e: LogEvent) -> String:
  match e:
    case Ev{s, actor, issue, kind}:
      "Ev{" ++ Nat.show(s) ++ "," ++ Nat.show(actor) ++ "," ++
      Nat.show(issue) ++ "," ++ show_kind(kind) ++ "}"

def show_events_prefix(events: +List<LogEvent>) -> String:
  match events:
    case Nil{}:
      ""
    case e <> Nil{}:
      show_event(e)
    case e <> t:
      show_event(e) ++ " " ++ show_events_prefix(t)

def show_events(events: +List<LogEvent>) -> String:
  "[" ++ show_events_prefix(events) ++ "]"

def show_nat_prefix(xs: +List<Nat>) -> String:
  match xs:
    case Nil{}:
      ""
    case h <> Nil{}:
      Nat.show(h)
    case h <> t:
      Nat.show(h) ++ " " ++ show_nat_prefix(t)

def show_nats(xs: +List<Nat>) -> String:
  "[" ++ show_nat_prefix(xs) ++ "]"

def example() -> String:
  log0 : +List<LogEvent> = append(Nil{}, 1n, 10n, Created{})
  log1 : +List<LogEvent> = append(log0, 2n, 10n, Commented{})
  log2 : +List<LogEvent> = append(log1, 3n, 10n, Commented{})
  +log3 : +List<LogEvent> = append(log2, 2n, 11n, Created{})
  +page : Page = feed(log3, 2n, 0n, Some{1n})
  full : Page = feed(log3, 2n, 0n, None{})
  order0 : +List<Nat> = [1n, 2n, 3n]
  moved : +List<Nat> = move(order0, 3n, Some{1n})
  "log: " ++ show_events(log3) ++ "\n" ++
  "page 1: " ++ show_events(page_events(page)) ++
  " next=" ++ Nat.show(page_next(page)) ++ "\n" ++
  "x=2 full feed: " ++ show_events(page_events(full)) ++ "\n" ++
  "read_all x=2 limit 1: " ++
  show_events(read_all(log3, 2n, 0n, 1n, len(log3))) ++ "\n" ++
  "1 is involved in 10: " ++ Bool.show(involved(log3, 1n, 10n)) ++ "\n" ++
  "move [1 2 3], 3 after 1: " ++ show_nats(moved)

def main() -> IO(Unit):
  do IO<Unit>:
    IO.print(example())
