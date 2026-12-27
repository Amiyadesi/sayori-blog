import { SAY, SYSTEM } from './p34-desk-script.js?v=20261228-body';
import { tooMuch, nameClass } from './p34-desk-files.js?v=20261228-body';

const TTY = SYSTEM.tty;
const usage = {
  help: '[cmd]', ls: '[-al] [path]', cd: '[folder]', pwd: '', cat: '<file>…',
  head: '[-n N] [file]', tail: '[-n N] [file]', grep: '[-nv] <text> [file]', wc: '[-lwm] [file]',
  fold: '-w N [file]', sort: '[file]', rev: '[file]', echo: '[text]', touch: '<file>', mkdir: '<folder>',
  cp: '<file> <to>', mv: '<path> <to>', rm: '[-r] <path>', chmod: '+x|-x <file>', open: '<file|thing>',
  ps: '', kill: '<pid|name>', date: '[-s] [date|reset]', find: '<name>', inspect: '<thing>',
  style: '<thing> <prop> <value>', shake: '[thing]', flip: '[thing]', use: '<keepsake> <thing>',
  history: '', clear: '', whoami: '', sudo: '<command>', unlock: '<file|thing|code>', exit: '',
};
const aliases = {
  dir: 'ls', type: 'cat', del: 'rm', ren: 'mv', move: 'mv', copy: 'cp', cls: 'clear', md: 'mkdir',
  taskkill: 'kill', pkill: 'kill', close: 'kill', run: 'open', start: 'open', vim: 'open', nano: 'open',
  edit: 'open', less: 'cat', more: 'cat', man: 'help', quit: 'exit',
};
const commands = Object.keys(usage).concat(Object.keys(aliases));
const filters = ['grep', 'fold', 'head', 'tail', 'wc', 'sort', 'rev'];
const actions = ['kill', 'inspect', 'style', 'shake', 'flip', 'use'];
const canonical = name => Object.hasOwn(aliases, name) ? aliases[name] : name;
const how = cmd => (cmd + ' ' + usage[cmd]).trim();
const lower = s => s.toLowerCase();
const names = thing => [thing.name, ...thing.names];
const splitPath = path => { const i = path.lastIndexOf('/') + 1; return [path.slice(0, i), path.slice(i)]; };

class ShellError extends Error {}
function fail(message) { throw new ShellError(message); }

// Keep the source offset for Tab, and only expand wildcards typed outside quotes.
function lex(line, partial = false) {
  const tokens = [];
  let quote = '', word;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (!quote && /\s/.test(ch)) { word = null; continue; }
    if (!quote && /[;；|｜>&＞<]/.test(ch)) {
      let op = ch.replace('；', ';').replace('｜', '|').replace('＞', '>');
      if (op === '>' && /[>＞]/.test(line[i + 1]) || op === '&' && line[i + 1] === '&') { op += op; i++; }
      tokens.push({ op }); word = null; continue;
    }
    if (!word) { word = { text: '', start: i, wild: [] }; tokens.push(word); }
    if (ch === '\\' && quote !== "'") {
      if (++i === line.length && !partial) fail('syntax: trailing \\');
      word.text += line[i] || '';
    } else if (quote === ch) quote = '';
    else if (!quote && (ch === '"' || ch === "'")) quote = ch;
    else {
      if (!quote && (ch === '*' || ch === '?')) word.wild.push(word.text.length);
      word.text += ch;
    }
  }
  if (quote && !partial) fail('syntax: unclosed quote');
  if (partial && !word) tokens.push({ text: '', start: line.length });
  return tokens;
}

function parse(line) {
  const tokens = lex(line), jobs = [];
  let i = 0, after;
  while (i < tokens.length) {
    const pipe = [];
    let op;
    do {
      const words = [];
      while (i < tokens.length && !tokens[i].op) words.push(tokens[i++]);
      if (!words.length || !words[0].text) fail('syntax: expected command');
      if (pipe.length && !filters.includes(words[0].text)) fail(`cannot pipe into ${words[0].text}`);
      pipe.push(words);
      op = tokens[i]?.op;
      if (op) i++;
    } while (op === '|');
    const job = { after, pipe };
    if (op === '>' || op === '>>') {
      job.append = op === '>>'; job.to = tokens[i++];
      if (!job.to?.text) fail('syntax: expected file after ' + op);
      if (i < tokens.length && !tokens[i].op) fail('syntax: unexpected argument after redirect');
      op = tokens[i++]?.op;
    }
    if (op && op !== ';' && op !== '&&') fail('syntax: unexpected ' + op);
    if (op === '&&' && i === tokens.length) fail('syntax: expected command after &&');
    jobs.push(job); after = op;
  }
  return jobs;
}

function suggest(query, choices) {
  if (!query) return '';
  const a = [...lower(query)];
  let best, score = Infinity;
  for (const name of choices) {
    const b = [...lower(name)];
    if (Math.abs(a.length - b.length) <= 2) {
      let row = b.map((_, i) => i + 1); row.unshift(0);
      for (const ch of a) {
        const next = [row[0] + 1];
        b.forEach((c, j) => next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (c !== ch))));
        row = next;
      }
      if (row.at(-1) <= 2 && row.at(-1) < score) { score = row.at(-1); best = name; }
    }
    if (lower(name).includes(lower(query)) && 3 + b.length < score) { score = 3 + b.length; best = name; }
  }
  return best ? `; did you mean ${best}?` : '';
}

function glob({ text, wild }, offset) {
  const pattern = [], marks = new Set(wild);
  let i = offset;
  for (const ch of text.slice(offset)) {
    pattern.push(marks.has(i) ? ch : { literal: lower(ch) });
    i += ch.length;
  }
  return name => {
    let j = 0, star = -1, retry = 0;
    const chars = [...lower(name)];
    for (let k = 0; k < chars.length;) {
      if (pattern[j] === '*') { star = j++; retry = k; }
      else if (pattern[j] === '?' || pattern[j]?.literal === chars[k]) { j++; k++; }
      else if (star !== -1) { j = star + 1; k = ++retry; }
      else return false;
    }
    return pattern.slice(j).every(p => p === '*');
  };
}

// File arguments and pipes feed the same filters. Keep blank rows in the stream.
function filter(cmd, args, stdin, read) {
  const bad = () => fail('usage: ' + how(cmd));
  let flags = '', needle, count = 10;
  if (cmd === 'grep' || cmd === 'wc') {
    const flag = cmd === 'grep' ? /^-[nv]+$/ : /^-[lwm]+$/;
    while (flag.test(args[0])) flags += args.shift();
    if (cmd === 'grep') { if (!args.length) bad(); needle = args.shift(); }
  } else if (cmd === 'fold' || cmd === 'head' || cmd === 'tail') {
    const fold = cmd === 'fold';
    if (args[0] === (fold ? '-w' : '-n')) { args.shift(); count = args.shift(); }
    else if (!fold && /^-\d+$/.test(args[0])) count = args.shift().slice(1);
    else if (fold) bad();
    if (!/^\d+$/.test(count) || !Number.isSafeInteger(+count) || +count < 1) bad();
    count = +count;
  }
  if (stdin ? args.length : !args.length) bad();
  const lines = stdin || args.flatMap(read);
  if (cmd === 'cat') return lines;
  if (cmd === 'head') return lines.slice(0, count);
  if (cmd === 'tail') return lines.slice(-count);
  if (cmd === 'sort') return lines.sort();
  if (cmd === 'rev') return lines.map(line => [...line].reverse().join(''));
  if (cmd === 'grep') {
    return lines.flatMap((line, i) => line.includes(needle) === flags.includes('v') ? [] :
      [flags.includes('n') ? `${i + 1}:${line}` : line]);
  }
  if (cmd === 'wc') {
    const text = lines.join('\n');
    const counts = { l: lines.length, w: text.match(/\S+/g)?.length || 0, m: [...text].length + (lines.length ? 1 : 0) };
    return [Object.keys(counts).filter(key => !flags || flags.includes(key)).map(key => counts[key]).join(' ')];
  }
  return lines.flatMap(line => {
    const chars = [...line], rows = [];
    for (let i = 0; i < chars.length; i += count) rows.push(chars.slice(i, i + count).join(''));
    return rows.length ? rows : [''];
  });
}

export function createShell({ world }) {
  const { files, things, cwd, day } = world, history = [];
  const prompt = () => `guest@sayori:${files.path(cwd.get())}$`;
  const discover = id => world.discover(id, SAY.tty[id]);
  const program = node => node.run || nameClass(node.name) === 'program' || files.opens(node) === 'tty';
  const tree = (folder, visible = false) => files.children(folder).flatMap(node =>
    node.folder && !(visible && world.locked(node)) ? [node, ...tree(node, visible)] : [node]);
  const named = (dir, name) => files.children(dir).find(n => lower(n.name) === lower(name));
  // A window alias or PID can reach a file without spelling its parent folders.
  function locked(node) {
    for (let at = node; at; at = files.get(at.parent)) {
      const reason = world.locked(at);
      if (reason) return reason;
    }
    return '';
  }
  const check = node => { const reason = locked(node); if (reason) fail(reason); };

  const lookup = path => path ? files.find(path, cwd.get()) : null;
  function folder(path, dir = path ? lookup(path) : cwd.get()) {
    if (!dir) fail(`${path}: no such directory`);
    if (!dir.folder) fail(`${dir.name}: not a directory`);
    check(dir);
    return dir;
  }

  function expand(word) {
    if (!word.wild.length) return [word.text];
    const [prefix, name] = splitPath(word.text);
    if (word.wild[0] < prefix.length) fail('wildcards only in the last path part');
    const matches = glob(word, prefix.length);
    const options = files.children(folder(prefix)).filter(n => (name.startsWith('.') || !n.name.startsWith('.')) && matches(n.name));
    if (!options.length) fail(`${word.text}: no matches`);
    return options.map(n => prefix + n.name);
  }

  function missing(cmd, path, action = false) {
    const [prefix, name] = splitPath(path), dir = prefix ? lookup(prefix) : cwd.get();
    const options = !prefix ? things.all().flatMap(names) : [];
    if (dir?.folder) { check(dir); options.push(...files.children(dir).map(n => n.name)); }
    const reason = cmd === 'kill' ? 'no process found' : action ? 'no such thing' : 'No such file or directory';
    fail(`${cmd}: ${path}: ${reason}${suggest(name, options)}`);
  }

  function file(cmd, path) {
    const node = lookup(path);
    const thing = !node && path && things.find(path);
    if (cmd === 'open' && thing) return thing;
    const entry = node || thing?.node;
    if (entry) { check(files.get(entry.parent)); return entry; }
    if (cmd === '>') return null;
    if (thing) fail(`${cmd}: ${thing.name} is a ${thing.kind}, not a ${cmd === 'cd' ? 'folder' : 'file'}`);
    missing(cmd, path);
  }

  // A bare name still identifies a closed file for diagnostics, never for deletion.
  function uniqueFile(name) {
    const matches = tree(files.root, true).filter(n => lower(n.name) === lower(name));
    if (matches.length === 1) return matches[0];
  }
  function target(cmd, path) {
    const thing = things.find(path);
    if (thing) return thing;
    const node = lookup(path) || uniqueFile(path);
    if (!node) missing(cmd, path, true);
    const win = things.all().find(t => t.node === node);
    if (!win) fail(`${cmd}: ${node.name} is a ${node.folder ? 'folder' : 'file'}, and it is not open`);
    return win;
  }

  function writable(node, verb) {
    if (!node.held) return;
    if (verb === 'mv') world.say(SAY.tty.rename);
    const action = { mv: 'move', rm: 'remove', '>': 'write' }[verb];
    fail(`${verb}: cannot ${action} '${node.name}': 她按住了`);
  }
  function destination(path) {
    const [prefix, name] = splitPath(path);
    if (!files.valid(name)) fail(`${path}: invalid name`);
    return [folder(prefix), name];
  }
  function space() {
    if (tree(files.root).length >= 40) fail('file limit: 40 files');
  }
  function create([dir, name], options) {
    space();
    if (!files.get(dir.id)) fail(`${dir.name}: no such directory`);
    if (!files.create(dir, name, options)) fail(`${name}: already exists`);
  }
  // Resolve before running the command, but keep the old contents until output fits.
  function redirect(word, append) {
    const paths = expand(word);
    if (paths.length !== 1) fail('ambiguous redirect');
    const [path] = paths;
    const node = file('>', path);
    const dest = node ? null : destination(path);
    if (node) {
      writable(node, '>');
      check(node);
      if (node.folder || program(node)) fail(`${path}: cannot write to a ${node.folder ? 'folder' : 'program'}`);
    } else space();
    return lines => {
      if (node && append) lines = node.lines.concat(lines);
      const over = tooMuch(lines); if (over) fail(over > 40 ? 'file limit: 40 lines' : `line limit: 200 characters (line ${over})`);
      if (!node) create(dest, { lines });
      else if (files.get(node.id)) files.write(node, lines);
    };
  }

  function transfer(cmd, from, to) {
    const node = file(cmd, from), move = cmd === 'mv';
    if (node === files.root) fail(`${cmd}: cannot move or copy ~`);
    if (move) writable(node, cmd);
    else check(node);
    const dest = lookup(to);
    const [dir, name] = dest?.folder ? [folder(to, dest), node.name] : destination(to);
    const conflict = named(dir, name);
    if (conflict && !(move && conflict === node)) fail(`${cmd}: ${name} already exists`);
    if (!move) {
      if (node.folder) fail(`cp: ${from} is a folder`);
      space();
      if (!files.copy(node, dir, name)) fail(`cp: cannot copy ${from}`);
      return;
    }
    if (files.within(dir, node)) fail(`mv: cannot move ${from} into itself`);
    const rename = name !== node.name, relocate = node.parent !== dir.id;
    // Both operations notify the desk. Check the intermediate name before doing either.
    const renameFirst = relocate && named(dir, node.name);
    if (renameFirst && named(files.get(node.parent), name)) fail('mv: intermediate name already exists');
    if (renameFirst && !files.rename(node, name)) fail(`mv: cannot rename ${from}`);
    if (relocate && !files.move(node, dir)) fail(`mv: cannot move ${from}`);
    if (rename && !renameFirst && !files.rename(node, name)) fail(`mv: cannot rename ${from}`);
  }

  function list(args) {
    const flags = args.filter(a => /^-[al]+$/.test(a)).join('');
    const paths = args.filter(a => !/^-[al]+$/.test(a));
    const nodes = (paths.length ? paths.map(path => file('ls', path)) : [cwd.get()]).flatMap(node => {
      if (!node.folder) return [node];
      check(node);
      return files.children(node).filter(n => flags.includes('a') || !n.name.startsWith('.'));
    });
    const label = n => n.name + (n.folder ? '/' : '');
    if (!flags.includes('l')) return [nodes.map(label).join('  ')];
    const now = day.now(), pad = n => String(n).padStart(2, '0');
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    return nodes.map(n => {
      const executable = !n.folder && program(n);
      const type = n.folder ? 'd' : '-';
      const mode = world.locked(n) ? '---' : n.folder ? 'rwx' : executable ? 'r-x' : n.held ? 'r--' : 'rw-';
      return `${type}${mode}  ${label(n)}${executable ? '*' : ''}${n.id.startsWith('new-') ? '  ' + today : ''}`;
    });
  }

  function act(cmd, args) {
    const bad = () => fail('usage: ' + how(cmd));
    const tool = cmd === 'use' ? args.shift() : null;
    const [path, prop, ...rest] = args;
    if (cmd === 'use' && !tool) bad();
    if (!path && cmd !== 'flip' && cmd !== 'shake') bad();
    if (cmd === 'style' ? !prop || !rest.length : args.length > 1) bad();
    const thing = target(cmd, path || 'page');
    if (cmd === 'inspect') return things.describe(thing);
    if (cmd === 'style') {
      const value = rest.join(' '), reason = things.style(thing, prop, value);
      if (reason) fail(reason);
      return [`${thing.name} { ${prop}: ${value}; }`];
    }
    if (cmd === 'kill' && thing.pid === 1) {
      discover('killHer'); fail('kill: (1) - Operation not permitted');
    }
    let item;
    if (cmd === 'use') {
      const owned = world.owned();
      item = owned.includes(tool) ? tool : things.find(tool)?.id;
      if (!owned.includes(item)) fail(`use: you don't have ${tool}`);
    }
    const verb = cmd === 'kill' ? 'close' : cmd;
    const reason = world.act(verb, thing, item);
    if (reason) fail(reason);
    if (cmd === 'kill' && thing.pid === 17) world.say(SAY.tty.killPage);
    if (cmd === 'flip' && !path) discover('flip');
    return [`${verb}: ${thing.name}`];
  }

  function execute([first, ...words], stdin, result) {
    let cmd = canonical(first.text);
    if (cmd.startsWith('./')) { words.unshift(first); cmd = 'open'; }
    if (!Object.hasOwn(usage, cmd)) {
      if (/\p{Script=Han}/u.test([first, ...words].map(w => w.text).join(' '))) fail(TTY.notChat);
      fail(`${cmd}: ${TTY.notFound}${suggest(cmd, commands)}`);
    }
    if (cmd === 'sudo') { discover('sudo'); fail(TTY.sudo); }
    if (cmd === 'rm' && ['-rf', '-fr'].includes(words[0]?.text)) {
      discover('rmrf'); result.retype = TTY.rmrfRetype;
      return [TTY.rmrfDone];
    }
    const args = cmd === 'find' ? words.map(w => w.text) : words.flatMap(expand);
    const [a, b] = args, bad = () => fail('usage: ' + how(cmd));
    if (cmd === 'echo') return [args.join(' ')];
    if (cmd === 'ls') return list(args);
    if (cmd === 'cat' || filters.includes(cmd)) return filter(cmd, args, stdin, path => {
      const node = file(cmd, path);
      check(node);
      if (node.folder) fail(`${cmd}: ${path} is a folder`);
      if (node.id === '.chimes.key') world.chimes();
      return node.lines;
    });
    if (actions.includes(cmd)) return act(cmd, args);
    if (cmd === 'date') {
      if (!args.length) return [day.text()];
      if (['reset', 'now', 'today'].includes(a) && args.length === 1) day.reset();
      else {
        if (a === '-s') args.shift();
        if (!args.length || !day.set(args.join(' '))) fail('date: invalid date');
      }
      return [];
    }
    if (cmd === 'rm') {
      const recursive = a === '-r';
      if (recursive) args.shift();
      if (!args.length || args[0].startsWith('-')) bad();
      const nodes = args.map(path => file(cmd, path));
      for (const node of nodes) {
        if (files.within(cwd.get(), node)) fail(`rm: ${node.name} is in use`);
        if (node.folder && !recursive) fail(`rm: ${node.name} is a folder; use -r`);
        for (const n of node.folder ? [node, ...tree(node)] : [node]) { writable(n, cmd); check(n); }
      }
      for (const node of nodes) if (files.get(node.id)) files.remove(node);
      return [];
    }
    if (cmd === 'mv' || cmd === 'cp' || cmd === 'chmod') {
      if (args.length !== 2 || !a || !b) bad();
      if (cmd === 'chmod') {
        if (!['+x', '-x'].includes(a)) bad();
        const node = file(cmd, b);
        if (node.folder) fail(`chmod: ${b} is a folder`);
        files.setRun(node, a === '+x');
      } else transfer(cmd, a, b);
      return [];
    }
    if (args.length > 1 || (!usage[cmd] && args.length) || (usage[cmd].startsWith('<') && !a)) bad();
    switch (cmd) {
      case 'help':
        if (!a) return [Object.keys(usage).join('  '), 'open = run / start / ./name    kill = pkill / close', 'help <cmd>    |  >  >>  ;  &&  *  ?'];
        if (!commands.includes(a)) fail(`help: ${TTY.notFound}${suggest(a, commands)}`);
        return [how(canonical(a))];
      case 'pwd': return [files.path(cwd.get())];
      case 'cd': cwd.set(folder(a, file('cd', a || '~'))); return [];
      case 'touch':
      case 'mkdir': {
        const node = lookup(a);
        if (node) {
          if (cmd === 'mkdir' || node.folder) fail(`${cmd}: ${a} already exists`);
          check(node);
        } else create(destination(a), { folder: cmd === 'mkdir' });
        return [];
      }
      case 'open': {
        const obj = file(cmd, a);
        check(obj.kind ? obj.node : obj);
        const reason = world.act('open', obj);
        if (reason) fail(reason);
        return [];
      }
      case 'ps': return ['PID  PROCESS', ...things.all().filter(t => t.pid != null).sort((x, y) => x.pid - y.pid)
        .map(t => String(t.pid).padEnd(4) + ' ' + t.name)];
      case 'find': {
        const matches = words[0].wild.length ? glob(words[0], 0) : name => lower(name).includes(lower(a));
        const paths = tree(files.root, true).filter(n => matches(n.name)).map(files.path);
        const live = things.all().filter(t => names(t).some(matches) && !paths.includes(t.node && files.path(t.node)));
        if (!paths.length && !live.length) missing(cmd, a);
        return paths.concat(live.map(t => t.name));
      }
      case 'unlock': {
        if (a === '0617-still') { world.still(); return ['0617-still unlocked']; }
        const thing = things.find(a);
        const node = lookup(a) || (thing ? thing.node : uniqueFile(a));
        if (!node && !thing) fail(TTY.wrongCode);
        const reason = locked(node);
        return [reason ? `${a} is locked: ${reason}` : `${a} is not locked`];
      }
      case 'history': return history.map((line, i) => `${i + 1}  ${line}`);
      case 'whoami': return [TTY.whoami];
      case 'clear': result.clear = true; result.lines.length = 0; return [];
      case 'exit': result.exit = true; return [];
    }
  }

  function run(line) {
    const result = { lines: [] };
    if (!line.trim()) return result;
    history.push(line);
    function print(lines, kind) {
      world.print(lines);
      for (const text of lines) result.lines.push({ text, kind });
    }
    let jobs;
    try { jobs = parse(line); }
    catch (error) {
      if (!(error instanceof ShellError)) throw error;
      print([error.message], 'err'); return result;
    }
    let ok = true;
    for (const job of jobs) {
      if (job.after === '&&' && !ok) continue;
      try {
        const write = job.to && redirect(job.to, job.append);
        let lines;
        for (const words of job.pipe) lines = execute(words, lines, result);
        const last = canonical(job.pipe.at(-1)[0].text);
        ok = last !== 'grep' || lines.length > 0;
        if (write) write(lines);
        else if (!ok) fail('grep: no matches');
        else if (lines.length) print(lines, 'out');
        else if (['ls', 'cat', 'inspect', ...filters].includes(last)) print([''], 'out');
      } catch (error) {
        if (!(error instanceof ShellError)) throw error;
        print([error.message], 'err'); ok = false;
      }
      if (result.exit) break;
    }
    return result;
  }

  function complete(line) {
    const tokens = lex(line, true), { start, text } = tokens.pop();
    const split = tokens.findLastIndex(token => token.op);
    const words = tokens.slice(split + 1), op = tokens[split]?.op;
    const cmd = canonical(words[0]?.text);
    let choices = [];
    if (!words.length && !['>', '>>'].includes(op) && !text.startsWith('./')) {
      choices = op === '|' ? filters : commands;
    } else if (cmd === 'help') choices = commands;
    else if (cmd === 'use' && words.length === 1) choices = world.owned();
    else {
      const [prefix, part] = splitPath(text);
      try {
        choices = files.children(folder(prefix))
          .filter(n => (cmd !== 'cd' || n.folder) && (part.startsWith('.') || !n.name.startsWith('.')))
          .map(n => prefix + n.name + (n.folder ? '/' : ''));
      } catch (error) { if (!(error instanceof ShellError)) throw error; }
      if (!prefix && [...actions, 'open', 'unlock', 'find', 'cat', 'mv', 'cp', 'rm', ...filters].includes(cmd)) {
        choices = choices.concat(things.all().flatMap(names));
      }
    }
    const options = [...new Set(choices.filter(name => lower(name).startsWith(lower(text))))];
    if (!options.length) return { line, options };
    let common = options[0];
    for (const name of options) while (!lower(name).startsWith(lower(common))) common = common.slice(0, -1);
    if (options.length === 1 || common.length > text.length) {
      line = line.slice(0, start) + common.replace(/[\s'"\\;；|｜>&＞<*?]/g, '\\$&');
    }
    return { line, options };
  }
  return { run, complete, prompt };
}

export function mountTerminal({ content, life, world, onExit }) {
  const shell = createShell({ world }), history = [];
  const log = document.createElement('div'), form = document.createElement('form');
  const label = document.createElement('span'), input = document.createElement('input');
  log.className = 'p34-terminal-log'; log.setAttribute('role', 'log');
  form.className = 'p34-terminal-form';
  input.setAttribute('aria-label', '终端命令'); input.autocomplete = 'off'; input.spellcheck = false;
  form.append(label, input); content.replaceChildren(log, form);
  let index = 0, draft = '', tab;
  const bottom = () => { log.scrollTop = log.scrollHeight; label.scrollTop = label.scrollHeight; };
  const refresh = () => { label.textContent = shell.prompt(); };
  const focus = () => { refresh(); input.focus(); };
  function row(text, kind) {
    const div = document.createElement('div'); div.textContent = text;
    if (kind === 'err') div.className = 'p34-terminal-error';
    log.append(div);
  }
  function show(lines) {
    world.print(lines);
    for (const text of lines) row(text);
    bottom();
  }
  async function run(line) {
    if (input.readOnly) return;
    const prompt = shell.prompt();
    if (line.trim()) history.push(line);
    index = history.length; draft = ''; tab = null;
    const result = shell.run(line);
    if (result.retype) {
      input.readOnly = true; input.value = line;
      while (input.value.length) { input.value = input.value.slice(0, -1); await life.wait(35); }
      for (const char of result.retype) { input.value += char; await life.wait(60); }
    }
    if (result.clear) log.replaceChildren();
    else show([`${prompt} ${result.retype || line}`]);
    for (const { text, kind } of result.lines) row(text, kind);
    input.value = ''; input.readOnly = false; refresh(); bottom();
    if (result.exit) onExit();
    return result;
  }
  life.listen(form, 'submit', event => { event.preventDefault(); void run(input.value); });
  life.listen(log, 'click', () => { if (window.getSelection().isCollapsed) focus(); });
  life.listen(input, 'focus', refresh);
  life.listen(input, 'input', () => { tab = null; refresh(); });
  life.listen(input, 'keydown', event => {
    if (input.readOnly || event.isComposing) return;
    if (event.key === 'Tab' && !event.shiftKey && input.value.trim()) {
      const { line, options } = shell.complete(input.value);
      if (!options.length) return;
      event.preventDefault();
      if (tab === input.value && options.length > 1) show([options.join('  ')]);
      input.value = tab = line;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault(); tab = null;
      if (index === history.length) draft = input.value;
      index = Math.max(0, Math.min(history.length, index + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[index] ?? draft;
    }
  });
  const resize = new ResizeObserver(bottom);
  resize.observe(log); life.onCleanup(() => resize.disconnect());
  show(TTY.motd); focus();
  return { focus, run };
}
