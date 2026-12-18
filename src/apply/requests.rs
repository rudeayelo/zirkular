//! Requests (an agent asks a human) and pausing issues.

use super::tracker::{find_issue, text_field, title_field};
use super::{required, Decision, Who};
use crate::error::{Error, Result};
use crate::events::{self, IssuePaused, RequestAnswered, RequestCreated};
use crate::model::{
    AnswerDraft, AnswerKind, Kind, MemberId, RequestKind, RequestOption, RequestState, MAX_OPTIONS,
    MIN_OPTIONS,
};
use crate::store::Tx;

const MAX_OPTION_CHARS: usize = 300;

/// The human a request is addressed to.
fn resolve_addressee(tx: &mut dyn Tx, id: &str) -> Result<MemberId> {
    match tx.member(id)? {
        Some(m) if m.kind == Kind::Human && m.revoked_at.is_none() => Ok(m.id),
        _ => Err(Error::Unprocessable(format!(
            "{id} is not an active human to ask"
        ))),
    }
}

fn valid_options(kind: RequestKind, options: &[RequestOption]) -> Result<Vec<RequestOption>> {
    if kind != RequestKind::Choice {
        if options.is_empty() {
            return Ok(vec![]);
        }
        return Err(Error::Invalid("only choice requests take options".into()));
    }
    if !(MIN_OPTIONS..=MAX_OPTIONS).contains(&options.len()) {
        return Err(Error::Invalid(format!(
            "a choice needs {MIN_OPTIONS} to {MAX_OPTIONS} options"
        )));
    }
    options
        .iter()
        .map(|option| {
            let label = required(&option.label, "option label")?;
            if label.chars().count() > MAX_OPTION_CHARS {
                return Err(Error::Invalid(format!(
                    "an option label must have at most {MAX_OPTION_CHARS} characters"
                )));
            }
            Ok(RequestOption {
                label,
                recommended: option.recommended,
            })
        })
        .collect()
}

#[allow(clippy::too_many_arguments)]
pub(super) fn create_request(
    tx: &mut dyn Tx,
    who: &Who,
    now: i64,
    issue_key: &str,
    to: &str,
    kind: RequestKind,
    title: &str,
    body: &str,
    options: &[RequestOption],
) -> Result<Decision> {
    let issue = find_issue(tx, issue_key)?;
    let payload = RequestCreated {
        id: format!("r_{}", crate::auth::random_hex(6)),
        to: resolve_addressee(tx, to)?,
        kind,
        title: title_field(title)?,
        body: text_field(body, "body")?,
        options: valid_options(kind, options)?,
    };
    Ok(Decision {
        events: vec![who.event_on(now, events::REQUEST_CREATED, Some(&issue.key), &payload)?],
        ..Decision::default()
    })
}

fn nonempty_text(answer: &AnswerDraft) -> Result<String> {
    match answer.text.as_deref().map(str::trim) {
        Some(text) if !text.is_empty() => Ok(text.to_string()),
        _ => Err(Error::Invalid("text is required".into())),
    }
}

/// The answer as recorded, or why it does not fit the request.
fn fitted_answer(
    kind: RequestKind,
    options: &[RequestOption],
    answer: &AnswerDraft,
) -> Result<AnswerDraft> {
    let mismatch = || {
        Err(Error::Invalid(format!(
            "this answer does not fit a {} request",
            kind.as_str()
        )))
    };
    let note = answer
        .note
        .as_deref()
        .map(str::trim)
        .filter(|n| !n.is_empty())
        .map(str::to_string);
    let draft = |kind, index, text, note| AnswerDraft {
        kind,
        index,
        text,
        note,
    };
    match (kind, answer.kind) {
        (RequestKind::Approval, AnswerKind::Approve | AnswerKind::Reject) => {
            Ok(draft(answer.kind, None, None, note))
        }
        (RequestKind::Choice, AnswerKind::Choose) => match answer.index {
            Some(index) if index < options.len() => {
                Ok(draft(AnswerKind::Choose, Some(index), None, None))
            }
            _ => Err(Error::Invalid(format!(
                "index must be 0 to {}",
                options.len().saturating_sub(1)
            ))),
        },
        (RequestKind::Choice, AnswerKind::Other) => Ok(draft(
            AnswerKind::Other,
            None,
            Some(nonempty_text(answer)?),
            None,
        )),
        (RequestKind::Question, AnswerKind::Answer) => Ok(draft(
            AnswerKind::Answer,
            None,
            Some(nonempty_text(answer)?),
            None,
        )),
        _ => mismatch(),
    }
}

pub(super) fn answer_request(
    tx: &mut dyn Tx,
    who: &Who,
    now: i64,
    id: &str,
    answer: &AnswerDraft,
) -> Result<Decision> {
    who.require_human()?;
    let request = tx
        .request(id)?
        .ok_or_else(|| Error::NotFound(format!("request {id} not found")))?;
    if request.to != who.id {
        return Err(Error::Forbidden(
            "only the human a request is addressed to can answer it".into(),
        ));
    }
    if request.state == RequestState::Answered {
        return Err(Error::Conflict("this request was already answered".into()));
    }
    let fitted = fitted_answer(request.kind, &request.options, answer)?;
    let label = fitted
        .index
        .and_then(|i| request.options.get(i))
        .map(|o| o.label.clone());
    let payload = RequestAnswered {
        id: request.id,
        request_type: Some(request.kind),
        label,
        answer: fitted,
    };
    Ok(Decision {
        events: vec![who.event_on(
            now,
            events::REQUEST_ANSWERED,
            Some(&request.issue_key),
            &payload,
        )?],
        ..Decision::default()
    })
}

/// Pausing changes nothing a writer may do; it tells the people and agents on
/// the issue to stop. Pausing a paused issue is not a change.
pub(super) fn set_paused(
    tx: &mut dyn Tx,
    who: &Who,
    now: i64,
    key: &str,
    paused: bool,
) -> Result<Decision> {
    who.require_human()?;
    let issue = find_issue(tx, key)?;
    if issue.paused_at.is_some() == paused {
        return Ok(Decision::default());
    }
    let kind = if paused {
        events::ISSUE_PAUSED
    } else {
        events::ISSUE_RESUMED
    };
    Ok(Decision {
        events: vec![who.event_on(now, kind, Some(&issue.key), &IssuePaused {})?],
        ..Decision::default()
    })
}

#[cfg(test)]
mod tests {
    use super::super::fixtures::{payload_id, Team, T0};
    use crate::model::{
        Actor, AnswerDraft, AnswerKind, Command, RequestKind, RequestOption, RequestState,
    };
    use crate::store::{RequestFilter, Store};

    fn ask(team: &Team, kind: RequestKind, options: &[&str]) -> Command {
        Command::CreateRequest {
            issue_key: team.issue.clone(),
            to: team.bo.clone(),
            kind,
            title: "Which one?".into(),
            body: "Because".into(),
            options: options
                .iter()
                .map(|label| RequestOption {
                    label: (*label).into(),
                    recommended: false,
                })
                .collect(),
        }
    }

    fn answer(kind: AnswerKind, index: Option<usize>, text: Option<&str>) -> AnswerDraft {
        AnswerDraft {
            kind,
            index,
            text: text.map(str::to_string),
            note: None,
        }
    }

    fn bo(team: &Team) -> Actor {
        Actor::Member(team.bo.clone())
    }

    /// Asks as the agent and returns the request id.
    fn asked(team: &Team, kind: RequestKind, options: &[&str]) -> String {
        let events = team
            .run(&team.agent(), ask(team, kind, options), T0)
            .unwrap();
        payload_id(&events[0])
    }

    #[test]
    fn an_agent_asks_a_human_and_the_issue_shows_it_pending() {
        let team = Team::new();
        let id = asked(&team, RequestKind::Choice, &["A", "B"]);
        let request = team.store.request(&id).unwrap().unwrap();
        assert_eq!(request.from, team.bot);
        assert_eq!(request.to, team.bo);
        assert_eq!(request.state, RequestState::Pending);
        assert_eq!(request.issue_key, team.issue);
        assert_eq!(team.store.issue_requests(&team.issue).unwrap().len(), 1);
    }

    #[test]
    fn requests_go_to_active_humans_only() {
        let team = Team::new();
        let to = |id: &str| Command::CreateRequest {
            issue_key: team.issue.clone(),
            to: id.into(),
            kind: RequestKind::Question,
            title: "Which one?".into(),
            body: String::new(),
            options: vec![],
        };
        assert_eq!(
            team.refused(&team.agent(), to(&team.bot), T0),
            "unprocessable"
        );
        assert_eq!(
            team.refused(&team.agent(), to("ghost"), T0),
            "unprocessable"
        );
        team.run(
            &team.human(),
            Command::RevokeMember {
                id: team.bo.clone(),
            },
            T0,
        )
        .unwrap();
        assert_eq!(
            team.refused(&team.agent(), to(&team.bo), T0),
            "unprocessable"
        );
    }

    #[test]
    fn a_choice_has_two_to_nine_options_and_others_have_none() {
        let team = Team::new();
        let nine = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
        let ten = [nine.as_slice(), &["10"]].concat();
        assert_eq!(
            team.refused(
                &team.agent(),
                ask(&team, RequestKind::Choice, &["only"]),
                T0
            ),
            "invalid"
        );
        assert_eq!(
            team.refused(&team.agent(), ask(&team, RequestKind::Choice, &ten), T0),
            "invalid"
        );
        assert_eq!(
            team.refused(
                &team.agent(),
                ask(&team, RequestKind::Question, &["A", "B"]),
                T0
            ),
            "invalid"
        );
        team.run(&team.agent(), ask(&team, RequestKind::Choice, &nine), T0)
            .unwrap();
    }

    #[test]
    fn a_human_chooses_another_answer_and_the_request_is_answered_once() {
        let team = Team::new();
        let id = asked(&team, RequestKind::Choice, &["A", "B"]);
        let other = Command::AnswerRequest {
            id: id.clone(),
            answer: answer(AnswerKind::Other, None, Some("Neither")),
        };
        team.run(&bo(&team), other.clone(), T0 + 5).unwrap();

        let request = team.store.request(&id).unwrap().unwrap();
        assert_eq!(request.state, RequestState::Answered);
        let recorded = request.answer.unwrap();
        assert_eq!(recorded.draft.text.as_deref(), Some("Neither"));
        assert_eq!((recorded.by, recorded.at), (team.bo.clone(), T0 + 5));
        assert_eq!(team.refused(&bo(&team), other, T0 + 6), "conflict");
    }

    #[test]
    fn only_the_addressed_human_answers_and_agents_never_do() {
        let team = Team::new();
        let id = asked(&team, RequestKind::Question, &[]);
        let reply = Command::AnswerRequest {
            id,
            answer: answer(AnswerKind::Answer, None, Some("yes")),
        };
        assert_eq!(team.refused(&team.agent(), reply.clone(), T0), "human_only");
        assert_eq!(team.refused(&team.human(), reply.clone(), T0), "forbidden");
        team.run(&bo(&team), reply, T0).unwrap();
    }

    #[test]
    fn answers_must_fit_the_request() {
        let team = Team::new();
        let choice = asked(&team, RequestKind::Choice, &["A", "B"]);
        let question = asked(&team, RequestKind::Question, &[]);
        let approval = asked(&team, RequestKind::Approval, &[]);
        let bad = [
            (&choice, answer(AnswerKind::Choose, Some(2), None)),
            (&choice, answer(AnswerKind::Choose, None, None)),
            (&choice, answer(AnswerKind::Other, None, Some("  "))),
            (&choice, answer(AnswerKind::Approve, None, None)),
            (&question, answer(AnswerKind::Answer, None, Some(""))),
            (&question, answer(AnswerKind::Approve, None, None)),
            (&approval, answer(AnswerKind::Answer, None, Some("ok"))),
        ];
        for (id, answer) in bad {
            let command = Command::AnswerRequest {
                id: id.clone(),
                answer,
            };
            assert_eq!(
                team.refused(&bo(&team), command.clone(), T0),
                "invalid",
                "{command:?}"
            );
        }
        let ok = [
            (&choice, answer(AnswerKind::Choose, Some(1), None)),
            (&question, answer(AnswerKind::Answer, None, Some("because"))),
            (
                &approval,
                AnswerDraft {
                    note: Some("go".into()),
                    ..answer(AnswerKind::Reject, None, None)
                },
            ),
        ];
        for (id, answer) in ok {
            team.run(
                &bo(&team),
                Command::AnswerRequest {
                    id: id.clone(),
                    answer,
                },
                T0,
            )
            .unwrap();
        }
        assert_eq!(
            team.refused(
                &bo(&team),
                Command::AnswerRequest {
                    id: "r_missing".into(),
                    answer: answer(AnswerKind::Approve, None, None)
                },
                T0
            ),
            "not_found"
        );
    }

    #[test]
    fn an_answer_event_says_what_was_asked_and_which_option_was_chosen() {
        let team = Team::new();
        let id = asked(&team, RequestKind::Choice, &["SQLite", "Postgres"]);
        let events = team
            .run(
                &bo(&team),
                Command::AnswerRequest {
                    id,
                    answer: answer(AnswerKind::Choose, Some(1), None),
                },
                T0,
            )
            .unwrap();
        assert_eq!(events[0].payload["request_type"], "choice");
        assert_eq!(events[0].payload["kind"], "choose");
        assert_eq!(events[0].payload["index"], 1);
        assert_eq!(events[0].payload["label"], "Postgres");
    }

    #[test]
    fn humans_pause_and_resume_but_agents_cannot() {
        let team = Team::new();
        let pause = Command::PauseIssue {
            key: team.issue.clone(),
        };
        let resume = Command::ResumeIssue {
            key: team.issue.clone(),
        };
        assert_eq!(team.refused(&team.agent(), pause.clone(), T0), "human_only");
        assert_eq!(
            team.refused(&team.agent(), resume.clone(), T0),
            "human_only"
        );

        assert_eq!(
            team.run(&team.human(), pause.clone(), T0 + 1)
                .unwrap()
                .len(),
            1
        );
        let issue = team.store.issue(&team.issue).unwrap().unwrap();
        assert_eq!(issue.paused_by, Some(team.ana.clone()));
        assert_eq!(issue.paused_at, Some(T0 + 1));
        assert!(team.run(&team.human(), pause, T0 + 2).unwrap().is_empty());

        team.run(&team.human(), resume.clone(), T0 + 3).unwrap();
        let issue = team.store.issue(&team.issue).unwrap().unwrap();
        assert_eq!((issue.paused_by, issue.paused_at), (None, None));
        assert!(team.run(&team.human(), resume, T0 + 4).unwrap().is_empty());
    }

    #[test]
    fn deleting_an_issue_takes_its_pending_requests_out_of_every_inbox() {
        let team = Team::new();
        let id = asked(&team, RequestKind::Approval, &[]);
        let inbox = || {
            let filter = RequestFilter {
                to: Some(team.bo.clone()),
                state: Some(RequestState::Pending),
                ..RequestFilter::default()
            };
            team.store.requests(&filter).unwrap().len()
        };
        assert_eq!(inbox(), 1);

        team.run(
            &team.agent(),
            Command::DeleteIssue {
                key: team.issue.clone(),
            },
            T0 + 1,
        )
        .unwrap();

        assert!(team.store.request(&id).unwrap().is_none());
        assert_eq!(inbox(), 0);
        assert!(team.store.issue(&team.issue).unwrap().is_none());
    }

    #[test]
    fn a_paused_issue_still_takes_writes() {
        let team = Team::new();
        team.run(
            &team.human(),
            Command::PauseIssue {
                key: team.issue.clone(),
            },
            T0,
        )
        .unwrap();
        team.run(
            &team.agent(),
            Command::CreateComment {
                issue_key: team.issue.clone(),
                body: "still working".into(),
            },
            T0,
        )
        .unwrap();
    }
}
