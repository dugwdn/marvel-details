// The shared button files from dugwdn/wdn-website tools/site-standard: change them there first, then copy (Doug 2026-12-26).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

test('recent.js is the shared file, unedited', () => assert.equal(createHash('sha256').update(readFileSync(new URL('../public/js/recent.js', import.meta.url))).digest('hex'), '36d702278e83c2a5523d916ebaaf66437a56c1bfa3dcc6d47cad7af1ea57913a'));
