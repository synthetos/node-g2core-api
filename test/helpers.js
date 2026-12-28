'use strict';
const mock = require('./mock-serialport');
const G2coreAPI = require('../lib/g2core-api');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * waitFor - resolve when emitter emits event, or reject after ms
 * @param {object} emitter event emitter
 * @param {string} event event name
 * @param {number} ms timeout
 * @return {Promise}
 */
function waitFor(emitter, event, ms = 2000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
        () => reject(new Error(`timed out waiting for '${event}'`)), ms);
    emitter.once(event, (...args) => {
      clearTimeout(timer);
      resolve(args);
    });
  });
}

/**
 * portsOpen - wait until the API's serial ports are open
 * @param {object} g G2coreAPI
 */
async function portsOpen(g) {
  for (const p of [g.serialPortControl, g.serialPortData]) {
    if (p && !p.isOpen) await waitFor(p, 'open');
  }
}

/**
 * openG2 - open a G2coreAPI on mock ports and wait for the ports to open
 * @param {string} path control port
 * @param {object} options options for open()
 * @return {Promise<object>} {g, errors}
 */
async function openG2(path, options = {}) {
  const g = new G2coreAPI();
  const errors = [];
  g.on('error', (e) => errors.push(e));
  g.open(path, Object.assign({dontSetup: true}, options));
  await waitFor(g.serialPortControl, 'open');
  // The data port is created once the control port is open.
  await sleep(0);
  await portsOpen(g);
  return {g, errors};
}

/**
 * closeG2 - let pending writes finish, then close
 * @param {object} g G2coreAPI
 */
async function closeG2(g) {
  await sleep(10); // let queued writes reach the mock port
  const ports = [g.serialPortControl, g.serialPortData].filter(Boolean);
  const closed = ports.map((p) => waitFor(p, 'close'));
  g.close();
  await Promise.all(closed);
}

/**
 * setPlatform - override process.platform for list() tests
 * @param {string} value platform name
 * @return {function} restore function
 */
function setPlatform(value) {
  const original = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', {value});
  return () => Object.defineProperty(process, 'platform', original);
}

module.exports = {mock, G2coreAPI, sleep, waitFor, portsOpen, openG2,
  closeG2, setPlatform};
