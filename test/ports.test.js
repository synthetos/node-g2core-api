'use strict';
// Opening, parsing and closing on mock serial ports.
const test = require('node:test');
const assert = require('node:assert');
const {mock, sleep, waitFor, openG2, closeG2} = require('./helpers');

test.beforeEach(() => {
  mock.reset();
  mock.createPorts('/dev/ctl', '/dev/dat');
});

test('parses lines into data, response, statusChanged and error events',
    async () => {
      const {g} = await openG2('/dev/ctl');
      const seen = [];
      g.on('data', (l) => seen.push(['data', l]));
      g.on('response', (r, f) => seen.push(['response', r, f]));
      g.on('statusChanged', (s) => seen.push(['sr', s]));
      const errors = [];
      g.on('error', (e) => errors.push(e.name));

      g.serialPortControl.port.emitData(
          '{"r":{"fv":0.99},"f":[1,0,9]}\n{"sr":{"posx":1.5}}\r\n' +
      '{"r":{},"f":[1,108,3]}\npartial');
      await sleep(20);

      assert.deepStrictEqual(seen.filter((x) => x[0] !== 'data'), [
        ['response', {fv: 0.99}, [1, 0, 9]],
        ['sr', {posx: 1.5}],
        ['response', {}, [1, 108, 3]],
      ]);
      assert.deepStrictEqual(errors, ['G2ResponseError']);
      assert.strictEqual(g._readBuffers.control, 'partial');
      await closeG2(g);
    });

test('rtscts:false reaches both ports; default stays true', async () => {
  let {g} = await openG2('/dev/ctl', {dataPortPath: '/dev/dat', rtscts: false});
  assert.strictEqual(mock.state.opened.length, 2);
  for (const o of mock.state.opened) {
    assert.strictEqual(o.rtscts, false);
    assert.strictEqual(o.baudRate, 115200);
  }
  await closeG2(g);

  mock.state.opened.length = 0;
  ({g} = await openG2('/dev/ctl'));
  assert.strictEqual(mock.state.opened[0].rtscts, true);
  await closeG2(g);
});

test('partial lines are carried per port', async () => {
  const {g, errors} = await openG2('/dev/ctl', {dataPortPath: '/dev/dat'});
  const seen = [];
  g.on('statusChanged', (s) => seen.push(s));
  g.serialPortControl.port.emitData('{"sr":');
  await sleep(20);
  g.serialPortData.port.emitData('hello\n');
  await sleep(20);
  g.serialPortControl.port.emitData('{"x":2}}\n');
  await sleep(20);
  assert.deepStrictEqual(errors, []);
  assert.deepStrictEqual(seen, [{x: 2}]);
  await closeG2(g);
});

test('close() with both ports open does not throw', async () => {
  const {g} = await openG2('/dev/ctl', {dataPortPath: '/dev/dat'});
  const uncaught = [];
  const onUncaught = (e) => uncaught.push(e);
  process.on('uncaughtException', onUncaught);
  try {
    const closed = [g.serialPortControl, g.serialPortData]
        .map((p) => waitFor(p, 'close'));
    g.close();
    await Promise.all(closed);
    await sleep(10);
  } finally {
    process.removeListener('uncaughtException', onUncaught);
  }
  assert.deepStrictEqual(uncaught, []);
  assert.strictEqual(g.serialPortControl, null);
  assert.strictEqual(g.serialPortData, null);
});
