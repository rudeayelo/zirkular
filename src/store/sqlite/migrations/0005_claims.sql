-- A claim: which session handles an issue now. One per issue, kept on the
-- issue row. Projected from issue.claimed and issue.released. Staleness is
-- never stored: readers compare `claim_expires_at` with the clock.
ALTER TABLE issues ADD COLUMN claim_member TEXT;
ALTER TABLE issues ADD COLUMN claim_session TEXT;
ALTER TABLE issues ADD COLUMN claim_label TEXT;
-- When the claim lapses, and when it was last made or renewed (unix ms).
ALTER TABLE issues ADD COLUMN claim_expires_at INTEGER;
ALTER TABLE issues ADD COLUMN claim_at INTEGER;
