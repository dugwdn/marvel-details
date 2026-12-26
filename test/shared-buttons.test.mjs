// The shared button files from dugwdn/wdn-website tools/site-standard: change them there first, then copy (Doug 2026-12-26).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

test('recent.js is the shared file, unedited', () => assert.equal(createHash('sha256').update(readFileSync(new URL('../public/js/recent.js', import.meta.url))).digest('hex'), '5a3f674468c4146d979fe2f98513a52a7a9208638561189de49134ecef6d49ff'));
