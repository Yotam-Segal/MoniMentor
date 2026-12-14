import { closeSync, fsyncSync, openSync, renameSync, rmSync, writeFileSync } from 'node:fs';

const BUSY = ['EPERM', 'EACCES', 'EBUSY'];
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Writes next to the file and then swaps the two, so a server that stops in the middle leaves the old
// content whole instead of half a file.
export function writeFileSafe(path, content) {
  const temp = `${path}.${process.pid}.tmp`;
  try {
    const fd = openSync(temp, 'w');
    try {
      writeFileSync(fd, content);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    // On Windows a virus scanner or a sync tool can hold the target for a moment.
    for (let attempt = 1; ; attempt++) {
      try {
        renameSync(temp, path);
        return;
      } catch (err) {
        if (attempt === 5 || !BUSY.includes(err.code)) throw err;
        pause(attempt * 20);
      }
    }
  } catch (err) {
    rmSync(temp, { force: true });
    throw err;
  }
}
