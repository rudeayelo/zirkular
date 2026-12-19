//! The icon names live twice: on the server, which checks them, and in the web
//! app, which draws them. They must be the same list.

use zirkular::model::PROJECT_ICONS;

const WEB_LIST: &str = include_str!("../web/src/ui/projectIcons.ts");

fn web_icons() -> Vec<String> {
    let start = WEB_LIST.find("PROJECT_ICONS = [").unwrap();
    let list = &WEB_LIST[start..];
    let list = &list[list.find('[').unwrap() + 1..list.find("] as const").unwrap()];
    list.split(',')
        .map(|item| item.trim().trim_matches('\''))
        .filter(|name| !name.is_empty())
        .map(String::from)
        .collect()
}

#[test]
fn the_server_and_the_web_app_know_the_same_project_icons_in_the_same_order() {
    let server: Vec<String> = PROJECT_ICONS.iter().map(|n| n.to_string()).collect();
    assert_eq!(server, web_icons());
}
