import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compare, markdown } from '../contrast.mjs';

const fixture = name => JSON.parse(readFileSync(new URL('../examples/' + name + '.json', import.meta.url), 'utf8'));
const before = fixture('before');
const after = fixture('after');
const checks = fixture('checks');
const result = (a, b, c = checks) => compare(a, b, c)[0];
const color = (components, alpha = 1) => ({$type: 'color', $value: {colorSpace: 'srgb', components, alpha}});

test('alias and $root resolve; black alpha 60% to 40% is a regression on white', () => {
  const r = result(before, after);
  assert.ok(Math.abs(r.old - 5.74183648) < 1e-7);
  assert.ok(Math.abs(r.current - 2.84902775) < 1e-7);
  assert.equal(r.status, 'New failure');
  assert.equal(r.regressed, true);
  assert.match(markdown([r]), /5\.74 \| 2\.85 \| 4\.5 \| New failure/);
});

test('detect a fix, pre-existing failure and pass separately', () => {
  assert.equal(result(after, before).status, 'Fixed');
  assert.equal(result(after, after).status, 'Already below minimum');
  assert.equal(result(before, before).status, 'Pass');
});

test('never rounds a failing ratio up to a pass', () => {
  const threshold = 4.4999;
  const gray = 1.055 * ((1.05 / threshold - 0.05) ** (1 / 2.4)) - 0.055;
  const r = result({fg: color([0,0,0]), bg: color([1,1,1])}, {fg: color([gray,gray,gray]), bg: color([1,1,1])},
    {checks: [{foreground:'fg',background:'bg'}]});
  assert.equal(r.regressed, true);
  assert.match(markdown([r]), /< 4\.5 \(near threshold\)/);
});

test('translucent background is composited over an explicit opaque canvas', () => {
  const data = {fg: color([0,0,0]), bg: color([0,0,0],0.5), canvas: color([1,1,1])};
  const auto = {checks: [{foreground:'fg',background:'bg',canvas:'canvas'}]};
  const manual = {fg: data.fg, bg: color([0.5,0.5,0.5])};
  assert.equal(result(data,data,auto).old, result(manual,manual,{checks: [{foreground:'fg',background:'bg'}]}).old);
  assert.throws(() => result(data,data,{checks: [{foreground:'fg',background:'bg'}]}), /opaque canvas/);
});

test('unknown, circular, and unsupported values never silently pass', () => {
  for (const [set, pattern] of [
    [x => { delete x.color.text.muted; }, /Missing token/],
    [x => { x.color.text.muted.$value = '{color.text.helper}'; }, /Circular/],
    [x => { x.color.text.muted.$value.colorSpace = 'display-p3'; }, /DTCG sRGB/],
    [x => { x.color.text.muted.$value.alpha = 1.1; }, /DTCG sRGB/]
  ]) {
    const copy = structuredClone(before); set(copy);
    assert.throws(() => result(before, copy), pattern);
  }
});

test('safely prints literal unusual path names without links, HTML or extra columns', () => {
  const pair = 'a<script>|b';
  const doc = {[pair]: color([0,0,0]), bg: color([1,1,1])};
  const text = markdown(compare(doc,doc,{checks:[{foreground:pair,background:'bg',minimum:7}]}));
  assert.ok(text.includes('a&lt;script&gt;&#124;b'));
  assert.ok(!text.includes('<script>'));
});

test('GitHub entrypoint writes its summary and report-only or regression exit is selectable', () => {
  const dir=mkdtempSync(join(tmpdir(),'ixam-contrast-'));
  try {
    const root=fileURLToPath(new URL('../',import.meta.url));
    const entry=join(root,'index.mjs');
    const summary=join(dir,'summary.md');
    const env={...process.env,GITHUB_WORKSPACE:root,GITHUB_STEP_SUMMARY:summary,INPUT_BEFORE:'examples/before.json',
      INPUT_AFTER:'examples/after.json',INPUT_CHECKS:'examples/checks.json','INPUT_FAIL-ON':'none'};
    assert.equal(spawnSync(process.execPath,[entry],{env}).status,0);
    assert.match(readFileSync(summary,'utf8'), /5\.74 \| 2\.85 \| 4\.5 \| New failure/);
    env['INPUT_FAIL-ON']='regressions';
    assert.equal(spawnSync(process.execPath,[entry],{env}).status,1);
    env.INPUT_AFTER='examples/before.json';
    assert.equal(spawnSync(process.execPath,[entry],{env}).status,0);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
