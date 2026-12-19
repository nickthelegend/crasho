// Prevent build tools from loading local dotenv overrides during this check.
const fs = require('node:fs');
const { syncBuiltinESMExports } = require('node:module');
const denied = (p) => typeof p === 'string' && /(^|\/)\.env(?:$|\.)/.test(p);
for (const op of ['statSync', 'lstatSync', 'existsSync', 'readFileSync', 'openSync']) {
  const original = fs[op];
  fs[op] = function (p, ...args) {
    if (!denied(p)) return original.call(this, p, ...args);
    if (op === 'existsSync') return false;
    if (args[0]?.throwIfNoEntry === false) return undefined;
    throw Object.assign(new Error('No dotenv in QA'), { code: 'ENOENT' });
  };
}
syncBuiltinESMExports();
