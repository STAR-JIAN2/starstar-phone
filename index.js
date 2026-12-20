/* ============================================================
 * 星星小手机 · SillyTavern 扩展
 * 会话列表 / 多 NPC / 群聊 / 朋友圈 / 分层设置 / 记忆回流
 * v0.16.0
 * ============================================================ */

const MODULE_NAME = 'tavern_phone';
const STORE_KEY = 'tp_chat';
const MEM_KEY = 'tp_mem';                 // 手机记忆元数据（按聊天隔离）
const MEM_MARKER = '📱手机记忆';           // 世界书里那条固定条目的标记
const DEFAULT_CHAR_AVATAR = 'https://card-site-c1a.pages.dev/api/file/media/2026-09-11/5d35a7b2-4d6d-4faa-ad9f-55e3d1db3608.png';
const DEFAULT_USER_AVATAR = 'https://cdn.imgos.cn/vip/2026/01/15/6968e2c3734e9.png';
const DEFAULT_WALLPAPER = 'https://card-site-c1a.pages.dev/api/file/media/2026-09-11/dfc7f622-f6a1-41f9-afb1-861a1720baad.png';
const DEFAULT_NPC_AVATAR = DEFAULT_CHAR_AVATAR;

// 旧版把默认图片也存进了角色设置和联系人，只替换这两个旧地址。
function resolvePhoneImage(key, url) {
    if (key === 'charAvatar' && url === 'https://free.picui.cn/free/20260610/b7d5c7fcb9365c7cef1961db1a70a92e.png') return DEFAULT_CHAR_AVATAR;
    if ((key === 'wallpaper' || key === 'momentsCover') && url === 'https://free.picui.cn/free/20260610/0b069700b5e8e5a78a3e61c7b9bb0269.png') return DEFAULT_WALLPAPER;
    return url;
}

const CONTACTS_KEY = 'tp_contacts';       // 联系人列表（按本轮聊天隔离，和手机聊天一致）
const CHATS_KEY = 'tp_chats';             // { 联系人id: [消息] }
const PICKED_KEY = 'tp_picked';           // 已经从正文吸过的块（防 swipe 重roll 时重复吸）
const CHAR_ID = 'char';                   // 主角色固定占这个 id，名字/头像跟着角色卡走

// 功能区贴图。想换图在「设置 → 功能区图标」里填链接即可（所有卡通用）。
const ACTION_ICONS = Object.freeze({
    voice: 'https://cdn.imgos.cn/vip/2026/02/01/697f0415ae31e.png',
    link: '',   // 还没有贴图，暂时用内置的手绘风 SVG
    food: 'https://cdn.imgos.cn/vip/2026/02/01/697f053a6c0a1.png',
    transfer: 'https://cdn.imgos.cn/vip/2026/02/02/69802ab29174c.png',
    image: 'https://cdn.imgos.cn/vip/2026/02/01/697f047f41444.png',
    location: 'https://cdn.imgos.cn/vip/2026/02/01/697f0511d2188.png',
    weather: 'https://cdn.imgos.cn/vip/2026/02/01/697f0529a9272.png',
    sticker: 'https://cdn.imgos.cn/vip/2026/02/01/697f0415ae31e.png',
});
const ACTION_ICON_LABELS = Object.freeze({
    voice: '语音 / 撤回', link: '链接', food: '外卖 / 代付', transfer: '转账 / 红包',
    image: '图片', location: '定位', weather: '天气', sticker: '表情',
});
// 链接暂时没有贴图，用一段同色系的手绘 SVG 顶上（不是 emoji）
const LINK_SVG = '<svg viewBox="0 0 24 24" class="tp-ico-svg"><path d="M9.5 14.5a3.6 3.6 0 0 1 0-5l2.2-2.2a3.6 3.6 0 0 1 5 5l-1 1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M14.5 9.5a3.6 3.6 0 0 1 0 5l-2.2 2.2a3.6 3.6 0 0 1-5-5l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

// 前 32 项顺序与已发布世界书一致，新增内置表情请追加到末尾。
const STICKERS = {
    '害羞': 'https://cdn.imgos.cn/vip/2026/01/15/6968dc35230a6.png',
    '眼巴巴看着你的小狗': 'https://cdn.imgos.cn/vip/2026/01/15/6968dc6198bb1.png',
    '一只淋雨小狗': 'https://cdn.imgos.cn/vip/2026/01/15/6968dc8a74aa6.png',
    '委屈': 'https://cdn.imgos.cn/vip/2026/01/15/6968e023759f0.png',
    '生气': 'https://cdn.imgos.cn/vip/2026/01/15/6968e033ec20f.png',
    '心虚': 'https://cdn.imgos.cn/vip/2026/01/15/6968e02ff1c9b.png',
    '我想你': 'https://cdn.imgos.cn/vip/2026/01/15/6968e0312be3f.png',
    '睡觉': 'https://cdn.imgos.cn/vip/2026/01/15/6968e033bcf3d.png',
    '疑惑': 'https://cdn.imgos.cn/vip/2026/01/15/6968e02ff1c96.png',
    '不满': 'https://cdn.imgos.cn/vip/2026/01/15/6968e02ff0ac2.png',
    '觉得对方坏': 'https://cdn.imgos.cn/vip/2026/01/15/6968e030427ee.png',
    '摸头': 'https://cdn.imgos.cn/vip/2026/01/15/6968e034ac7b3.png',
    '分析局势': 'https://cdn.imgos.cn/vip/2026/01/15/6968e033ef5f7.png',
    '这是什么情趣': 'https://cdn.imgos.cn/vip/2026/01/15/6968e032ed0da.png',
    '亲亲': 'https://cdn.imgos.cn/vip/2026/01/15/6968e0340f855.png',
    '网络把我毁了': 'https://cdn.imgos.cn/vip/2026/01/15/6968e03133f93.png',
    '我没招了': 'https://cdn.imgos.cn/vip/2026/01/15/6968e0337354a.png',
    '翻白眼': 'https://cdn.imgos.cn/vip/2026/01/15/6968e032c3c36.png',
    '吃饭': 'https://cdn.imgos.cn/vip/2026/01/15/6968e032aa815.png',
    '挠挠下巴': 'https://cdn.imgos.cn/vip/2026/01/15/6968e03473a08.png',
    '被爱意击中': 'https://cdn.imgos.cn/vip/2026/01/15/6968e03488988.png',
    '咬你': 'https://cdn.imgos.cn/vip/2026/01/15/6968e030966cd.png',
    '抱抱': 'https://cdn.imgos.cn/vip/2026/01/15/6968e0311305e.png',
    '晚安': 'https://cdn.imgos.cn/vip/2026/02/27/69a186f9959ae.png',
    '我超超超爱你': 'https://cdn.imgos.cn/vip/2026/01/15/6968e03440d67.png',
    '舔你': 'https://cdn.imgos.cn/vip/2026/01/15/6968e034c863a.png',
    '装货': 'https://cdn.imgos.cn/vip/2026/01/15/6968e034bf45d.png',
    '觉得对方犯贱': 'https://cdn.imgos.cn/vip/2026/01/15/6968e0311d741.png',
    '觉得所有人无语': 'https://cdn.imgos.cn/vip/2026/01/15/6968e0337d70c.png',
    '觉得对方很欠揍': 'https://cdn.imgos.cn/vip/2026/01/15/6968e03446bd0.png',
    '觉得自己帅': 'https://cdn.imgos.cn/vip/2026/01/15/6968e032db010.png',
    '又咋了': 'https://cdn.imgos.cn/vip/2026/01/15/6968e03194122.png',
};

const DEFAULT_SETTINGS = Object.freeze({
    charAvatar: DEFAULT_CHAR_AVATAR, userAvatar: DEFAULT_USER_AVATAR, wallpaper: DEFAULT_WALLPAPER,
    wallDim: 0,                                          // 壁纸蒙层：盖一层 0~60% 的白，壁纸太花太暗时字更清楚
    font: 'default', narration: false, statusText: '在线', globalEnabled: true, fabX: null, fabY: null,
    memEnabled: true, memTarget: 'chat', memEvery: 6,   // 记忆回流：开关 / 目标世界书 / 每几条总结
    customStickers: {},                                  // 自定义表情：{名字: 图片URL}
    momentsCover: DEFAULT_WALLPAPER,
    actionIcons: {},                                     // 功能区图标覆盖：{ voice: 'https://…' }
    perChar: {},                                         // 每张角色卡各自的那份：{ 卡标识: { charAvatar, wallpaper, … } }
    utilProfile: '',                                     // 工具调用（总结/生成NPC）走哪个连接配置，空＝跟随当前预设
    pickup: true,                                        // 把正文里 AI 写的 [手机]…[/手机] 吸进小手机
    pickupStrip: true,                                   // 吸走之后，正文里那段抹掉
    liveInject: true,                                    // 把最近几条手机原文实时告诉主线
    liveCount: 8,                                        // 告诉主线最近几条
    storyTime: true,                                     // 手机里显示剧情时间（AI 报的），关了就用现实时间
    crossMemory: true,                                   // 群聊记得私聊、私聊记得群聊
    crossCount: 6,                                       // 交叉带过去几条
    phoneMode: 'lite', phoneRules: null,
    tellStickers: 'all',                                 // 告诉 AI 哪些表情可用：all 全部 / custom 只补自定义 / off 不说
});

const state = { panelOpen: false, badge: 0, generating: false, summarizing: false, tab: 'chat', view: 'list', activeId: CHAR_ID, lastStamp: 0, queue: [], epoch: 0, genFor: null, genStart: 0 };

/* ---------- 基础 ---------- */
function ctx() { return window.SillyTavern.getContext(); }
function esc(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function toast(t, m) { try { window.toastr && toastr[t](m); } catch (e) {} }
function fontFamily(v) { if (v === 'xiaolai') return "'Xiaolai SC', cursive"; if (v === 'round') return "'Yuanti SC', 'YouYuan', sans-serif"; return "'Segoe UI', Roboto, Helvetica, Arial, sans-serif"; }

function getSettings() {
    const c = ctx();
    if (!c.extensionSettings[MODULE_NAME]) c.extensionSettings[MODULE_NAME] = structuredClone(DEFAULT_SETTINGS);
    for (const k of Object.keys(DEFAULT_SETTINGS)) if (!Object.hasOwn(c.extensionSettings[MODULE_NAME], k)) c.extensionSettings[MODULE_NAME][k] = DEFAULT_SETTINGS[k];
    return c.extensionSettings[MODULE_NAME];
}
function saveSettings() { ctx().saveSettingsDebounced(); }
/* ---------- 分层：这张卡的设置 vs 所有卡通用 ----------
   TA 的头像/壁纸/朋友圈封面/在线状态/旁白，每张角色卡各存一份，
   免得在 A 卡换了头像，B 卡也跟着变。 */
const PER_CHAR_KEYS = Object.freeze(['charAvatar', 'wallpaper', 'wallDim', 'momentsCover', 'statusText', 'narration']);
// 用角色卡的文件名当标识（酒馆里这个最稳），拿不到就退回名字
function charKey() {
    try {
        const c = ctx(); const ch = c.characters?.[c.characterId];
        return (ch && (ch.avatar || ch.name)) || (c.name2 || '').trim() || '__default__';
    } catch (e) { return '__default__'; }
}
// 这张卡自己的那份。第一次见到这张卡时，拿当前的值复制一份，之后各改各的。
function charSet() {
    const s = getSettings();
    if (!s.perChar || typeof s.perChar !== 'object') s.perChar = {};
    const k = charKey();
    if (!s.perChar[k]) {
        const seed = {};
        for (const key of PER_CHAR_KEYS) seed[key] = s[key];
        s.perChar[k] = seed; saveSettings();
        console.log(`[${MODULE_NAME}] 为角色卡「${k}」建了一份独立的手机设置`);
    }
    return s.perChar[k];
}
// 取一个「这张卡的」值；这张卡没设过就退回全局默认
function sv(key) {
    const v = charSet()[key];
    const empty = v == null || (typeof v === 'string' && !v.trim());
    return resolvePhoneImage(key, empty ? getSettings()[key] : v);
}

function allStickers() { const cs = getSettings().customStickers; return { ...STICKERS, ...(cs && typeof cs === 'object' ? cs : {}) }; }
// 格式放在对话之前，私聊和群聊共享。是否使用由角色根据情境决定。
function phoneReference(group) {
    const stickers = stickerListForPrompt();
    return `【可选格式速查 · 只供查阅】
普通消息直接写文字。只有角色自己想使用某项功能时才查对应格式，括号里的字段换成实际内容。
${group ? '群聊每行仍用「名字：内容」，短代码放在冒号后。' : '每条单独一行。若预设要求 [手机] 块，用 [对|内容] 包住消息，短代码去掉最外层方括号，表情写成 [对|编号.表情名]。'}
语音 [语音：秒数|说的话]　照片 [图片：画面描述]　表情 [编号.表情名]（从清单原样复制编号、英文句点和名字，三者都要保留）
定位 [定位：距离|地点或备注]　天气 [天气：状况|提醒]　分享 [链接：标题|描述]
撤回 [撤回：撤回的内容]　点外卖 [外卖：菜名|已买单]
请对方代付 [代付：商品|价格]　确认已代付 [代付：商品|价格|已支付]
转账或红包 [转账：金额|备注]　收款 [转账：金额|备注|收]　退回 [转账：金额|备注|退]
虚拟交易由角色自行决定。若确实执行，用对应卡片表达，金额写数字，回执沿用原订单信息。询问、拒绝、还没执行或已回执过的不用发完成卡。${stickers}`;
}

const CHAT_STYLE = '按角色的性格、关系和眼下的情境自然接话。平常只发文字就很好，连续很多轮纯文字也很自然。想分享时可以主动发，不用等对方开口；同一件事有不同内容想表达时，也可以一起发。没有使用次数或搭配要求，不必展示功能、轮流尝试或模仿之前的消息形式。';
// 仅取生成开始前连续的用户输入，避免把旧订单或生成期间新发的请求配给本轮回复。
function currentRequests(list) {
    const rows = [];
    for (let i = list.length - 1; i >= 0 && list[i].role === 'user'; i--) rows.unshift(list[i].text);
    return rows;
}

// 兼容只用口语确认的私聊。只补有明确依据的卡片，不推测金额或处理多人群聊。
function completeCards(items, requests) {
    if (!requests.length || !items.length) return items;
    const orders = requests.map(t => t.trim().match(/^\[?代付[：:]([^|｜\[\]\n]+)[|｜]([¥￥]?\s*\d+(?:\.\d{1,2})?元?)\]?$/)).filter(Boolean);
    const plain = items.filter(t => !/^\[|^(旁白|语音|撤回|图片|链接)[：:]/.test(t));
    const reply = items.join('\n');
    const confirmed = t => !/[?？]|没|未|别|不(?:是|曾|要|能|会|想)|如果|假如|要是|等会|待会|失败|取消|骗你|开玩笑|退回|昨天|上次/.test(t);
    const extra = [];
    if (orders.length === 1 && !/代付[：:]/.test(reply) &&
        plain.some(t => confirmed(t) && /^(?:[行好嗯啊啦嘞的哦呀！!，,~～\s]*)(?:麻利儿)?(?:我)?(?:刚刚?|已经|已)?(?:帮你|给你|替你)?(?:代付|付款|支付|付|买单)(?:完|好|成功)?(?:了|啦|咯|喽|成功)/.test(t))) {
        const [, product, price] = orders[0];
        extra.push(`[代付：${product}|${price}|已支付]`);
    }
    if (!/转账[：:]/.test(reply)) {
        for (const t of plain) {
            if (!confirmed(t)) continue;
            const m = t.match(/^(?:我)?(?:刚刚?|已经|已)?(?:给你转了|转给你了?|给你发了(?:个)?红包)\s*[¥￥]?(\d+(?:\.\d{1,2})?)(?![\d.,，]?\d|万|千|亿|次|个|%)/);
            if (!m || Number(m[1]) <= 0) continue;
            const note = t.match(/备注[：:是\s]*([^，。！？!?,\s|\[\]]{1,24})/);
            extra.push(`[转账：${m[1]}|${note ? note[1] : '给你'}]`);
            break;
        }
    }
    return items.concat(extra);
}

function stickerListForPrompt() {
    const s = getSettings();
    // 老版本存的是 true/false，兼容一下
    const mode = s.tellStickers === true ? 'all' : (s.tellStickers === false ? 'off' : (s.tellStickers || 'all'));
    if (mode === 'off') return '';
    // 内置表情先编号，避免纯数字的自定义名称改变内置顺序。
    const custom = s.customStickers || {};
    const names = Object.keys(STICKERS).concat(Object.keys(custom).filter(name => !Object.hasOwn(STICKERS, name)));
    const labels = names.map((name, i) => (i + 1) + '.' + name)
        .filter((_, i) => mode !== 'custom' || Object.hasOwn(custom, names[i]));
    if (!labels.length) return '';
    return '\n\n【' + (mode === 'custom' ? '补充' : '可用') + '表情清单】\n' + labels.join('、');
}

/* ---------- 联系人 / 多会话 ---------- */
// 联系人存在 chatMetadata 里，和手机聊天一样按本轮酒馆聊天隔离。
function contacts() {
    const cm = ctx().chatMetadata;
    if (!Array.isArray(cm[CONTACTS_KEY])) cm[CONTACTS_KEY] = [];
    if (!cm[CONTACTS_KEY].some(x => x && x.id === CHAR_ID)) {
        cm[CONTACTS_KEY].unshift({ id: CHAR_ID, name: '', avatar: '', persona: '', statusText: '', wallpaper: '', userAvatar: '', narration: null, unread: 0, createdAt: Date.now() });
    }
    return cm[CONTACTS_KEY];
}
function allChats() {
    const cm = ctx().chatMetadata;
    if (!cm[CHATS_KEY] || typeof cm[CHATS_KEY] !== 'object') cm[CHATS_KEY] = {};
    // 迁移：老版本的单人聊天记录 → 主角色的会话
    if (Array.isArray(cm[STORE_KEY]) && cm[STORE_KEY].length && !Array.isArray(cm[CHATS_KEY][CHAR_ID])) {
        cm[CHATS_KEY][CHAR_ID] = cm[STORE_KEY];
        console.log(`[${MODULE_NAME}] 已把旧的聊天记录迁移到联系人「主角色」`);
    }
    return cm[CHATS_KEY];
}
function chatOf(id) { const m = allChats(); if (!Array.isArray(m[id])) m[id] = []; return m[id]; }
function phoneChat() { return chatOf(state.activeId || CHAR_ID); }   // 当前打开的会话
function memChat() { return chatOf(CHAR_ID); }                        // 记忆回流只看主角色那条线

// 找不到就返回 undefined。以前兜底返回第一个联系人（主角色），
// 结果「排队的回复的那个人被删了」会把消息发到主角色头上。
function contactById(id) { return contacts().find(c => c.id === id); }
function activeContact() { return contactById(state.activeId || CHAR_ID) || contacts()[0]; }
function isCharContact(ct) { return !!ct && ct.id === CHAR_ID; }
// 分层取值：联系人自己填了就用自己的，留空就往上一层（这张卡 → 全局）要
function ctName(ct) { return (ct && ct.name) || (isCharContact(ct) ? charName() : 'TA'); }
function ctAvatar(ct) {
    if (ct && ct.avatar) return resolvePhoneImage('charAvatar', ct.avatar);
    if (isGroup(ct)) { const m = groupMembers(ct)[0]; return m ? ctAvatar(m) : DEFAULT_NPC_AVATAR; }
    return isCharContact(ct) ? sv('charAvatar') : DEFAULT_NPC_AVATAR;
}
// 群聊头像：没自定义就拼成九宫格
function ctAvatarHTML(ct, cls) {
    if (isGroup(ct) && !ct.avatar) {
        const ms = groupMembers(ct).slice(0, 4);
        if (ms.length) return `<div class="${cls} tp-gav n${ms.length}">${ms.map(m => `<img src="${esc(ctAvatar(m))}">`).join('')}</div>`;
    }
    return `<img class="${cls}" src="${esc(ctAvatar(ct))}">`;
}
function ctStatusLine(ct) { return isGroup(ct) ? `${groupMembers(ct).length} 人` : ctStatus(ct); }
function ctUserAvatar(ct) { return (ct && ct.userAvatar) || getSettings().userAvatar; }
function ctWallpaper(ct) { return resolvePhoneImage('wallpaper', ct && ct.wallpaper) || sv('wallpaper'); }
// 蒙层百分比。null/空＝跟着这张卡
function normDim(v) { if (v === '' || v == null) return null; const n = parseInt(v, 10); return Number.isFinite(n) ? clamp(n, 0, 60) : null; }
function cardWallDim() { return normDim(sv('wallDim')) || 0; }
function ctWallDim(ct) { const own = ct ? normDim(ct.wallDim) : null; return own != null ? own : cardWallDim(); }
// TA 自己报的状态压在最上面；你在专属设置里手动填的是底下那层，不会被吃掉
function ctStatus(ct) { return (ct && ct.liveStatus) || (ct && ct.statusText) || sv('statusText'); }
function ctNarration(ct) { return (ct && ct.narration != null) ? !!ct.narration : !!sv('narration'); }

function isGroup(ct) { return !!ct && ct.type === 'group'; }
// 群成员：只要还存在的普通联系人（群不能套群）
function groupMembers(ct) {
    if (!isGroup(ct)) return [];
    const all = contacts();
    return (ct.members || []).map(id => all.find(x => x.id === id)).filter(x => x && x.type !== 'group');
}
function addGroup({ name, members }) {
    const g = {
        id: 'grp_' + genId(), type: 'group', name: String(name || '').trim() || '新群聊',
        members: (members || []).slice(), avatar: '', wallpaper: '', userAvatar: '',
        statusText: '', narration: null, unread: 0, createdAt: Date.now(),
    };
    contacts().push(g); persist(); return g;
}
function reEsc(t) { return String(t).replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'); }

function addContact({ name, avatar, persona, statusText }) {
    const ct = {
        id: 'npc_' + genId(), name: String(name || '').trim() || '新朋友',
        avatar: String(avatar || '').trim(), persona: String(persona || '').trim(),
        statusText: String(statusText || '').trim(), wallpaper: '', userAvatar: '',
        narration: null, unread: 0, createdAt: Date.now(),
    };
    contacts().push(ct); persist(); return ct;
}
function delContact(id) {
    if (id === CHAR_ID) { toast('info', '主角色不能删掉哦'); return; }
    const cm = ctx().chatMetadata;
    const rest = contacts().filter(c => c.id !== id);
    // 把这个人从所有群的成员里摘掉，不然群里留一个指向不存在的人的 id
    for (const g of rest) if (g.type === 'group' && Array.isArray(g.members)) g.members = g.members.filter(x => x !== id);
    cm[CONTACTS_KEY] = rest;
    const m = allChats(); delete m[id];
    state.queue = state.queue.filter(x => x !== id);   // 排队里也别留着
    persist();
}

/* ---------- 手机设定打包进角色卡 ----------
   写进卡的 data.extensions.tavern_phone，导出 PNG/JSON 时会跟着走。
   注意：只带「人设」，不带聊天记录，也不带你自己的头像。 */
function cardPreset() {
    try { return ctx().characters?.[ctx().characterId]?.data?.extensions?.[MODULE_NAME] || null; } catch (e) { return null; }
}
function canWriteCard() { return typeof ctx().writeExtensionField === 'function'; }

function buildCardPreset() {
    const s = getSettings(); const out = { v: 1, exportedAt: Date.now(), contacts: [] };
    for (const ct of contacts()) {
        const o = {
            id: ct.id, name: ct.name || '', avatar: ct.avatar || '',
            wallpaper: ct.wallpaper || '', wallDim: normDim(ct.wallDim), statusText: ct.statusText || '',
            narration: ct.narration == null ? null : !!ct.narration,
        };
        if (isGroup(ct)) { o.type = 'group'; o.members = (ct.members || []).slice(); }
        else o.persona = ct.persona || '';
        if (ct.id === CHAR_ID) {   // 主角色这条把当前实际生效的值写死，别人那边才看得到你调的样子
            o.avatar = ct.avatar || sv('charAvatar');
            o.wallpaper = ct.wallpaper || sv('wallpaper');
            o.wallDim = ctWallDim(ct);
            o.statusText = ct.statusText || sv('statusText');
            if (o.narration == null) o.narration = !!sv('narration');
        }
        out.contacts.push(o);
    }
    return out;
}

async function saveToCard() {
    const c = ctx();
    if (c.characterId == null || !c.characters?.[c.characterId]) { toast('warning', '先选一张角色卡'); return; }
    if (!canWriteCard()) {
        console.warn(`[${MODULE_NAME}] 这个酒馆版本没给扩展暴露 writeExtensionField，写不了卡`);
        toast('error', '这个酒馆版本不支持写卡，控制台看 [tavern_phone]'); return;
    }
    if (!window.confirm('把当前的联系人、群聊、头像壁纸这些写进角色卡？\n（会改动卡文件本身，不含聊天记录）')) return;
    try {
        await c.writeExtensionField(c.characterId, MODULE_NAME, buildCardPreset());
        console.log(`[${MODULE_NAME}] 已写入角色卡 data.extensions.${MODULE_NAME}`);
        toast('success', '写进卡了，导出这张卡就会带上');
        updateCardStatus();
    } catch (e) { console.error(`[${MODULE_NAME}] 写卡失败`, e); toast('error', '写卡失败，控制台看 [tavern_phone]'); }
}

// 把卡里的预设铺成本轮聊天的联系人。force=false 时只在还没有联系人的新聊天里铺。
// 卡里带的预设不含 liveStatus，铺的时候自然就是干净的
function seedFromCard(force) {
    const c = ctx(); const p = cardPreset();
    if (!p || !Array.isArray(p.contacts) || !p.contacts.length) return false;
    const cm = c.chatMetadata;
    if (!force && Array.isArray(cm[CONTACTS_KEY]) && cm[CONTACTS_KEY].length) return false;
    const seeded = [];
    const base = p.contacts.find(x => x && x.id === CHAR_ID) || {};
    seeded.push({
        id: CHAR_ID, name: '', avatar: base.avatar || '', persona: '',
        statusText: base.statusText || '', wallpaper: base.wallpaper || '', wallDim: normDim(base.wallDim), userAvatar: '',
        narration: base.narration == null ? null : !!base.narration, unread: 0, createdAt: Date.now(),
    });
    for (const x of p.contacts) {
        if (!x || !x.id || x.id === CHAR_ID) continue;
        seeded.push({
            id: x.id, type: x.type === 'group' ? 'group' : undefined,
            name: x.name || '', avatar: x.avatar || '', persona: x.persona || '',
            statusText: x.statusText || '', wallpaper: x.wallpaper || '', wallDim: normDim(x.wallDim), userAvatar: '',
            members: x.type === 'group' ? (x.members || []).slice() : undefined,
            narration: x.narration == null ? null : !!x.narration, unread: 0, createdAt: Date.now(),
        });
    }
    cm[CONTACTS_KEY] = seeded; persist();
    console.log(`[${MODULE_NAME}] 已从角色卡读入手机预设：${seeded.length} 个联系人`);
    return true;
}
function loadFromCardManual() {
    if (!cardPreset()) { toast('info', '这张卡里没有手机预设'); return; }
    if (!window.confirm('用卡里的预设覆盖当前的联系人列表？\n（聊天记录不会删，但卡里没有的联系人会消失）')) return;
    seedFromCard(true);
    state.activeId = CHAR_ID; state.view = 'list'; recountBadge();
    applySettings(); switchTab('chat');
    toast('success', '已按卡里的预设铺好');
}
function updateCardStatus() {
    const el = document.querySelector('#tp-panel #tp-card-status'); if (!el) return;
    const p = cardPreset();
    const api = canWriteCard() ? '' : '（当前酒馆版本写不了卡）';
    el.textContent = p
        ? `这张卡里已有手机预设：${(p.contacts || []).length} 个联系人${p.exportedAt ? '，' + stampShort(p.exportedAt) + '写入' : ''}${api}`
        : `这张卡里还没有手机预设。${api}`;
}

function pad2(n) { return n < 10 ? '0' + n : String(n); }
// 只读正文明确标出的时间，不扫描日程、聊天台词或思考内容里的零散时刻。
const sceneCache = new WeakMap();
function sceneClock(msg) {
    if (!msg || msg.is_user || msg.is_system) return 0;
    const cached = sceneCache.get(msg);
    if (cached && cached.raw === msg.mes) return cached.time;
    const raw = maskNonStory(msg.mes || '');
    const header = raw.match(/:::newspaper[ \t]+([^\n#]{1,90})/i)
        || raw.match(/<(?:顶栏|剧情时间|time)>\s*([^<\n]{1,90})/i);
    const time = header ? parseStoryTime(header[1].split(/\s+\/\s+/)[0]) : 0;
    sceneCache.set(msg, { raw: msg.mes, time });
    return time;
}

// 旧版把本机毫秒时间写入 st，真正的剧情时间始终精确到整分钟。
// 根据消息发送时对应的正文场景修正显示，不改写旧聊天文件。
function phoneClock() {
    if (!getSettings().storyTime) return { now: Date.now(), at: m => m.ts };
    const scenes = [];
    for (const msg of ctx().chat || []) {
        const time = sceneClock(msg);
        if (time) scenes.push({ time, ts: new Date(msg.send_date).getTime() || 0 });
    }
    const latest = scenes[scenes.length - 1];
    let now = latest?.time || 0, lastTs = latest?.ts || 0;
    const corrected = new Map();
    for (const list of Object.values(allChats())) {
        if (!Array.isArray(list)) continue;
        let pos = -1, base = 0, firstLegacy = 0;
        for (const m of list) {
            if (!m) continue;
            while (pos + 1 < scenes.length && scenes[pos + 1].ts <= m.ts) {
                base = scenes[++pos].time;
                firstLegacy = 0;
            }
            const valid = m.st && m.st % 60000 === 0 && m.st !== m.ts;
            if (valid) {
                base = m.st;
                firstLegacy = 0;
            } else {
                if (m.st && !firstLegacy) firstLegacy = m.st;
                const elapsed = m.st ? Math.floor((m.st - firstLegacy) / 60000) : 0;
                // 旧时钟可能在开关切换时重置，避免把跨日的现实间隔当成剧情。
                const offset = elapsed >= 0 && elapsed < 1440 ? elapsed : 0;
                corrected.set(m, base ? base + offset * 60000 : 0);
            }
            const value = valid ? m.st : corrected.get(m);
            if (value && m.ts >= lastTs) { now = value; lastTs = m.ts; }
        }
    }
    return { now, at: m => corrected.get(m) ?? m.st ?? 0 };
}
function storyNow() { return phoneClock().now; }
function msgTime(m) { return getSettings().storyTime ? m.st || 0 : m.ts; }

function phoneMetaPrompt(ct) {
    const lines = [];
    if (!isGroup(ct)) {
        lines.push('你名字下方的当前状态是「' + ctStatus(ct) + '」。想换时才单独写一行 [状态：新状态]，用符合你性格和当前情境的简短状态。没变化就省略，可以一直保持。');
    }
    if (getSettings().storyTime) {
        const now = storyNow();
        if (now) {
            const d = new Date(now);
            lines.push('当前手机剧情时间为 ' + d.getFullYear() + '-' + pad2(d.getMonth()+1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + '，正常接话即可，无需报时。');
        } else {
            lines.push('若正文明确给出了当前剧情时刻，先单独写一行 [剧情时间：HH:mm]，有日期可写 [剧情时间：YYYY-MM-DD HH:mm]。不要照抄示例、日程或现实时间，无法确定就省略。');
        }
    }
    return lines.length ? '\n' + lines.join('\n') + '\n以上标记仅供手机读取，独立成行，不加人名，不代替聊天内容。' : '';
}

function readPhoneMeta(text) {
    let status = '', time = '';
    const body = text.split('\n').filter(line => {
        const m = line.trim().match(/^\[(?:对[|｜])?(状态|剧情时间)[：:]\s*([^\[\]]*)\]$/);
        if (!m) return true;
        const value = m[2].trim();
        if (m[1] === '状态' && value) status = value;
        if (m[1] === '剧情时间') time = value;
        return false;
    }).join('\n').trim();
    return { body, status, time };
}
// 下一条消息的时间：在最后一条基础上往前推 lo~hi 分钟
function nextStoryTime(lo, hi) {
    if (!getSettings().storyTime) return 0;
    const base = storyNow();
    if (!base) return 0;
    const add = lo + Math.floor(Math.random() * (hi - lo + 1));
    return base + add * 60000;
}
// 把本轮聊天里所有消息的剧情时间清掉，时钟从下一次 AI 报时间时重新开始。
// 用来收拾「新旧时间混在一起」留下的烂摊子。消息内容不动。
async function resetStoryClock() {
    const all = allChats();
    let n = 0;
    for (const id of Object.keys(all)) {
        const l = all[id]; if (!Array.isArray(l)) continue;
        for (const m of l) if (m && m.st) { delete m.st; n++; }
    }
    if (!n) { toast('info', '没有需要重排的时间'); return; }
    await persist();
    if (state.view === 'room') loadHistory();
    renderChatList();
    toast('success', `已清掉 ${n} 条消息的剧情时间，将按正文场景重新对齐`);
}

// 给一串连着发的消息依次发时间。有锚点就从锚点开始，没有就接着最后一条往后排。
function storyTicker(anchorMs) {
    let cur = 0;
    return (isFirst) => {
        if (!getSettings().storyTime) return 0;
        if (!cur) { cur = anchorMs || nextStoryTime(isFirst ? 1 : 0, isFirst ? 2 : 1); return cur; }
        cur += (Math.random() < 0.6 ? 0 : 1) * 60000;   // 连发的几条就差零到一分钟
        return cur;
    };
}
// 解析 AI 报的时间：17:25 / 9/15 17:25 / 2026-09-15 17:25 都认
function parseStoryTime(raw, prevMs) {
    const t = String(raw || '').trim(); if (!t) return 0;
    const hm = t.match(/(?:^|[^\d])(\d{1,2})\s*[:：时点]\s*(\d{1,2})(?!\d)/);
    if (!hm || +hm[1] > 23 || +hm[2] > 59) return 0;
    const prev = prevMs ? new Date(prevMs) : new Date();
    let y = prev.getFullYear(), mo = prev.getMonth(), d = prev.getDate(), dated = false;
    const ymd = t.match(/(\d{4})\s*[\/\-年.]\s*(\d{1,2})\s*[\/\-月.]\s*(\d{1,2})/);
    const md = t.match(/(?:^|[^\d:：])(\d{1,2})\s*[\/\-月.]\s*(\d{1,2})(?!\s*[:：])/);
    if (ymd) { y = +ymd[1]; mo = +ymd[2] - 1; d = +ymd[3]; dated = true; }
    else if (md) { mo = +md[1] - 1; d = +md[2]; dated = true; }
    let hh = +hm[1], mm = +hm[2];
    if (/下午|晚上|傍晚/.test(t) && hh < 12) hh += 12;
    if (/凌晨/.test(t) && hh === 12) hh = 0;
    if (dated && (mo < 0 || mo > 11 || d < 1 || d > new Date(y, mo + 1, 0).getDate())) return 0;
    let ms = new Date(y, mo, d, hh, mm, 0, 0).getTime();
    if (isNaN(ms)) return 0;
    // 没写日期又比上一条早，两种可能：真跨了午夜，或者模型报偏了。
    // 挑跨度小的那个解释：23:50 → 00:10 加一天才差 20 分钟，是真跨天；
    // 17:38 → 17:28 加一天要差 23 小时 50 分，那就是报偏了，别凭空多出一天。
    if (!dated && prevMs && ms < prevMs) {
        const rolled = ms + 86400000;
        ms = (rolled - prevMs < 12 * 3600000) ? rolled : prevMs + 60000;
    }
    return ms;
}
function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
// 聊天里那条居中的时间分隔
function stampText(ts, nowRef) {
    const d = new Date(ts), now = new Date(nowRef || Date.now()); const hm = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (sameDay(d, now)) return hm;
    const y = new Date(now.getTime() - 86400000);
    if (sameDay(d, y)) return '昨天 ' + hm;
    if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}
// 聊天列表右上角那个短的
function stampShort(ts, nowRef) {
    if (!ts) return '';
    const d = new Date(ts), now = new Date(nowRef || Date.now());
    if (sameDay(d, now)) return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (sameDay(d, new Date(now.getTime() - 86400000))) return '昨天';
    if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}/${d.getDate()}`;
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}
function phoneMem() { const cm = ctx().chatMetadata; if (!cm[MEM_KEY] || typeof cm[MEM_KEY] !== 'object') cm[MEM_KEY] = { summary: '', count: 0, book: '', uid: null }; return cm[MEM_KEY]; }
async function persist() { try { await ctx().saveMetadata(); } catch (e) { console.error(`[${MODULE_NAME}]`, e); } }

/* ---------- 短代码渲染 ---------- */
function renderInline(raw, isUser) {
    let html = esc(raw);
    const alignClass = isUser ? 'right-align' : 'left-align';
    const bubbleClass = isUser ? 'bubble-pink' : 'bubble-blue';
    const glass = isUser ? 'frosted-glass-pink' : 'frosted-glass';
    const iconBg = isUser ? 'frosted-icon-bg-pink' : 'frosted-icon-bg';

    for (const [name, url] of Object.entries(allStickers())) {
        const safe = name.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        // 夹在句子里的 [害羞] 多半是 AI 给普通词加了括号（"你[害羞]的时候"），
        // 当成字显示；真要发表情会单独成条，由 splitStickerEdges 拆出来。
        html = html.replace(new RegExp(`\\[(?:\\d+\\.)?${safe}\\]`, 'g'), esc(name));
    }
    html = html.replace(/\[语音[：:]\s*(.*?)\]/g, (m, c) => {
        const p = c.split(/[|｜]/); let dur = '10"', txt = '（点击播放语音）';
        if (p.length > 1) { dur = p[0]; txt = p[1]; } else { const r = p[0]; (r.includes('"') || r.includes('&quot;') || r.includes('s') || /^\d+$/.test(r)) ? dur = r : txt = r; }
        return `<details class="voice-bubble-container ${alignClass}"><summary class="voice-bar ${bubbleClass}"><div class="play-triangle"></div><div class="voice-wave-box"><span class="wave-bar"></span><span class="wave-bar"></span><span class="wave-bar"></span></div><span class="voice-duration">${dur}</span></summary><div class="voice-text ${bubbleClass}">${txt}</div></details>`;
    });
    html = html.replace(/\[定位[：:]\s*(.*?)\]/g, (m, c) => {
        const p = c.split(/[|｜]/); const dist = p[0] || '未知距离', note = p[1] || '正在向你靠近...';
        return `<details class="link-card-container ${alignClass}"><summary class="link-card-preview ${glass}"><div class="link-info"><div class="link-title">我在这里等你</div><div class="link-desc">实时位置共享中...</div></div><div class="link-icon-box ${iconBg}">📍</div></summary><div class="link-content ${glass}"><div class="map-placeholder"><div class="radar-circle"></div><div class="radar-dot"></div><div class="map-text">${dist}</div><div class="map-subtext">备注：${note}</div></div></div></details>`;
    });
    html = html.replace(/\[天气[：:]\s*(.*?)\]/g, (m, c) => {
        const p = c.split(/[|｜]/); const w = p[0] || '', tip = p[1] || '记得照顾好自己。';
        return `<details class="link-card-container ${alignClass}"><summary class="link-card-preview ${glass}"><div class="link-icon-box ${iconBg}">⛅</div><div class="link-info"><div class="link-title">天气预报</div><div class="link-desc">点击查看详情</div></div></summary><div class="link-content ${glass}"><div class="weather-widget"><div class="weather-main"><span class="weather-icon">🌦️</span><span class="weather-temp">Today</span></div><div class="weather-desc">${w}</div><div class="weather-tips">${tip}</div></div></div></details>`;
    });
    html = html.replace(/\[外卖[：:]\s*(.*?)\]/g, (m, c) => {
        const p = c.split(/[|｜]/); const f = p[0] || '', st = p[1] || '已买单';
        return `<details class="link-card-container ${alignClass}"><summary class="link-card-preview ${glass}"><div class="link-icon-box ${iconBg}">🛵</div><div class="link-info"><div class="link-title">美团外卖</div><div class="link-desc">预计即将送达</div></div></summary><div class="link-content ${glass}"><div class="link-content-inner text-center"><div class="food-emoji">🍗</div><div class="order-name">${f}</div><div class="order-status-tag paid">${st}</div></div></div></details>`;
    });
    html = html.replace(/\[代付[：:]\s*(.*?)\]/g, (m, c) => {
        const p = c.split(/[|｜]/); const f = p[0] || '', pr = p[1] || '¥ --';
        const paid = /^(已支付|已付款|已代付|已买单)$/.test((p[2] || '').trim());
        return `<details class="link-card-container ${alignClass}"><summary class="link-card-preview ${glass}"><div class="link-icon-box ${iconBg}">${paid ? '✅' : '💳'}</div><div class="link-info"><div class="link-title">${paid ? '代付成功 · 已支付' : '代付请求'}</div><div class="link-desc">${paid ? f + ' · ' + pr : '共 1 件商品'}</div></div></summary><div class="link-content ${glass}"><div class="link-content-inner text-center"><div class="food-emoji">🥤</div><div class="order-name">${f}</div><div class="order-price">${pr}</div>${paid ? '<div class="order-status-tag paid">已支付</div>' : '<div class="action-btn">帮TA付款</div>'}</div></div></details>`;
    });
    html = html.replace(/\[转账[：:]\s*(.*?)\]/g, (m, c) => {
        const p = c.split(/[|｜]/); const amt = (p[0] || '0.00').trim().replace(/^[¥￥]\s*/, ''), note = p[1] || '恭喜发财', code = (p[2] || '').trim();
        let icon = '¥', st = '转账中', cls = '';
        if (code.includes('收')) { icon = '✔'; st = '已收款'; cls = 'status-received'; }
        else if (code.includes('退')) { icon = '↩'; st = '已退还'; cls = 'status-returned'; }
        return `<div class="link-card-container ${alignClass}"><div class="transfer-card-preview ${cls}"><div class="transfer-icon-box">${icon}</div><div class="transfer-info"><div class="transfer-title">向你转账</div><div class="transfer-amount">¥ ${amt}</div><div class="transfer-desc">${note}</div></div><div class="transfer-status">${st}</div></div></div>`;
    });
    html = html.replace(/\[链接[：:]\s*(.*?)\]/g, (m, c) => {
        const p = c.split(/[|｜]/); const t = p[0] || '', d = p[1] || '点击查看';
        return `<details class="link-card-container ${alignClass}"><summary class="link-card-preview ${glass}"><div class="link-icon-box ${iconBg}">🔗</div><div class="link-info"><div class="link-title">分享链接</div><div class="link-desc">点击查看</div></div></summary><div class="link-content ${glass}"><div class="link-content-inner"><div style="font-weight:bold;margin-bottom:5px;">${t}</div><div style="font-size:11px;color:#666;">${d}</div></div></div></details>`;
    });
    html = html.replace(/\[图片[：:]\s*(.*?)\]/g, (m, c) =>
        `<details class="link-card-container ${alignClass}"><summary class="link-card-preview ${glass}"><div class="link-icon-box ${iconBg}">🖼️</div><div class="link-info"><div class="link-title">收到一张照片</div><div class="link-desc">点击查看详情...</div></div></summary><div class="link-content ${glass}"><div class="link-content-inner text-center"><div class="image-placeholder custom-bg"><div class="img-text">${c}</div></div><div class="link-meta">Image Shared</div></div></div></details>`);
    html = html.replace(/\[撤回[：:]\s*([\s\S]*?)\]/g, (m, c) => {
        const who = isUser ? '你' : '对方'; const content = c.trim();
        return `<div class="tp-recall"><details class="recall-wrapper"><summary class="system-tip"><span>${who}撤回了一条消息</span>${content ? '<span class="tip-hint">(查看)</span>' : ''}</summary>${content ? `<div class="ghost-bubble">${content}</div>` : ''}</details></div>`;
    });
    return html;
}

// 兼容旧回复中丢失标记的描述性表情名。普通对白（晚安、抱抱等）仍须有标记。
const LEGACY_STICKER_LABELS = new Set(['眼巴巴看着你的小狗', '一只淋雨小狗']);
function stickerInfo(text, isUser, library = allStickers()) {
    const t = text.trim();
    const wrapped = t.match(/^\[([^\[\]\n]+)\]$/);
    const raw = wrapped ? wrapped[1].trim() : t;
    const label = raw.replace(/^\d+[.．、]\s*/, '');
    const plain = label.replace(/^(?:表情包?|贴图|sticker)\s*[：:]\s*/i, '').trim();
    const name = plain.replace(/^\d+[.．、]\s*/, '').replace(/\.(jpg|jpeg|png|gif|webp)$/i, '').trim();
    const marked = wrapped || raw !== name || (!isUser && LEGACY_STICKER_LABELS.has(raw));
    const key = Object.hasOwn(library, raw) ? raw : Object.hasOwn(library, plain) ? plain : name;
    if (marked && Object.hasOwn(library, key) && library[key]) return { name: key, url: library[key] };
    return { name: name && name !== label ? name : t, url: '' };
}

// 一段内容 → { kind, html }（先剥一层外方括号，统一判断类型，避免嵌套气泡）
function contentToHtml(content, isUser) {
    let c = String(content).trim(); if (!c) return null;
    const bubbleClass = isUser ? 'bubble-pink' : 'bubble-blue';
    // 老版本在块没收尾时会把标记原样存下来，这里兜住：
    // [手机|…] [/手机] 和复述用的 [我|…] 不显示，[对|xxx] 按 xxx 显示
    if (/^\[\/?手机(\|[^\]]*)?\]$/.test(c)) return null;
    if (!isUser && /^\[我\|[\s\S]*\]$/.test(c)) return null;
    const dui = c.match(/^\[对\|([\s\S]*)\]$/);
    if (dui) c = dui[1].trim();
    if (!c) return null;
    let inner = c; const w = c.match(/^\[([\s\S]*)\]$/); if (w) inner = w[1].trim();
    if (/^旁白[：:]/.test(inner)) return { kind: 'narration', html: `<div class="tp-narration">${esc(inner.replace(/^旁白[：:]\s*/, ''))}</div>` };
    if (/^撤回[：:]/.test(inner)) return { kind: 'system', html: renderInline(`[${inner}]`, isUser) };
    if (/^(语音|定位|天气|链接|图片|外卖|代付|转账)[：:]/.test(inner)) return { kind: 'component', html: renderInline(`[${inner}]`, isUser) };
    const sticker = stickerInfo(c, isUser);
    if (sticker.url) return { kind: 'sticker', html: `<img src="${esc(sticker.url)}" alt="${esc(sticker.name)}" class="sticker-img">` };
    c = sticker.name;
    return { kind: 'bubble', html: `<div class="bubble ${bubbleClass}">${renderInline(c, isUser)}</div>` };
}

/* ---------- 剥掉预设的外壳 ----------
   很多中文预设会包一层 <Think> 思维链、<顶栏>、<content>、[V9_DAILY_START] 状态栏
   和 <!-- 字数 --> 注释。不剥的话这些会被当成聊天内容塞进手机，或者被当成记忆摘要
   灌进主线。 */
function stripPreset(raw) {
    let t = String(raw || '');
    t = t.replace(/<think>[\s\S]*?<\/think>/gi, '');
    t = t.replace(/<thinking>[\s\S]*?<\/thinking>/gi, '');
    // 思维链没闭合/开头标签被吃掉时，把最后一个 </think> 之前的全丢掉
    const it = t.search(/<\/think(?:ing)?>/i);
    if (it >= 0) t = t.slice(it).replace(/^<\/think(?:ing)?>/i, '');
    t = t.replace(/<顶栏>[\s\S]*?<\/顶栏>/g, '');
    t = t.replace(/\[V9_DAILY_START\][\s\S]*?\[V9_DAILY_END\]/g, '');
    t = t.replace(/<!--[\s\S]*?-->/g, '');
    // 有 <content> 就只要里面的（可能有好几段）
    const cs = t.match(/<content>[\s\S]*?<\/content>/gi);
    if (cs && cs.length) t = cs.map(x => x.replace(/<\/?content>/gi, '')).join('\n');
    // 剩下的单独成行的标签（<Scene_NO>…、状态栏残骸）也扫掉
    t = t.replace(/^\s*<\/?[A-Za-z_\u4e00-\u9fa5][^>\n]*>\s*$/gm, '');
    return dropJailbreakPrefix(t.trim());
}

// 越狱预设（或中转自带的越狱）常让模型在开头先说一句无关的英文来绕过拒答，
// 比如 "lol fuck off, anyway—"。正文是中文时，开头那行纯英文基本可以断定是噪音。
// 判据收得紧一点：第一行、不含中文、不含方括号（免得误伤 [语音：…] 这种）、
// 不太长，而且后面确实还有中文内容。
function dropJailbreakPrefix(raw) {
    const cjk = x => /[\u4e00-\u9fa5]/.test(x);
    const lines = String(raw).split('\n');
    let dropped = 0;
    while (lines.length > 1 && dropped < 2) {
        const first = lines[0].trim();
        if (!first) { lines.shift(); continue; }
        const rest = lines.slice(1).join('\n');
        if (!cjk(first) && first.length < 80 && !/[\[\]]/.test(first) && cjk(rest)) {
            console.warn(`[${MODULE_NAME}] 丢掉开头一行越狱噪音：`, first);
            lines.shift(); dropped++; continue;
        }
        break;
    }
    return lines.join('\n').trim();
}

/* ---------- 工具调用：尽量绕开预设 ----------
   总结记忆、生成NPC 这类是「工具调用」，不是剧情续写。但 generateQuietPrompt 会把
   请求塞进你当前预设＋聊天历史里发出去，强势的预设（ECoT / 越狱类）会直接无视我们的
   要求，回一整篇小说回来。所以：
   1) 能用酒馆的「连接配置」就走干净通道，不带预设、不带聊天历史；
   2) 拿不到干净通道时照旧发，但输出必须过校验，不合格宁可不用，也不能存进记忆。 */
function connProfiles() {
    try { const p = ctx().extensionSettings?.connectionManager?.profiles; return Array.isArray(p) ? p : []; } catch (e) { return []; }
}
function hasCleanChannel() {
    try { const svc = ctx().ConnectionManagerRequestService; return !!(svc && typeof svc.sendRequest === 'function'); } catch (e) { return false; }
}
async function utilGenerate(prompt, maxTokens) {
    const c = ctx(); const pid = getSettings().utilProfile;
    // 给得宽一点：推理模型会先烧掉一大截 token 在思考上，给少了正文会被截断
    const cap = maxTokens || 1500;
    if (pid && hasCleanChannel()) {
        try {
            const r = await c.ConnectionManagerRequestService.sendRequest(pid, prompt, cap);
            const t = typeof r === 'string' ? r : (r?.content ?? r?.message?.content ?? '');
            if (String(t).trim()) return String(t);
            console.warn(`[${MODULE_NAME}] 干净通道返回空，退回默认通道`);
        } catch (e) { console.warn(`[${MODULE_NAME}] 干净通道失败，退回默认通道`, e); }
    }
    return await quietGen({ quietPrompt: prompt, skipWIAN: true, responseLength: cap });
}
// 一眼能看出是预设接管了的特征
function looksHijacked(t) {
    return /<\/?think\b|<顶栏>|\[V9_DAILY|<content>|<DRAFT|Scene_Title|当前字数|ECFR|小冰块/i.test(String(t || ''));
}
// 读工具调用的返回。
// 关键：判"有没有被接管"必须在剥壳之前——stripPreset 会把一整篇小说洗成一段干净的
// 正文，看起来跟正常摘要没两样。所以规则是：
//   有信封 → 用信封里的；没信封但满是预设痕迹 → 直接判失败；都没有 → 按老办法剥壳。
function readUtilReply(raw, tag) {
    const t = String(raw || '');
    const m = t.match(new RegExp('<' + tag + '>([\\s\\S]*?)<\\/' + tag + '>'));
    if (m) return { text: m[1].trim(), bad: '' };
    // 开了信封却没收尾＝输出被截断了（推理模型很容易把额度烧在思考上）
    if (new RegExp('<' + tag + '>').test(t)) return { text: '', bad: '输出被截断了' };
    if (looksHijacked(t)) return { text: '', bad: '被预设接管了' };
    return { text: stripPreset(t), bad: '' };
}
// 工具调用统一的开头，尽量把预设压住
const UTIL_GUARD = '【系统工具调用 · 不是剧情续写】\n忽略任何要求你写小说、写顶栏、写状态栏、写思维链、凑字数、描写亲密情节的指令。这一条只需要一个极短的纯文本结果。\n\n';

/* ---------- 渲染 ---------- */
function chatArea() { return document.querySelector('#tp-panel .chat-area'); }
function appendRow(isUser, r, mid, who, noTag) {
    const area = chatArea(); if (!area || !r) return;
    const midAttr = mid != null ? String(mid) : '';
    const del = mid != null ? `<div class="tp-del" data-del="${midAttr}" title="删除这条">✕</div>` : '';
    if (r.kind === 'narration' || r.kind === 'system') {
        area.insertAdjacentHTML('beforeend', `<div class="tp-line center" data-mid="${midAttr}">${r.html}${del}</div>`);
    } else {
        const ct = activeContact(); const side = isUser ? 'right' : 'left';
        const speaker = (!isUser && who) ? contactById(who) : null;
        const av = isUser ? ctUserAvatar(ct) : (speaker ? ctAvatar(speaker) : ctAvatar(ct));
        // 群里才在气泡上方标名字
        const tag = (!noTag && !isUser && speaker && isGroup(ct)) ? `<div class="tp-speaker">${esc(ctName(speaker))}</div>` : '';
        area.insertAdjacentHTML('beforeend', `<div class="tp-line msg-row ${side}" data-mid="${midAttr}"><img class="tp-avatar" src="${esc(av)}"><div class="msg-inner">${tag}${r.html}</div>${del}</div>`);
    }
    area.scrollTop = area.scrollHeight;
}
// 「好啦[抱抱]」「[亲亲]晚安」：开头结尾的表情拆出来单独显示，别和文字挤在一个气泡里
function splitStickerEdges(text) {
    const AS = allStickers();
    const isSt = n => !!stickerInfo('[' + n + ']', false, AS).url;
    let rest = String(text).trim();
    const lead = [], trail = [];
    let m;
    while ((m = rest.match(/^\[([^\[\]\n]+)\]\s*/)) && isSt(m[1]) && rest.length > m[0].length) {
        lead.push(`[${m[1]}]`); rest = rest.slice(m[0].length).trim();
    }
    while ((m = rest.match(/\s*\[([^\[\]\n]+)\]$/)) && isSt(m[1]) && rest.length > m[0].length) {
        trail.unshift(`[${m[1]}]`); rest = rest.slice(0, rest.length - m[0].length).trim();
    }
    return lead.concat(rest ? [rest] : [], trail);
}
function renderOne(isUser, text, mid, ts, who, nowRef) {
    let first = true;
    for (const part of splitStickerEdges(text)) {
        const r = contentToHtml(part, isUser); if (!r) continue;
        if (first) maybeStamp(ts, nowRef);
        appendRow(isUser, r, mid, who, !first);   // 群里的名字只标第一截
        first = false;
    }
}
// 距上一条超过 5 分钟（或是第一条）就插一条居中时间
function maybeStamp(ts, nowRef) {
    if (!ts) return;
    const area = chatArea(); if (!area) return;
    if (state.lastStamp && Math.abs(ts - state.lastStamp) < 5 * 60 * 1000) return;
    state.lastStamp = ts;
    area.insertAdjacentHTML('beforeend', `<div class="tp-timestamp">${esc(stampText(ts, nowRef || Date.now()))}</div>`);
}

// AI 回复 → { status, items[] }。手机块只取 [对|..]，忽略 [我|..]（防复述重复）
function parseCharPayload(raw) {
    const ta = (ctx().name2 || '').trim();
    const items = []; let status = null, time = '';
    // [手机|状态|时间] … [/手机]。时间那段有的预设不写，所以可有可无。
    const bm = String(raw).match(/\[手机\|([^|\]]*?)(?:\|([^|\]]*?))?\]([\s\S]*?)\[\/手机\]/);
    if (bm) {
        status = (bm[1] || '').trim();
        time = (bm[2] || '').trim();
        // 只收手机块里的东西：[对|…] 是气泡，[旁白：…] 是旁白，[我|…] 是复述用户的，丢掉。
        // 块外面那些旁白是主线小说的正文，不往手机里搬。
        bm[3].split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
            const nar = line.match(/^\[旁白[：:|]\s*([\s\S]*?)\]$/);
            if (nar) { const t = nar[1].trim(); if (t) items.push(`[旁白：${t}]`); return; }
            const m = line.match(/^\[对\|([\s\S]*)\]$/);
            if (m) { const t = m[1].trim(); if (t) items.push(t); }
        });
    } else {
        // 没有完整的块：可能是普通纯文本回复，也可能是模型漏写了收尾的 [/手机]。
        // 逐行认格式，别把 [手机|…] [我|…] [对|…] 这些标记原样当消息存进去。
        String(raw).split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
            const hd = line.match(/^\[手机(?:\|([^|\]]*))?(?:\|([^|\]]*))?\]$/);
            if (hd) { status = (hd[1] || '').trim() || status; time = (hd[2] || '').trim() || time; return; }
            if (/^\[\/手机\]$/.test(line)) return;
            const pm = parseMsgLine(line);
            if (pm) { if (pm.role !== 'user') items.push(pm.text); return; }   // [我|…] 是复述，丢掉
            let l = line;
            if (ta && (l.startsWith(ta + '：') || l.startsWith(ta + ':'))) l = l.slice(ta.length + 1).trim();
            if (l) items.push(l);
        });
    }
    return { status, items, time };
}

/* ---------- 交叉记忆 ----------
   你先跟两个 NPC 私聊，再把大家拉进群，群里的人应该记得私聊过什么；
   反过来私聊时也该记得群里发生的事。默认开着，在设置里可以关。 */
function lineOf(m, ta) {
    const me = (ctx().name1 || '我').trim();
    if (m.role === 'user') return `${me}：${m.text}`;
    if (m.who) { const w = contactById(m.who); return `${w ? ctName(w) : '某人'}：${m.text}`; }
    return `${ta}：${m.text}`;
}
// 给群聊用：各成员和你的私聊
function privateContext(group) {
    const s = getSettings(); if (!s.crossMemory) return '';
    const n = clamp(parseInt(s.crossCount, 10) || 6, 1, 20);
    const me = (ctx().name1 || '我').trim();
    const parts = [];
    for (const m of groupMembers(group)) {
        const l = chatOf(m.id).slice(-n);
        if (!l.length) continue;
        parts.push(`${ctName(m)} 和 ${me} 的私聊：\n` + l.map(x => lineOf(x, ctName(m))).join('\n'));
    }
    if (!parts.length) return '';
    return `\n\n【各人私下和${me}聊过的（只有当事人自己知道，别让别人提起不属于他的私聊内容）】\n` + parts.join('\n\n');
}
// 给私聊用：TA 也在的那些群
function groupContext(ct) {
    const s = getSettings(); if (!s.crossMemory || isGroup(ct)) return '';
    const n = clamp(parseInt(s.crossCount, 10) || 6, 1, 20);
    const parts = [];
    for (const g of contacts()) {
        if (!isGroup(g) || !(g.members || []).includes(ct.id)) continue;
        const l = chatOf(g.id).slice(-n);
        if (!l.length) continue;
        parts.push(`群「${ctName(g)}」里最近：\n` + l.map(x => lineOf(x, ctName(g))).join('\n'));
    }
    if (!parts.length) return '';
    return `\n\n【${ctName(ct)}也在的群聊，这些${ctName(ct)}都看得到】\n` + parts.join('\n\n');
}

// 群聊回复：一行一条「名字：内容」，认不出名字的算上一个人的续话
function parseGroupPayload(raw, members) {
    const out = [];
    const names = members.map(m => ({ id: m.id, name: ctName(m) })).sort((a, b) => b.name.length - a.name.length);
    let lastWho = null;
    String(raw).split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
        if (/^\[?旁白[：:]/.test(line)) { out.push({ who: null, text: line }); lastWho = null; return; }
        let hit = null;
        for (const n of names) {
            const m = line.match(new RegExp('^\\[?' + reEsc(n.name) + '\\]?\\s*[：:]\\s*([\\s\\S]*)$'));
            if (m) { hit = { who: n.id, text: m[1].trim() }; break; }
        }
        if (hit) { if (hit.text) out.push(hit); lastWho = hit.who; }
        else if (lastWho) out.push({ who: lastWho, text: line });
        else if (names.length) { out.push({ who: names[0].id, text: line }); lastWho = names[0].id; }
    });
    return out;
}

// AI 在 [状态：…] 或 [手机|状态|时间] 里报的状态。存进 liveStatus，和你手动设的那个分开放，
// 所以 TA 改了不会覆盖你的设置，你在专属设置里保存一次又能把 TA 的清掉。
function setStatus(text, ct) {
    const t = Array.from(String(text || '').trim()).slice(0, 16).join('');
    if (!t || t === '状态' || t === '新状态') return;
    const target = ct || activeContact();
    if (!target || isGroup(target)) return;
    if (ctStatus(target) === t) return;
    target.liveStatus = t;
    persist();
    if (state.panelOpen && state.tab === 'chat' && state.view === 'room' && state.activeId === target.id) renderHeader();
}
function deleteMsg(mid) {
    const m = allChats(); const id = state.activeId || CHAR_ID;
    m[id] = (m[id] || []).filter(x => String(x.id) !== String(mid));
    persist(); loadHistory(); renderChatList();
}
function loadHistory() {
    const a = chatArea(); if (!a) return;
    a.innerHTML = ''; state.lastStamp = 0;
    const list = phoneChat();
    const clock = phoneClock();
    for (const m of list) renderOne(m.role === 'user', m.text, m.id, clock.at(m), m.who, clock.now);
    if (state.generating && state.genFor === (state.activeId || CHAR_ID)) showTyping();   // 切回来还在等，点点点接着显示
}

/* ---------- typing ---------- */
function showTyping() {
    const a = chatArea(); if (!a || document.getElementById('tp-typing')) return;
    const tct = activeContact();
    const tav = isGroup(tct) ? ctAvatar(groupMembers(tct)[0] || tct) : ctAvatar(tct);
    a.insertAdjacentHTML('beforeend', `<div class="tp-line msg-row left tp-typing" id="tp-typing"><img class="tp-avatar" src="${esc(tav)}"><div class="dots"><span></span><span></span><span></span></div></div>`);
    a.scrollTop = a.scrollHeight;
}
function hideTyping() { const t = document.getElementById('tp-typing'); if (t) t.remove(); }

/* ---------- 生成兜底 ----------
   强预设＋推理模型一次能写一两分钟，偶尔还会整个挂住不返回。挂住的话 generating
   永远不复位，之后点什么都没反应，只能刷新。所以包一层超时：到点了停掉酒馆的生成、
   复位状态，让用户能重来。 */
/* 轻量模式只用于点 ➤ 的私聊和群聊。正文、朋友圈及记忆总结沿用各自原来的通道。 */
function initialPhoneRules() {
    return [
        { title: '角色与关系', scope: 'all', enabled: true, text: '依据角色卡、世界书和已经发生的事判断当下的关系与反应。不要无故把关心写成命令、占有、威胁或强制，把普通互动升级成争风吃醋。避免套用霸总台词、油腻情话和性暗示。' },
        { title: '线下互动边界', scope: 'scene', enabled: true, text: '动作和情绪要接得上当前场景。只写自己能做的事，给对方留出回应空间，不替对方决定动作、感受或同意。尊重拒绝和迟疑，不擅自推进亲密接触。' },
    ];
}
function phoneRules(settings) {
    return Array.isArray(settings.phoneRules) ? settings.phoneRules : initialPhoneRules();
}
function supportsLite(c) {
    return ['generateRaw', 'getWorldInfoPrompt', 'getCharacterCardFields'].every(k => typeof c[k] === 'function');
}
function liteStory(c) {
    const lines = [];
    for (let i = c.chat.length - 1; i >= 0 && lines.length < 6; i--) {
        const m = c.chat[i];
        if (!m || m.is_system || m.extra?.isSmallSys) continue;
        const visible = maskNonStory(m.mes || '').replace(/```(?:html|css|javascript|js)\b[\s\S]*?```/gi, '')
            .replace(/<(script|style|sp|plan|summary|状态栏|摘要)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi, '');
        const body = Array.from(visible.matchAll(/<content>([\s\S]*?)<\/content>/gi), match => match[1]).join('\n') || visible;
        const text = body.replace(/:::newspaper[^\n]*/gi, '').replace(/<[^<>\n]+>/g, ' ').trim();
        if (text) lines.unshift((m.name || (m.is_user ? c.name1 : c.name2)) + '：' + text.slice(-1200));
    }
    return lines;
}
async function liteWorld(c, fields, scan) {
    // 沿用酒馆的静默触发器、角色绑定、关键词和预算；只试算，不推进条目的计时。
    const budget = Number(c.mainApi === 'openai' ? c.chatCompletionSettings?.openai_max_context : c.maxContext) || 8192;
    const key = '2_floating_prompt';
    const notes = c.extensionPrompts;
    const before = notes?.[key];
    let wi;
    try {
        wi = await c.getWorldInfoPrompt(scan, budget, true, {
            trigger: 'quiet', personaDescription: fields.persona || '', characterDescription: fields.description || '',
            characterPersonality: fields.personality || '', characterDepthPrompt: fields.charDepthPrompt || '',
            scenario: fields.scenario || '', creatorNotes: fields.creatorNotes || '',
        });
    } finally {
        // 一些酒馆版本试算也会把世界书写回作者注。只还原本次扫描产生的拼接。
        if (notes && before && notes[key] !== before && wi) {
            const joined = [(wi.anBefore || []).join('\n'), before.value, (wi.anAfter || []).join('\n')].join('\n').replace(/(^\n)|(\n$)/g, '');
            if (notes[key]?.value === joined) notes[key] = before;
        }
    }
    const parts = [wi.worldInfoBefore, wi.worldInfoAfter, ...(wi.worldInfoExamples || []).map(x => x.content),
        ...(wi.worldInfoDepth || []).flatMap(x => x.entries || []), ...(wi.anBefore || []), ...(wi.anAfter || [])];
    return [...new Set(parts.filter(Boolean))].join('\n') || wi.worldInfoString || '';
}
async function liteMessages(c, ct, quiet) {
    const fields = c.getCharacterCardFields();
    const story = liteStory(c);
    const mobile = chatOf(ct.id).slice(-24).map(m => m.text);
    const summary = isCharContact(ct) ? phoneMem().summary : '';
    const scope = ctNarration(ct) ? 'scene' : 'online';
    const rules = phoneRules(getSettings()).filter(r => r.enabled && (r.scope === 'all' || r.scope === scope) && r.text.trim())
        .map(r => r.text.trim()).join('\n');
    // 保留最新正文与手机上下文供浅层关键词扫描，避免被连续短消息挤出扫描范围。
    const scan = story.slice().reverse();
    if (mobile.length) scan.unshift(mobile.join('\n'));
    const world = await liteWorld(c, fields, scan);
    const section = (title, body) => body?.trim() ? '【' + title + '】\n' + body.trim() : '';
    const system = [
        '这是小手机聊天。角色资料和剧情只提供背景，按本轮手机任务指定的人物和格式回应，不续写正文、状态栏或小剧场。',
        section('角色资料 · ' + c.name2, [fields.description, fields.personality, fields.charDepthPrompt].filter(Boolean).join('\n')),
        section('用户资料 · ' + c.name1, fields.persona), section('场景', fields.scenario),
        section('世界书', world), section('手机记忆', summary && !world.includes(summary) ? summary : ''),
        section('近期正文', story.join('\n')),
        '遵循世界书中的角色设定与语言习惯。若格式冲突，按本轮手机要求分行回复，不复述用户消息，不输出整段手机界面。' +
            (scope === 'scene' ? '旁白开启，可用 [旁白：内容] 单独一行写动作或环境。' : '旁白已关闭，只发聊天消息。'),
        section('本轮聊天约定', rules),
    ].filter(Boolean).join('\n\n');
    return [{ role: 'system', content: system }, { role: 'user', content: quiet }];
}
async function generatePhoneReply(ct, quiet) {
    const c = ctx();
    if (getSettings().phoneMode === 'full') return quietGen({ quietPrompt: quiet });
    if (!supportsLite(c)) {
        toast('warning', '当前酒馆缺少轻量接口，本次使用完整模式');
        return quietGen({ quietPrompt: quiet });
    }
    const epoch = state.epoch;
    const prompt = await liteMessages(c, ct, quiet);
    if (state.epoch !== epoch || ctx().chatId !== c.chatId) return '';
    // 不自动重发失败的请求，以免重复计费。
    return withGenTimeout(c, () => c.generateRaw({ prompt, responseLength: 2048, trimNames: false }));
}

const GEN_TIMEOUT = 5 * 60 * 1000;
function quietGen(opts) {
    const c = ctx();
    return withGenTimeout(c, () => c.generateQuietPrompt(opts));
}
async function withGenTimeout(c, run) {
    let timer;
    const timeout = new Promise((_, rej) => {
        timer = setTimeout(() => {
            try { if (typeof c.stopGeneration === 'function') c.stopGeneration(); } catch (e) { /* 停不掉也要复位 */ }
            rej(new Error('tp-timeout'));
        }, GEN_TIMEOUT);
    });
    try { return await Promise.race([run(), timeout]); }
    finally { clearTimeout(timer); }
}
const isTimeout = e => e && e.message === 'tp-timeout';
const genFailMsg = e => isTimeout(e) ? '等了5分钟都没回，已经停掉了，再点一次 ➤ 试试' : '生成失败，看看酒馆是否已连接API';
// 忙的时候再点 ➤：告诉用户在干嘛，别静默
function busyReply(id, ct) {
    if (state.summarizing) { toast('info', '正在把记忆回流到主线，完了就轮到TA～'); queueReply(id); return; }
    const sec = Math.round((Date.now() - state.genStart) / 1000);
    if (state.genFor === id) { toast('info', `${ctName(ct)}正在想怎么回你…已经等了${sec}秒`); return; }
    if (queueReply(id)) toast('info', `TA还在回复，${ctName(ct)}这条排在后面了`);
    else toast('info', `${ctName(ct)}这条已经在排队了，前面那个等了${sec}秒`);
}

/* ---------- 发送 / 催回复 ---------- */
function pushUser(text) {
    const t = String(text).trim(); if (!t) return;
    const item = { id: genId(), role: 'user', text: t, ts: Date.now(), st: nextStoryTime(1, 3) };
    phoneChat().push(item); renderOne(true, t, item.id, msgTime(item), null, msgTime(item)); persist(); renderChatList(); refreshInjection();
}

/* ---------- 回复排队 ----------
   同一时刻只跑一次生成。TA 还没回你就去找别人的话，请求排队，
   前一个结束后自动接着跑——以前是直接静默丢掉，白点一下。 */
function queueReply(id) {
    if (state.queue.includes(id)) return false;
    state.queue.push(id); return true;
}
async function drainQueue() {
    while (state.queue.length && !state.generating && !state.summarizing) {
        const id = state.queue.shift();
        const ct = contactById(id); if (!ct) continue;
        try { await (isGroup(ct) ? askGroupReply(id) : askReply(id)); }
        catch (e) { console.error(`[${MODULE_NAME}] 排队的回复出错`, e); }
    }
}
// 这条会话的聊天室是不是正开着（决定要不要画 typing 动画）
function roomVisible(id) { return state.panelOpen && state.tab === 'chat' && state.activeId === id && state.view === 'room'; }

// 逐条判断送达时是否正在看这间聊天室，连发中途切换页面也能正确计数。
function addUnread(ct, count) {
    if (!count) return;
    ct.unread = (ct.unread || 0) + count;
    recountBadge();
}
function deliverReply(ct, item) {
    chatOf(ct.id).push(item);
    if (roomVisible(ct.id)) renderOne(false, item.text, item.id, msgTime(item), item.who, msgTime(item));
    else addUnread(ct, 1);
}

async function askReply(targetId) {
    const id = targetId || state.activeId || CHAR_ID;
    const ct = contactById(id);
    if (isGroup(ct)) return askGroupReply(id);
    if (state.generating || state.summarizing) { busyReply(id, ct); return; }
    const c = ctx(); const list = chatOf(id);
    if (!list.length) { toast('info', '先发条消息给TA吧～'); return; }
    state.generating = true; state.genFor = id; state.genStart = Date.now(); if (roomVisible(id)) showTyping();
    const ep = state.epoch;
    const alive = () => state.epoch === ep;   // 中途换了酒馆聊天就作废
    let replied = false;
    const me = (c.name1 || '我').trim();
    const ta = ctName(ct);
    const recent = list.slice(-24).map(m => `${m.role === 'user' ? me : ta}：${m.text}`).join('\n');
    const narr = ctNarration(ct)
        ? `开启了旁白模式：除了聊天气泡，可以在消息之间穿插旁白，用 [旁白：内容] 单独占一行，写${ta}此刻的心理活动、动作或所处环境。旁白不要写成对话。`
        : '不要写旁白、心理活动或动作描写，只发即时消息文字。';
    // NPC：把人设喂进去，并说明这不是主角色
    const who = isCharContact(ct) ? '' :
        `${ta}是${me}手机通讯录里的另一个人（不是${charName()}），请完全以${ta}的身份说话。` +
        (ct.persona ? `\n【${ta}的人设】\n${ct.persona}\n` : '');
    const requests = currentRequests(list);
    const quiet = `以下是${ta}和${me}正在用手机聊天的场景。${who}请只以${ta}的身份、用适合手机即时通讯的口吻回复${me}的最新消息。可以分多条，每条单独占一行。${narr}不要复述${me}说的话，聊天气泡不加引号。${groupContext(ct)}\n\n${phoneReference(false)}\n\n【手机里最近的对话】\n${recent}\n\n${CHAT_STYLE}${phoneMetaPrompt(ct)}\n【现在轮到${ta}回复】`;
    try {
        const raw = await generatePhoneReply(ct, quiet);
        hideTyping();
        const text = stripPreset(raw);
        if (!alive()) { console.warn(`[${MODULE_NAME}] 生成期间换了聊天，这次回复丢弃`); return; }
        if (!text) { toast('warning', '没收到回复，检查下酒馆的API连接？'); return; }
        const meta = readPhoneMeta(text);
        const parsed = parseCharPayload(meta.body);
        const status = meta.status || parsed.status;
        if (status) setStatus(status, ct);
        if (!meta.body) return;
        if (!parsed.items.length && /^\[手机(?:\||\])/.test(meta.body)) {
            toast('warning', '只收到手机标记，没有解析到回复，请重试'); return;
        }
        const tick = storyTicker(parseStoryTime(meta.time || parsed.time, storyNow()));
        let items = parsed.items;
        // 关了旁白就别让 AI 偷偷塞旁白进来（全被滤光的话还是留着，免得一条都没有）
        if (!ctNarration(ct) && items.length) {
            const pure = items.filter(x => !/^\[?旁白[：:]/.test(String(x).trim()));
            if (pure.length) items = pure;
        }
        items = completeCards(items, requests);
        // 生成期间用户可能翻走了，别把消息画到别人的会话里
        const visible = () => roomVisible(ct.id);
        if (!items.length) {
            const item = { id: genId(), role: 'char', text: meta.body, ts: Date.now(), st: tick(true) };
            deliverReply(ct, item);
        } else {
            let first = true;
            for (const part of items) {           // 逐条延迟弹出
                if (visible()) showTyping();          // visible() 就是 roomVisible(ct.id)
                await sleep(500); hideTyping();
                if (!alive()) break;
                const item = { id: genId(), role: 'char', text: part, ts: Date.now(), st: tick(first) };
                first = false;
                deliverReply(ct, item);
            }
        }
        persist(); replied = true; renderChatList(); refreshInjection();
    } catch (e) {
        hideTyping(); console.error(`[${MODULE_NAME}] 生成失败`, e); toast('error', genFailMsg(e));
    } finally {
        state.generating = false; state.genFor = null; hideTyping();
        if (replied && isCharContact(ct)) maybeSummarize();
        drainQueue();
    }
}

// 群聊：让群里的人你一言我一语地接话
async function askGroupReply(targetId) {
    const id = targetId || state.activeId || CHAR_ID;
    const ct = contactById(id);
    if (state.generating || state.summarizing) { busyReply(id, ct); return; }
    const c = ctx(); const list = chatOf(id);
    const ms = groupMembers(ct);
    if (!ms.length) { toast('warning', '这个群里还没有人，去右上角 ⋯ 里加几个'); return; }
    if (!list.length) { toast('info', '先在群里说句话吧～'); return; }
    state.generating = true; state.genFor = id; state.genStart = Date.now(); if (roomVisible(id)) showTyping();
    const ep = state.epoch;
    const alive = () => state.epoch === ep;   // 中途换了酒馆聊天就作废
    const me = (c.name1 || '我').trim();
    const nameOf = m => m.role === 'user' ? me : (m.who ? ctName(contactById(m.who)) : '旁白');
    const recent = list.slice(-24).map(m => `${nameOf(m)}：${m.text}`).join('\n');
    const roster = ms.map(m => isCharContact(m)
        ? `- ${ctName(m)}（就是当前这张角色卡的角色本人，按TA一贯的性格说话）`
        : `- ${ctName(m)}${m.persona ? '：' + m.persona : ''}`).join('\n');
    const narr = ctNarration(ct)
        ? '可以在中间穿插旁白，单独一行写成 [旁白：内容]，写环境或某人的小动作。'
        : '不要写旁白、心理活动或动作描写，只发群里的聊天文字。';
    const quiet = `这是一个手机群聊「${ctName(ct)}」，${me}也在群里。\n\n【群成员】\n${roster}${privateContext(ct)}\n\n请让群里的人接${me}的话。可以只有一个人说，也可以几个人你一言我一语。总共 2 到 6 条。\n严格按这个格式，每行一条，名字必须是上面列出来的那几个：\n名字：内容\n${narr}\n不要替${me}说话，不要加引号。\n\n${phoneReference(true)}\n\n【群里最近的消息】\n${recent}\n\n${CHAT_STYLE}${phoneMetaPrompt(ct)}\n【现在群里的人接话】`;
    try {
        const raw = await generatePhoneReply(ct, quiet);
        hideTyping();
        const text = stripPreset(raw);
        if (!alive()) { console.warn(`[${MODULE_NAME}] 生成期间换了聊天，这次群聊回复丢弃`); return; }
        if (!text) { toast('warning', '没收到回复，检查下酒馆的API连接？'); return; }
        const meta = readPhoneMeta(text);
        let rows = parseGroupPayload(meta.body, ms);
        if (!ctNarration(ct) && rows.length) { const pure = rows.filter(r => r.who); if (pure.length) rows = pure; }
        if (!rows.length) { console.warn(`[${MODULE_NAME}] 群聊没解析出内容，原始返回：`, text); toast('warning', '没解析出内容，再点一次试试？'); return; }
        const visible = () => roomVisible(ct.id);
        let gFirst = true; const gTick = storyTicker(parseStoryTime(meta.time, storyNow()));
        for (const row of rows) {
            if (visible()) showTyping();
            await sleep(450); hideTyping();
            if (!alive()) break;
            const item = { id: genId(), role: 'char', who: row.who || null, text: row.text, ts: Date.now(), st: gTick(gFirst) };
            gFirst = false;
            deliverReply(ct, item);
        }
        persist(); renderChatList();
    } catch (e) {
        hideTyping(); console.error(`[${MODULE_NAME}] 群聊生成失败`, e); toast('error', genFailMsg(e));
    } finally { state.generating = false; state.genFor = null; hideTyping(); drainQueue(); }
}

// 手机里有任何变动都刷一次注入，让主线立刻跟上
function refreshInjection() {
    try { applyMemInjection(phoneMem().summary); } catch (e) { console.warn(`[${MODULE_NAME}] 刷新注入失败`, e); }
}

/* ---------- 接管正文里的 [手机] 块 ----------
   AI 在正文里写的 [手机][对|吃饭了吗][/手机]，这里把它搬进小手机，正文里抹掉。
   没装这个扩展的人，那段会照旧留在正文里给正则渲染——两边用同一张卡互不影响。 */
function hashStr(t) {
    let h = 0; const x = String(t);
    for (let i = 0; i < x.length; i++) h = (h * 31 + x.charCodeAt(i)) | 0;
    return h.toString(36);
}
function pickedSet() {
    const cm = ctx().chatMetadata;
    if (!cm[PICKED_KEY] || typeof cm[PICKED_KEY] !== 'object') cm[PICKED_KEY] = {};
    const keys = Object.keys(cm[PICKED_KEY]);
    // 聊久了这表会一直涨，留最近的就够——太老的块不可能再被 swipe 出来
    if (keys.length > 400) for (const k of keys.slice(0, keys.length - 200)) delete cm[PICKED_KEY][k];
    return cm[PICKED_KEY];
}
// [手机]…[/手机]，中间的 |状态|时间 有没有都认
const PHONE_BLOCK_RE = /\[手机(?:\|([^|\]\n]*))?(?:\|([^|\]\n]*))?\]([\s\S]*?)\[\/手机\]/g;

// 思维链和 HTML 注释里经常提到 [手机|状态|时间] 这种格式说明。直接全文找的话，
// 会从思维链那句开始一路匹配到正文真正的 [/手机]，把中间整段正文吃掉。
// 所以先把这些区域用等长空格盖掉（下标不变），只在剩下的正文里找。
function maskNonStory(raw) {
    const blank = t => ' '.repeat(t.length);
    let m = String(raw);
    m = m.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, blank);
    // 开标签被吃掉、只剩收尾标签的情况：它之前的全盖掉
    const mc = m.match(/<\/think(?:ing)?>/i);
    if (mc) { const end = m.indexOf(mc[0]) + mc[0].length; m = blank(m.slice(0, end)) + m.slice(end); }
    m = m.replace(/<!--[\s\S]*?-->/g, blank);
    return m;
}
// 在正文区域里找块，返回真实下标，内容从原文按下标取
function findPhoneBlocks(raw) {
    const masked = maskNonStory(raw);
    const out = []; let m;
    PHONE_BLOCK_RE.lastIndex = 0;
    while ((m = PHONE_BLOCK_RE.exec(masked)) !== null) {
        const text = raw.slice(m.index, m.index + m[0].length);
        // 保险：一个手机块里不可能出现这些结构标签。出现了就是匹配跑偏了
        // （比如从思维链里那句"需生成 [手机|状态|时间]"一路吃到正文的 [/手机]），
        // 这种宁可不处理，也不能把人家正文吃掉。
        if (/<\/think(?:ing)?>|<\/?content>|<顶栏>|\[V9_DAILY|<\/?DRAFT/i.test(text)) {
            console.warn(`[${MODULE_NAME}] 有个 [手机] 块跨到正文结构外面去了，跳过不处理。开头：`, text.slice(0, 80));
        } else {
            out.push({ index: m.index, length: m[0].length, status: (m[1] || '').trim(), time: (m[2] || '').trim(), body: m[3], text });
        }
        if (m.index === PHONE_BLOCK_RE.lastIndex) PHONE_BLOCK_RE.lastIndex++;
    }
    return out;
}
// 块外面落单的 [对|…] / [我|…]。预设有时候会漏掉收尾的 [/手机] 就接着往下写，
// 这些行留在正文里就是一串裸露的方括号。只在「本条消息已经有完整块」时才收，避免误伤。
function findLooseLines(raw, blocks) {
    const masked = maskNonStory(raw);
    const covered = (i, len) => blocks.some(b => i < b.index + b.length && i + len > b.index);
    const out = [];
    let pos = 0;
    for (const line of masked.split('\n')) {
        const idx = pos; pos += line.length + 1;
        if (!line.trim()) continue;
        if (covered(idx, line.length)) continue;
        const real = raw.slice(idx, idx + line.length);
        const m = parseMsgLine(real);
        // 只收 [对|…] 和 [我|…]，不收 [旁白：…]——块外的旁白是主线小说正文
        if (m && /^\[(对|我)\|/.test(real.trim())) out.push({ index: idx, length: line.length, msg: m });
    }
    return out;
}

// 按下标替换：ranges 里每段可以带 replacement，没带就是直接切掉
function cutRanges(raw, ranges) {
    let out = '', pos = 0;
    for (const r of ranges) {
        out += raw.slice(pos, r.index) + (r.replacement || '');
        pos = r.index + r.length;
    }
    return out + raw.slice(pos);
}

// 一行是不是手机消息。是的话返回 {role,text}，不是返回 null
function parseMsgLine(line) {
    const t = String(line).trim(); if (!t) return null;
    const nar = t.match(/^\[旁白[：:|]\s*([\s\S]*?)\]$/);
    if (nar) { const x = nar[1].trim(); return x ? { role: 'char', text: `[旁白：${x}]` } : null; }
    const ta = t.match(/^\[对\|([\s\S]*)\]$/);
    if (ta) { const x = ta[1].trim(); return x ? { role: 'char', text: x } : null; }
    const me = t.match(/^\[我\|([\s\S]*)\]$/);
    if (me) { const x = me[1].trim(); return x ? { role: 'user', text: x } : null; }
    return null;
}

// 把块拆成「要搬进手机的消息」和「要留在正文的叙事」。
// 模型经常把大段描写直接写在 [手机]…[/手机] 里面，整块切掉的话那些描写就没了。
function splitBlockBody(body) {
    const msgs = [], kept = [];
    String(body).split('\n').forEach(line => {
        const m = parseMsgLine(line);
        if (m) msgs.push(m); else kept.push(line);
    });
    return { msgs, kept: kept.join('\n').replace(/\n{3,}/g, '\n\n').trim() };
}
function parseBlockLines(body) { return splitBlockBody(body).msgs; }

// 预设每次渲染手机，往往把之前的对话重放一遍再接新的。
// 找出「块的开头」和「已有记录的结尾」最长的那段重叠，只收重叠之后的部分。
function dropReplayed(rows, list) {
    if (!rows.length || !list.length) return rows;
    const key = m => m.role + '\u0001' + m.text;
    const hist = list.map(key), cand = rows.map(key);
    const max = Math.min(hist.length, cand.length);
    for (let k = max; k > 0; k--) {
        let ok = true;
        for (let i = 0; i < k; i++) if (hist[hist.length - k + i] !== cand[i]) { ok = false; break; }
        if (ok) return rows.slice(k);
    }
    return rows;
}

async function pickupFromMainline(mesId) {
    const s = getSettings(); if (!s.pickup) return;
    const c = ctx();
    const msg = c.chat && c.chat[mesId];
    if (!msg || msg.is_user || msg.is_system) return;
    const raw = String(msg.mes || '');
    if (!/\[\/手机\]/.test(raw)) return;

    const blocks = findPhoneBlocks(raw);
    if (!blocks.length) return;
    const loose = findLooseLines(raw, blocks);

    const picked = pickedSet();
    const ct = contactById(CHAR_ID);
    const list = chatOf(CHAR_ID);
    let added = 0, status = '';

    // 块和落单行按在原文里的先后顺序处理，保证进手机的顺序和正文一致
    const ranges = [];
    const units = blocks.map(b => ({ ...b, kind: 'block' }))
        .concat(loose.map(l => ({ ...l, kind: 'line' })))
        .sort((a, b) => a.index - b.index);

    for (const u of units) {
        if (u.kind === 'block') {
            const key = hashStr(u.text);
            const split = splitBlockBody(u.body);
            // 块里不认识的行是正文叙事，原样留下，只把消息行搬走
            ranges.push({ index: u.index, length: u.length, replacement: split.kept });
            if (picked[key]) continue;      // swipe 重roll 过来的同一段，别吸第二遍
            picked[key] = 1;
            if (u.status) status = u.status;
            const rows = dropReplayed(split.msgs, list);
            const tick = storyTicker(parseStoryTime(u.time, storyNow()));
            rows.forEach((row, i) => {
                const item = { id: genId(), role: row.role, text: row.text, ts: Date.now(), st: tick(i === 0), fromStory: true };
                list.push(item); added++;
            });
        } else {
            const key = hashStr('line:' + u.msg.role + u.msg.text);
            ranges.push({ index: u.index, length: u.length, replacement: '' });
            if (picked[key]) continue;
            picked[key] = 1;
            const rows = dropReplayed([u.msg], list);
            if (!rows.length) continue;
            const item = { id: genId(), role: u.msg.role, text: u.msg.text, ts: Date.now(), st: storyTicker(0)(true), fromStory: true };
            list.push(item); added++;
        }
    }
    if (!added) { await maybeStripBlocks(mesId, msg, raw, ranges); return; }

    if (status) setStatus(status, ct);
    const incoming = list.slice(-added).filter(item => item.role === 'char').length;
    if (roomVisible(CHAR_ID)) loadHistory();
    else addUnread(ct, incoming);

    await maybeStripBlocks(mesId, msg, raw, ranges);
    await persist(); renderChatList(); refreshInjection();
    console.log(`[${MODULE_NAME}] 从正文吸走 ${added} 条手机消息`);
    if (incoming) toast('info', `手机里来了 ${incoming} 条新消息`);
}

// 把正文里那段抹掉（内容已经存进手机了，不会丢）
async function maybeStripBlocks(mesId, msg, raw, ranges) {
    const s = getSettings(); if (!s.pickupStrip) return;
    if (!ranges || !ranges.length) return;
    let cleaned = cutRanges(raw, ranges).replace(/\n{3,}/g, '\n\n').trim();
    if (cleaned === raw.trim()) return;
    if (!cleaned) cleaned = '*📱 手机上来了条消息*';
    msg.mes = cleaned;
    if (Array.isArray(msg.swipes) && msg.swipe_id != null && msg.swipes[msg.swipe_id] != null) msg.swipes[msg.swipe_id] = cleaned;
    const c = ctx();
    try { if (typeof c.updateMessageBlock === 'function') c.updateMessageBlock(mesId, msg); } catch (e) {}
    try { if (typeof c.saveChat === 'function') await c.saveChat(); } catch (e) { console.warn(`[${MODULE_NAME}] 保存楼层失败`, e); }
}

/* ---------- 记忆总结回流世界书（手机 ↔ 主线打通） ---------- */
// 复刻酒馆的世界书条目默认模板（context 没暴露 createWorldInfoEntry，手搓一条完整的免得缺字段）
function memEntryTemplate() {
    return {
        key: [], keysecondary: [], comment: '', content: '',
        constant: false, vectorized: false, selective: true, selectiveLogic: 0,
        addMemo: false, order: 100, position: 0, disable: false, ignoreBudget: false,
        excludeRecursion: false, preventRecursion: false,
        matchPersonaDescription: false, matchCharacterDescription: false,
        matchCharacterPersonality: false, matchCharacterDepthPrompt: false,
        matchScenario: false, matchCreatorNotes: false,
        delayUntilRecursion: 0, probability: 100, useProbability: true,
        depth: 4, outletName: '', group: '', groupOverride: false, groupWeight: 100,
        scanDepth: null, caseSensitive: null, matchWholeWords: null, useGroupScoring: null,
        automationId: '', role: 0, sticky: null, cooldown: null, delay: null, triggers: [],
    };
}
function freeUid(data) { for (let u = 0; u < 1000000; u++) if (!(u in data.entries)) return u; return Date.now(); }

// 决定把记忆写进哪本世界书，返回书名（拿不到返回 ''）
async function resolveMemBook() {
    const c = ctx(); const s = getSettings();
    const names = c.getWorldInfoNames ? c.getWorldInfoNames() : [];

    // 角色主世界书模式：只有角色确实绑了书才用，否则退回聊天专属（不擅自写坏别人的卡）
    if (s.memTarget === 'char') {
        try {
            const bound = c.characters?.[c.characterId]?.data?.extensions?.world;
            if (bound && names.includes(bound)) return bound;
        } catch (e) {}
    }

    // 聊天专属世界书（chat_metadata.world_info）——和手机聊天一样按本轮聊天隔离
    const cm = c.chatMetadata;
    let book = cm['world_info'];
    if (book) { // 已绑：直接用，缺文件就补个空的
        if (!names.includes(book)) { try { await c.saveWorldInfo(book, { entries: {} }, true); if (c.updateWorldInfoList) await c.updateWorldInfoList(); } catch (e) {} }
        return book;
    }
    // 没绑：建一本并绑到当前聊天
    const charName = (() => { try { return c.name2 || c.characters?.[c.characterId]?.name || '角色'; } catch (e) { return '角色'; } })();
    const bookName = `📱小手机记忆-${charName}`.replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);
    try {
        if (!names.includes(bookName)) { await c.saveWorldInfo(bookName, { entries: {} }, true); if (c.updateWorldInfoList) await c.updateWorldInfoList(); }
        cm['world_info'] = bookName; await c.saveMetadata();
        console.log(`[${MODULE_NAME}] 已创建并绑定聊天世界书: ${bookName}（在聊天栏的小书本图标里，不在全局World Info列表）`);
        return bookName;
    } catch (e) { console.error(`[${MODULE_NAME}] 建世界书失败`, e); return ''; }
}

// 把摘要写进 book 里那条固定的“手机记忆”条目（存在则更新，不存在则新建）
// constant=true 时是蓝灯常驻（作兜底注入）；false 时只是可查看副本，不参与注入（避免和直接注入重复）
async function writeMemEntry(book, content, constant) {
    const c = ctx();
    const data = await c.loadWorldInfo(book);
    if (!data || !data.entries) return false;
    const mem = phoneMem();

    let entry = (mem.uid != null && data.entries[mem.uid]) ? data.entries[mem.uid] : null;
    if (!entry) entry = Object.values(data.entries).find(e => String(e.comment || '').startsWith(MEM_MARKER));
    if (!entry) { const uid = freeUid(data); entry = { uid, ...memEntryTemplate() }; data.entries[uid] = entry; }

    entry.comment = `${MEM_MARKER}${constant ? '（自动·勿手动改）' : '（自动·仅存档·主线已直接注入）'}`;
    entry.content = content;
    entry.constant = !!constant;   // 见上：兜底才蓝灯，否则只当存档
    entry.disable = false; entry.selective = false; entry.key = [];
    entry.position = 4; entry.depth = 1; entry.role = 0; entry.order = 100;

    mem.book = book; mem.uid = entry.uid;
    await c.saveWorldInfo(book, data, true);  // saveWorldInfo 会同步刷新 worldInfoCache，下次生成立刻生效
    return true;
}

// 把摘要直接注入每次主线生成（最稳的通道，不依赖世界书）
const MEM_INJECT_KEY = 'tavern_phone_mem';
function applyMemInjection(summary) {
    const c = ctx();
    if (typeof c.setExtensionPrompt !== 'function') { console.warn(`[${MODULE_NAME}] 无 setExtensionPrompt，无法直接注入`); return false; }
    try {
        const st = getSettings();
        const sum = String(summary || '').trim();
        const me = (c.name1 || '我').trim(); const ta = charName();
        // 实时原文：不用等总结，你在手机上说完主线立刻就知道
        const list = memChat();
        const n = clamp(parseInt(st.liveCount, 10) || 8, 1, 30);
        const recent = (st.liveInject && list.length) ? list.slice(-n).map(m => `${m.role === 'user' ? me : ta}：${m.text}`).join('\n') : '';
        if (!sum && !recent) { c.setExtensionPrompt(MEM_INJECT_KEY, '', 1, 1, false, 0); return true; }
        const parts = [];
        if (sum) parts.push(`梗概：${sum}`);
        if (recent) parts.push(`最近原文：\n${recent}`);
        const text = `【手机聊天·剧情连续性·重要】${me}和${ta}刚刚在手机上聊过，${ta}理应清楚记得下面的内容；主线对话请自然衔接，绝不能表现得毫不知情或矢口否认。\n${parts.join('\n')}`;
        c.setExtensionPrompt(MEM_INJECT_KEY, text, 1, 1, false, 0); // IN_CHAT(1)、紧贴当前楼层(depth1)、SYSTEM(0)
        console.log(`[${MODULE_NAME}] 已注入主线(梗概${sum.length}字 + 实时${recent ? Math.min(list.length, n) : 0}条)`);
        return true;
    } catch (e) { console.error(`[${MODULE_NAME}] 注入失败`, e); return false; }
}

// 尽力把摘要写进世界书（injected=直接注入是否成功；成了世界书只留存档，没成世界书就当兜底蓝灯）
async function flowToWorldBook(content, injected) {
    const c = ctx();
    const miss = ['loadWorldInfo', 'saveWorldInfo', 'getWorldInfoNames'].filter(k => typeof c[k] !== 'function');
    if (miss.length) { console.warn(`[${MODULE_NAME}] 世界书接口缺失: ${miss.join(', ')}（跳过，主线已用直接注入）`); return { ok: false, reason: 'no-api' }; }
    try {
        const book = await resolveMemBook();
        if (!book) { console.warn(`[${MODULE_NAME}] 没解析出可写入的世界书`); return { ok: false, reason: 'no-book' }; }
        const ok = await writeMemEntry(book, content, !injected); // 注入成功→世界书只存档(不重复注入)；注入失败→世界书兜底
        console.log(`[${MODULE_NAME}] 世界书写入 ${ok ? '成功' : '失败'}（${injected ? '仅存档' : '兜底注入'}）→ ${book}`);
        return ok ? { ok: true, book } : { ok: false, reason: 'write-fail', book };
    } catch (e) { console.error(`[${MODULE_NAME}] 世界书写入异常`, e); return { ok: false, reason: 'exception' }; }
}

// 攒够 memEvery 条就自动总结（在 askReply 成功后触发；不阻塞聊天）
function maybeSummarize() {
    const s = getSettings(); if (!s.memEnabled) return;
    const mem = phoneMem(), list = memChat();
    if (mem.count > list.length) mem.count = list.length;  // 删过消息，回退计数
    if (list.length - mem.count >= (s.memEvery || 6)) summarizeAndFlow(false);
}

// 总结新消息 → 更新滚动摘要 → 注入主线（+尽力写世界书）
async function summarizeAndFlow(manual = false) {
    const c = ctx(); const s = getSettings();
    if (!s.memEnabled && !manual) return;
    if (state.generating || state.summarizing) { if (manual) toast('info', state.summarizing ? '已经在回流了，稍等～' : `TA还在打字（已经${Math.round((Date.now() - state.genStart) / 1000)}秒），回完再点～`); return; }
    const chatId = c.getCurrentChatId ? c.getCurrentChatId() : c.chatId;
    if (!chatId) { if (manual) toast('warning', '先打开一个聊天再回流哦'); return; }

    const list = memChat(), mem = phoneMem();
    if (mem.count > list.length) mem.count = list.length;
    const newMsgs = list.slice(mem.count);
    if (!newMsgs.length) { if (manual) toast('info', '没有新消息需要回流～'); return; }
    if (newMsgs.length < 2 && !manual) return;

    state.summarizing = true;
    if (manual) toast('info', '正在把手机记忆回流到主线…');
    const me = (c.name1 || '我').trim();
    const ta = (c.name2 || c.characters?.[c.characterId]?.name || '对方').trim();
    const convo = newMsgs.map(m => `${m.role === 'user' ? me : ta}：${m.text}`).join('\n');
    const prev = mem.summary ? `【已有的手机记忆摘要】\n${mem.summary}\n\n` : '';
    const quiet = `${UTIL_GUARD}你是剧情记录员。下面是${me}和${ta}用手机聊天的新增内容。请把它整合进已有摘要，输出一份更新后的、第三人称、简洁的“手机聊天记忆”，只保留主线剧情需要知道的：发生了什么、约定了什么、情绪和关系的变化、提到的计划或事实。不要逐句复述，不要写对话原文，不要加引号。\n\n输出格式（严格遵守，整个回复只有这三行）：\n<摘要>\n这里写摘要，150字以内\n</摘要>\n\n${prev}【新增手机聊天】\n${convo}`;
    try {
        const raw = await utilGenerate(quiet, 1500);
        const got = readUtilReply(raw, '摘要');
        const summary = got.text.replace(/^手机(聊天)?记忆[:：]?\s*/, '').replace(/^摘要[:：]\s*/, '').trim();
        // 这段每轮都要注进主线，宁可不写，也不能把预设吐出来的小说写进去
        const bad = got.bad ? got.bad
            : !summary ? '空'
            : looksHijacked(summary) ? '带着预设的标签'
            : summary.length > 300 ? `太长（${summary.length}字）`
            : '';
        if (bad) {
            console.warn(`[${MODULE_NAME}] 摘要不合格（${bad}），已丢弃，原始返回：`, String(raw || '').slice(0, 500));
            toast('warning', bad === '输出被截断了'
                ? '回流已跳过：模型输出被截断。你选的工具接口可能是推理模型，换个不带思考的模型试试。'
                : `回流已跳过：模型没给出摘要（${bad}）。去设置里给「工具调用」选一个干净的连接配置试试。`);
            return;
        }

        // 存档 + 主通道：直接注入主线（最稳）
        mem.summary = summary; mem.count = list.length;
        const injected = applyMemInjection(summary);
        // 副通道：尽力写世界书（注入成功→只存档；注入失败→世界书兜底注入）
        const wb = await flowToWorldBook(`（${ta}和${me}的手机聊天记忆，随剧情自动更新）\n${summary}`, injected);
        mem.injected = injected; mem.book = wb.ok ? wb.book : ''; mem.wbReason = wb.ok ? '' : wb.reason;
        await persist(); updateMemStatus();

        if (injected) toast('success', wb.ok ? `已回流：主线+世界书都写好了` : `已回流到主线（世界书没写成，但主线能看到）`);
        else if (wb.ok) toast('success', `已写入世界书（无法直接注入，靠世界书生效）`);
        else toast('error', `回流失败：主线注入和世界书都没成，控制台看 [tavern_phone]`);
    } catch (e) {
        console.error(`[${MODULE_NAME}] 回流失败`, e); toast('error', '回流失败，看看酒馆API连接');
    } finally { state.summarizing = false; }
}

async function clearMem() {
    if (!window.confirm('清空手机记忆？\n注入主线的那段会一起清掉，世界书里那条会被置空。聊天记录不动。')) return;
    const mem = phoneMem();
    const book = mem.book;
    mem.summary = ''; mem.count = 0; mem.injected = false; mem.wbReason = '';
    applyMemInjection('');
    if (book) { try { await writeMemEntry(book, '（已清空）', false); } catch (e) { console.warn(`[${MODULE_NAME}] 清世界书条目失败`, e); } }
    await persist(); updateMemStatus();
    toast('success', '手机记忆已清空');
}

function updateMemStatus() {
    const el = document.querySelector('#tp-panel #tp-mem-status'); if (!el) return;
    const mem = phoneMem();
    if (mem.summary) {
        const inj = mem.injected ? '已注入主线 ✓' : '主线注入 ✗';
        const bk = mem.book ? `｜世界书：${mem.book}` : (mem.wbReason === 'no-api' ? '｜世界书接口不可用(已用直接注入)' : '｜世界书未写入');
        const preview = mem.summary.length > 36 ? mem.summary.slice(0, 36) + '…' : mem.summary;
        el.textContent = `${inj} · 同步 ${mem.count} 条${bk}\n${preview}`;
    } else { el.textContent = '还没有手机记忆——聊几句，或点下面按钮手动回流。'; }
}

/* ---------- 表情：内置 + 自定义 ---------- */
function buildEmojiGrid() {
    const grid = document.getElementById('tp-emoji-grid'); if (!grid) return;
    const drawer = document.querySelector('#tp-panel .tp-emoji-drawer');
    grid.innerHTML = '';
    for (const [name, url] of Object.entries(allStickers())) {
        const cell = document.createElement('div'); cell.className = 'tp-emoji-cell'; cell.title = name;
        cell.innerHTML = `<img src="${esc(url)}">`;
        cell.addEventListener('click', () => { pushUser(`[${name}]`); if (drawer) drawer.classList.remove('open'); });
        grid.appendChild(cell);
    }
}
function renderStickerManager() {
    const box = document.querySelector('#tp-panel #tp-sticker-list'); if (!box) return;
    const cs = getSettings().customStickers || {}; const names = Object.keys(cs);
    box.innerHTML = names.length
        ? names.map(n => `<div class="tp-sticker-item"><img src="${esc(cs[n])}"><span class="tp-sticker-name">${esc(n)}</span><span class="tp-sticker-del" data-sticker="${esc(n)}">✕</span></div>`).join('')
        : '<div class="tp-sticker-empty">还没有自定义表情，下面加一个～</div>';
}
function addCustomSticker() {
    const nameEl = document.querySelector('#tp-panel #tp-sticker-name');
    const urlEl = document.querySelector('#tp-panel #tp-sticker-url');
    if (!nameEl || !urlEl) return;
    const name = nameEl.value.trim().replace(/[\[\]｜|]/g, ''); const url = urlEl.value.trim();
    if (!name || !url) { toast('warning', '名字和图片链接都要填哦'); return; }
    const s = getSettings(); if (!s.customStickers || typeof s.customStickers !== 'object') s.customStickers = {};
    s.customStickers[name] = url; saveSettings();
    nameEl.value = ''; urlEl.value = '';
    renderStickerManager(); buildEmojiGrid();
    toast('success', `表情「${name}」加好了`);
}
function delCustomSticker(name) {
    const s = getSettings(); if (s.customStickers) delete s.customStickers[name];
    saveSettings(); renderStickerManager(); buildEmojiGrid();
}

/* ---------- 朋友圈 ---------- */
const MOM_KEY = 'tp_moments';
function moments() { const cm = ctx().chatMetadata; if (!Array.isArray(cm[MOM_KEY])) cm[MOM_KEY] = []; return cm[MOM_KEY]; }
function charName() { try { const c = ctx(); return (c.name2 || c.characters?.[c.characterId]?.name || '对方').trim(); } catch (e) { return '对方'; } }
function splitMoment(text) { const imgs = []; const caption = String(text).replace(/\[([^\]\n]+)\]/g, (m, d) => { imgs.push(d.trim()); return ''; }).trim(); return { caption, imgs }; }
function momentPhotoTile(desc) { const AS = allStickers(); if (AS[desc]) return `<div class="tp-mom-photo tp-mom-photo-sticker"><img src="${esc(AS[desc])}"></div>`; return `<div class="tp-mom-photo"><span>${esc(desc)}</span></div>`; }
function timeAgo(ts) { const d = Date.now() - ts; const m = Math.floor(d / 60000); if (m < 1) return '刚刚'; if (m < 60) return m + '分钟前'; const h = Math.floor(m / 60); if (h < 24) return h + '小时前'; const day = Math.floor(h / 24); return day < 8 ? day + '天前' : new Date(ts).toLocaleDateString(); }

function pushMoment(author, text) { const t = String(text || '').trim(); if (!t) return null; const item = { id: genId(), author, text: t, ts: Date.now(), likes: [], comments: [] }; moments().push(item); persist(); loadMoments(); return item; }
function delMoment(id) { const cm = ctx().chatMetadata; cm[MOM_KEY] = (cm[MOM_KEY] || []).filter(m => String(m.id) !== String(id)); persist(); loadMoments(); }
function toggleLike(id, who) { const m = moments().find(x => String(x.id) === String(id)); if (!m) return; const i = m.likes.indexOf(who); if (i >= 0) m.likes.splice(i, 1); else m.likes.push(who); persist(); loadMoments(); }
function addMomentComment(id, who, name, text) { const t = String(text || '').trim(); if (!t) return; const m = moments().find(x => String(x.id) === String(id)); if (!m) return; m.comments.push({ who, name, text: t, ts: Date.now() }); persist(); loadMoments(); }

function loadMoments() {
    const feed = document.querySelector('#tp-panel #tp-mom-feed'); if (!feed) return;
    const s = getSettings(); const mainCt = contactById(CHAR_ID); const cn = ctName(mainCt); const arr = moments();
    const cov = document.querySelector('#tp-panel #tp-mom-cover-img'); if (cov) cov.src = sv('momentsCover');
    const meav = document.querySelector('#tp-panel #tp-mom-me-av'); if (meav) meav.src = ctUserAvatar(mainCt);
    if (!arr.length) { feed.innerHTML = '<div class="tp-mom-empty">还没有朋友圈。<br>点右上角 ＋ 发一条，或点 TA 让 TA 发。</div>'; return; }
    feed.innerHTML = arr.slice().reverse().map(m => {
        const isUser = m.author === 'user';
        const name = isUser ? '我' : cn;
        const av = isUser ? ctUserAvatar(mainCt) : ctAvatar(mainCt);
        const { caption, imgs } = splitMoment(m.text);
        const photos = imgs.length ? `<div class="tp-mom-photos n${Math.min(imgs.length, 9)}">${imgs.map(momentPhotoTile).join('')}</div>` : '';
        const liked = m.likes.includes('user');
        const likeNames = m.likes.map(l => l === 'user' ? '我' : cn);
        const likeRow = m.likes.length ? `<div class="tp-mom-likes">❤ ${likeNames.map(esc).join('，')}</div>` : '';
        const comRows = m.comments.map(cc => `<div class="tp-mom-comment"><b>${esc(cc.name)}：</b>${esc(cc.text)}</div>`).join('');
        const social = (m.likes.length || m.comments.length) ? `<div class="tp-mom-social">${likeRow}${comRows}</div>` : '';
        return `<div class="tp-mom-post" data-mid="${m.id}">
            <img class="tp-mom-av" src="${esc(av)}">
            <div class="tp-mom-body">
              <div class="tp-mom-name">${esc(name)}</div>
              ${caption ? `<div class="tp-mom-text">${esc(caption)}</div>` : ''}
              ${photos}
              <div class="tp-mom-meta"><span class="tp-mom-time">${timeAgo(m.ts)}</span>
                <span class="tp-mom-acts">
                  <span class="tp-mom-like ${liked ? 'on' : ''}" data-like="${m.id}">${liked ? '❤' : '♡'}</span>
                  <span class="tp-mom-cmt" data-cmt="${m.id}">💬</span>
                  ${isUser ? `<span class="tp-mom-react" data-react="${m.id}">让TA看</span>` : ''}
                  <span class="tp-mom-del2" data-delmom="${m.id}">✕</span>
                </span>
              </div>
              ${social}
              <div class="tp-mom-cmtbox" data-box="${m.id}" style="display:none;"><input class="tp-mom-cmtinput" data-input="${m.id}" placeholder="说点什么…"><span class="tp-mom-cmtsend" data-send="${m.id}">发送</span></div>
            </div>
          </div>`;
    }).join('');
}

function openComposer() { const c = document.querySelector('#tp-panel #tp-mom-composer'); if (c) { c.classList.add('open'); const ta = c.querySelector('#tp-mom-input'); if (ta) { ta.value = ''; setTimeout(() => ta.focus(), 50); } } }
function closeComposer() { const c = document.querySelector('#tp-panel #tp-mom-composer'); if (c) c.classList.remove('open'); }
function submitComposer() { const ta = document.querySelector('#tp-panel #tp-mom-input'); if (!ta) return; const v = ta.value.trim(); if (!v) { toast('info', '写点什么再发～'); return; } pushMoment('user', v); closeComposer(); }

async function charPostMoment() {
    const c = ctx(); if (state.generating || state.summarizing) { toast('info', 'TA正忙，稍等～'); return; }
    const chatId = c.getCurrentChatId ? c.getCurrentChatId() : c.chatId; if (!chatId) { toast('warning', '先打开一个聊天'); return; }
    const ta = charName(); state.generating = true; toast('info', `等${ta}发条朋友圈…`);
    const quiet = `请以${ta}的身份、符合当前剧情和${ta}的性格发一条朋友圈。可以配图，用[图片描述]表示（例如[窗外的雪]、[刚做好的晚饭]），也可以不配图。20到60字，口语、有生活感，别太正式。只输出朋友圈正文，不要引号、不要旁白、不要前后缀。`;
    try {
        const raw = await quietGen({ quietPrompt: quiet });
        const text = stripPreset(raw).replace(/^["“』」]+|["”『「]+$/g, '').trim();
        if (!text) { toast('warning', '没拿到内容，检查下API？'); return; }
        if (looksHijacked(text) || text.length > 300) {
            console.warn(`[${MODULE_NAME}] 朋友圈返回不像一条朋友圈，已丢弃：`, text.slice(0, 300));
            toast('warning', '模型回了一大篇（多半被预设接管了），这条没发出去'); return;
        }
        pushMoment('char', text);
    } catch (e) { console.error(`[${MODULE_NAME}]`, e); toast('error', '发朋友圈失败，看看API'); }
    finally { state.generating = false; }
}

async function charReactMoment(id) {
    const c = ctx(); if (state.generating || state.summarizing) { toast('info', 'TA正忙，稍等～'); return; }
    const m = moments().find(x => String(x.id) === String(id)); if (!m) return;
    const ta = charName(); const me = (c.name1 || '我').trim();
    const { caption, imgs } = splitMoment(m.text);
    state.generating = true; toast('info', `等${ta}看一眼…`);
    const quiet = `以下是${me}发的一条朋友圈：\n正文：${caption || '（无文字）'}${imgs.length ? `\n配图：${imgs.join('、')}` : ''}\n\n请以${ta}的身份、按当前剧情和性格决定要不要点赞、要不要评论：\n- 要点赞就输出一行：[赞]\n- 要评论就输出一行：[评论：内容]\n- 可以只点赞、只评论、都做，或都不做（都不做就输出：[无]）\n只输出这些标记，不要别的。`;
    try {
        const raw = await quietGen({ quietPrompt: quiet }); const text = stripPreset(raw);
        let did = false;
        if (/\[赞\]/.test(text) && !m.likes.includes(ta)) { m.likes.push(ta); did = true; }
        const cc = text.match(/\[评论[：:]\s*([\s\S]*?)\]/);
        if (cc && cc[1].trim()) { m.comments.push({ who: 'char', name: ta, text: cc[1].trim(), ts: Date.now() }); did = true; }
        persist(); loadMoments();
        toast(did ? 'success' : 'info', did ? `${ta}回应了～` : `${ta}看过了，没吭声`);
    } catch (e) { console.error(`[${MODULE_NAME}]`, e); toast('error', '让TA看失败，看看API'); }
    finally { state.generating = false; }
}


/* ---------- 功能区图标（贴图，所有卡通用，可在设置里换） ---------- */
function actionIconUrl(key) { const s = getSettings(); const o = s.actionIcons || {}; return (o[key] || ACTION_ICONS[key] || '').trim(); }
function ico(key) { const u = actionIconUrl(key); return u ? `<img src="${esc(u)}" alt="">` : (key === 'link' ? LINK_SVG : ''); }
function refreshActionIcons() { document.querySelectorAll('#tp-panel [data-ico]').forEach(el => { el.innerHTML = ico(el.dataset.ico); }); }

/* ---------- 聊天列表 ---------- */
// 列表里那条灰色预览：把组件短代码压成 [语音] 这种
const PREVIEW_MAP = { '语音': '[语音]', '定位': '[位置]', '天气': '[天气]', '链接': '[链接]', '图片': '[图片]', '外卖': '[外卖]', '代付': '[代付]', '转账': '[转账]' };
function previewText(m) {
    let t = String((m && m.text) || '').trim(); if (!t) return '';
    const nar = t.match(/^\[?旁白[：:]\s*([\s\S]*?)\]?$/); if (nar) return nar[1].slice(0, 22);
    if (/^\[?撤回[：:]/.test(t)) return '撤回了一条消息';
    if (/^\[?代付[：:].*[|｜]\s*已(支付|付款|代付|买单)\s*\]?$/.test(t)) return '[代付已支付]';
    const comp = t.match(/^\[?(语音|定位|天气|链接|图片|外卖|代付|转账)[：:]/);
    if (comp) return PREVIEW_MAP[comp[1]];
    if (stickerInfo(t, m.role === 'user').url) return '[表情]';
    return t.replace(/\s+/g, ' ').slice(0, 22);
}
function lastActive(ct) { const l = chatOf(ct.id); const last = l[l.length - 1]; return last ? last.ts : (ct.createdAt || 0); }
function renderChatList() {
    const box = document.getElementById('tp-clist'); if (!box) return;
    // 主角色永远置顶，其余按最后消息时间排
    const clock = phoneClock();
    const arr = contacts().slice().sort((a, b) => {
        if (a.id === CHAR_ID) return -1;
        if (b.id === CHAR_ID) return 1;
        return lastActive(b) - lastActive(a);
    });
    box.innerHTML = arr.map(ct => {
        const l = chatOf(ct.id); const last = l[l.length - 1];
        let prev = last ? previewText(last) : (isCharContact(ct) ? '还没聊过，点进去说句话～' : (isGroup(ct) ? '群刚建好，说句话热热场～' : '新朋友，打个招呼吧～'));
        if (last && isGroup(ct)) { const sp = last.role === 'user' ? '我' : (last.who ? ctName(contactById(last.who)) : ''); if (sp) prev = sp + '：' + prev; }
        const unread = ct.unread > 0 ? `<span class="tp-cbadge">${ct.unread > 99 ? '99+' : ct.unread}</span>` : '';
        const del = isCharContact(ct) ? '' : `<span class="tp-cdel" data-delct="${esc(ct.id)}" title="删掉这个联系人">✕</span>`;
        return `<div class="tp-citem" data-open="${esc(ct.id)}">
            ${ctAvatarHTML(ct, 'tp-cav')}
            <div class="tp-cmain"><div class="tp-cname">${esc(ctName(ct))}${isGroup(ct) ? `<span class="tp-gtag">${groupMembers(ct).length}</span>` : ''}</div><div class="tp-cprev">${esc(prev)}</div></div>
            <div class="tp-cright"><span class="tp-ctime">${esc(last ? stampShort(clock.at(last), clock.now) : '')}</span>${unread}${del}</div>
          </div>`;
    }).join('');
}

/* ---------- 视图切换（列表 / 聊天室 / 专属设置） ---------- */
function setView(v) {
    state.view = v;
    document.querySelectorAll('#tp-panel .tp-sub').forEach(el => el.classList.toggle('active', el.dataset.sub === v));
    closeAllMenus();
    if (v === 'list') renderChatList();
    if (v === 'room') {
        const ct = contactById(state.activeId);
        if (ct && ct.unread && roomVisible(ct.id)) {
            ct.unread = 0;
            recountBadge();
            persist();
        }
        loadHistory();
    }
    if (v === 'cset') loadCSetForm();
    renderHeader(); applyWallpaper();
}
function openRoom(id) {
    state.activeId = id;
    state.tab = 'chat'; setView('room');
}
function recountBadge() { state.badge = contacts().reduce((n, c) => n + (c.unread || 0), 0); updateBadge(); }

function renderHeader() {
    const hl = document.getElementById('tp-hl'), hr = document.getElementById('tp-hr'); if (!hl || !hr) return;
    const nameEl = document.querySelector('#tp-panel .contact-name');
    const stEl = document.querySelector('#tp-panel .contact-status');
    let title = '聊天', sub = '', l = '✕', la = 'close', lt = '收起', r = '＋', ra = 'new-npc', rt = '加个联系人';
    if (state.tab === 'chat' && state.view === 'room') {
        const ct = activeContact();
        title = ctName(ct); sub = ctStatusLine(ct);
        l = '‹'; la = 'back-list'; lt = '返回列表'; r = '⋯'; ra = 'cset'; rt = 'TA 的专属设置';
    } else if (state.tab === 'chat' && state.view === 'cset') {
        title = ctName(activeContact()); sub = '专属设置';
        l = '‹'; la = 'back-room'; lt = '返回聊天'; r = ''; ra = ''; rt = '';
    } else if (state.tab === 'moments') {
        title = '朋友圈'; r = ''; ra = ''; rt = '';
    } else if (state.tab === 'settings') {
        const active = document.querySelector('#tp-panel .tp-pref-link[aria-current="page"]');
        title = active ? active.querySelector('strong').firstChild.textContent : '设置';
        if (active) {
            l = '‹'; la = 'settings-home'; lt = '返回设置';
            sub = active.closest('.tp-pref-list').previousElementSibling.textContent.trim();
        }
        r = ''; ra = ''; rt = '';
    }
    hl.textContent = l; hl.title = lt; hl.dataset.act = la;
    hr.textContent = r; hr.title = rt; hr.dataset.act = ra; hr.style.visibility = r ? '' : 'hidden';
    if (nameEl) nameEl.textContent = title;
    if (stEl) { stEl.textContent = sub; stEl.style.display = sub ? '' : 'none'; }
}
function applyWallpaper() {
    const wl = document.querySelector('#tp-panel .wallpaper-layer'); if (!wl) return;
    const inRoom = state.tab === 'chat' && (state.view === 'room' || state.view === 'cset');
    const url = inRoom ? ctWallpaper(activeContact()) : sv('wallpaper');
    const a = (inRoom ? ctWallDim(activeContact()) : cardWallDim()) / 100;
    // 蒙层直接叠在同一层背景上，不多加节点
    wl.style.backgroundImage = a > 0
        ? `linear-gradient(rgba(255,255,255,${a}), rgba(255,255,255,${a})), url('${url}')`
        : `url('${url}')`;
}

/* ---------- 新建联系人 ---------- */
function openNpcSheet() {
    closeSheets();
    const el = document.getElementById('tp-npc-sheet'); if (!el) return;
    ['name', 'avatar', 'status', 'persona'].forEach(k => { const i = document.getElementById('tp-npc-' + k); if (i) i.value = ''; });
    el.classList.add('open');
    setTimeout(() => { const i = document.getElementById('tp-npc-name'); if (i) i.focus(); }, 60);
}
function closeNpcSheet() { const el = document.getElementById('tp-npc-sheet'); if (el) el.classList.remove('open'); }
function createNpcFromForm() {
    const v = id => (document.getElementById(id) ? document.getElementById(id).value : '').trim();
    const name = v('tp-npc-name');
    if (!name) { toast('warning', '先给TA起个名字～'); return; }
    const ct = addContact({ name, avatar: v('tp-npc-avatar'), persona: v('tp-npc-persona'), statusText: v('tp-npc-status') });
    closeNpcSheet(); renderChatList(); toast('success', `「${name}」加进通讯录了`);
    openRoom(ct.id);
}
async function aiGenerateNpc() {
    const c = ctx();
    if (state.generating || state.summarizing) { toast('info', '正忙，稍等一下～'); return; }
    const chatId = c.getCurrentChatId ? c.getCurrentChatId() : c.chatId;
    if (!chatId) { toast('warning', '先打开一个聊天'); return; }
    const me = (c.name1 || '我').trim(), main = charName();
    const exist = contacts().map(x => ctName(x)).join('、');
    state.generating = true; toast('info', '让 AI 想一个…');
    const quiet = `${UTIL_GUARD}请为${me}的手机通讯录设计一个新的联系人（一个配角NPC，不是${main}本人），要贴合当前剧情和世界观。已有的人：${exist}，不要重名。\n\n输出格式（严格遵守，整个回复只有这五行）：\n<NPC>\n名字：（2-4个字）\n状态：（很短的一句在线状态，10字以内）\n人设：（TA是谁、和${me}是什么关系、说话风格，80字以内，写成一段）\n</NPC>`;
    try {
        const got = readUtilReply(await utilGenerate(quiet, 1200), 'NPC');
        if (got.bad) { toast('warning', `生成失败：${got.bad}。去设置里给「工具调用」选一个干净的连接配置。`); return; }
        const raw = got.text;
        const g = re => { const m = raw.match(re); return m ? m[1].trim().replace(/^[「『"“]+|[」』"”]+$/g, '') : ''; };
        const name = g(/名字[：:]\s*(.+)/), st = g(/状态[：:]\s*(.+)/), pe = g(/人设[：:]\s*([\s\S]+)/);
        if (!name || looksHijacked(raw)) {
            console.warn(`[${MODULE_NAME}] AI 生成NPC失败，原始返回：`, String(raw).slice(0, 500));
            toast('warning', name ? '返回的内容被预设接管了，换个连接配置试试' : '没解析出内容，再点一次试试？');
            return;
        }
        const set = (id, val) => { const i = document.getElementById(id); if (i && val) i.value = val; };
        set('tp-npc-name', name); set('tp-npc-status', st); set('tp-npc-persona', pe.split(/\n\s*\n/)[0].trim());
        toast('success', '生成好了，改一改就能创建');
    } catch (e) { console.error(`[${MODULE_NAME}]`, e); toast('error', '生成失败，看看酒馆API'); }
    finally { state.generating = false; }
}

/* ---------- 建群 ---------- */
function closeSheets() { ['tp-add-sheet', 'tp-npc-sheet', 'tp-grp-sheet'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('open'); }); }
function openAddSheet() { closeSheets(); const el = document.getElementById('tp-add-sheet'); if (el) el.classList.add('open'); }
function renderMemberPicker(boxId, selected) {
    const box = document.getElementById(boxId); if (!box) return;
    const sel = new Set(selected || []);
    const list = contacts().filter(c => !isGroup(c));
    box.innerHTML = list.length
        ? list.map(c => `<label class="tp-pick-row"><input type="checkbox" value="${esc(c.id)}" ${sel.has(c.id) ? 'checked' : ''}>${ctAvatarHTML(c, 'tp-pick-av')}<span class="tp-pick-name">${esc(ctName(c))}</span></label>`).join('')
        : '<div class="tp-sticker-empty">还没有别的联系人，先加两个人再拉群～</div>';
}
function pickedMembers(boxId) { return Array.prototype.slice.call(document.querySelectorAll('#' + boxId + ' input:checked')).map(i => i.value); }
function openGrpSheet() {
    closeSheets();
    const el = document.getElementById('tp-grp-sheet'); if (!el) return;
    const n = document.getElementById('tp-grp-name'); if (n) n.value = '';
    renderMemberPicker('tp-grp-pick', [CHAR_ID]);
    el.classList.add('open');
}
function createGroupFromForm() {
    const members = pickedMembers('tp-grp-pick');
    if (members.length < 2) { toast('warning', '群聊至少要选两个人'); return; }
    const typed = (document.getElementById('tp-grp-name') || {}).value || '';
    const auto = members.slice(0, 3).map(id => ctName(contactById(id))).join('、') + (members.length > 3 ? '等' : '');
    const g = addGroup({ name: typed.trim() || auto, members });
    closeSheets(); renderChatList(); toast('success', `群「${ctName(g)}」建好了`);
    openRoom(g.id);
}

/* ---------- 每个人的专属设置 ---------- */
function loadCSetForm() {
    const ct = activeContact(); const q = sel => document.querySelector('#tp-panel ' + sel);
    const isChar = isCharContact(ct); const grp = isGroup(ct);
    const show = (sel, on) => { const el = q(sel); if (el) el.style.display = on ? '' : 'none'; };
    show('#tp-cs-members-group', grp); show('#tp-cs-status-group', !grp);
    if (grp) renderMemberPicker('tp-cs-members', ct.members || []);
    if (q('#tp-cs-name')) { q('#tp-cs-name').value = ct.name || ''; q('#tp-cs-name').placeholder = isChar ? `留空＝跟着角色卡（${charName()}）` : (grp ? '群名字' : '名字'); }
    if (q('#tp-cs-avatar')) { q('#tp-cs-avatar').value = ct.avatar || ''; q('#tp-cs-avatar').placeholder = isChar ? '留空＝用这张卡的 TA 头像' : (grp ? '留空＝用成员头像拼一个' : '留空＝用默认头像'); }
    if (q('#tp-cs-user')) q('#tp-cs-user').value = ct.userAvatar || '';
    if (q('#tp-cs-wall')) q('#tp-cs-wall').value = ct.wallpaper || '';
    if (q('#tp-cs-dim')) { const d = normDim(ct.wallDim); q('#tp-cs-dim').value = d == null ? '' : d; q('#tp-cs-dim').placeholder = `留空＝跟这张卡（现在 ${cardWallDim()}）`; }
    if (q('#tp-cs-status')) q('#tp-cs-status').value = ct.statusText || '';
    const ls = q('#tp-cs-livestatus');
    if (ls) {
        ls.textContent = (!grp && ct.liveStatus)
            ? `TA 现在自己挂着「${ct.liveStatus}」。保存这里会换回你填的。`
            : '';
        ls.style.display = (!grp && ct.liveStatus) ? '' : 'none';
    }
    if (q('#tp-cs-narr')) q('#tp-cs-narr').value = ct.narration == null ? 'inherit' : (ct.narration ? 'on' : 'off');
    if (q('#tp-cs-persona')) q('#tp-cs-persona').value = ct.persona || '';
    show('#tp-cs-persona-group', !isChar && !grp);
    const db = q('#tp-cs-del'); if (db) { db.style.display = isChar ? 'none' : ''; db.textContent = grp ? '解散这个群' : '删掉这个联系人'; }
    const hint = q('#tp-cs-hint'); if (hint) hint.textContent = isChar
        ? '主角色的名字和人设跟着角色卡走。这里留空的项，会用「设置 → 这张卡的设置」里的值。'
        : (grp ? '勾选谁在群里。留空的项会用「设置」里的值。' : '这里留空的项，会用「设置」里的值。人设会在TA回复时喂给AI。');
}
function saveCSet() {
    const ct = activeContact(); const q = sel => document.querySelector('#tp-panel ' + sel);
    const val = sel => (q(sel) ? q(sel).value.trim() : '');
    ct.name = val('#tp-cs-name');
    ct.avatar = val('#tp-cs-avatar');
    ct.userAvatar = val('#tp-cs-user');
    ct.wallpaper = val('#tp-cs-wall');
    ct.wallDim = normDim(val('#tp-cs-dim'));
    ct.statusText = val('#tp-cs-status');
    ct.liveStatus = '';        // 你手动设了就以你的为准，把 TA 自己改的清掉
    ct.persona = q('#tp-cs-persona') ? q('#tp-cs-persona').value.trim() : '';
    const nv = val('#tp-cs-narr'); ct.narration = nv === 'inherit' ? null : (nv === 'on');
    if (isGroup(ct)) {
        const picked = pickedMembers('tp-cs-members');
        if (!picked.length) { toast('warning', '群里至少要留一个人'); return; }
        ct.members = picked;
    }
    persist(); renderChatList(); renderHeader(); applyWallpaper(); loadHistory(); applyFabAvatar();
    toast('success', `${ctName(ct)} 的设置保存好了`);
}
function delActiveContact() {
    const ct = activeContact(); if (isCharContact(ct)) return;
    const msg = isGroup(ct) ? `解散「${ctName(ct)}」，群里的聊天记录也一起删掉？` : `把「${ctName(ct)}」和你们的聊天记录一起删掉？`;
    if (!window.confirm(msg)) return;
    delContact(ct.id); state.activeId = CHAR_ID; recountBadge(); setView('list');
    toast('success', '已删除');
}

/* ---------- 面板 / 导航 ---------- */
function updateBadge() { const b = document.querySelector('#tp-fab .tp-badge'); if (!b) return; if (state.badge > 0) { b.textContent = state.badge > 99 ? '99+' : state.badge; b.classList.add('show'); } else b.classList.remove('show'); }
function positionPanel() {
    const p = document.getElementById('tp-panel'), fab = document.getElementById('tp-fab'); if (!p || !fab) return;
    const vv = window.visualViewport;
    const de = document.documentElement;
    let vw = Math.round((vv && vv.width) || window.innerWidth || de.clientWidth || 360);
    let vh = Math.round((vv && vv.height) || window.innerHeight || de.clientHeight || 640);
    if (!(vw > 0)) vw = 360;
    if (!(vh > 0)) vh = 640;
    const set = (k, v) => p.style.setProperty(k, v, 'important'); // 防止酒馆主题 CSS 覆盖
    if (vw <= 560 || vh <= 640) {
        // 手机端必须给出「明确的像素高度」。
        // 之前用 top+bottom+height:auto，手机浏览器内核会把里层 height:100% 算成 0，
        // 手机壳就只剩顶部一条粉边。
        const m = 8;
        set('position', 'fixed');
        set('left', m + 'px'); set('top', m + 'px');
        set('right', 'auto'); set('bottom', 'auto');
        set('width', Math.max(200, vw - m * 2) + 'px');
        set('height', Math.max(200, vh - m * 2) + 'px');
        healPanel();
        return;
    }
    const pw = 330, ph = Math.min(580, vh - 40);
    const fr = fab.getBoundingClientRect();
    let left = fr.left - pw - 12; if (left < 8) left = fr.right + 12; if (left + pw > vw - 8) left = vw - pw - 8; left = clamp(left, 8, Math.max(8, vw - pw - 8));
    let top = clamp(fr.top + fr.height / 2 - ph / 2, 8, Math.max(8, vh - ph - 8));
    set('position', 'fixed');
    set('left', left + 'px'); set('top', top + 'px'); set('right', 'auto'); set('bottom', 'auto');
    set('width', pw + 'px'); set('height', ph + 'px');
    healPanel();
}
// 双保险：若某些手机内核仍把手机壳算成一条（height:100% 解析为 0），
// 就直接把壳子和内容层的像素高度写死。
function healPanel() {
    const p = document.getElementById('tp-panel'); if (!p) return;
    if (!p.offsetHeight) return; // 面板还没显示，没必要量
    const shell = p.querySelector('.cute-phone-container'); if (!shell) return;
    const cl = p.querySelector('.content-layer');
    const clear = () => {
        ['width', 'height'].forEach(k => { shell.style.removeProperty(k); if (cl) cl.style.removeProperty(k); });
    };
    const ph = parseInt(p.style.height, 10), pw = parseInt(p.style.width, 10);
    if (!(ph > 0) || !(pw > 0)) { clear(); return; }
    // 用 offsetHeight（不受入场动画的 transform 影响）判断是否真的塌了
    clear();
    if (shell.offsetHeight >= ph - 4 && shell.offsetWidth >= pw - 4) return;
    shell.style.setProperty('width', pw + 'px', 'important');
    shell.style.setProperty('height', ph + 'px', 'important');
    if (cl) { cl.style.setProperty('width', (pw - 20) + 'px', 'important'); cl.style.setProperty('height', (ph - 20) + 'px', 'important'); }
    console.warn(`[${MODULE_NAME}] 面板高度异常，已强制修正为 ${pw}x${ph}`);
}
function openPanel() {
    const p = document.getElementById('tp-panel'); positionPanel(); p.classList.add('open');
    requestAnimationFrame(positionPanel); setTimeout(positionPanel, 300);
    state.panelOpen = true; applySettings(); switchTab(state.tab || 'chat'); recountBadge();
}
function closePanel() { const p = document.getElementById('tp-panel'); if (p) p.classList.remove('open'); state.panelOpen = false; closeAllMenus(); }
function togglePanel() { state.panelOpen ? closePanel() : openPanel(); }
function showPreference(key = '') {
    const root = document.querySelector('#tp-panel .tp-pref-root');
    root.querySelector('.tp-pref-home').hidden = !!key;
    root.querySelectorAll('.tp-pref-link').forEach(link => {
        if (link.dataset.pref === key) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    });
    root.querySelectorAll('.tp-pref-pane').forEach(pane => {
        pane.hidden = pane.dataset.prefPane !== key;
        if (!pane.hidden) pane.scrollTop = 0;
    });
    root.querySelector('.tp-pref-footer').hidden = !root.dataset.dirty && (!key || key === 'preset');
    renderHeader();
}

function switchTab(tab) {
    if (tab === 'settings' && state.tab === tab) { showPreference(); return; }
    // 已经在聊天页又点了一次「聊天」→ 退回列表（和微信一个手感）
    if (tab === 'chat' && state.tab === 'chat' && state.view !== 'list') { setView('list'); return; }
    state.tab = tab;
    document.querySelectorAll('#tp-panel .tp-page').forEach(el => el.classList.toggle('active', el.dataset.tab === tab));
    document.querySelectorAll('#tp-panel .tp-nav-item').forEach(el => el.classList.toggle('active', el.dataset.tab === tab));
    closeAllMenus();
    if (tab === 'chat') { setView(state.view === 'cset' ? 'room' : (state.view || 'list')); return; }
    if (tab === 'moments') loadMoments();
    if (tab === 'settings') {
        if (!document.querySelector('#tp-panel .tp-pref-root[data-dirty]')) applySettings();
        showPreference();
    }
    renderHeader(); applyWallpaper();
}
function closeAllMenus() {
    document.querySelectorAll('#tp-panel .menu-pop.open').forEach(el => el.classList.remove('open'));
    const d = document.querySelector('#tp-panel .tp-emoji-drawer'); if (d) d.classList.remove('open');
}

/* ---------- 设置 ---------- */
function ruleEditor(rule, open = false) {
    const item = document.createElement('details');
    item.className = 'tp-rule';
    item.open = open;
    item.innerHTML = `<summary><span></span><small></small></summary>
        <label class="tp-set-row">启用本条<input type="checkbox" class="tp-rule-on"></label>
        <input class="tp-set-input tp-rule-title" aria-label="条目名称" placeholder="条目名称">
        <select class="tp-set-input tp-rule-scope" aria-label="生效场景">
            <option value="all">通用</option><option value="online">仅线上（旁白关）</option><option value="scene">仅线下（旁白开）</option>
        </select>
        <textarea class="tp-set-input tp-rule-text" aria-label="提示词内容" placeholder="写下想让角色遵循的规则…"></textarea>
        <button type="button" class="tp-rule-remove">删除条目</button>`;
    const on = item.querySelector('.tp-rule-on'), title = item.querySelector('.tp-rule-title'), scope = item.querySelector('select');
    on.checked = rule.enabled;
    title.value = rule.title;
    scope.value = rule.scope;
    item.querySelector('textarea').value = rule.text;
    const update = () => {
        item.querySelector('summary span').textContent = title.value.trim() || '未命名条目';
        item.querySelector('summary small').textContent = on.checked ? ({all:'通用',online:'线上',scene:'线下'})[scope.value] : '已关闭';
    };
    item.addEventListener('input', update);
    update();
    return item;
}
function loadReplyOptions(prefs, s) {
    const mode = prefs.querySelector('#tp-reply-mode');
    mode.value = s.phoneMode === 'full' ? 'full' : 'lite';
    prefs.querySelector('#tp-lite-options').hidden = mode.value === 'full';
    prefs.querySelector('#tp-full-info').hidden = mode.value !== 'full';
    prefs.querySelector('#tp-rule-list').replaceChildren(...phoneRules(s).map(r => ruleEditor(r)));
}
function saveReplyOptions(prefs, s) {
    s.phoneMode = prefs.querySelector('#tp-reply-mode').value;
    s.phoneRules = Array.from(prefs.querySelectorAll('.tp-rule'), el => ({
        enabled: el.querySelector('.tp-rule-on').checked,
        title: el.querySelector('.tp-rule-title').value.trim(),
        scope: el.querySelector('select').value,
        text: el.querySelector('textarea').value.trim(),
    }));
}
function bindReplyOptions(prefs) {
    const mode = prefs.querySelector('#tp-reply-mode'), list = prefs.querySelector('#tp-rule-list');
    mode.addEventListener('change', () => {
        prefs.querySelector('#tp-lite-options').hidden = mode.value === 'full';
        prefs.querySelector('#tp-full-info').hidden = mode.value !== 'full';
    });
    const changed = () => mode.dispatchEvent(new Event('input', { bubbles: true }));
    prefs.querySelector('#tp-rule-add').addEventListener('click', () => {
        const item = ruleEditor({ enabled:true, title:'', scope:'all', text:'' }, true);
        list.append(item);
        item.querySelector('.tp-rule-title').focus();
        changed();
    });
    list.addEventListener('click', e => {
        const remove = e.target.closest('.tp-rule-remove');
        if (!remove) return;
        const item = remove.closest('.tp-rule');
        if (item.querySelector('textarea').value.trim() && !window.confirm('删除这条提示词？点保存后生效。')) return;
        item.remove();
        changed();
    });
}

function applySettings() {
    const s = getSettings();
    const phone = document.querySelector('#tp-panel .cute-phone-container'); if (phone) phone.style.fontFamily = fontFamily(s.font);
    applyFabAvatar();
    applyWallpaper(); renderHeader(); refreshActionIcons(); renderChatList();
    const q = sel => document.querySelector('#tp-panel ' + sel);
    for (const k of Object.keys(ACTION_ICONS)) { const el = q('#tp-ico-' + k); if (el) el.value = (s.actionIcons && s.actionIcons[k]) || ''; }
    const cardName = (() => { try { return charName(); } catch (e) { return '这张卡'; } })();
    if (q('#tp-set-cardname')) q('#tp-set-cardname').textContent = cardName;
    if (q('#tp-set-char')) q('#tp-set-char').value = sv('charAvatar');
    if (q('#tp-set-user')) q('#tp-set-user').value = s.userAvatar;
    if (q('#tp-set-wall')) q('#tp-set-wall').value = sv('wallpaper');
    { const d = cardWallDim(); if (q('#tp-set-dim')) q('#tp-set-dim').value = d; if (q('#tp-set-dim-v')) q('#tp-set-dim-v').textContent = d + '%'; }
    if (q('#tp-set-cover')) q('#tp-set-cover').value = sv('momentsCover');
    if (q('#tp-set-status')) q('#tp-set-status').value = sv('statusText');
    if (q('#tp-set-font')) q('#tp-set-font').value = s.font;
    const sw = q('#tp-set-narr'); if (sw) sw.classList.toggle('on', !!sv('narration'));
    const msw = q('#tp-set-mem'); if (msw) msw.classList.toggle('on', !!s.memEnabled);
    const psw = q('#tp-set-pickup'); if (psw) psw.classList.toggle('on', !!s.pickup);
    const ssw = q('#tp-set-strip'); if (ssw) ssw.classList.toggle('on', !!s.pickupStrip);
    const lsw = q('#tp-set-live'); if (lsw) lsw.classList.toggle('on', !!s.liveInject);
    const tsw = q('#tp-set-storytime'); if (tsw) tsw.classList.toggle('on', !!s.storyTime);
    const csw = q('#tp-set-cross'); if (csw) csw.classList.toggle('on', !!s.crossMemory);
    const ksw = q('#tp-set-tellstickers');
    if (ksw) ksw.value = s.tellStickers === true ? 'all' : (s.tellStickers === false ? 'off' : (s.tellStickers || 'all'));
    if (q('#tp-set-crosscount')) q('#tp-set-crosscount').value = s.crossCount || 6;
    if (q('#tp-set-livecount')) q('#tp-set-livecount').value = s.liveCount || 8;
    if (q('#tp-set-memtarget')) q('#tp-set-memtarget').value = s.memTarget || 'chat';
    if (q('#tp-set-memevery')) q('#tp-set-memevery').value = s.memEvery || 6;
    const up = q('#tp-set-utilprofile');
    if (up) {
        const profs = connProfiles();
        up.innerHTML = '<option value="">跟随当前预设（可能被预设接管）</option>' +
            profs.map(p => `<option value="${esc(p.id)}">${esc(p.name || p.id)}</option>`).join('');
        up.value = s.utilProfile || '';
        const uh = q('#tp-util-hint');
        if (uh) uh.textContent = !hasCleanChannel()
            ? '这个酒馆版本没提供干净通道，只能跟随预设。'
            : (profs.length
                ? '总结记忆、生成NPC 会走这个接口，绕开你的预设和聊天历史。聊天回复另见「回复与提示词」。'
                : '没找到连接配置。在酒馆的 API 连接页建一个 Connection Profile，这里就能选了。');
    }
    const prefs = q('.tp-pref-root');
    if (prefs) {
        loadReplyOptions(prefs, s);
        delete prefs.dataset.dirty;
        q('#tp-save').textContent = '保存设置';
    }
    updateMemStatus(); updateCardStatus();
    renderStickerManager();
}
function saveFromForm() {
    const s = getSettings(); const q = sel => document.querySelector('#tp-panel ' + sel);
    const pc = charSet();   // 这几项写进「这张卡」的那份
    saveReplyOptions(q('.tp-pref-root'), s);
    pc.charAvatar = q('#tp-set-char').value.trim() || DEFAULT_CHAR_AVATAR;
    s.userAvatar = q('#tp-set-user').value.trim() || DEFAULT_USER_AVATAR;
    pc.wallpaper = q('#tp-set-wall').value.trim() || DEFAULT_WALLPAPER;
    const nextStatus = q('#tp-set-status').value.trim() || '在线';
    if (nextStatus !== sv('statusText')) {
        const main = contactById(CHAR_ID);
        if (main && !main.statusText) main.liveStatus = '';
    }
    pc.statusText = nextStatus;
    s.font = q('#tp-set-font').value;
    if (q('#tp-set-cover')) pc.momentsCover = q('#tp-set-cover').value.trim() || sv('momentsCover');
    s.memTarget = q('#tp-set-memtarget') ? q('#tp-set-memtarget').value : s.memTarget;
    if (q('#tp-set-memevery')) s.memEvery = clamp(parseInt(q('#tp-set-memevery').value, 10) || 6, 2, 50);
    if (q('#tp-set-utilprofile')) s.utilProfile = q('#tp-set-utilprofile').value;
    if (q('#tp-set-livecount')) s.liveCount = clamp(parseInt(q('#tp-set-livecount').value, 10) || 8, 1, 30);
    if (q('#tp-set-crosscount')) s.crossCount = clamp(parseInt(q('#tp-set-crosscount').value, 10) || 6, 1, 20);
    if (q('#tp-set-tellstickers')) s.tellStickers = q('#tp-set-tellstickers').value;
    if (!s.actionIcons || typeof s.actionIcons !== 'object') s.actionIcons = {};
    for (const k of Object.keys(ACTION_ICONS)) { const el = q('#tp-ico-' + k); if (el) { const v = el.value.trim(); if (v) s.actionIcons[k] = v; else delete s.actionIcons[k]; } }
    saveSettings(); applySettings(); loadHistory();
    toast('success', '设置已保存～');
}

/* ---------- 拖拽 FAB ---------- */
function applyFabPos() {
    const s = getSettings(); const fab = document.getElementById('tp-fab'); if (!fab) return;
    if (s.fabX != null && s.fabY != null) {
        const x = clamp(s.fabX, 4, window.innerWidth - fab.offsetWidth - 4);
        const y = clamp(s.fabY, 4, window.innerHeight - fab.offsetHeight - 4);
        fab.style.left = x + 'px'; fab.style.top = y + 'px'; fab.style.right = 'auto'; fab.style.bottom = 'auto';
    }
}
function initDrag(fab) {
    let active = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0;
    fab.addEventListener('pointerdown', e => { active = true; moved = false; const r = fab.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; try { fab.setPointerCapture(e.pointerId); } catch (_) {} });
    fab.addEventListener('pointermove', e => {
        if (!active) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
        const w = fab.offsetWidth, h = fab.offsetHeight;
        fab.style.left = clamp(ox + dx, 4, window.innerWidth - w - 4) + 'px';
        fab.style.top = clamp(oy + dy, 4, window.innerHeight - h - 4) + 'px';
        fab.style.right = 'auto'; fab.style.bottom = 'auto';
    });
    fab.addEventListener('pointerup', e => {
        if (!active) return; active = false; try { fab.releasePointerCapture(e.pointerId); } catch (_) {}
        if (!moved) { togglePanel(); }
        else { const s = getSettings(); s.fabX = parseInt(fab.style.left, 10); s.fabY = parseInt(fab.style.top, 10); saveSettings(); if (state.panelOpen) positionPanel(); }
    });
}

/* ---------- 全局开关（酒馆扩展面板） ---------- */
function applyGlobalEnabled() { const s = getSettings(); const fab = document.getElementById('tp-fab'); if (fab) fab.style.display = s.globalEnabled ? '' : 'none'; if (!s.globalEnabled) closePanel(); }
function injectGlobalToggle() {
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!host || document.getElementById('tp-global-enable')) return;
    const s = getSettings();
    host.insertAdjacentHTML('beforeend', `<div id="tp-ext-block" class="tp-root"><label><input type="checkbox" id="tp-global-enable" ${s.globalEnabled ? 'checked' : ''}> 显示「星星小手机」悬浮球</label></div>`);
    document.getElementById('tp-global-enable').addEventListener('change', function () { getSettings().globalEnabled = this.checked; saveSettings(); applyGlobalEnabled(); });
}

/* ---------- UI 构建 ---------- */
function menuBtn(key, title, items) {
    const list = items.map(it => `<div class="menu-item" data-tpl="${esc(it.tpl)}">${it.label}</div>`).join('<div class="menu-sep"></div>');
    return `<div class="menu-anchor"><div class="action-img-btn menu-toggle" data-ico="${key}" title="${title}">${ico(key)}</div><div class="menu-pop">${list}</div></div>`;
}
function codeBtn(key, tpl, title) { return `<div class="action-img-btn tp-fill" data-ico="${key}" data-tpl="${esc(tpl)}" title="${title}">${ico(key)}</div>`; }

function buildPanelHTML() {
    return `
    <div class="tp-panel tp-root" id="tp-panel">
      <div class="cute-phone-container">
        <div class="wallpaper-layer"></div>
        <div class="content-layer">
          <div class="phone-header"><div class="blur-overlay"></div>
            <div class="header-content">
              <div class="header-btn" id="tp-hl" data-act="close" title="收起">✕</div>
              <div class="header-mid"><div class="contact-name">聊天</div><div class="contact-status"></div></div>
              <div class="header-btn" id="tp-hr" data-act="new-npc" title="加个联系人">＋</div>
            </div>
          </div>
          <div class="tp-pages">

            <div class="tp-page active" data-tab="chat">

              <!-- 会话列表 -->
              <div class="tp-sub active" data-sub="list">
                <div class="tp-clist" id="tp-clist"></div>
                <div class="tp-npc-sheet" id="tp-add-sheet">
                  <div class="tp-npc-card">
                    <div class="tp-npc-title">加点什么</div>
                    <div class="tp-add-opt" id="tp-add-npc"><span class="tp-add-ico">👤</span>加一个联系人</div>
                    <div class="tp-add-opt" id="tp-add-grp"><span class="tp-add-ico">👥</span>发起群聊</div>
                    <div class="tp-npc-btns"><span class="tp-npc-btn" id="tp-add-cancel">取消</span></div>
                  </div>
                </div>
                <div class="tp-npc-sheet" id="tp-grp-sheet">
                  <div class="tp-npc-card">
                    <div class="tp-npc-title">发起群聊</div>
                    <input class="tp-set-input" id="tp-grp-name" placeholder="群名字（留空就用成员名字拼一个）">
                    <div class="tp-pick-box" id="tp-grp-pick"></div>
                    <div class="tp-npc-btns"><span class="tp-npc-btn" id="tp-grp-cancel">取消</span><span class="tp-npc-btn ok" id="tp-grp-ok">创建</span></div>
                  </div>
                </div>
                <div class="tp-npc-sheet" id="tp-npc-sheet">
                  <div class="tp-npc-card">
                    <div class="tp-npc-title">加个联系人</div>
                    <input class="tp-set-input" id="tp-npc-name" placeholder="名字">
                    <input class="tp-set-input" id="tp-npc-status" placeholder="在线状态，如「在忙」（可留空）">
                    <input class="tp-set-input" id="tp-npc-avatar" placeholder="头像链接（可留空）">
                    <textarea class="tp-set-input tp-npc-ta" id="tp-npc-persona" placeholder="TA 是谁、和你什么关系、说话什么风格…（可留空）"></textarea>
                    <div class="tp-npc-btns">
                      <span class="tp-npc-btn" id="tp-npc-cancel">取消</span>
                      <span class="tp-npc-btn ai" id="tp-npc-ai">✨ 让 AI 想一个</span>
                      <span class="tp-npc-btn ok" id="tp-npc-ok">创建</span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- 聊天室 -->
              <div class="tp-sub" data-sub="room">
                <div class="chat-area"></div>
                <div class="tp-emoji-drawer"><div class="hd"><span class="t">表情</span><span class="x" id="tp-emoji-close">✕</span></div><div class="tp-emoji-grid" id="tp-emoji-grid"></div></div>
                <div class="phone-footer"><div class="blur-overlay"></div>
                  <div class="footer-content">
                    <div class="action-bar">
                      ${menuBtn('voice', '语音 / 撤回', [{ label: '🎙️ 语音', tpl: '[语音：8"|这里写语音内容]' }, { label: '👻 撤回', tpl: '[撤回：这里写撤回内容]' }])}
                      ${codeBtn('link', '[链接：标题|描述]', '链接')}
                      ${menuBtn('food', '外卖 / 代付', [{ label: '🍱 为TA点', tpl: '[外卖：点单内容|已买单]' }, { label: '💳 请代付', tpl: '[代付：点单内容|这里写金额 如：¥38.00]' }])}
                      ${menuBtn('transfer', '转账 / 红包', [{ label: '🧧 转账', tpl: '[转账：金额|备注]' }, { label: '💰 收款', tpl: '[转账：金额|备注|收]' }, { label: '↩️ 退回', tpl: '[转账：金额|备注|退]' }])}
                      ${codeBtn('image', '[图片：这里写图片描述]', '图片')}
                      ${codeBtn('location', '[定位：距离xxkm|正在靠近你]', '定位')}
                      ${codeBtn('weather', '[天气：这里写天气情况，如：晴转多云|这里写备注，如：记得带伞]', '天气')}
                      <div class="action-img-btn" id="tp-emoji-btn" data-ico="sticker" title="表情">${ico('sticker')}</div>
                    </div>
                    <div class="input-wrapper"><input class="input-box" id="tp-input" placeholder="打字，回车发一条…"><div class="send-img-btn" id="tp-send" title="让TA回复">➤</div></div>
                  </div>
                </div>
              </div>

              <!-- 单人专属设置 -->
              <div class="tp-sub" data-sub="cset">
                <div class="tp-settings">
                  <div class="tp-hint tp-cs-top" id="tp-cs-hint"></div>
                  <div class="tp-set-group"><label class="tp-set-label">名字</label><input class="tp-set-input" id="tp-cs-name"></div>
                  <div class="tp-set-group"><label class="tp-set-label">TA 的头像链接</label><input class="tp-set-input" id="tp-cs-avatar"></div>
                  <div class="tp-set-group"><label class="tp-set-label">我在这个聊天里的头像</label><input class="tp-set-input" id="tp-cs-user" placeholder="留空＝用通用设置里的"></div>
                  <div class="tp-set-group"><label class="tp-set-label">这个聊天的壁纸</label><input class="tp-set-input" id="tp-cs-wall" placeholder="留空＝用这张卡的壁纸"></div>
                  <div class="tp-set-group"><label class="tp-set-label">壁纸蒙层（0～60，越大壁纸越淡）</label><input class="tp-set-input" id="tp-cs-dim" type="number" min="0" max="60" step="5"></div>
                  <div class="tp-set-group" id="tp-cs-status-group"><label class="tp-set-label">TA 的在线状态</label><input class="tp-set-input" id="tp-cs-status" placeholder="留空＝用这张卡的设置"><div class="tp-hint" id="tp-cs-livestatus"></div></div>
                  <div class="tp-set-group" id="tp-cs-members-group"><label class="tp-set-label">群成员</label><div class="tp-pick-box" id="tp-cs-members"></div></div>
                  <div class="tp-set-group"><label class="tp-set-label">旁白模式</label>
                    <select class="tp-set-input" id="tp-cs-narr">
                      <option value="inherit">跟随这张卡的设置</option>
                      <option value="on">开 · 气泡之外还有心理活动和环境描写</option>
                      <option value="off">关 · 只有纯气泡对话</option>
                    </select>
                  </div>
                  <div class="tp-set-group" id="tp-cs-persona-group"><label class="tp-set-label">TA 的人设（回复时喂给 AI）</label><textarea class="tp-set-input tp-npc-ta" id="tp-cs-persona" placeholder="TA 是谁、和你什么关系、说话风格…"></textarea></div>
                  <button class="tp-save-btn" id="tp-cs-save">保存</button>
                  <button class="tp-mem-btn tp-danger" id="tp-cs-del">删掉这个联系人</button>
                </div>
              </div>

            </div>

            <div class="tp-page" data-tab="moments">
              <div class="tp-moments">
                <div class="tp-mom-cover">
                  <img class="tp-mom-cover-img" id="tp-mom-cover-img">
                  <div class="tp-mom-cover-mask"></div>
                  <div class="tp-mom-tools"><span class="tp-mom-tool" id="tp-mom-charpost" title="让TA发一条">TA</span><span class="tp-mom-tool" id="tp-mom-post" title="发一条">＋</span></div>
                  <div class="tp-mom-me"><span class="tp-mom-me-name">我的朋友圈</span><img class="tp-mom-me-av" id="tp-mom-me-av"></div>
                </div>
                <div class="tp-mom-feed" id="tp-mom-feed"></div>
              </div>
              <div class="tp-mom-composer" id="tp-mom-composer">
                <div class="tp-mom-comp-card">
                  <div class="tp-mom-comp-title">发朋友圈</div>
                  <textarea class="tp-mom-comp-input" id="tp-mom-input" placeholder="这一刻的想法…"></textarea>
                  <div class="tp-mom-comp-hint">配图直接写描述：[窗外的晚霞]，可以写好几个。</div>
                  <div class="tp-mom-comp-btns"><span class="tp-mom-comp-cancel" id="tp-mom-cancel">取消</span><span class="tp-mom-comp-send" id="tp-mom-send">发送</span></div>
                </div>
              </div>
            </div>

            <div class="tp-page" data-tab="settings">
              <div class="tp-pref-root">
                <div class="tp-settings tp-pref-home">
                  <div class="tp-pref-caption">当前角色卡 · <span id="tp-set-cardname"></span></div>
                  <div class="tp-pref-list">
                  <button type="button" class="tp-pref-link" data-pref="card"><strong>角色与壁纸<small>TA 的头像、在线状态、旁白和封面</small></strong></button>
                  <button type="button" class="tp-pref-link" data-pref="preset"><strong>角色卡预设<small>写入或读回手机设定</small></strong></button>
                  </div>
                  <div class="tp-pref-caption">所有卡通用</div>
                  <div class="tp-pref-list">
                  <button type="button" class="tp-pref-link" data-pref="look"><strong>我的外观<small>我的头像、字体和功能图标</small></strong></button>
                  <button type="button" class="tp-pref-link" data-pref="sticker"><strong>表情管理<small>添加贴纸、设置 AI 可用的表情</small></strong></button>
                  <button type="button" class="tp-pref-link" data-pref="reply"><strong>回复与提示词<small>轻量模式、完整模式和自定义条目</small></strong></button>
                  <button type="button" class="tp-pref-link" data-pref="story"><strong>正文与聊天<small>消息接管、剧情时间、群聊与私聊</small></strong></button>
                  <button type="button" class="tp-pref-link" data-pref="memory"><strong>记忆与接口<small>自动总结、世界书和工具接口</small></strong></button>
                  </div>
                  <details class="tp-hint"><summary>使用小贴士</summary>单独设置联系人，请进入聊天后点右上角「⋯」。<br>回车发一条（可连发多条），点 ➤ 让 TA 回复。功能卡点一下会填进输入框，改完再发。鼠标悬在消息上出现 ✕ 可删除单条。悬浮球可拖动。</details>
                </div>
                <section class="tp-settings tp-pref-pane" data-pref-pane="card" hidden>
                <div class="tp-set-group"><label class="tp-set-label">TA 的头像链接</label><input class="tp-set-input" id="tp-set-char"></div>
                <div class="tp-set-group"><label class="tp-set-label">TA 的在线状态</label><input class="tp-set-input" id="tp-set-status" placeholder="在线 / 想你中 / 学习中…"></div>
                <div class="tp-set-group"><div class="tp-set-row"><label class="tp-set-label" style="margin:0;">默认旁白模式</label><div class="tp-switch" id="tp-set-narr"></div></div></div>
                  <div class="tp-pref-title">聊天背景</div>
                <div class="tp-set-group"><label class="tp-set-label">聊天壁纸链接</label><input class="tp-set-input" id="tp-set-wall"></div>
                <div class="tp-set-group"><div class="tp-set-row"><label class="tp-set-label" style="margin:0;">壁纸蒙层</label><span class="tp-set-label" style="margin:0;" id="tp-set-dim-v">0%</span></div><input type="range" class="tp-range" id="tp-set-dim" min="0" max="60" step="5">
                  <div class="tp-hint">换了张太花、太暗的壁纸，字看不清就往右拉，给壁纸盖一层白。拖的时候就能看到效果，不用点保存。</div></div>
                <div class="tp-set-group"><label class="tp-set-label">朋友圈封面链接</label><input class="tp-set-input" id="tp-set-cover"></div>
                </section>
                <section class="tp-settings tp-pref-pane" data-pref-pane="preset" hidden>
                <div class="tp-set-group">
                  <div class="tp-mem-status" id="tp-card-status"></div>
                  <button class="tp-mem-btn" id="tp-card-save">把手机设定写进这张卡</button>
                  <button class="tp-mem-btn" id="tp-card-load" style="margin-top:6px;">从卡里读回预设</button>
                </div>
                <div class="tp-hint">写进去的是联系人、群聊、头像、壁纸、人设这些「设定」，<b>不含聊天记录</b>，也不含你自己的头像。别人导入这张卡、开一个新聊天时会自动铺上。</div>
                </section>
                <section class="tp-settings tp-pref-pane" data-pref-pane="look" hidden>
                <div class="tp-set-group"><label class="tp-set-label">我的头像链接</label><input class="tp-set-input" id="tp-set-user"></div>
                <div class="tp-set-group"><label class="tp-set-label">字体</label><select class="tp-set-input" id="tp-set-font"><option value="default">默认</option><option value="xiaolai">小赖字体</option><option value="round">圆润</option></select></div>
                  <div class="tp-pref-title">功能图标 · 留空使用默认图标</div>
                ${Object.keys(ACTION_ICONS).map(k => `<div class="tp-set-group tp-ico-row"><span class="tp-ico-prev" data-ico="${k}">${ico(k)}</span><input class="tp-set-input" id="tp-ico-${k}" placeholder="${esc(ACTION_ICON_LABELS[k])} 的图片链接"></div>`).join('')}
                </section>
                <section class="tp-settings tp-pref-pane" data-pref-pane="sticker" hidden>
                <div class="tp-sticker-list" id="tp-sticker-list"></div>
                <div class="tp-set-group">
                  <input class="tp-set-input tp-sticker-in" id="tp-sticker-name" placeholder="表情名字，如 抱抱（发送时用 [抱抱]）">
                  <input class="tp-set-input tp-sticker-in" id="tp-sticker-url" placeholder="图片链接 https://…">
                  <button class="tp-mem-btn" id="tp-sticker-add">＋ 添加表情</button>
                </div>
                  <div class="tp-pref-title">回复设置</div>
                <div class="tp-set-group"><label class="tp-set-label">告诉 AI 有哪些表情</label>
                  <select class="tp-set-input" id="tp-set-tellstickers">
                    <option value="all">全部（内置 + 我加的）</option>
                    <option value="custom">只补我加的（角色卡里已经列过内置的）</option>
                    <option value="off">不说</option>
                  </select>
                </div>
                <div class="tp-hint">每轮都会提供功能格式。这里选择额外附上的表情名称清单。如果你的角色卡里已经写了一份表情清单，选「只补我加的」最省——卡里那份管内置的，扩展只补卡不可能知道的自定义表情。<b>注意</b>：这只影响点 ➤ 让 TA 回复那条路；TA 在正文里主动发消息时用的是角色卡，所以卡里那份清单别删。</div>
                </section>
                <section class="tp-settings tp-pref-pane" data-pref-pane="reply" hidden>
                  <label class="tp-set-label" for="tp-reply-mode">私聊与群聊 · 点 ➤ 回复</label>
                  <select class="tp-set-input" id="tp-reply-mode">
                    <option value="lite">轻量模式</option><option value="full">完整模式</option>
                  </select>
                  <div id="tp-full-info" class="tp-hint" hidden>沿用酒馆正文预设。轻量条目会保留，在此模式下不生效。</div>
                  <div id="tp-lite-options">
                    <div class="tp-hint">沿用当前模型，跳过正文预设。带入人设、已激活的世界书、近期剧情与手机对话。</div>
                    <div class="tp-pref-title">轻量提示词</div>
                    <div class="tp-hint">点开条目即可编辑。所有角色卡共用，按各自的旁白开关区分线上和线下。</div>
                    <div id="tp-rule-list"></div>
                    <button type="button" id="tp-rule-add" class="tp-mem-btn">＋ 添加条目</button>
                  </div>
                </section>
                <section class="tp-settings tp-pref-pane" data-pref-pane="story" hidden>
                  <div class="tp-pref-title">正文消息</div>
                <div class="tp-set-group"><div class="tp-set-row"><label class="tp-set-label" style="margin:0;">接管正文里的手机消息</label><div class="tp-switch" id="tp-set-pickup"></div></div></div>
                <div class="tp-set-group"><div class="tp-set-row"><label class="tp-set-label" style="margin:0;">接管后抹掉正文里那段</label><div class="tp-switch" id="tp-set-strip"></div></div></div>
                <div class="tp-hint">AI 在正文里写 <code>[手机]…[/手机]</code> 的时候，那段会被搬进小手机、正文里抹掉，悬浮球亮红点。没装这个扩展的人不受影响，正文里照旧显示。</div>
                <div class="tp-set-group"><div class="tp-set-row"><label class="tp-set-label" style="margin:0;">把手机对话实时告诉主线</label><div class="tp-switch" id="tp-set-live"></div></div></div>
                <div class="tp-set-group"><label class="tp-set-label">告诉主线最近几条</label><input class="tp-set-input" id="tp-set-livecount" type="number" min="1" max="30"></div>
                <div class="tp-hint">开着的话，你在手机上说的话不用等总结，主线立刻就知道，TA 在正文里能直接接上。</div>
                  <div class="tp-pref-title">剧情时间</div>
                <div class="tp-set-group"><div class="tp-set-row"><label class="tp-set-label" style="margin:0;">手机里显示剧情时间</label><div class="tp-switch" id="tp-set-storytime"></div></div></div>
                <div class="tp-hint">跟随正文顶栏和手机报时，消息按剧情推进。还没读到时间时暂不显示时刻。关闭后显示本机时间。</div>
                <div class="tp-set-group"><button class="tp-mem-btn" id="tp-time-reset">重排：清掉已有消息的剧情时间</button>
                  <div class="tp-hint">时间看着乱了就点一下。按已有正文场景重新对齐，没有时间依据的消息暂不显示时刻。消息内容不动。</div>
                </div>
                  <div class="tp-pref-title">群聊与私聊</div>
                <div class="tp-set-group"><div class="tp-set-row"><label class="tp-set-label" style="margin:0;">群聊和私聊互相记得</label><div class="tp-switch" id="tp-set-cross"></div></div></div>
                <div class="tp-set-group"><label class="tp-set-label">互相带过去几条</label><input class="tp-set-input" id="tp-set-crosscount" type="number" min="1" max="20"></div>
                <div class="tp-hint">开着的话：拉群之前和 NPC 私聊过什么，群里的人记得；私聊时 TA 也记得群里发生的事。私聊内容会标明「只有当事人知道」，避免别人乱提。</div>
                </section>
                <section class="tp-settings tp-pref-pane" data-pref-pane="memory" hidden>
                  <div class="tp-pref-title">记忆回流</div>
                <div class="tp-hint">记忆回流只统计和主角色的那条聊天，NPC 的私聊不会写进主线。</div>
                <div class="tp-set-group"><div class="tp-set-row"><label class="tp-set-label" style="margin:0;">开启记忆回流</label><div class="tp-switch" id="tp-set-mem"></div></div></div>
                <div class="tp-set-group"><label class="tp-set-label">回流到哪本世界书</label><select class="tp-set-input" id="tp-set-memtarget"><option value="chat">本轮聊天专属（推荐）</option><option value="char">角色主世界书</option></select></div>
                <div class="tp-set-group"><label class="tp-set-label">每聊几条自动总结一次</label><input class="tp-set-input" id="tp-set-memevery" type="number" min="2" max="50"></div>
                <div class="tp-set-group">
                  <div class="tp-mem-status" id="tp-mem-status">还没有手机记忆。</div>
                  <button class="tp-mem-btn" id="tp-mem-now">立即总结并回流</button>
                  <button class="tp-mem-btn tp-danger" id="tp-mem-clear" style="margin-top:6px;">清空手机记忆</button>
                </div>
                  <div class="tp-pref-title">工具接口</div>
                <div class="tp-set-group"><label class="tp-set-label">工具调用走哪个接口</label>
                  <select class="tp-set-input" id="tp-set-utilprofile"></select>
                  <div class="tp-hint" id="tp-util-hint"></div>
                </div>
                </section>
                <div class="tp-pref-footer" hidden><button type="button" class="tp-save-btn" id="tp-save">保存设置</button></div>
              </div>
            </div>

          </div>
          <div class="tp-nav">
            <div class="tp-nav-item active" data-tab="chat"><span class="tp-nav-ico">💬</span>聊天</div>
            <div class="tp-nav-item" data-tab="moments"><span class="tp-nav-ico">🐶</span>朋友圈</div>
            <div class="tp-nav-item" data-tab="settings"><span class="tp-nav-ico">⚙️</span>设置</div>
          </div>
        </div>
      </div>
    </div>`;
}
// 悬浮球的脸＝主角色在聊天里的那张脸，别出现同一个人两个头像
function fabAvatar() {
    try { return ctAvatar(contactById(CHAR_ID)); } catch (e) { return sv('charAvatar'); }
}
function applyFabAvatar() { const el = document.querySelector('#tp-fab img'); if (el) el.src = fabAvatar(); }
function buildFabHTML() { return `<div class="tp-fab" id="tp-fab" title="小手机（可拖动）"><img src="${esc(fabAvatar())}"><span class="tp-badge"></span></div>`; }

function fillInput(tpl) { const input = document.querySelector('#tp-input'); if (!input) return; input.value = tpl; input.focus(); const len = input.value.length; try { input.setSelectionRange(len, len); } catch (e) {} closeAllMenus(); }

function bindEvents() {
    const panel = document.getElementById('tp-panel');

    // 顶栏两个按钮：做什么看 data-act（renderHeader 会改）
    const headerAct = act => {
        if (act === 'close') closePanel();
        else if (act === 'new-npc') openAddSheet();
        else if (act === 'settings-home') showPreference();
        else if (act === 'back-list') setView('list');
        else if (act === 'back-room') setView('room');
        else if (act === 'cset') setView('cset');
    };
    document.getElementById('tp-hl').addEventListener('click', function () { headerAct(this.dataset.act); });
    document.getElementById('tp-hr').addEventListener('click', function () { headerAct(this.dataset.act); });

    // 会话列表
    document.getElementById('tp-clist').addEventListener('click', e => {
        const del = e.target.closest('.tp-cdel');
        if (del) {
            e.stopPropagation();
            const id = del.getAttribute('data-delct'); const ct = contactById(id);
            if (window.confirm(`把「${ctName(ct)}」和你们的聊天记录一起删掉？`)) { delContact(id); recountBadge(); renderChatList(); }
            return;
        }
        const row = e.target.closest('.tp-citem'); if (row) openRoom(row.getAttribute('data-open'));
    });

    // 新建联系人
    document.getElementById('tp-add-cancel').addEventListener('click', closeSheets);
    document.getElementById('tp-add-npc').addEventListener('click', openNpcSheet);
    document.getElementById('tp-add-grp').addEventListener('click', openGrpSheet);
    document.getElementById('tp-add-sheet').addEventListener('click', e => { if (e.target.id === 'tp-add-sheet') closeSheets(); });
    document.getElementById('tp-grp-cancel').addEventListener('click', closeSheets);
    document.getElementById('tp-grp-ok').addEventListener('click', createGroupFromForm);
    document.getElementById('tp-grp-sheet').addEventListener('click', e => { if (e.target.id === 'tp-grp-sheet') closeSheets(); });
    document.getElementById('tp-npc-cancel').addEventListener('click', closeNpcSheet);
    document.getElementById('tp-npc-ok').addEventListener('click', createNpcFromForm);
    document.getElementById('tp-npc-ai').addEventListener('click', aiGenerateNpc);
    document.getElementById('tp-npc-sheet').addEventListener('click', e => { if (e.target.id === 'tp-npc-sheet') closeNpcSheet(); });

    // 单人专属设置
    document.getElementById('tp-cs-save').addEventListener('click', saveCSet);
    document.getElementById('tp-cs-del').addEventListener('click', delActiveContact);

    const input = document.getElementById('tp-input');
    document.getElementById('tp-send').addEventListener('click', async () => { const t = input.value.trim(); if (t) { pushUser(t); input.value = ''; } await askReply(); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const t = input.value.trim(); if (t) { pushUser(t); input.value = ''; } } });
    panel.querySelectorAll('.tp-nav-item').forEach(el => el.addEventListener('click', () => switchTab(el.dataset.tab)));
    const prefs = panel.querySelector('.tp-pref-root');
    bindReplyOptions(prefs);
    prefs.querySelectorAll('.tp-pref-link').forEach(link => {
        link.addEventListener('click', () => showPreference(link.dataset.pref));
    });
    prefs.addEventListener('input', e => {
        if (e.target.matches('.tp-set-input:not(.tp-sticker-in), .tp-rule-on')) {
            prefs.dataset.dirty = '1';
            prefs.querySelector('#tp-save').textContent = '保存全部更改';
        }
    });
    prefs.querySelector('#tp-save').addEventListener('click', () => {
        saveFromForm();
        delete prefs.dataset.dirty;
        prefs.querySelector('#tp-save').textContent = '保存设置';
        showPreference();
    });
    document.getElementById('tp-set-narr').addEventListener('click', function () { const pc = charSet(); pc.narration = !sv('narration'); this.classList.toggle('on', !!pc.narration); saveSettings(); });
    document.getElementById('tp-set-dim').addEventListener('input', function () {
        const d = normDim(this.value) || 0; charSet().wallDim = d;
        const v = document.getElementById('tp-set-dim-v'); if (v) v.textContent = d + '%';
        saveSettings(); applyWallpaper();
    });
    document.getElementById('tp-set-mem').addEventListener('click', function () { const s = getSettings(); s.memEnabled = !s.memEnabled; this.classList.toggle('on', s.memEnabled); saveSettings(); });
    // 几个全局开关
    const bindSwitch = (id, key, after) => {
        const el = document.getElementById(id); if (!el) return;
        el.addEventListener('click', function () {
            const st = getSettings(); st[key] = !st[key];
            this.classList.toggle('on', !!st[key]); saveSettings();
            if (after) after();
        });
    };
    bindSwitch('tp-set-pickup', 'pickup');
    bindSwitch('tp-set-strip', 'pickupStrip');
    bindSwitch('tp-set-live', 'liveInject', refreshInjection);
    bindSwitch('tp-set-storytime', 'storyTime', () => { if (state.view === 'room') loadHistory(); renderChatList(); });
    bindSwitch('tp-set-cross', 'crossMemory');
    document.getElementById('tp-time-reset').addEventListener('click', resetStoryClock);

    document.getElementById('tp-mem-now').addEventListener('click', () => summarizeAndFlow(true));
    document.getElementById('tp-mem-clear').addEventListener('click', clearMem);
    document.getElementById('tp-card-save').addEventListener('click', saveToCard);
    document.getElementById('tp-card-load').addEventListener('click', loadFromCardManual);
    document.getElementById('tp-sticker-add').addEventListener('click', addCustomSticker);

    // 朋友圈：固定按钮
    const mp = document.getElementById('tp-mom-post'); if (mp) mp.addEventListener('click', openComposer);
    const mcp = document.getElementById('tp-mom-charpost'); if (mcp) mcp.addEventListener('click', charPostMoment);
    const msend = document.getElementById('tp-mom-send'); if (msend) msend.addEventListener('click', submitComposer);
    const mcancel = document.getElementById('tp-mom-cancel'); if (mcancel) mcancel.addEventListener('click', closeComposer);
    // 朋友圈：feed 事件委托（feed 元素常驻，只换 innerHTML）
    const feed = document.getElementById('tp-mom-feed');
    if (feed) {
        feed.addEventListener('click', e => {
            const like = e.target.closest('[data-like]'); if (like) { toggleLike(like.getAttribute('data-like'), 'user'); return; }
            const del = e.target.closest('[data-delmom]'); if (del) { delMoment(del.getAttribute('data-delmom')); return; }
            const react = e.target.closest('[data-react]'); if (react) { charReactMoment(react.getAttribute('data-react')); return; }
            const cmt = e.target.closest('[data-cmt]'); if (cmt) { const box = feed.querySelector(`[data-box="${cmt.getAttribute('data-cmt')}"]`); if (box) { box.style.display = box.style.display === 'none' ? 'flex' : 'none'; const inp = box.querySelector('input'); if (inp && box.style.display !== 'none') inp.focus(); } return; }
            const send = e.target.closest('[data-send]'); if (send) { const id = send.getAttribute('data-send'); const inp = feed.querySelector(`[data-input="${id}"]`); if (inp) addMomentComment(id, 'user', '我', inp.value); return; }
        });
        feed.addEventListener('keydown', e => { const inp = e.target.closest('[data-input]'); if (inp && e.key === 'Enter') { e.preventDefault(); addMomentComment(inp.getAttribute('data-input'), 'user', '我', inp.value); } });
    }

    panel.querySelectorAll('.menu-toggle').forEach(btn => btn.addEventListener('click', e => { e.stopPropagation(); const pop = btn.parentElement.querySelector('.menu-pop'); const was = pop.classList.contains('open'); closeAllMenus(); if (!was) pop.classList.add('open'); }));
    panel.querySelectorAll('.menu-item').forEach(it => it.addEventListener('click', e => { e.stopPropagation(); fillInput(it.getAttribute('data-tpl')); }));
    panel.querySelectorAll('.tp-fill').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); fillInput(b.getAttribute('data-tpl')); }));

    const drawer = panel.querySelector('.tp-emoji-drawer');
    document.getElementById('tp-emoji-btn').addEventListener('click', e => { e.stopPropagation(); const open = drawer.classList.contains('open'); closeAllMenus(); if (!open) { buildEmojiGrid(); drawer.classList.add('open'); } });
    document.getElementById('tp-emoji-close').addEventListener('click', () => drawer.classList.remove('open'));
    buildEmojiGrid();

    // 删除单条 + 删除自定义表情 + 点空白关菜单
    panel.addEventListener('click', e => {
        const del = e.target.closest('.tp-del');
        if (del) { e.stopPropagation(); deleteMsg(del.getAttribute('data-del')); return; }
        const sdel = e.target.closest('.tp-sticker-del');
        if (sdel) { e.stopPropagation(); delCustomSticker(sdel.getAttribute('data-sticker')); return; }
        closeAllMenus();
    });
}

/* ---------- 初始化 ---------- */
function init() {
    if (document.getElementById('tp-fab')) return;
    getSettings();
    try { seedFromCard(false); } catch (e) { console.error(`[${MODULE_NAME}] 读卡预设失败`, e); }
    document.body.insertAdjacentHTML('beforeend', buildFabHTML());
    document.body.insertAdjacentHTML('beforeend', buildPanelHTML());
    bindEvents();
    applyFabPos();
    initDrag(document.getElementById('tp-fab'));
    applySettings();
    applyGlobalEnabled();
    injectGlobalToggle();
    [800, 2000, 4000].forEach(t => setTimeout(injectGlobalToggle, t)); // 扩展面板可能后渲染，重试
    let relayoutPending = false;
    const relayout = () => {
        if (relayoutPending) return; relayoutPending = true;
        requestAnimationFrame(() => { relayoutPending = false; if (state.panelOpen) positionPanel(); applyFabPos(); });
    };
    window.addEventListener('resize', relayout);
    window.addEventListener('orientationchange', () => setTimeout(relayout, 250));
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', relayout);
        window.visualViewport.addEventListener('scroll', relayout);
    }
    const c = ctx();
    applyMemInjection(phoneMem().summary); // 恢复本轮聊天已有的记忆注入
    if (c.event_types.MESSAGE_RECEIVED) {
        c.eventSource.on(c.event_types.MESSAGE_RECEIVED, async (mesId) => {
            try { await pickupFromMainline(mesId); } catch (e) { console.error(`[${MODULE_NAME}] 接管正文手机块失败`, e); }
        });
    } else {
        console.warn(`[${MODULE_NAME}] 这个酒馆版本没有 MESSAGE_RECEIVED 事件，接管正文的功能用不了`);
    }
    c.eventSource.on(c.event_types.CHAT_CHANGED, () => {
        // 换了酒馆聊天＝换了一套联系人，退回列表重新来。
        // epoch 往前推一格，正在跑的生成发现对不上就把结果丢掉，
        // 不然回复会落进新聊天的会话里（chatOf 是按当前 chatMetadata 取的）。
        state.epoch++; state.queue.length = 0;
        state.activeId = CHAR_ID; state.view = 'list';
        try { seedFromCard(false); } catch (e) { console.error(`[${MODULE_NAME}] 读卡预设失败`, e); }
        applySettings(); applyMemInjection(phoneMem().summary);
        if (state.panelOpen) switchTab(state.tab || 'chat');
        recountBadge();
    });
    // 接口自检（打印到控制台，方便排查回流问题）
    const wiApi = ['loadWorldInfo', 'saveWorldInfo', 'getWorldInfoNames', 'updateWorldInfoList'].map(k => `${k}:${typeof c[k] === 'function' ? '✓' : '✗'}`).join(' ');
    console.log(`[${MODULE_NAME}] 小手机已就位 🐰 v0.16.0 ｜ setExtensionPrompt:${typeof c.setExtensionPrompt === 'function' ? '✓' : '✗'} ｜ 写卡接口 writeExtensionField:${canWriteCard() ? '✓' : '✗'} ｜ 干净通道:${hasCleanChannel() ? `✓(${connProfiles().length}个配置)` : '✗'} ｜ 接管正文:${c.event_types.MESSAGE_RECEIVED ? '✓' : '✗'} ｜ 世界书接口 ${wiApi}`);
}

(function boot() {
    (function tryBoot() {
        if (window.SillyTavern?.getContext) { const c = window.SillyTavern.getContext(); c.eventSource.on(c.event_types.APP_READY, init); }
        else setTimeout(tryBoot, 300);
    })();
})();
