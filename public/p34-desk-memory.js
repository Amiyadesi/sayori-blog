import { ENDINGS, FILES } from './p34-desk-script.js?v=20261227-letter';

export const COOKIE = 'p34_desk_v2';
export const ENDING_BITS = Object.fromEntries(Object.keys(ENDINGS).map((key, index) => [key, 2 ** index]));
export const FLAG = { pulledNo: 1, unscrewed: 2, killedLock: 4, waited: 8, usedTty: 16, still: 32, chimes: 64, freedByTty: 128, tore: 256, sat: 512, redPen: 1024, cocreated: 2048 };

export function freshMemory() {
  return { v: 2, runs: 0, endings: 0, last: '', flags: 0, found: 0, grudge: 0 };
}

export function readMemory(cookieString) {
  const rows = cookieString.split(';').map(part => part.trim());
  const row = rows.find(part => part.startsWith(`${COOKIE}=`)) || rows.find(part => part.startsWith('p34_desk_v1='));
  if (!row) return { memory: freshMemory() };
  try {
    const legacy = row.startsWith('p34_desk_v1=');
    const value = decodeURIComponent(row.slice(row.indexOf('=') + 1));
    const match = (legacy ? /^v1\.(\d+)\.(\d+)\.([a-z]*)\.(\d+)$/ : /^v2\.(\d+)\.(\d+)\.([a-z]*)\.(\d+)\.(\d+)\.([01])$/).exec(value);
    if (!match) throw new Error('Invalid desk memory');
    const [runs, endings, flags, found, grudge] = [match[1], match[2], match[4], legacy ? 0 : match[5], legacy ? (match[3] === 'retort' ? 1 : 0) : match[6]].map(Number);
    const last = match[3];
    if (![runs, endings, flags, found, grudge].every(Number.isSafeInteger) ||
        endings > (legacy ? 15 : 2047) || flags > (legacy ? 255 : 4095) || found > 2 ** 30 - 1 ||
        (last && (!(last in ENDING_BITS) || (legacy && ENDING_BITS[last] > 8) || !(endings & ENDING_BITS[last])))) throw new Error('Invalid desk memory');
    return { memory: { v: 2, runs, endings, last, flags, found, grudge } };
  } catch (error) {
    return { memory: freshMemory(), error: error.message };
  }
}

export function serializeMemory(memory) {
  return `v2.${memory.runs}.${memory.endings}.${memory.last}.${memory.flags}.${memory.found}.${memory.grudge}`;
}

export function cookieDomain(hostname) {
  return hostname === 'sayori.org' || hostname.endsWith('.sayori.org') ? '.sayori.org' : '';
}

export function recordEnding(memory, key, runFlags) {
  if (!(key in ENDING_BITS)) throw new Error('Unknown ending');
  const grudge = ['retort', 'enough'].includes(key) ? 1 : ['forgiven', 'seen', 'lamp', 'letter'].includes(key) ? 0 : memory.grudge;
  return { ...memory, runs: memory.runs + 1, endings: memory.endings | ENDING_BITS[key], last: key, flags: memory.flags | runFlags, grudge };
}

export function addFound(memory, bit) {
  return { ...memory, found: memory.found | bit };
}

function writeCookie(name, value) {
  const domain = cookieDomain(location.hostname);
  document.cookie = `${name}=${value}; Path=/; Max-Age=15552000; SameSite=Lax${domain ? `; Domain=${domain}` : ''}${location.protocol === 'https:' ? '; Secure' : ''}`;
}

export function writeMemory(memory) {
  writeCookie(COOKIE, serializeMemory(memory));
}

// The two sites can update independently. Old builds must still read and write v2.
const SKETCH = 'p34_lamp_v1';

export function readSketch(cookieString) {
  const row = cookieString.split(';').map(part => part.trim()).find(part => part.startsWith(`${SKETCH}=`));
  if (!row) return null;
  const [word, ...parts] = row.slice(SKETCH.length + 1).split('.');
  if (!FILES.lampWords.some(item => item.id === word) || parts.length !== 3) return null;
  const objects = [];
  for (const part of parts) {
    const match = /^([a-z]+)-(\d{1,3})-(\d{1,3})$/.exec(part);
    if (!match) return null;
    const id = match[1], x = Number(match[2]), y = Number(match[3]);
    if (!FILES.frameObjects.some(item => item.id === id) || objects.some(item => item.id === id) ||
        x < 16 || x > 244 || y < 16 || y > 144) return null;
    objects.push({ id, x, y });
  }
  return { word, objects };
}

export function writeSketch({ word, objects }) {
  const value = [word, ...objects.map(({ id, x, y }) => `${id}-${x}-${y}`)].join('.');
  writeCookie(SKETCH, value);
  return document.cookie.split(';').some(part => part.trim() === `${SKETCH}=${value}`);
}
