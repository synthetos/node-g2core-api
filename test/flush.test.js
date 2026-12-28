'use strict';
// Send-queue flushing and feedhold tracking.
const test = require('node:test');
const assert = require('node:assert');
const {mock, sleep, portsOpen, openG2, closeG2} = require('./helpers');

test.beforeEach(() => {
  mock.reset();
  mock.createPorts('/dev/ctl');
});

const sentText = (g) => g.serialPortControl.port.recording.toString();
const stall = (g) => {
  g.linesRequested = 40;
  g.linesSent = 40;
  g.lineBuffer.length = 0;
  g.lineBuffer.push('old\n');
};
const freshG2 = async () => {
  const {g} = await openG2('/dev/ctl');
  g.serialPortControl.port.recording = Buffer.alloc(0);
  return g;
};

test('flush() resets the send counters', async () => {
  const g = await freshG2();
  g.linesRequested = 25;
  g.linesSent = 40;
  g.flush();
  assert.ok(g.linesRequested - g.linesSent > 0);
  await closeG2(g);
});

for (const [form, hold] of [['!%', false], ['!%\n', false], ['%\r\n', true]]) {
  test(`write(${JSON.stringify(form)}) clears the queue and sending resumes`,
      async () => {
        const g = await freshG2();
        g.emit('statusChanged', {stat: hold ? 6 : 5});
        g.emit('statusChanged', {stat: hold ? 6 : 5});
        stall(g);
        const ignored = g.ignoredResponses;
        g.write(form);
        g.write('G1 X1');
        await sleep(50);
        assert.ok(!g.lineBuffer.includes('old\n'));
        assert.ok(sentText(g).includes('G1 X1'));
        assert.ok(!sentText(g).includes('old'));
        assert.strictEqual(g.ignoredResponses, ignored);
        await closeG2(g);
      });
}

test('a % inside a JSON command does not flush', async () => {
  const g = await freshG2();
  stall(g);
  g.write('{"gc":"%"}');
  await sleep(30);
  assert.ok(g.lineBuffer.includes('old\n'));
  await closeG2(g);
});

test('hold 6 -> 4 then % keeps the queue', async () => {
  const g = await freshG2();
  g.emit('statusChanged', {stat: 5});
  g.emit('statusChanged', {stat: 6});
  g.emit('statusChanged', {stat: 4});
  stall(g);
  g.write('%');
  await sleep(30);
  assert.strictEqual(g.inHold, false);
  assert.ok(g.lineBuffer.includes('old\n'));
  await closeG2(g);
});

test('first report stat 6 then % clears the queue', async () => {
  const g = await freshG2();
  g.emit('statusChanged', {stat: 6});
  stall(g);
  g.write('%');
  await sleep(30);
  assert.ok(!g.lineBuffer.includes('old\n'));
  await closeG2(g);
});

test('reports without stat keep hold; open() resets it', async () => {
  const g = await freshG2();
  g.emit('statusChanged', {stat: 6});
  g.emit('statusChanged', {posx: 1});
  assert.strictEqual(g.inHold, true);
  await closeG2(g);
  g.open('/dev/ctl', {dontSetup: true});
  await portsOpen(g);
  assert.strictEqual(g.inHold, false);
  await closeG2(g);
});
