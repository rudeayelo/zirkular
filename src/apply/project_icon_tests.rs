use crate::apply::fixtures::{payload_id, Team, T0};
use crate::events;
use crate::model::{Command, Project, PROJECT_ICONS};
use crate::store::Store;

fn shared(team: &Team) -> Project {
    team.store
        .projects()
        .unwrap()
        .into_iter()
        .find(|p| p.key == "TST")
        .unwrap()
}

fn set(team: &Team, project: &Project, icon: &str) -> Command {
    let _ = team;
    Command::UpdateProject {
        id: project.id.clone(),
        name: None,
        icon: Some(icon.into()),
    }
}

#[test]
fn an_icon_is_set_changed_and_cleared_with_from_and_to_and_a_no_op_writes_nothing() {
    let team = Team::new();
    let project = shared(&team);
    assert_eq!(project.icon, None);

    let first = team
        .run(&team.human(), set(&team, &project, "rocket"), T0)
        .unwrap();
    assert_eq!(first.len(), 1);
    assert_eq!(first[0].kind, events::PROJECT_UPDATED);
    assert_eq!(first[0].payload["icon"]["from"], "");
    assert_eq!(first[0].payload["icon"]["to"], "rocket");
    assert!(first[0].payload.get("name").is_none());
    assert_eq!(shared(&team).icon.as_deref(), Some("rocket"));

    let same = team
        .run(&team.human(), set(&team, &project, "rocket"), T0)
        .unwrap();
    assert!(same.is_empty());

    let other = team
        .run(&team.agent(), set(&team, &project, "house"), T0)
        .unwrap();
    assert_eq!(other[0].payload["icon"]["from"], "rocket");
    assert_eq!(shared(&team).icon.as_deref(), Some("house"));

    let cleared = team
        .run(&team.human(), set(&team, &project, ""), T0)
        .unwrap();
    assert_eq!(cleared[0].payload["icon"]["to"], "");
    assert_eq!(shared(&team).icon, None);
    let again = team
        .run(&team.human(), set(&team, &project, ""), T0)
        .unwrap();
    assert!(again.is_empty());
}

#[test]
fn an_unknown_icon_is_refused_and_the_error_names_what_fits() {
    let team = Team::new();
    let project = shared(&team);
    let error = team
        .run(&team.human(), set(&team, &project, "unicorn"), T0)
        .unwrap_err();
    assert_eq!(error.code(), "invalid");
    let message = error.to_string();
    assert!(message.contains("unicorn"), "{message}");
    assert!(message.contains(PROJECT_ICONS[1]), "{message}");
    assert_eq!(shared(&team).icon, None);
}

#[test]
fn a_personal_project_keeps_its_lock_and_refuses_an_icon() {
    let team = Team::new();
    let personal = team
        .store
        .projects()
        .unwrap()
        .into_iter()
        .find(|p| p.owner_id.as_deref() == Some(team.ana.as_str()))
        .unwrap();
    let error = team
        .run(&team.human(), set(&team, &personal, "rocket"), T0)
        .unwrap_err();
    assert_eq!(error.code(), "unprocessable");
    assert!(error.to_string().contains("lock"), "{error}");
    // Clearing what it never had is the same refusal, not a silent pass.
    assert!(team
        .run(&team.human(), set(&team, &personal, ""), T0)
        .is_err());
}

#[test]
fn a_deleted_and_restored_project_keeps_its_icon() {
    let team = Team::new();
    let project = shared(&team);
    team.run(&team.human(), set(&team, &project, "trophy"), T0)
        .unwrap();
    team.run(
        &team.human(),
        Command::DeleteProject {
            id: project.id.clone(),
        },
        T0 + 1,
    )
    .unwrap();
    assert!(team.store.project_by_id(&project.id).unwrap().is_none());
    let restored = team
        .run(
            &team.human(),
            Command::RestoreProject {
                id: project.id.clone(),
            },
            T0 + 2,
        )
        .unwrap();
    assert_eq!(payload_id(&restored[0]), project.id);
    assert_eq!(shared(&team).icon.as_deref(), Some("trophy"));
}
