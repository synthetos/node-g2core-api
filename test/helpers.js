'use strict';
const mock = require('./mock-serialport');
const G2coreAPI = require('../lib/g2core-api');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  await sleep(50);
  return {g, errors};
}

/**
 * closeG2 - let pending writes finish, then close
 * @param {object} g G2coreAPI
 */
async function closeG2(g) {
  await sleep(30);
  g.close();
  await sleep(30);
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

module.exports = {mock, G2coreAPI, sleep, openG2, closeG2, setPlatform};
