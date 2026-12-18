-- Pull request links of an issue, projected from issue.updated. `position` keeps the order they were linked.
CREATE TABLE issue_pull_requests (
  issue_key TEXT NOT NULL,
  position  INTEGER NOT NULL,
  url       TEXT NOT NULL,
  PRIMARY KEY (issue_key, position)
);
CREATE INDEX issue_pull_requests_url ON issue_pull_requests(url);
