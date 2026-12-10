export const COOKIE = 'p34_desk_v1';
export const ENDING_BITS = { tourist: 1, stubborn: 2, retort: 4, seen: 8 };
export const FLAG = { pulledNo: 1, unscrewed: 2, killedLock: 4, waited: 8, usedTty: 16, still: 32, chimes: 64, freedByTty: 128 };

export function freshMemory() {
  return { v: 1, runs: 0, endings: 0, last: '', flags: 0 };
}

export function readMemory(cookieString) {
  const row = cookieString.split(';').map(part => part.trim()).find(part => part.startsWith(`${COOKIE}=`));
  if (!row) return { memory: freshMemory() };
  try {
    const value = decodeURIComponent(row.slice(COOKIE.length + 1));
    const match = /^v1\.(\d+)\.(\d+)\.(|tourist|stubborn|retort|seen)\.(\d+)$/.exec(value);
    if (!match) throw new Error('Invalid desk memory');
    const [runs, endings, flags] = [match[1], match[2], match[4]].map(Number);
    if (![runs, endings, flags].every(Number.isSafeInteger) || endings > 15 || flags > 255 ||
        (match[3] && !(endings & ENDING_BITS[match[3]]))) throw new Error('Invalid desk memory');
    return { memory: { v: 1, runs, endings, last: match[3], flags } };
  } catch (error) {
    return { memory: freshMemory(), error: error.message };
  }
}

export function serializeMemory(memory) {
  return `v1.${memory.runs}.${memory.endings}.${memory.last}.${memory.flags}`;
}

export function cookieDomain(hostname) {
  return hostname === 'sayori.org' || hostname.endsWith('.sayori.org') ? '.sayori.org' : '';
}

export function recordEnding(memory, key, runFlags) {
  if (!(key in ENDING_BITS)) throw new Error('Unknown ending');
  return { ...memory, runs: memory.runs + 1, endings: memory.endings | ENDING_BITS[key], last: key, flags: memory.flags | runFlags };
}

export function writeMemory(memory) {
  const domain = cookieDomain(location.hostname);
  document.cookie = `${COOKIE}=${serializeMemory(memory)}; Path=/; Max-Age=15552000; SameSite=Lax${domain ? `; Domain=${domain}` : ''}${location.protocol === 'https:' ? '; Secure' : ''}`;
}
