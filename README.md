<img src="https://raw.githubusercontent.com/wiki/synthetos/g2/images/g2core.png" width="300" height="129" alt="g2core">

# g2core-api

g2core-api is a Node.js library (`g2core-api`) and a bundled command-line utility (`g2`) for
communicating with and controlling a device running [Synthetos g2core](https://github.com/synthetos/g2)
firmware. Written and maintained by the [Synthetos](https://synthetos.com) core team.

# Install

```bash
npm install g2core-api        # as a library
npm install -g g2core-api     # for the g2 command (may need sudo)
```

Requirements:

- Node.js 16 or newer.
- Serial port support comes from [serialport](https://serialport.io) 12, which ships prebuilt
  binaries for Linux (including Raspberry Pi), macOS and Windows. If no prebuilt binary matches
  your platform, npm builds it from source, which needs Python and a C/C++ toolchain
  (see [node-gyp](https://github.com/nodejs/node-gyp#installation)).
- On Linux, your user needs access to the serial device (usually membership of the `dialout`
  group).

Version 3.0.0 moved to serialport 12. Releases before 3.0.0 (2.0.x) depend on serialport 4 and
do not install on current Node.js.

# Usage as a library

This example only reads from the machine: it prints status reports and reads one setting.

```javascript
const G2coreAPI = require('g2core-api');

const g2 = new G2coreAPI();

g2.on('error', (err) => console.error(err.serialPortDataError || err));
g2.on('statusChanged', (sr) => console.log('status', sr));

// setupDone fires once the connection and default setup have finished.
g2.once('setupDone', async () => {
  try {
    console.log('X max velocity:', await g2.set({xvm: null}));  // null = read
  } catch (err) {
    console.error(err);
  }
});

g2.openFirst();   // auto-detect over USB, or: g2.open('/dev/ttyACM0', {})
```

`g2.set({...})` with values changes settings, and `g2.write('G0 X10')` queues gcode that moves
the machine. Both return before the machine has acted on them; wait for the returned promise or
the matching events before relying on the result.

See [docs/ReadMe.adoc](https://github.com/synthetos/node-g2core-api/blob/master/docs/ReadMe.adoc)
for the full API, events and errors.

# Usage as a command line utility

With exactly one g2core device attached over USB, `g2` finds it automatically and opens an
interactive console:

```
  my_host$ g2
  Pos: X=0.00 Y=0.00 Z=0.00 A=0.00 Vel:0.00 Feed:0.00 (F100%/S100%) (Ended)
  g2# g0x10
  Pos: X=10.00 Y=0.00 Z=0.00 A=0.00 Vel:0.00 Feed:0.00 (F100%/S100%) (Stop)
  g2# ^C
```

`Ctrl-C` exits. If the machine is running, probing or homing, the first `Ctrl-C` sends a feedhold
(`!`) instead; press `Ctrl-C` again to exit.

Use `g2 -l` to list the devices it can find (it exits with status 0, and says so if it finds
none), and `-p PORT` (plus `-d PORT` for a separate data port) to pick one. If no device is found
when connecting, or a port cannot be opened, `g2` prints the reason and exits with status 1.

To stream a gcode file, pass its name; `g2` shows a progress bar:

```
  my_host$ g2 my_awesome_project.gcode
  Progress |=========================================================______|  91%
```

To keep a log of the session, add `-L` (writes `my_awesome_project.gcode.log` next to the file)
or `-g LOGFILE`.

## `g2` options

```
Usage: g2 [gcode file] [options]

With a gcode file, streams it to the g2core device. Without one, opens an
interactive console.

Options:
      --version      Show version number                               [boolean]
  -p, --port         Name of serial port. Use -l to see the available ports. If
                     omitted then `g2` will attempt to auto-detect a g2core
                     device over USB.
  -d, --dataport     Name of data serial port. Use -l to see the available
                     ports. A value for -p must be provided if -d is provided.
  -L, --log_default  Log to a file next to the gcode file, named <gcode
                     file>.log. Ignored if -g is given.                [boolean]
  -g, --log          Name of file to log to (appended).
  -l, --list         List the g2core devices found over USB, then exit.[boolean]
  -i, --init         Path of a JSON file of settings to send to the g2core
                     device after connecting, in place of the default setup
                     commands (the initial status report request is still sent).
  -T, --timed        Read the incoming file looking for timecodes at the
                     beginning of lines and use that for sending (FOR TESTING
                     ONLY)                                             [boolean]
  -c, --checksum     Send using checksums and sequential line numbers. ONLY FOR
                     FIRMWARES THAT SUPPORT IT.                        [boolean]
  -k, --kill         On any error, send a KILLJOB (^D), which will abort sending
                     and exit.                                         [boolean]
  -h, --help         Show help                                         [boolean]
```

# Development

## Tests

```bash
npm test
```

The tests run against serialport's mock binding (`test/mock-serialport.js`), so no hardware is
needed. They cover line parsing, both-port open/close, port auto-detection on each platform, send
queue flushing and feedhold tracking, and the `g2` command's error handling. Running them needs
Node.js 18.8 or newer. CI runs them on Linux and macOS for pull requests and pushes to `master`.

## Releasing

1. Bump `version` in `package.json` (and `package-lock.json`: `npm install --package-lock-only`)
   in a pull request and merge it.
2. Tag the merge commit and push the tag, e.g. `git tag -a v3.0.1 -m "g2core-api 3.0.1" && git push origin v3.0.1`.

The `publish` workflow then runs the tests, checks the tag matches `package.json`, and publishes
to npm with provenance using npm trusted publishing (no npm token is stored in GitHub).

To try unreleased changes: `npm install -g github:synthetos/node-g2core-api`.
