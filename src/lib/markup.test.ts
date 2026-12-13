import assert from 'node:assert/strict';
import { test } from 'node:test';
import { markup, plain } from './markup.ts';

test('markup', () => {
  assert.equal(markup('Manage More\n*Without* Adding'), 'Manage More<br><span class="hl">Without</span> Adding');
  assert.equal(markup('Transform _SEO Strategy_ now'), 'Transform <span class="und">SEO Strategy</span> now');
  assert.equal(markup('<script>"x" & y'), '&lt;script&gt;&quot;x&quot; &amp; y');
  assert.equal(markup('snake_case_name stays'), 'snake_case_name stays');
  assert.equal(plain('A *b* _c_\nd'), 'A b c d');
});
