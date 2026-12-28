'use strict';
// The g2 command: connection failures and port listing.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const root = path.join(__dirname, '..');
const hook = path.join(__dirname, 'mock-serialport.js');

const g2 = (args, env = {}) => spawnSync(process.execPath,
    ['-r', hook, path.join(root, 'bin', 'g2.js'), ...args], {
      env: Object.assign({}, process.env, env),
      input: '',
      encoding: 'utf8',
      timeout: 10000,
    });

const synthetos = (p) => ({path: p, manufacturer: 'Synthetos',
  serialNumber: 'ABC'});
const darwinList = (...items) => JSON.stringify(items);

// The CLI tests use the macOS listing rules; skip elsewhere.
const onDarwin = {skip: process.platform !== 'darwin' &&
  'auto-detect cases use the macOS listing rules'};

test('no device found: message on stderr, exit 1', () => {
  const r = g2([]);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /Autodetect found no connected g2s/);
});

test('missing control port: message on stderr, exit 1', () => {
  const r = g2(['-p', 'nope']);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /^g2: /);
});

test('missing data port: message on stderr, exit 1', () => {
  const r = g2(['-p', 'ctl', '-d', 'bad'], {MOCK_PORTS: 'ctl'});
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /g2: data port:/);
});

test('auto-detected data port missing: exit 1', onDarwin, () => {
  const r = g2([], {MOCK_PORTS: 'ctl',
    MOCK_LIST: darwinList(synthetos('ctl'), synthetos('missing'))});
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /g2: data port:/);
});

test('-l prints devices to stdout even when piped', onDarwin, () => {
  const r = g2(['-l'], {MOCK_LIST: darwinList(synthetos('ctl'))});
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /path: 'ctl'/);
});

test('-l with a filename still lists and exits', onDarwin, () => {
  const r = g2(['-l', 'file.gcode'], {MOCK_LIST: darwinList(synthetos('ctl'))});
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /path: 'ctl'/);
});

test('-l with no devices says so', () => {
  const r = g2(['-l']);
  assert.strictEqual(r.status, 0);
  assert.match(r.stderr, /No g2s were found/);
});

test('-l when listing fails: short message, exit 1', () => {
  const r = g2(['-l'], {MOCK_LIST_FAIL: 'boom'});
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /g2: unable to list ports: boom/);
  assert.doesNotMatch(r.stderr, /at .*\.js:\d+/);
});
