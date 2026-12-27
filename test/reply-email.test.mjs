// The designed copy of the reply email.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { MCU, replyLetter } from '../functions/_lib/reply-email.js';
import { mailRequest } from '../functions/_lib/discuss.js';

test('the reply email is designed, safe and sent beside the plain words', () => {
  const link = 'https://mcueastereggs.com/articles/x#c-1';
  const h = replyLetter({ name: 'Ann <b>B</b>', text: 'I think <script>alert(1)</script> so', where: link, off: 'https://mcueastereggs.com/account#alerts' });
  assert.ok(h.includes(`href="${link}"`));
  assert.ok(!/<script>|<b>B<\/b>/.test(h), 'nothing typed becomes HTML');
  assert.ok([...h.replace(/<div style="display:none[^>]*>/, '').matchAll(/font-size:(\d+)px/g)].every(m => +m[1] === 0 || +m[1] >= 15));
  assert.ok(!h.includes('text-decoration:underline'));
  assert.ok(h.split('\n').every(l => l.length < 998));
  const keys = { cloudflare: ['html', { CF_ACCOUNT_ID: 'a', CF_EMAIL_TOKEN: 't' }], brevo: ['htmlContent', { BREVO_API_KEY: 'k' }], resend: ['html', { RESEND_API_KEY: 'k' }] };
  for (const [who, [key, env]] of Object.entries(keys)) {
    assert.equal(JSON.parse(mailRequest(env, 'x@y.co', 's', 'plain', h)[1].body)[key], h, who);
    assert.equal(key in JSON.parse(mailRequest(env, 'x@y.co', 's', 'plain')[1].body), false, who + ' without a designed copy');
  }
  assert.ok(existsSync(new URL('../public' + new URL(MCU.logo.src).pathname, import.meta.url)));
});
