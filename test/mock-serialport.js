'use strict';
// Test helper: replaces the 'serialport' module with serialport's own mock
// binding, so the library and the g2 CLI can run without hardware.
//
// Use it two ways:
//   - require('./mock-serialport') before requiring lib/g2core-api.js;
//   - node -r ./test/mock-serialport.js bin/g2.js ... (for CLI tests), with
//     MOCK_PORTS (comma-separated paths to create), MOCK_LIST (JSON array
//     returned by SerialPort.list()) and MOCK_LIST_FAIL in the environment.
const Module = require('module');
const {SerialPortMock} = require('serialport');
const {MockBinding} = require('@serialport/binding-mock');

const state = {
  listResults: [],
  listError: null,
  opened: [], // options passed to each SerialPort constructor
};

/** SerialPort stand-in that records how it was constructed. */
class RecordingPort extends SerialPortMock {
  /** @param {object} options serialport options */
  constructor(options) {
    super(options);
    state.opened.push(options);
  }

  /** @return {Promise<Array>} the configured list results */
  static async list() {
    if (state.listError) throw state.listError;
    return state.listResults;
  }
}

const originalLoad = Module._load;
Module._load = function(request, ...rest) {
  if (request === 'serialport') {
    return {SerialPort: RecordingPort};
  }
  return originalLoad.call(this, request, ...rest);
};

/**
 * createPorts - register mock device paths
 * @param {...string} paths device paths
 */
function createPorts(...paths) {
  for (const p of paths) {
    MockBinding.createPort(p, {echo: false, record: true});
  }
}

/** reset - forget all mock ports and recorded state */
function reset() {
  MockBinding.reset();
  state.listResults = [];
  state.listError = null;
  state.opened.length = 0;
}

if (process.env.MOCK_PORTS) {
  createPorts(...process.env.MOCK_PORTS.split(',').filter(Boolean));
}
if (process.env.MOCK_LIST) {
  state.listResults = JSON.parse(process.env.MOCK_LIST);
}
if (process.env.MOCK_LIST_FAIL) {
  state.listError = new Error(process.env.MOCK_LIST_FAIL);
}

module.exports = {state, createPorts, reset};
