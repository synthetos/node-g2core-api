'use strict';
// Port auto-detection per platform.
const test = require('node:test');
const assert = require('node:assert');
const {mock, G2coreAPI, setPlatform} = require('./helpers');

let restore = null;
test.afterEach(() => {
  if (restore) restore();
  restore = null;
  mock.reset();
});

const list = async (platform, results) => {
  restore = setPlatform(platform);
  mock.state.listResults = results;
  return new G2coreAPI().list();
};

test('linux: skips ports without pnpId and pairs if00/if02', async () => {
  const r = await list('linux', [
    {path: '/dev/ttyS0'},
    {path: '/dev/ttyACM0', pnpId: 'usb-Synthetos_TinyG_v2_002-if00'},
    {path: '/dev/ttyACM1', pnpId: 'usb-Synthetos_TinyG_v2_002-if02'},
  ]);
  assert.deepStrictEqual(r, [{path: '/dev/ttyACM0',
    pnpId: 'usb-Synthetos_TinyG_v2_002-if00', dataPortPath: '/dev/ttyACM1'}]);
});

test('darwin: pairs only matching serials', async () => {
  const r = await list('darwin', [
    {path: 'a1', manufacturer: 'Synthetos', serialNumber: 'A'},
    {path: 'a3', manufacturer: 'Synthetos', serialNumber: 'A'},
    {path: 'b1', manufacturer: 'Synthetos', serialNumber: 'B'},
  ]);
  assert.deepStrictEqual(r, [
    {path: 'a1', serialNumber: 'A', dataPortPath: 'a3'},
    {path: 'b1', serialNumber: 'B'},
  ]);
});

test('darwin: ports without serial numbers stay separate', async () => {
  const r = await list('darwin', [
    {path: 'ftdi', manufacturer: 'FTDI'},
    {path: 'ctl', manufacturer: 'Synthetos'},
    {path: 'dat', manufacturer: 'Synthetos'},
  ]);
  assert.deepStrictEqual(r.map((x) => x.path), ['ftdi', 'ctl', 'dat']);
  assert.ok(r.every((x) => x.dataPortPath === undefined));
});

test('darwin: an existing data port is not replaced', async () => {
  const r = await list('darwin', [
    {path: 'a1', manufacturer: 'Synthetos', serialNumber: 'A'},
    {path: 'a3', manufacturer: 'Synthetos', serialNumber: 'A'},
    {path: 'a5', manufacturer: 'Synthetos', serialNumber: 'A'},
  ]);
  assert.strictEqual(r.length, 2);
  assert.strictEqual(r[0].dataPortPath, 'a3');
  assert.strictEqual(r[1].path, 'a5');
});

test('win32: both pnpId forms; ports without pnpId skipped', async () => {
  const r = await list('win32', [
    {path: 'COM1'},
    {path: 'COM3', pnpId: 'USB\\VID_1D50&PID_606D\\0084-D639-0084-08C6'},
    {path: 'COM4', pnpId: 'USB\\VID_1D50&PID_606D&MI_00\\6&3B3CEA53&0&0000'},
    {path: 'COM5', pnpId: 'USB\\VID_1D50&PID_606D&MI_02\\6&3B3CEA53&0&0002'},
  ]);
  assert.strictEqual(r.length, 2);
  assert.strictEqual(r[0].path, 'COM3');
  assert.strictEqual(r[0].serialNumber, '0084-D639-0084-08C6');
  assert.strictEqual(r[1].path, 'COM4');
  assert.strictEqual(r[1].dataPortPath, 'COM5');
});
