import { FILES, SAY, SYSTEM, ENDINGS } from './p34-desk-script.js?v=20261228-body';

// What is in the folders. The icons, the terminal and the open windows all show this one list.
export const ext = name => /\.([^./]+)$/.exec(name)?.[1].toLowerCase() || '';
const PROGRAM = ['exe', 'bat', 'com', 'app'];
export const nameClass = name => PROGRAM.includes(ext(name)) ? 'program' : ext(name) === 'lock' ? 'lock' : 'text';
// A closed folder is closed because its name says so.
export const saysNo = name => /not|don'?t|别|不|勿|禁/i.test(name);

// The game does what its source says, also after somebody has changed it.
export function brickRules(lines) {
  const source = lines.join('\n'), width = /PADDLE\s*=\s*(\d+)/.exec(source);
  return { paddle: width ? Math.max(20, Math.min(400, Number(width[1]))) : 0, loses: /^\s*lose\(\)/m.test(source), say: /say\((["'])(.*?)\1\)/.exec(source)?.[2] ?? '' };
}
// What fits in a file, for the terminal and the paper alike. The first line that does not fit, or 0.
export const tooMuch = lines => lines.length > 40 ? 41 : lines.findIndex(line => [...line].length > 200) + 1;

export function createFiles(seed) {
  const root = { id: '~', name: '~', folder: true, parent: null };
  let nodes = seed.map(node => ({ parent: '~', lines: [], was: nameClass(node.name), run: false, held: false, ...node, seed: node.lines?.join('\n') })), serial = 0;
  const watchers = new Set();
  const changed = (verb, node, before) => watchers.forEach(fn => fn(verb, node, before));
  const get = id => id === '~' ? root : nodes.find(node => node.id === id);
  const children = node => nodes.filter(item => item.parent === node.id);
  const path = node => node === root ? '~' : `${path(get(node.parent))}/${node.name}`;
  const named = (parent, name) => children(parent).find(node => node.name.toLowerCase() === name.toLowerCase());
  function find(text, cwd = root) {
    let node = /^[~/]/.test(text) ? root : cwd;
    for (const part of text.replace(/^~/, '').split('/')) {
      if (!part || part === '.') continue;
      node = part === '..' ? get(node.parent) || root : node.folder && named(node, part);
      if (!node) return null;
    }
    return node;
  }
  const valid = name => name.trim() === name && name.length > 0 && [...name].length <= 24 && !/[/\\]/.test(name) && !['.', '..', '~'].includes(name);
  const within = (node, folder) => { for (let at = node; at; at = at.parent && get(at.parent)) if (at === folder) return true; return false; };

  return {
    root, get, children, path, find, valid, within,
    // How it opens follows what it is called now, not what it used to be.
    opens(node) {
      if (node.folder) return 'folder';
      const now = node.run ? 'program' : nameClass(node.name);
      // The letter and the log are drawn from their words. Other words make it another text.
      if (['letter', 'changelog'].includes(node.opens) && node.seed !== node.lines.join('\n')) return now === 'program' ? 'legs' : 'text';
      if (node.opens && now === node.was) return node.opens;
      return now === 'program' ? 'legs' : now === 'lock' ? 'lock' : 'text';
    },
    // `quiet` is for what she puts there herself.
    create(parent, name, { lines = [], folder = false, id = `new-${++serial}`, opens, quiet = false } = {}) {
      if (!valid(name) || named(parent, name)) return null;
      const node = { id, name, parent: parent.id, lines, seed: lines.join('\n'), folder, opens, was: nameClass(name), run: false, held: false };
      nodes.push(node); if (!quiet) changed('create', node); return node;
    },
    write(node, lines) { const before = node.lines; node.lines = lines; changed('write', node, before); },
    rename(node, name) {
      if (!valid(name) || named(get(node.parent), name) && named(get(node.parent), name) !== node) return false;
      const before = node.name; node.name = name; changed('rename', node, before); return true;
    },
    move(node, folder) {
      if (!folder.folder || within(folder, node) || named(folder, node.name) && named(folder, node.name) !== node) return false;
      const before = node.parent; node.parent = folder.id; changed('move', node, before); return true;
    },
    copy(node, folder, name) {
      if (node.folder || !valid(name) || named(folder, name)) return null;
      const twin = { ...node, held: false, id: `new-${++serial}`, name, parent: folder.id, lines: [...node.lines] };
      nodes.push(twin); changed('create', twin); return twin;
    },
    discard(id) { nodes = nodes.filter(item => item.id !== id); },
    // Everything that went with it is what restore() takes.
    remove(node) {
      const gone = [node, ...nodes.filter(item => item !== node && within(item, node))];
      nodes = nodes.filter(item => !gone.includes(item)); changed('remove', node, gone); return gone;
    },
    // She keeps copies of everything she made.
    restore(gone) {
      const [node] = gone; if (nodes.some(item => item.id === node.id)) return;
      if (!get(node.parent)) node.parent = '~';
      if (named(get(node.parent), node.name)) node.name = `${node.name}.bak`;
      nodes.push(...gone); changed('restore', node);
    },
    // For what the story itself does to a file.
    tell(node, { name = node.name, lines = node.lines }) { if (!named(get(node.parent) || root, name)) node.name = name; node.lines = lines; node.seed = lines.join('\n'); },
    setRun(node, on) { node.run = on; changed('mode', node); },
    watch(fn) { watchers.add(fn); return () => watchers.delete(fn); },
  };
}

export function deskFiles({ endings = [], v18 = false } = {}) {
  const drafts = { parent: '.drafts' }, second = endings.includes('seen');
  return createFiles([
    { id: 'readme.txt', name: 'readme.txt', lines: SYSTEM.tty.readme },
    { id: '.drafts', name: '.drafts', folder: true },
    { id: '.chimes.key', name: '.chimes.key', lines: [SAY.talk.chimes] },
    ...(endings.length ? [{ id: '.endings', name: '.endings', lines: Object.keys(ENDINGS).map(key => endings.includes(key) ? ENDINGS[key] : '？？？') }] : []),
    { ...drafts, id: 'brick.exe', name: 'brick.exe', opens: 'brick', lines: SYSTEM.source.brick },
    { ...drafts, id: 'update_17.log', name: 'update_17.log', opens: 'changelog', lines: [FILES.changelogHead, ...FILES.changelog] },
    { ...drafts, id: 'views_1.log', name: second ? 'views_2.log' : 'views_1.log', opens: 'views', held: true, lines: FILES.views.map((row, i) => (second && i === 1 ? [...row.slice(0, -1), '2'] : row).join('\t')) },
    { ...drafts, id: 'tty.17', name: 'tty.17', opens: 'tty', lines: SYSTEM.source.tty },
    { ...drafts, id: 'do_not_open', name: 'do_not_open', folder: true },
    { ...drafts, id: 'unsent.txt', name: 'unsent.txt', opens: 'letter', lines: [FILES.letter] },
    ...(v18 ? [{ ...drafts, id: 'v18.exe', name: FILES.v18, opens: 'v18', lines: SYSTEM.source.v18 }] : []),
    ...SAY.oldVersions.map((line, i) => ({ parent: 'do_not_open', id: `old-${i + 1}`, name: `v${String(i + 1).padStart(2, '0')}.txt`, lines: [line] })),
  ]);
}
