'use strict';

const fs = require('node:fs');
const path = require('node:path');
const mineflayer = require('mineflayer');

const configPath = path.join(__dirname, 'config.json');
if (!fs.existsSync(configPath)) {
  console.error('[MCBOT] Thiếu config.json. Tạo file bằng trang MCBOT Community Generator trước.');
  process.exit(1);
}

let config;
try {
  config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
} catch (error) {
  console.error('[MCBOT] config.json không hợp lệ:', error.message);
  process.exit(1);
}

const required = ['host', 'port', 'username', 'serverPassword', 'ownerName'];
const missing = required.filter(key => config[key] === undefined || String(config[key]).trim() === '');
if (missing.length) {
  console.error('[MCBOT] Thiếu cấu hình:', missing.join(', '));
  process.exit(1);
}
if (!Number.isInteger(Number(config.port)) || Number(config.port) < 1 || Number(config.port) > 65535) {
  console.error('[MCBOT] Port phải nằm trong khoảng 1–65535.');
  process.exit(1);
}
if (String(config.serverPassword).length === 0 || /\s/.test(String(config.serverPassword))) {
  console.error('[MCBOT] Mật khẩu /login phải là một từ, không chứa khoảng trắng.');
  process.exit(1);
}

const HOST = String(config.host).trim();
const PORT = Number(config.port);
const USERNAME = String(config.username).trim();
const PASSWORD = String(config.serverPassword);
const OWNER_NAME = String(config.ownerName).trim();
const OWNER = OWNER_NAME.toLowerCase();
const validMinecraftName = /^[A-Za-z0-9_]{3,16}$/;
if (!/^[A-Za-z0-9.-]+$/.test(HOST) || HOST.startsWith('.') || HOST.endsWith('.') || HOST.includes('..')) {
  console.error('[MCBOT] Host chỉ được chứa chữ, số, dấu chấm và dấu gạch ngang.');
  process.exit(1);
}
if (!validMinecraftName.test(USERNAME)) {
  console.error('[MCBOT] Tên bot phải dài 3–16 ký tự, chỉ gồm chữ, số hoặc dấu gạch dưới.');
  process.exit(1);
}
if (!validMinecraftName.test(OWNER_NAME)) {
  console.error('[MCBOT] Tên chủ phải dài 3–16 ký tự, chỉ gồm chữ, số hoặc dấu gạch dưới.');
  process.exit(1);
}
const SURVIVAL_WORDS = ['survival', 'sinh ton'];
const ACCEPT_WORDS = ['accept', 'confirm', 'yes', 'agree', 'chap nhan', 'dong y', 'xac nhan', 'teleport'];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function stripFormatting(value) {
  return String(value ?? '').replace(/§[0-9a-fk-or]/gi, '').replace(/\u00a7[0-9a-fk-or]/gi, '');
}

function normalize(value) {
  return stripFormatting(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function itemText(item) {
  if (!item) return '';
  let nbt = '';
  try { nbt = item.nbt ? JSON.stringify(item.nbt) : ''; } catch (_) {}
  return normalize([item.name, item.displayName, item.customName, item.metadata, nbt].filter(Boolean).join(' '));
}

function windowSnapshot(window) {
  if (!window || !Array.isArray(window.slots)) return '';
  return window.slots.map((item, slot) => item ? `${slot}:${item.name}:${item.displayName}:${item.count}:${itemText(item).slice(0, 300)}` : `${slot}:_`).join('|');
}

function logWindow(window, label = 'GUI') {
  console.log(`\n[MCBOT] ${label}: ${stripFormatting(window?.title ?? 'không có tiêu đề')}`);
  (window?.slots || []).forEach((item, slot) => {
    if (item) console.log(`  slot ${slot}: ${item.name} | ${stripFormatting(item.displayName || '')} | x${item.count}`);
  });
  console.log('[MCBOT] Hết danh sách GUI.\n');
}

let bot;
let authPromptSeen = false;
let authConfirmed = false;
const authCommandsSent = new Set();
let lobbyStarted = false;
let activeFlow = null; // null | 'spawn' | 'tpa'
let guiBusy = false;
let tpaCooldownUntil = 0;
let lastSpawnAttempt = 0;

function sendChatSafely(text) {
  try {
    if (!bot || !bot.player) return false;
    bot.chat(text);
    return true;
  } catch (error) {
    console.log('[MCBOT] Không gửi được chat:', error.message);
    return false;
  }
}

function startLobbyOnce(reason) {
  if (lobbyStarted || !bot?.entity) return;
  lobbyStarted = true;
  console.log(`[MCBOT] Bắt đầu AUTO SPAWN (${reason}).`);
  setTimeout(() => { void activateLobbyItem(); }, 1200);
}

function handleAuthMessage(message) {
  const text = normalize(message);
  const looksRegister = /\/register|please register|dang ky|register first/.test(text);
  const looksLogin = /\/login|please login|vui long dang nhap|hay dang nhap|not logged in/.test(text);

  if (looksRegister && !authCommandsSent.has('register')) {
    authPromptSeen = true;
    authCommandsSent.add('register');
    console.log('[MCBOT] Server yêu cầu đăng ký. Đang gửi /register (không in mật khẩu ra log).');
    sendChatSafely(`/register ${PASSWORD} ${PASSWORD}`);
    return;
  }
  if (looksLogin && !authCommandsSent.has('login')) {
    authPromptSeen = true;
    authCommandsSent.add('login');
    console.log('[MCBOT] Server yêu cầu đăng nhập. Đang gửi /login (không in mật khẩu ra log).');
    sendChatSafely(`/login ${PASSWORD}`);
    return;
  }

  if (/logged in|login successful|dang nhap thanh cong|dang ky thanh cong|successfully registered|you are now registered|da dang nhap/.test(text)) {
    authConfirmed = true;
    startLobbyOnce('server xác nhận xác thực');
  }
}

async function activateLobbyItem() {
  if (!bot?.entity || activeFlow || guiBusy) return;
  if (Date.now() - lastSpawnAttempt < 5000) return;
  lastSpawnAttempt = Date.now();
  activeFlow = 'spawn';

  const items = bot.inventory?.items?.() || [];
  const compass = items.find(item => item.name === 'compass');
  const star = items.find(item => item.name === 'nether_star');
  const lobbyItem = compass || star;

  if (!lobbyItem) {
    activeFlow = null;
    console.log('[MCBOT] Không thấy Compass/Nether Star trong inventory. Dùng lệnh .spawn sau khi có item.');
    return;
  }

  try {
    console.log(`[MCBOT] Tìm thấy ${lobbyItem.name}; đang kích hoạt để mở menu.`);
    await bot.equip(lobbyItem, 'hand');
    await delay(350);
    bot.activateItem();
    setTimeout(() => {
      if (activeFlow === 'spawn' && !guiBusy) {
        console.log('[MCBOT] Chưa nhận được GUI sau khi kích hoạt item. Dùng .gui để kiểm tra hoặc .spawn để thử lại.');
        activeFlow = null;
      }
    }, 6500);
  } catch (error) {
    activeFlow = null;
    console.log('[MCBOT] Không kích hoạt được item lobby:', error.message);
  }
}

function findSurvivalSlot(window) {
  const candidates = [];
  (window?.slots || []).forEach((item, slot) => {
    if (!item) return;
    const text = itemText(item);
    if (SURVIVAL_WORDS.some(word => text.includes(word))) {
      let score = 1;
      const display = normalize(item.displayName || '');
      if (SURVIVAL_WORDS.some(word => display.includes(word))) score += 3;
      if (ACCEPT_WORDS.some(word => text.includes(word))) score += 1;
      candidates.push({ slot, score, name: item.name, displayName: item.displayName });
    }
  });
  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length > 1 && candidates[0].score === candidates[1].score) return null;
  return candidates[0] || null;
}

function findCompassOrStarSlot(window) {
  const candidates = [];
  (window?.slots || []).forEach((item, slot) => {
    if (!item) return;
    const name = normalize(item.name || '');
    if (name === 'compass' || name === 'nether_star') {
      candidates.push({ slot, name: item.name, displayName: item.displayName });
    }
  });
  if (candidates.length > 1) {
    const compass = candidates.find(item => item.name === 'compass');
    return compass || null;
  }
  return candidates[0] || null;
}

async function clickAndWaitForGui(window, slot, label) {
  const beforeSnapshot = windowSnapshot(window);
  console.log(`[MCBOT] ${label}: click slot ${slot}.`);
  await bot.clickWindow(slot, 0, 0);
  const deadline = Date.now() + 2600;
  while (Date.now() < deadline) {
    await delay(150);
    const current = bot.currentWindow;
    if (current && (current !== window || windowSnapshot(current) !== beforeSnapshot)) return current;
    if (!current) return null;
  }
  return null;
}

function findGreenAcceptSlot(window) {
  const candidates = [];
  (window?.slots || []).forEach((item, slot) => {
    if (!item) return;
    const name = normalize(item.name || '');
    const text = itemText(item);
    const isGreenGlass = name.includes('lime_stained_glass') || name.includes('green_stained_glass') ||
      ((text.includes('lime') || text.includes('green') || text.includes('xanh la')) && text.includes('glass'));
    if (isGreenGlass) {
      const score = ACCEPT_WORDS.some(word => text.includes(word)) ? 3 : 1;
      candidates.push({ slot, score, name: item.name, displayName: item.displayName });
    }
  });
  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length > 1 && candidates[0].score === candidates[1].score) return null;
  return candidates[0] || null;
}

function findConfirmationSlot(window) {
  const candidates = [];
  (window?.slots || []).forEach((item, slot) => {
    if (!item) return;
    const text = itemText(item);
    if (ACCEPT_WORDS.some(word => text.includes(word))) {
      candidates.push({ slot, name: item.name, displayName: item.displayName });
    }
  });
  return candidates.length === 1 ? candidates[0] : null;
}

async function clickThenSlotZero(window, firstSlot, flowName) {
  const beforeWindow = window;
  const beforeSnapshot = windowSnapshot(window);
  console.log(`[MCBOT] ${flowName}: click slot ${firstSlot}.`);
  await bot.clickWindow(firstSlot, 0, 0);
  const deadline = Date.now() + 2600;
  let nextWindow = null;
  while (Date.now() < deadline) {
    await delay(150);
    const current = bot.currentWindow;
    if (current && (current !== beforeWindow || windowSnapshot(current) !== beforeSnapshot)) {
      nextWindow = current;
      break;
    }
    if (!current) break;
  }

  if (!nextWindow) {
    console.log(`[MCBOT] ${flowName}: không có GUI mới/cập nhật; dừng để tránh click nhầm.`);
    return false;
  }

  const confirmation = findConfirmationSlot(nextWindow);
  if (!confirmation) {
    console.log(`[MCBOT] ${flowName}: GUI mới không có đúng một nút xác nhận nhận diện được; không click tự động.`);
    logWindow(nextWindow, `${flowName} - GUI xác nhận cần kiểm tra`);
    return false;
  }

  console.log(`[MCBOT] ${flowName}: nhận diện nút xác nhận tại slot ${confirmation.slot} (${confirmation.name}).`);
  await bot.clickWindow(confirmation.slot, 0, 0);
  return true;
}

async function processSpawnGui(window, depth = 0) {
  logWindow(window, `AUTO SPAWN - đọc menu bước ${depth + 1}`);
  const match = findSurvivalSlot(window);
  if (match) {
    console.log(`[MCBOT] Nhận diện Survival tại slot ${match.slot}: ${match.name} / ${stripFormatting(match.displayName || '')}`);
    await clickThenSlotZero(window, match.slot, 'AUTO SPAWN');
    activeFlow = null;
    console.log('[MCBOT] AUTO SPAWN kết thúc. Kiểm tra vị trí và tin nhắn server để xác nhận đã vào đúng thế giới.');
    return;
  }

  // Nếu menu hiện tại chưa có Survival, thử Compass/Nether Star có trong chính GUI.
  const fallback = depth < 3 ? findCompassOrStarSlot(window) : null;
  if (fallback) {
    console.log(`[MCBOT] Chưa thấy Survival; tìm thấy ${fallback.name} trong GUI tại slot ${fallback.slot}. Thử mở menu kế tiếp.`);
    const nextWindow = await clickAndWaitForGui(window, fallback.slot, 'AUTO SPAWN - menu phụ');
    if (nextWindow) return processSpawnGui(nextWindow, depth + 1);
  }

  console.log('[MCBOT] Không nhận diện được Survival/Sinh tồn hoặc menu Compass/Nether Star tiếp theo. Không click đoán; xem danh sách slot ở trên.');
  activeFlow = null;
}

async function processTpaGui(window) {
  const match = findGreenAcceptSlot(window);
  logWindow(window, 'AUTO TPA - đọc menu');
  if (!match) {
    console.log('[MCBOT] Không tìm được kính xanh lá xác nhận duy nhất. Không click đoán; kiểm tra danh sách GUI ở trên.');
    activeFlow = null;
    return;
  }
  console.log(`[MCBOT] Tìm thấy kính xanh tại slot ${match.slot}: ${match.name}`);
  await clickThenSlotZero(window, match.slot, 'AUTO TPA');
  activeFlow = null;
  console.log('[MCBOT] AUTO TPA đã xử lý GUI. Hãy xác nhận bot đã teleport.');
}

async function onWindowOpen(window) {
  if (!activeFlow || guiBusy) return;
  guiBusy = true;
  const flow = activeFlow;
  try {
    await delay(250);
    if (flow === 'spawn') await processSpawnGui(window);
    else if (flow === 'tpa') await processTpaGui(window);
  } catch (error) {
    console.log(`[MCBOT] Lỗi xử lý GUI (${flow}):`, error.message);
    activeFlow = null;
  } finally {
    guiBusy = false;
  }
}

function printCurrentGui() {
  if (!bot.currentWindow) {
    console.log('[MCBOT] Hiện không có GUI mở.');
    return;
  }
  logWindow(bot.currentWindow, 'GUI hiện tại');
}

function beginTpa() {
  if (Date.now() < tpaCooldownUntil) {
    console.log('[MCBOT] Lệnh TPA đang hồi; đợi một chút rồi thử lại.');
    return;
  }
  if (activeFlow || guiBusy) {
    console.log('[MCBOT] Bot đang xử lý một GUI khác; chưa nhận lệnh TPA mới.');
    return;
  }
  tpaCooldownUntil = Date.now() + 8000;
  activeFlow = 'tpa';
  console.log(`[MCBOT] Chủ ${config.ownerName} yêu cầu treo. Đang gửi /tpa ${config.ownerName}.`);
  sendChatSafely(`/tpa ${config.ownerName}`);
  setTimeout(() => {
    if (activeFlow === 'tpa' && !guiBusy) {
      console.log('[MCBOT] Chưa nhận được GUI TPA. Không tự click; kiểm tra server có yêu cầu xác nhận không.');
      activeFlow = null;
    }
  }, 10000);
}

bot = mineflayer.createBot({
  host: HOST,
  port: PORT,
  username: USERNAME,
  version: config.version || false,
  auth: 'offline'
});

bot.on('spawn', () => {
  console.log(`[MCBOT] Đã spawn vào server ${HOST}:${PORT} bằng tên ${USERNAME}.`);
  if (authConfirmed) {
    startLobbyOnce('đã xác thực trước khi spawn');
  } else if (!authPromptSeen) {
    setTimeout(() => {
      if (!authPromptSeen || authConfirmed) startLobbyOnce('server không yêu cầu /login rõ ràng');
    }, 6500);
  }
});

bot.on('messagestr', message => {
  const cleanMessage = stripFormatting(message);
  console.log('[SERVER]', cleanMessage);
  handleAuthMessage(cleanMessage);
});

bot.on('windowOpen', window => { void onWindowOpen(window); });

bot.on('chat', (username, message) => {
  if (String(username).toLowerCase() !== OWNER) return;
  const command = normalize(message).trim();
  if (command === 'treo') beginTpa();
  else if (command === '.spawn') {
    lobbyStarted = false;
    void activateLobbyItem();
  } else if (command === '.gui') printCurrentGui();
  else if (command === '.status') {
    console.log(`[MCBOT] host=${HOST}:${PORT}; flow=${activeFlow || 'idle'}; owner=${config.ownerName}`);
  }
});

bot.on('kicked', reason => console.log('[MCBOT] Bị kick:', typeof reason === 'string' ? reason : JSON.stringify(reason)));
bot.on('error', error => console.log('[MCBOT] Lỗi kết nối:', error.message));
bot.on('end', reason => {
  activeFlow = null;
  console.log('[MCBOT] Mất kết nối:', reason || 'connection ended');
  console.log('[MCBOT] Bản Community v1 chưa tự reconnect; chạy lại npm start sau khi kiểm tra lý do ngắt.');
});

process.on('SIGINT', () => {
  console.log('\n[MCBOT] Đang thoát...');
  try { bot.quit('User exit'); } catch (_) {}
  setTimeout(() => process.exit(0), 300);
});
