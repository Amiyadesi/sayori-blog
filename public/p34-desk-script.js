// 她的台词本。改对白只改这里；p34-desk.js 只读取这些数据。
// 规则：她说的每句话末尾不加「。」或「.」（scripts/p34-desk.test.mjs 会检查 SAY 里的全部字符串）。
// 只有 SYSTEM 里冷冰冰的外部系统文字可以用句号。
//
// 一条台词可以是：
//   '字符串'                         她说一句
//   { home: '…', blog: '…' }         按站点取一句
//   { say: '…', retract: 1400 }      说完 1400ms 后撤回（显示「她撤回了一条消息」）
//   { say: '…', edit: '…', after: 900 }  说完 900ms 后改写成 edit（标「已编辑」）
//   { pause: 1400 }                  停顿
// '{不:no}' 把「不」标成可以拖走的字，拖走时触发 glyph 事件 'no'。
// 回复池（数组的数组）每次随机取一组，不立刻重复。

export const ENDINGS = {
  tourist: '礼貌的游客',
  stubborn: '第 18 次更新日志',
  retort: '不需要你的浏览量',
  seen: '浏览量：2',
};

export const SAY = {
  wake: {
    first: [
      '哎',
      '等一下，你怎么翻进来的',
      { home: '那个纸角是我随手折的，又不是门', blog: '博客这边也有缝？我明明糊上了' },
      { say: '算了，来都来了', retract: 1400 },
      '先说好，别乱碰东西',
    ],
    tourist: ['又是你啊，礼貌的游客', '这次也打算看一眼就走吗', '随你'],
    stubborn: ['第 18 版做好了', '你大概又是扫一眼就说还行', '不管，这次给我看仔细点'],
    retort: ['你来干什么', '这里没有你想看的乐子'],
    seen: [{ say: '你来啦！', retract: 900 }, '哦，是你啊', '第 18 版还没弄完，你来早了', '不过可以先陪我测一下'],
  },

  steal: {
    target: '我保证不乱碰东西',
    after: ['嗯，你保证了', '我截图了'],
    grudgeTarget: '我是来道歉的',
    grudgeAfter: ['哦'],
  },

  skip: ['流程都记住了是吧', '行，省得我再演一遍'],

  pull: {
    intro: [
      '这页是我拿来打草稿的',
      { home: '上面那些格子、按钮，全是我一个个摆的', blog: '这些标题、链接，都是我一个个对齐的' },
      '但是 .drafts 里面那个',
      '我才{不:no}想给你看',
    ],
    grudgeIntro: ['这页没什么好看的', '我才{不:no}想给你看'],
    taped: '这次我用胶带粘住了，你拆一个试试',
    tapeRipped: '你连胶带都撕？！',
    beg: [['不要'], ['说了不要'], ['你这人怎么这样'], ['就看一眼，看完马上关']],
    ok: ['嗯，这才对'],
    idleHint: ['你盯着那句话干嘛'],
    idleHint2: ['那个字是有点松，不关你事'],
    pulled: ['等等', '这句不算！', '谁让你拆我字的', '那个字是承重的好不好', '行吧，反正你会自己翻，进来就进来'],
    grudgePulled: ['随便你'],
    backdoor: ['喂，从后门进来是吧'],
  },

  folder: {
    changelog: ['那是更新日志，看就看吧'],
    views: ['那个不用看'],
    locked: ['说了别开'],
    tty: ['你怎么知道那个的'],
  },

  screws: {
    slam: ['啊，不巧，维护中', '真遗憾，下次再来吧'],
    grudgeSlam: ['维护中'],
    screw1: ['喂，那是螺丝'],
    screw2: ['那是我刚拧上的！'],
    hang: ['别拧了别拧了，要掉了'],
    fall: ['你是来拆家的吗'],
    grudgeFall: ['随便'],
    ask: ['看心情', '现在心情不太好'],
    wait: ['好啊，你等'],
    fidget: ['等的时候能不能别晃鼠标'],
    waited: ['你还真等啊', '行行行，维护完了'],
    killed: ['进程是能随便杀的吗！'],
  },

  runner: {
    start: ['它怕生', '跟我可不一样'],
    chase: [['你追它干嘛'], ['你吓到它了'], ['左边，它往左跑了', '不对，我干嘛帮你']],
    chaseHint: ['你一直追，它当然一直跑'],
    curious: ['它好像不怕你'],
    caught: ['抓到了啊', '行吧，只能玩一局，玩完就走'],
    tired: ['行了，它跑不动了'],
    grudgeCaught: ['玩完就走'],
    launched: ['直接运行？你倒是不客气'],
  },

  game: {
    start: ['规则很简单，别漏球'],
    quarter: ['嗯，手感还行吧'],
    combo: [['运气'], ['连上了？巧合吧']],
    lost: [['哈'], ['漏了漏了'], ['这都接不住？']],
    w1Clear: ['这关是新手关，别得意'],
    w2Start: ['第二关加了点东西'],
    multi: ['分球是我上周加的，好看吧'],
    laserReady: ['能量满了按空格，手机就双击挡板'],
    shrink: ['你打得太顺了，这样才公平'],
    eraser: ['这块橡皮专门擦你的球'],
    wall: ['墙也不要了，看你还怎么接'],
    smashed: [['我的台词！'], ['别往这边打！'], ['那句我还没说完！']],
    pageHit: { home: ['那是那个人的主页！别打坏了'], blog: ['那是别人的文章！别打坏了'] },
    amber: ['停！', '全部停下', '好了，冻住就不会再坏了'],
    amberTap: ['别敲'],
    amberHint: ['琥珀很硬的，你敲不开'],
    amberSpread: ['等等，别——'],
    shattered: ['行，你赢了', '最后一关，打完就真的结束了'],
    melted: ['chmod？你连这个都会？', '行，你赢了', '最后一关'],
  },

  talk: {
    ask: ['所以', '好玩吗'],
    fun: ['哼，那当然', '我改了很久的'],
    meh: ['还行啊', '还行也行'],
    mock: ['就这？', '你刚才明明玩得挺开心'],
    reveal: [
      '给你看个东西',
      '这是第 17 次更新',
      '下面那个浏览量，1',
      '是我自己',
      '一年多了，差不多一直是这个数',
      '发之前怕别人说我装',
      '发出去以后才知道，没人说话比挨骂难受多了',
      '有时候会想，是不是我做得太差，是不是根本不该做这个',
      { pause: 1400 },
      '算了，跟你说这个干嘛',
      '反正我还是会改的',
    ],
    lookHint: ['你在看更新日志？'],
    idle: ['不说话啊'],
    praise: ['说好玩谁都会说', '你说说哪里好玩'],
    critique: ['你是认真在提意见？', '行，我记下了', '比一句还行有用多了'],
    detail: {
      scale: ['你听出来了？那个音阶我调了一个晚上'],
      nod: ['你看到它点头了？'],
      star: ['十连击你都打到了？那颗星星我画了三版'],
      seventeen: ['你认出来那是 17 了'],
      cracks: ['裂缝的声音你也注意到了？每道都不一样的'],
      bugfix: ['那个是修 bug，不算'],
    },
    noticed: ['根本没人会注意那种地方的'],
    falseDetail: {
      star: ['你根本没打到十连击吧，别骗我'],
      cracks: ['你明明是用终端解开的'],
      any: ['你没看到吧，别装'],
    },
    warm: ['哼', '那就勉为其难，让你当第二个'],
    chimes: '去那边那个空旷庭院时，照这个顺序敲右边的铜风铃：3 - 1 - 5 - 2',
    warmAfter: ['什么庭院？以后你就知道了', '第 18 版我会做得更好', '到时候你要来看'],
    grudgeHealed: ['这次就当你说的是真心话'],
    dismiss: ['嗯', '挺好的就是挺好的', '我知道了', '那我再改一版', '第 18 版，会比这个好'],
    betrayed: ['我刚刚还以为你', '算了'],
  },

  // 黑白空间里逐行砸下来的大字
  retort: [
    '你说什么',
    '没人看就别做了？',
    '我又不是为了让谁看才做的',
    '浏览量是 1 又怎么样',
    '那个 1 是我自己，我是第一个喜欢它的人',
    '你可以说它不好玩',
    '但你没资格叫我停下',
    '出去',
  ],

  tourist: {
    close1: ['我话还没说完'],
    close2: ['你是真的想走？'],
    close3: ['好吧', '那就，慢走'],
    link: [['那是出口，你要走吗'], ['再点我就真放你走了']],
  },

  still: {
    first: [
      '等等，0617-still？',
      '你去过那个庭院了？走到船那边了？',
      '哼，我就知道那艘纸船会被人推开',
      '既然两边你都去过了，这个给你',
    ],
    again: ['你已经给过我了，我记着呢'],
  },

  chimesTyped: ['那个顺序是给庭院用的，在这边敲没用', '好吧，给你个能敲的'],
  chimesPlayed: ['你在这边也敲对了'],

  tty: {
    sudo: ['我收到报告了哦'],
    rmrf: ['删干净了，不用谢'],
    killHer: ['你想杀谁？'],
    killPage: ['别乱杀，页面会黑一下的'],
    killBrick: ['不许杀游戏本体！'],
    flip: ['头晕，别玩了'],
    rename: ['改名字又不会变成真的'],
  },

  reply: {
    greet: [['你好你好，打完招呼可以安静了吗'], ['嗨，别碰东西']],
    who: [['我是谁不重要，你出现在这才奇怪'], ['名字？还没想好，别问了']],
    sorry: [['道歉要有诚意，打字谁不会'], ['哦']],
    praise: [['哼，那当然'], ['说点具体的']],
    critique: [['哪里？说具体点'], ['行，你说，我听着']],
    mock: [['你再说一遍？'], ['嘴巴放干净点，我记仇的']],
    leave: [['想走就点右上角，我又没拦你', '好吧，拦了一下']],
    spam: [['打字慢一点，我又不是客服']],
    fallback: [['嗯？'], ['听不懂，换个说法'], ['你在跟谁说话'], ['这句我先不回']],
  },
};

export const CHIPS = {
  pull: [{ id: 'beg', text: '给我看看嘛' }, { id: 'ok', text: '好吧' }],
  skip: { id: 'skip', text: '直接玩 brick.exe' },
  screws: [{ id: 'ask', text: '什么时候维护完' }, { id: 'wait', text: '那我等等' }],
  ask: [{ id: 'fun', text: '好玩！' }, { id: 'meh', text: '还行吧' }, { id: 'mock', text: '就这？' }],
  talk: [{ id: 'dismiss', text: '嗯……挺好的' }, { id: 'mock', text: '没人看就别做了吧' }],
  warm: [{ id: 'care', text: '做得很用心' }, { id: 'next', text: '我想看第 18 版' }],
};

// 自由输入的意图，按顺序匹配第一条。批评不等于恶意：critique 是认真提意见，mock 才是看不起
export const INTENTS = [
  { id: 'still', test: /0617\s*-?\s*still/i },
  { id: 'chimes', test: /3\D{0,3}1\D{0,3}5\D{0,3}2/ },
  { id: 'mock', test: /装|没人看|垃圾|无聊死|随便玩玩|找乐子|别做了|就这|难看死|烂透/ },
  { id: 'critique', test: /有点难|太难|太快|太慢|手感|不舒服|卡顿|看不清|建议|可以改|应该改|不好玩/ },
  { id: 'praise', test: /好玩|厉害|喜欢|可爱|用心|好看|棒|牛|有意思/ },
  { id: 'sorry', test: /对不起|抱歉|sorry/i },
  { id: 'greet', test: /你好|^hi\b|hello|嗨|哈喽/i },
  { id: 'who', test: /你是谁|名字|叫什么/ },
  { id: 'leave', test: /再见|拜拜|走了|bye/i },
];

// 更新日志里能被「指出」的细节；flag 是玩家这一局真的经历过才会被她相信
export const DETAILS = [
  { id: 'scale', line: '砖块碎掉的声音，连起来会往上爬一个音阶', test: /音阶|音调|音高|往上爬|越来越高/ },
  { id: 'nod', line: '挡板被球打到会往下缩一下，像在点头', test: /点头|缩一下|挡板.*缩/ },
  { id: 'star', line: '连击到 10，球后面会拖一颗小星星', test: /星星|拖尾|十连|10 ?连/ },
  { id: 'seventeen', line: '最后一关的砖块排成了一个 17', test: /17|十七/ },
  { id: 'cracks', line: '琥珀碎掉的时候，每道裂缝的声音都不一样', test: /裂缝|裂纹|琥珀.*声/ },
  { id: 'bugfix', line: '修了球卡在墙角里转圈的问题', test: /卡在墙角|转圈|bug/i },
];

export const FILES = {
  changelogTitle: 'update_17.log',
  changelogHead: 'brick.exe — update 17',
  views: [
    ['update', 'date', 'views'],
    ['17', '12-10', '1'],
    ['16', '11-28', '1'],
    ['15', '11-09', '0'],
    ['14', '10-21', '1'],
    ['13', '09-30', '1'],
    ['12', '09-02', '0'],
    ['11', '08-11', '1'],
    ['10', '07-15', '1'],
    ['9', '06-17', '2'],
    ['8', '05-20', '0'],
    ['7', '04-26', '1'],
    ['6', '03-29', '1'],
    ['5', '02-14', '0'],
    ['4', '01-09', '1'],
    ['3', '2025-11-30', '1'],
    ['2', '2025-10-18', '0'],
    ['1', '2025-09-02', '1'],
  ],
  folder: ['brick.exe', 'update_17.log', 'views_1.log', 'tty.17', 'do_not_open/'],
};

// 外部系统与终端的冷文字，可以用句号
export const SYSTEM = {
  notFound: { title: '404', text: '感谢浏览本页面。当前没有更多内容，请返回首页。', button: '返回首页' },
  maint: { title: 'maint.lock', text: '系统维护中，请稍后再来。' },
  rules: { shrink: '规则已更新：挡板 −40%', eraser: '规则已更新：橡皮', wall: '规则已更新：墙' },
  certificate: {
    title: '双世界纪念凭证',
    lines: ['持有人：去过庭院，也翻过纸角的人', '编号：0617-still', '签发：她（没有签名）'],
  },
  tty: {
    motd: ['tty.17 — back office', "type 'help' to list commands"],
    readme: ['this is her back office. you were not supposed to find it.', 'try: ls -a'],
    whoami: 'guest  (她给你的备注：路过的)',
    sudo: 'guest is not in the sudoers file. This incident will be reported.',
    rmrfRetype: 'rm -rf ~/坏心眼',
    rmrfDone: "removed '~/坏心眼'",
    denied: 'permission denied',
    chmodDenied: "chmod: changing permissions of 'do_not_open': 她又改回去了",
    notFound: 'command not found',
    wrongCode: 'unlock: wrong code',
    inspect: {
      chat: 'div#p34-chat.window { position: fixed; border: 2px solid #111; }',
      page: { home: 'main.notebook-page { /* 那个人的主页，别动 */ }', blog: 'main { /* 那个人的博客，别动 */ }' },
      her: 'her { display: none; } /* 没有身体，所以没有盒子 */',
      brick: 'canvas#p34-play { image-rendering: pixelated; }',
    },
  },
};
