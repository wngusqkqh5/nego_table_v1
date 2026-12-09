// 메인 프로세스: 창 생성, 데이터 파일 읽기, 이미지 저장 담당
const { app, BrowserWindow, ipcMain, shell, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const ROOT = __dirname; // 앱 코드 위치 (exe 안에서는 읽기 전용)

// 데이터/캡처 폴더 위치
// - npm start 로 실행: 프로젝트 폴더
// - exe 로 실행: exe 파일이 있는 폴더 (직접 수정할 수 있도록)
const BASE_DIR = app.isPackaged
  ? (process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath))
  : ROOT;
const DATA_DIR = path.join(BASE_DIR, 'data');
const DEFAULT_DATA_DIR = app.isPackaged
  ? path.join(process.resourcesPath, 'default-data')
  : DATA_DIR;

// exe 첫 실행 때 data 폴더가 없으면 기본 파일을 복사해 둔다.
// 이미 있는 파일은 건드리지 않음.
function ensureDataDir() {
  if (DEFAULT_DATA_DIR === DATA_DIR) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  for (const file of fs.readdirSync(DEFAULT_DATA_DIR)) {
    const target = path.join(DATA_DIR, file);
    if (!fs.existsSync(target)) fs.copyFileSync(path.join(DEFAULT_DATA_DIR, file), target);
  }
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
  } catch (err) {
    console.error(`[data] ${file} 읽기 실패:`, err.message);
    return fallback;
  }
}

function todayString() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// 파일명에 쓸 수 없는 문자 제거
function sanitize(name) {
  const cleaned = String(name || '').replace(/[\\/:*?"<>|\r\n\t]/g, '').trim();
  return cleaned || '협상';
}

// 같은 이름이 있으면 _2, _3 ... 을 붙여 덮어쓰기 방지
function uniquePath(dir, base) {
  let file = path.join(dir, `${base}.png`);
  let i = 2;
  while (fs.existsSync(file)) {
    file = path.join(dir, `${base}_${i}.png`);
    i += 1;
  }
  return file;
}

function writeJson(file, data) {
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2) + '\n', 'utf8');
}

const DEFAULT_SAVE_DIR = 'captures';

// 저장 폴더: config.json 의 saveDir (절대경로 또는 exe 기준 상대경로)
// 지정한 폴더를 쓸 수 없으면(드라이브 분리 등) 기본 captures 폴더로 대체
function captureDir() {
  const config = readJson('config.json', {});
  const dir = path.resolve(BASE_DIR, config.saveDir || DEFAULT_SAVE_DIR);
  try {
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  } catch (err) {
    console.error('[capture] 저장 폴더 사용 불가:', dir, err.message);
    const fallback = path.resolve(BASE_DIR, DEFAULT_SAVE_DIR);
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

function setSaveDir(dir) {
  const config = readJson('config.json', {});
  config.saveDir = dir;
  writeJson('config.json', config);
}

async function chooseSaveDir(win) {
  const result = await dialog.showOpenDialog(win, {
    title: '저장 폴더 선택',
    defaultPath: captureDir(),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || !result.filePaths.length) return;
  setSaveDir(result.filePaths[0]);
  win.webContents.send('app:toast', `저장 폴더: ${result.filePaths[0]}`);
}

// 상단 메뉴바
function buildMenu(win) {
  const template = [
    { label: '항목 변경', click: () => win.webContents.send('menu:editItems') },
    {
      label: '저장 폴더',
      submenu: [
        { label: '저장 폴더 설정...', click: () => chooseSaveDir(win) },
        { label: '저장 폴더 열기', click: () => shell.openPath(captureDir()) },
        { type: 'separator' },
        {
          label: '기본 폴더로 되돌리기',
          click: () => {
            setSaveDir(DEFAULT_SAVE_DIR);
            win.webContents.send('app:toast', `저장 폴더: ${captureDir()}`);
          },
        },
      ],
    },
  ];
  if (!app.isPackaged) {
    template.push({ label: '개발자 도구', click: () => win.webContents.toggleDevTools() });
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1000,
    height: 740,
    useContentSize: true,  // 메뉴바를 뺀 화면 크기 기준
    resizable: false,      // 창 크기 고정
    maximizable: false,
    title: 'nego_table',
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(ROOT, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  buildMenu(win);
  win.loadFile(path.join(ROOT, 'renderer', 'index.html'));
}

// 설정 + 메뉴(아코디언) 데이터. 팝업을 열 때마다 다시 읽으므로
// judge.json / loa.json 을 고치면 재시작 없이 반영된다.
ipcMain.handle('data:load', () => {
  const config = readJson('config.json', {});
  const menu = readJson('menu.json', []);
  const categories = menu.map((cat) => ({
    label: cat.label,
    file: cat.file,
    items: readJson(cat.file, []),
  }));
  // exe 로 실행하면 아래쪽 이름은 고정(수정 불가)
  return { config, categories, locked: app.isPackaged };
});

// 항목 변경 창에서 저장: menu.json + 카테고리별 파일을 다시 씀
ipcMain.handle('data:save', (event, categories) => {
  const used = new Set();
  const newFileName = () => {
    let i = 1;
    while (used.has(`cat_${i}.json`) || fs.existsSync(path.join(DATA_DIR, `cat_${i}.json`))) i += 1;
    return `cat_${i}.json`;
  };

  const menu = categories.map((cat) => {
    let file = /^[\w-]+\.json$/.test(cat.file || '') ? cat.file : null;
    if (!file || used.has(file) || ['config.json', 'menu.json'].includes(file)) file = newFileName();
    used.add(file);

    const items = [...new Set(cat.items.map((s) => String(s).trim()).filter(Boolean))];
    writeJson(file, items);
    return { label: String(cat.label).trim() || '이름 없음', file };
  });
  writeJson('menu.json', menu);
  return { ok: true };
});

// 렌더러가 넘겨준 영역(rect)을 캡처해 PNG로 저장
ipcMain.handle('capture:save', async (event, { rect, name }) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const image = await win.webContents.capturePage({
    x: Math.floor(rect.x),
    y: Math.floor(rect.y),
    width: Math.ceil(rect.width),
    height: Math.ceil(rect.height),
  });

  const file = uniquePath(captureDir(), `${sanitize(name)}_${todayString()}`);
  fs.writeFileSync(file, image.toPNG());
  return { file };
});

app.whenReady().then(() => {
  ensureDataDir();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
