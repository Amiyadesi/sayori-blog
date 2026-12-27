import { SAY, SYSTEM, FILES, DISCOVERIES, ENDINGS } from './p34-desk-script.js?v=20261227-lift';

export function runCommand(line, ctx) {
  const words = line.trim().split(/\s+/);
  const [cmd, ...args] = words;
  const out = (...texts) => ({ lines: texts.map(text => ({ text, kind: 'out' })) });
  const err = text => ({ lines: [{ text, kind: 'err' }] });
  const effect = (name, arg) => ({ lines: [], effect: name, arg });
  const withHer = (result, her) => ({ ...result, her });
  const discover = (result, id, her) => ctx.found & (2 ** DISCOVERIES.findIndex(item => item.id === id)) ? withHer(result, her) : { ...result, discover: id };
  if (!cmd) return out();
  if (cmd === 'help') return out('help ls cd cat grep echo clear whoami ps kill chmod open run unlock inspect shake flip sudo rm exit');
  if (cmd === 'echo') return out(args.join(' '));
  if (cmd === 'clear' || cmd === 'exit' || cmd === 'shake') return effect(cmd);
  if (cmd === 'flip') return discover(effect(cmd), 'flip', SAY.tty.flip);
  if (cmd === 'whoami') return out(SYSTEM.tty.whoami);
  if (cmd === 'sudo') return discover(err(SYSTEM.tty.sudo), 'sudo', SAY.tty.sudo);
  if (cmd === 'rm' && args[0] === '-rf') return discover({ ...out(SYSTEM.tty.rmrfDone), retype: SYSTEM.tty.rmrfRetype }, 'rmrf', SAY.tty.rmrf);
  if (cmd === 'unlock') return !args[0] ? err('usage: unlock <code>') : args[0] === '0617-still' ? effect('still') : err(SYSTEM.tty.wrongCode);
  if (cmd === 'ps') return out('PID  PROCESS', '1    her.chat', '17   page.render', ...(ctx.lockPid ? ['1702 maint.lock'] : []), ...(ctx.amberPid ? ['1703 amber.lock'] : []), ...(ctx.gamePid ? ['1704 brick.exe'] : []), ...(ctx.popupPids || []).map(pid => `${pid} popup`));
  if (cmd === 'kill') {
    if (args[0] === '1') return discover(err('kill: (1) - Operation not permitted'), 'killHer', SAY.tty.killHer);
    if (args[0] === '17') return withHer(effect('killPage'), SAY.tty.killPage);
    if (args[0] === '1702' && ctx.lockPid) return effect('killLock');
    if (args[0] === '1703' && ctx.amberPid) return effect('meltAmber');
    if (args[0] === '1704' && ctx.gamePid) return withHer({ ...out('brick.exe respawned (pid 1704)'), effect: 'respawnBrick' }, SAY.tty.killBrick);
    if (ctx.phase === 'glass' && /^21\d\d$/.test(args[0] || '') && (ctx.popupPids || []).map(String).includes(args[0])) return withHer(effect('killPopup', args[0]), SAY.tty.killPopup[0]);
    return err(`kill: (${args[0] || ''}) - No such process`);
  }
  if (cmd === 'chmod' && args[0] === '+w') {
    if (args[1]?.includes('do_not_open')) return err(SYSTEM.tty.chmodDenied);
    if (args[1]?.endsWith('brick.exe')) return ctx.amberPid ? effect('meltAmber') : out('brick.exe is already writable');
  }
  if (cmd === 'mv' && args[0]?.endsWith('views_1.log')) return withHer(err("mv: cannot move 'views_1.log': 她按住了"), SAY.tty.rename);
  if (cmd === 'inspect') {
    const value = SYSTEM.tty.inspect[args[0]];
    return value ? out(typeof value === 'string' ? value : value[ctx.site || 'home']) : err('inspect: unknown target');
  }
  const path = args.filter(arg => arg !== '-a').join(' ');
  if (cmd === 'cat' && path.includes('do_not_open/') && ctx.foundCount >= 20) return out(...SAY.oldVersions);
  if (['cat', 'cd', 'ls', 'open'].includes(cmd) && path.includes('do_not_open')) return withHer(err(SYSTEM.tty.denied), SAY.folder.locked[0]);
  if ((cmd === 'cd' || cmd === 'open') && (path === '.drafts' || path === '~/.drafts')) {
    if (ctx.phase === 'pull') return { ...effect('openDrafts'), arg: '~/.drafts' };
    if (ctx.folderOpen && cmd === 'cd') return effect('cd', '~/.drafts');
    return err(`${cmd}: ${path}: No such directory`);
  }
  if (cmd === 'cd') return ['', '~', '/', '..'].includes(path) ? effect('cd', '~') : err(`cd: ${path}: No such directory`);
  if (cmd === 'ls') {
    const draft = path === '.drafts' || path === '~/.drafts' || ((!path || path === '.') && ctx.cwd === '~/.drafts');
    if (path && !draft && !['~', '/', '.'].includes(path)) return err(`ls: ${path}: No such file or directory`);
    return out((draft ? FILES.folder : ['readme.txt', ...(args.includes('-a') ? ['.drafts', '.chimes.key', ...(ctx.endings?.length ? ['.endings'] : [])] : [])]).join('  '));
  }
  if (cmd === 'cat' || cmd === 'grep') {
    const file = cmd === 'grep' ? args[1] : args[0];
    let lines;
    if (file?.endsWith('.chimes.key')) return { ...out(SAY.talk.chimes), effect: 'chimes' };
    if (file?.endsWith('readme.txt')) lines = SYSTEM.tty.readme;
    else if (file?.endsWith('update_17.log')) lines = [FILES.changelogHead, ...FILES.changelog];
    else if (file?.endsWith('views_1.log')) lines = FILES.views.map(row => row.join('\t'));
    else if (file?.endsWith('unsent.txt') && ctx.folderOpen) return err(`${cmd}: unsent.txt: 她用手挡住了`);
    else if (file?.endsWith('.endings') && ctx.endings?.length) lines = Object.keys(ENDINGS).map(key => ctx.endings.includes(key) ? ENDINGS[key] : '？？？');
    else return err(`${cmd}: ${file || ''}: No such file`);
    return out(...(cmd === 'grep' ? lines.filter(text => text.includes(args[0] || '')) : lines));
  }
  if ((cmd === './brick.exe' || ((cmd === 'open' || cmd === 'run') && path === 'brick.exe')) &&
      ctx.folderOpen && !ctx.lockPid && ['crossroads', 'door', 'runner'].includes(ctx.phase)) return effect('launch');
  return err(`${cmd}: ${SYSTEM.tty.notFound}`);
}
