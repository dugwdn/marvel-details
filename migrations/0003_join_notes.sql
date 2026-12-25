-- How someone joined: city, how they found the site, first page, one tapped answer, email, days they came back (Doug 2026-12-25; join-note.js,
-- shared from dugwdn/wdn-website tools/join-note). Until this is applied nothing is saved and sign-in works as before.
CREATE TABLE IF NOT EXISTS join_notes (user_id TEXT PRIMARY KEY, city TEXT, region TEXT, country TEXT, source TEXT, landing TEXT, why TEXT, email TEXT, days INTEGER NOT NULL DEFAULT 1, seen INTEGER, at INTEGER NOT NULL);
