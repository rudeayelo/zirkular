//! Personal projects over HTTP: who sees what, and who may change who is in.

use std::sync::Arc;

use axum::body::Body;
use axum::http::{header, Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;
use zirkular::apply::apply;
use zirkular::auth;
use zirkular::model::{Actor, Command};
use zirkular::server::router;
use zirkular::store::SqliteStore;

struct Client {
    store: Arc<SqliteStore>,
    token: String,
    id: String,
    /// A human signs in with a session cookie; an agent sends its token.
    human: bool,
}

impl Client {
    fn app() -> Client {
        let store = Arc::new(SqliteStore::open_in_memory().unwrap());
        Client::join(&store, "Tenex")
    }

    /// Another agent on the same server.
    fn another(&self, name: &str) -> Client {
        Client::join(&self.store, name)
    }

    fn join(store: &Arc<SqliteStore>, name: &str) -> Client {
        let events = apply(
            &**store,
            &Actor::System,
            Command::JoinAgent {
                name: name.into(),
                avatar: "orbit".into(),
            },
        )
        .unwrap();
        let id = events[0].payload["id"].as_str().unwrap().to_string();
        let token = auth::mint_token(&**store, &id, 1).unwrap();
        Client {
            store: store.clone(),
            token,
            id,
            human: false,
        }
    }

    /// A human on the same server.
    fn human(&self, name: &str) -> Client {
        let events = apply(
            &*self.store,
            &Actor::System,
            Command::JoinHuman {
                name: name.into(),
                email: format!("{}@example.com", name.replace(' ', ".")),
                role: None,
                password_hash: "x".into(),
            },
        )
        .unwrap();
        let id = events[0].payload["id"].as_str().unwrap().to_string();
        let token = auth::start_session(&*self.store, &id, now_ms()).unwrap();
        Client {
            store: self.store.clone(),
            token,
            id,
            human: true,
        }
    }

    async fn call(&self, method: &str, path: &str, body: Option<Value>) -> (StatusCode, Value) {
        let req = Request::builder().method(method).uri(path);
        let mut req = if self.human {
            req.header(header::COOKIE, format!("zk_session={}", self.token))
        } else {
            req.header(header::AUTHORIZATION, format!("Bearer {}", self.token))
        };
        let body = match body {
            Some(b) => {
                req = req.header(header::CONTENT_TYPE, "application/json");
                Body::from(b.to_string())
            }
            None => Body::empty(),
        };
        let res = router(self.store.clone())
            .oneshot(req.body(body).unwrap())
            .await
            .unwrap();
        let status = res.status();
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        (
            status,
            serde_json::from_slice(&bytes).unwrap_or(Value::Null),
        )
    }

    async fn get(&self, path: &str) -> (StatusCode, Value) {
        self.call("GET", path, None).await
    }

    async fn post(&self, path: &str, body: Value) -> (StatusCode, Value) {
        self.call("POST", path, Some(body)).await
    }

    async fn patch(&self, path: &str, body: Value) -> (StatusCode, Value) {
        self.call("PATCH", path, Some(body)).await
    }

    async fn issue(&self, project_id: &str, title: &str, status: &str) -> String {
        let (code, body) = self
            .post(
                "/api/issues",
                json!({"project_id": project_id, "title": title, "status": status}),
            )
            .await;
        assert_eq!(code, StatusCode::CREATED, "{body}");
        body["issue"]["key"].as_str().unwrap().to_string()
    }
}

fn error_code(body: &Value) -> &str {
    body["error"]["code"].as_str().unwrap_or_default()
}

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_millis() as i64
}

/// The personal project of a member, as they see it.
async fn personal(of: &Client) -> Value {
    let (_, projects) = of.get("/api/projects").await;
    projects
        .as_array()
        .unwrap()
        .iter()
        .find(|p| p["owner_id"] == of.id.as_str())
        .cloned()
        .expect("every member has a personal project")
}

/// Ana (a human) with a private issue in her personal project; Bot and Cy are agents.
struct World {
    ana: Client,
    bot: Client,
    cy: Client,
    project: String,
    key: String,
}

async fn world() -> World {
    let bot = Client::app();
    let ana = bot.human("Ana Maria");
    let cy = bot.another("Cy");
    let project = personal(&ana).await["id"].as_str().unwrap().to_string();
    let key = ana.issue(&project, "Secret plan", "todo").await;
    World {
        ana,
        bot,
        cy,
        project,
        key,
    }
}

#[tokio::test]
async fn everyone_gets_a_personal_project_named_after_them_that_nobody_can_delete() {
    let w = world().await;
    let ana = personal(&w.ana).await;
    assert_eq!(
        (ana["name"].as_str(), ana["key"].as_str()),
        (Some("Ana"), Some("ANA"))
    );
    let bot = personal(&w.bot).await;
    assert_eq!(bot["name"], "Tenex");
    // The owner is a human, so the refusal is about the project, not about who asks.
    let (status, body) = w
        .ana
        .call("DELETE", &format!("/api/projects/{}", w.project), None)
        .await;
    assert_eq!(
        (status, error_code(&body)),
        (StatusCode::UNPROCESSABLE_ENTITY, "unprocessable"),
        "{body}"
    );
    let (status, body) = w
        .ana
        .patch(
            &format!("/api/projects/{}", w.project),
            json!({"name": "Mine"}),
        )
        .await;
    assert_eq!(
        (status, body["project"]["name"].as_str()),
        (StatusCode::OK, Some("Mine"))
    );
}

#[tokio::test]
async fn someone_outside_gets_not_found_never_forbidden_for_all_of_it() {
    let w = world().await;
    let id = &w.project;
    let key = &w.key;
    for (method, path, body) in [
        ("GET", format!("/api/projects/{id}/epics"), None),
        ("GET", "/api/projects/ANA/epics".to_string(), None),
        (
            "POST",
            format!("/api/projects/{id}/epics"),
            Some(json!({"name": "E"})),
        ),
        (
            "PATCH",
            format!("/api/projects/{id}"),
            Some(json!({"name": "Mine"})),
        ),
        ("GET", format!("/api/issues?project={id}"), None),
        ("GET", "/api/issues?project=ANA".to_string(), None),
        ("GET", format!("/api/issues/{key}"), None),
        (
            "PATCH",
            format!("/api/issues/{key}"),
            Some(json!({"title": "x"})),
        ),
        (
            "POST",
            format!("/api/issues/{key}/comments"),
            Some(json!({"body": "hi"})),
        ),
        (
            "POST",
            format!("/api/issues/{key}/move"),
            Some(json!({"status": "done"})),
        ),
        (
            "POST",
            format!("/api/issues/{key}/claim"),
            Some(json!({"session": "pi:1"})),
        ),
        ("DELETE", format!("/api/issues/{key}"), None),
    ] {
        let (status, body) = w.cy.call(method, &path, body).await;
        assert_eq!(
            (status, error_code(&body)),
            (StatusCode::NOT_FOUND, "not_found"),
            "{method} {path}: {body}"
        );
    }
    // A new issue in it is refused like one in a project that does not exist.
    let ask = |project: &str| json!({"project_id": project, "title": "t"});
    let (hidden_status, hidden) = w.cy.post("/api/issues", ask(id)).await;
    let (missing_status, missing) = w.cy.post("/api/issues", ask("p_nope")).await;
    assert_eq!(hidden_status, missing_status);
    assert_eq!(error_code(&hidden), error_code(&missing));
    // Deleting a project is for humans: one outside gets the same answer.
    let dan = w.ana.human("Dan");
    let (status, body) = dan
        .call("DELETE", &format!("/api/projects/{id}"), None)
        .await;
    assert_eq!(
        (status, error_code(&body)),
        (StatusCode::NOT_FOUND, "not_found"),
        "{body}"
    );
    // What is not there is the same as what is hidden.
    let (_, gone) = w.cy.get("/api/issues/ANA-99").await;
    let (_, hidden) = w.cy.get(&format!("/api/issues/{key}")).await;
    assert_eq!(
        gone["error"]["message"]
            .as_str()
            .map(|m| m.replace("ANA-99", "")),
        hidden["error"]["message"]
            .as_str()
            .map(|m| m.replace(key.as_str(), ""))
    );

    let (_, projects) = w.cy.get("/api/projects").await;
    assert!(projects
        .as_array()
        .unwrap()
        .iter()
        .all(|p| p["id"] != id.as_str()));
    let (_, issues) = w.cy.get("/api/issues").await;
    assert!(issues
        .as_array()
        .unwrap()
        .iter()
        .all(|i| i["key"] != key.as_str()));
    let (_, snapshot) = w.cy.get("/api/snapshot").await;
    assert!(!snapshot.to_string().contains("Secret plan"));
    assert!(!snapshot.to_string().contains(id.as_str()));
    let (_, feed) = w.cy.get("/api/me/events").await;
    assert!(!feed.to_string().contains("Secret plan"));
}

#[tokio::test]
async fn the_owner_invites_an_agent_who_then_works_in_it_and_loses_it_when_removed() {
    let w = world().await;
    let path = format!("/api/projects/{}", w.project);

    // Only the owner invites.
    let (status, body) = w.cy.patch(&path, json!({"invite": [w.cy.id]})).await;
    assert_eq!(status, StatusCode::NOT_FOUND, "{body}");
    let (status, body) = w.ana.patch(&path, json!({"invite": [w.ana.id]})).await;
    assert_eq!(
        (status, error_code(&body)),
        (StatusCode::UNPROCESSABLE_ENTITY, "unprocessable"),
        "{body}"
    );

    let (status, body) = w.ana.patch(&path, json!({"invite": [w.bot.id]})).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["project"]["agents"], json!([w.bot.id]));
    // An invited agent sees the project and what is in it, but cannot change who is in.
    let (_, issue) = w.bot.get(&format!("/api/issues/{}", w.key)).await;
    assert_eq!(issue["issue"]["title"], "Secret plan");
    let (status, body) = w.bot.patch(&path, json!({"invite": [w.cy.id]})).await;
    assert_eq!(
        (status, error_code(&body)),
        (StatusCode::FORBIDDEN, "forbidden"),
        "{body}"
    );
    let (status, body) = w
        .bot
        .post(
            &format!("/api/issues/{}/comments", w.key),
            json!({"body": "on it"}),
        )
        .await;
    assert_eq!(status, StatusCode::CREATED, "{body}");

    // Who can be assigned in it: the owner and the invited, nobody else.
    let (status, body) = w
        .ana
        .patch(
            &format!("/api/issues/{}", w.key),
            json!({"assignee_id": w.cy.id}),
        )
        .await;
    assert_eq!(
        (status, error_code(&body)),
        (StatusCode::UNPROCESSABLE_ENTITY, "unprocessable"),
        "{body}"
    );
    let (status, body) = w
        .ana
        .patch(
            &format!("/api/issues/{}", w.key),
            json!({"assignee_id": w.bot.id}),
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{body}");

    // Removed: the issue is unassigned, and the project is gone for the agent.
    let (status, body) = w.ana.patch(&path, json!({"remove": [w.bot.id]})).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert!(body["project"].get("agents").is_none());
    let (_, issue) = w.ana.get(&format!("/api/issues/{}", w.key)).await;
    assert!(issue["issue"]["assignee_id"].is_null(), "{issue}");
    assert_eq!(
        w.bot.get(&format!("/api/issues/{}", w.key)).await.0,
        StatusCode::NOT_FOUND
    );
    let (_, snapshot) = w.bot.get("/api/snapshot").await;
    assert!(!snapshot.to_string().contains("Secret plan"));
}

#[tokio::test]
async fn a_request_in_a_personal_project_reaches_only_the_owner() {
    let w = world().await;
    let dan = w.ana.human("Dan");
    let path = format!("/api/projects/{}", w.project);
    w.ana.patch(&path, json!({"invite": [w.bot.id]})).await;
    let ask = |to: &str| json!({"to": to, "type": "question", "title": "Which one?"});
    let requests = format!("/api/issues/{}/requests", w.key);

    // An agent in the project asks the owner; nobody else can be asked.
    let (status, body) = w.bot.post(&requests, ask(&dan.id)).await;
    assert_eq!(
        (status, error_code(&body)),
        (StatusCode::UNPROCESSABLE_ENTITY, "unprocessable"),
        "{body}"
    );
    let (status, body) = w.bot.post(&requests, ask(&w.ana.id)).await;
    assert_eq!(status, StatusCode::CREATED, "{body}");
    let id = body["request"]["id"].as_str().unwrap().to_string();

    let (_, inbox) = w.ana.get("/api/requests?to=me").await;
    assert_eq!(inbox.as_array().unwrap().len(), 1);
    for outside in [&dan, &w.cy] {
        let (_, any) = outside.get("/api/requests").await;
        assert_eq!(any, json!([]));
    }
    // Answering is for humans, and one outside cannot tell the request exists.
    let (status, body) = dan
        .post(
            &format!("/api/requests/{id}/answer"),
            json!({"kind": "other", "text": "x"}),
        )
        .await;
    assert_eq!(
        (status, error_code(&body)),
        (StatusCode::NOT_FOUND, "not_found"),
        "{body}"
    );
}
