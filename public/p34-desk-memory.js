import { ENDINGS } from './p34-desk-script.js?v=20261228-body';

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
        endings > (legacy ? 15 : 8191) || flags > (legacy ? 255 : 4095) || found > 2 ** 30 - 1 ||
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
  const grudge = ['retort', 'enough'].includes(key) ? 1 : ['forgiven', 'seen', 'lamp', 'letter', 'release', 'hands'].includes(key) ? 0 : memory.grudge;
  return { ...memory, runs: memory.runs + 1, endings: memory.endings | ENDING_BITS[key], last: key, flags: memory.flags | runFlags, grudge };
}

export function addFound(memory, bit) {
  return { ...memory, found: memory.found | bit };
}

export function writeMemory(memory) {
  const domain = cookieDomain(location.hostname);
  document.cookie = `${COOKIE}=${serializeMemory(memory)}; Path=/; Max-Age=15552000; SameSite=Lax${domain ? `; Domain=${domain}` : ''}${location.protocol === 'https:' ? '; Secure' : ''}`;
}
