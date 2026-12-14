// 화면 로직
// window.api 는 preload.js 가 제공. 브라우저로 직접 열었을 때를 위한 미리보기용 대체 데이터 포함.
const bridge = window.api || {
  loadData: async () => ({
    config: { topPlaceholder: 'OOO', bottomName: '이게모람' },
    categories: [
      { label: '심판', items: ['융화재료 200개 역훈지주기', '융화재료 100개 역훈지주기'] },
      { label: '로아', items: ['생기 2.1 (도약여부 톱톱단픽)', '생기 1.2만 (도약여부 톱톱단픽)'] },
    ],
  }),
  saveData: async () => ({ ok: true }),
  saveCapture: async (rect, name) => ({ file: `(미리보기) ${name}.png` }),
  loadImages: async () => ({ cancel: null, confirm: null, background: null }),
  onEditItems: () => {},
  onReloadImages: () => {},
  onToast: () => {},
  onAbout: () => {},
  getAppInfo: async () => ({ name: 'nego_table', version: '' }),
};

// ---------- 상태 ----------
const state = {
  items: { top: [], bottom: [] }, // [{ label, count }]
  checks: { top: false, bottom: false },
  pickerSide: null,               // 팝업을 연 쪽 ('top' | 'bottom')
  lastChecked: null,              // 마지막으로 체크를 켠 쪽 (확정 취소 시 이 쪽을 해제)
};

const $ = (sel) => document.querySelector(sel);
const topName = $('#topName');
const bottomName = $('#bottomName');

// ---------- 초기화 ----------
async function init() {
  const { config, locked } = await bridge.loadData();
  applyTheme(config.theme || {});
  topName.placeholder = config.topPlaceholder || 'OOO';
  topName.value = config.topName || '';
  bottomName.value = config.bottomName || '';
  if (locked) {
    // exe 로 실행 중이면 아래쪽 이름은 수정 불가 (data/config.json 의 bottomName 으로만 변경)
    bottomName.readOnly = true;
    bottomName.tabIndex = -1;
    bottomName.classList.add('locked');
  }

  document.querySelectorAll('.bar-btn.add').forEach((btn) =>
    btn.addEventListener('click', () => openPicker(btn.dataset.side)));
  document.querySelectorAll('.bar-btn.check').forEach((btn) =>
    btn.addEventListener('click', () => toggleCheck(btn.dataset.side)));
  document.querySelectorAll('.clear-btn').forEach((btn) =>
    btn.addEventListener('click', () => clearSide(btn)));

  $('#pickerModal').addEventListener('click', (e) => {
    if (e.target.id === 'pickerModal' || e.target.closest('[data-close]')) closePicker();
  });
  $('#confirmNo').addEventListener('click', cancelConfirm);
  $('#confirmYes').addEventListener('click', confirmAndSave);
  initEditor();
  bridge.onEditItems(openEditor);
  bridge.onToast(toast);
  bridge.onAbout(openAbout);
  $('#aboutModal').addEventListener('click', (e) => {
    if (e.target.id === 'aboutModal' || e.target.closest('[data-close]')) closeAbout();
  });
  bridge.onReloadImages(async () => {
    applyTheme((await bridge.loadData()).config.theme || {});
    await applyImages();
    toast('이미지와 테마를 다시 불러왔어요');
  });
  await applyImages();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closePicker(); cancelConfirm(); closeEditor(); closeAbout(); }
  });

  render();
}

// ---------- 항목 ----------
function addItem(side, label) {
  const list = state.items[side];
  const found = list.find((it) => it.label === label);
  if (found) found.count += 1;      // 같은 항목은 개수 +1
  else list.push({ label, count: 1 });
  render();
}

function changeCount(side, index, delta) {
  const list = state.items[side];
  const item = list[index];
  item.count += delta;
  if (item.count <= 0) list.splice(index, 1); // 1개일 때 왼쪽 버튼(×) = 삭제
  render();
}

// ---------- 전체 삭제 ----------
// 누르면 그 칸의 항목을 바로 모두 지움
function clearSide(btn) {
  state.items[btn.dataset.side] = [];
  render();
}

function render() {
  document.querySelectorAll('.clear-btn').forEach((btn) => {
    btn.hidden = state.items[btn.dataset.side].length === 0;
  });

  ['top', 'bottom'].forEach((side) => {
    const box = document.getElementById(`items-${side}`);
    box.innerHTML = '';
    state.items[side].forEach((item, i) => {
      const row = document.createElement('div');
      row.className = 'row';

      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = item.label;

      const counter = document.createElement('div');
      counter.className = 'counter';

      const minus = document.createElement('button');
      minus.textContent = item.count === 1 ? '×' : '−';
      minus.title = item.count === 1 ? '삭제' : '하나 빼기';
      minus.addEventListener('click', () => changeCount(side, i, -1));

      const num = document.createElement('span');
      num.textContent = item.count;

      const plus = document.createElement('button');
      plus.textContent = '+';
      plus.title = '하나 더하기';
      plus.addEventListener('click', () => changeCount(side, i, +1));

      counter.append(minus, num, plus);
      row.append(label, counter);
      box.append(row);
    });
  });

  document.querySelectorAll('.bar-btn.check').forEach((btn) =>
    btn.classList.toggle('on', state.checks[btn.dataset.side]));

  // 확정 팝업이 떠 있는데 체크가 풀리면 닫기
  if (!$('#confirmModal').hidden && !(state.checks.top && state.checks.bottom)) closeConfirm();
}

// ---------- 항목 선택 팝업 (아코디언) ----------
async function openPicker(side) {
  state.pickerSide = side;
  const { categories } = await bridge.loadData(); // 열 때마다 파일을 새로 읽음
  const acc = $('#accordion');
  acc.innerHTML = '';

  categories.forEach((cat) => {
    const head = document.createElement('button');
    head.className = 'acc-head';
    head.textContent = cat.label;

    const body = document.createElement('div');
    body.className = 'acc-body';
    body.hidden = true;

    if (!cat.items.length) {
      const empty = document.createElement('div');
      empty.className = 'acc-empty';
      empty.textContent = '항목 없음';
      body.append(empty);
    }
    cat.items.forEach((label) => {
      const item = document.createElement('button');
      item.className = 'acc-item';
      item.textContent = label;
      item.addEventListener('click', () => {
        addItem(state.pickerSide, label);
        closePicker();
      });
      body.append(item);
    });

    head.addEventListener('click', () => {
      body.hidden = !body.hidden;
      head.classList.toggle('open', !body.hidden);
    });

    acc.append(head, body);
  });

  $('#pickerModal').hidden = false;
}

function closePicker() {
  $('#pickerModal').hidden = true;
  state.pickerSide = null;
}

// ---------- 항목 변경 팝업 ----------
// 저장 전까지는 draft 에서만 수정하고, [저장]을 눌러야 파일에 반영된다.
const editor = { draft: [], selected: 0 };

function initEditor() {
  $('#editorModal').addEventListener('click', (e) => {
    if (e.target.id === 'editorModal' || e.target.closest('[data-close]')) closeEditor();
  });
  $('#editCancel').addEventListener('click', closeEditor);
  $('#editSave').addEventListener('click', saveEditor);

  $('#catAdd').addEventListener('click', () => {
    editor.draft.push({ label: '새 카테고리', file: null, items: [] });
    editor.selected = editor.draft.length - 1;
    renderEditor();
    $('#catName').select();
  });
  $('#catDelete').addEventListener('click', () => {
    const cat = editor.draft[editor.selected];
    if (!cat) return;
    if (!window.confirm(`'${cat.label}' 카테고리를 삭제할까요?`)) return;
    editor.draft.splice(editor.selected, 1);
    editor.selected = Math.max(0, editor.selected - 1);
    renderEditor();
  });
  $('#catName').addEventListener('input', (e) => {
    const cat = editor.draft[editor.selected];
    if (!cat) return;
    cat.label = e.target.value;
    const btn = $('#catList').children[editor.selected];
    if (btn) btn.textContent = cat.label || '(이름 없음)';
  });
  $('#itemAdd').addEventListener('click', () => {
    const cat = editor.draft[editor.selected];
    if (!cat) return;
    cat.items.push('');
    renderEditor();
    const inputs = $('#itemList').querySelectorAll('input');
    inputs[inputs.length - 1].focus();
  });
}

async function openEditor() {
  closePicker();
  cancelConfirm();
  const { categories } = await bridge.loadData();
  editor.draft = categories.map((c) => ({ label: c.label, file: c.file, items: [...c.items] }));
  editor.selected = 0;
  renderEditor();
  $('#editorModal').hidden = false;
}

function closeEditor() {
  $('#editorModal').hidden = true;
}

function renderEditor() {
  const catList = $('#catList');
  catList.innerHTML = '';
  editor.draft.forEach((cat, i) => {
    const btn = document.createElement('button');
    btn.className = 'cat-item' + (i === editor.selected ? ' active' : '');
    btn.textContent = cat.label || '(이름 없음)';
    btn.addEventListener('click', () => { editor.selected = i; renderEditor(); });
    catList.append(btn);
  });

  const cat = editor.draft[editor.selected];
  const hasCat = Boolean(cat);
  $('#catName').disabled = !hasCat;
  $('#catDelete').disabled = !hasCat;
  $('#itemAdd').disabled = !hasCat;
  $('#catName').value = hasCat ? cat.label : '';

  const list = $('#itemList');
  list.innerHTML = '';
  if (!hasCat) {
    list.innerHTML = '<div class="acc-empty">카테고리를 추가하세요</div>';
    return;
  }
  cat.items.forEach((text, i) => {
    const row = document.createElement('div');
    row.className = 'edit-row';

    const input = document.createElement('input');
    input.type = 'text';
    input.value = text;
    input.spellcheck = false;
    input.placeholder = '항목 내용';
    input.addEventListener('input', (e) => { cat.items[i] = e.target.value; });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('#itemAdd').click();
    });

    const mk = (label, title, fn, disabled) => {
      const b = document.createElement('button');
      b.className = 'icon-btn';
      b.textContent = label;
      b.title = title;
      b.disabled = Boolean(disabled);
      b.addEventListener('click', fn);
      return b;
    };
    const move = (to) => {
      [cat.items[i], cat.items[to]] = [cat.items[to], cat.items[i]];
      renderEditor();
    };

    row.append(
      input,
      mk('↑', '위로', () => move(i - 1), i === 0),
      mk('↓', '아래로', () => move(i + 1), i === cat.items.length - 1),
      mk('×', '삭제', () => { cat.items.splice(i, 1); renderEditor(); }),
    );
    list.append(row);
  });
}

async function saveEditor() {
  try {
    await bridge.saveData(editor.draft);
    closeEditor();
    toast('항목을 저장했어요');
  } catch (err) {
    console.error(err);
    toast('저장 실패: ' + err.message);
  }
}

// ---------- 정보 (출처) ----------
async function openAbout() {
  const info = await bridge.getAppInfo();
  const credits = window.CREDITS || { images: [], fonts: [] };
  $('#aboutName').textContent = info.name;
  $('#aboutVersion').textContent = info.version ? `v${info.version}` : '';

  const fill = (sel, rows, toParts) => {
    const ul = $(sel);
    ul.innerHTML = '';
    rows.forEach((row) => {
      const [title, detail, by] = toParts(row);
      const li = document.createElement('li');
      const left = document.createElement('div');
      const t = document.createElement('b');
      t.textContent = title;
      left.append(t);
      if (detail) {
        const d = document.createElement('small');
        d.textContent = detail;
        left.append(d);
      }
      const right = document.createElement('span');
      right.className = 'by';
      right.textContent = by;
      li.append(left, right);
      ul.append(li);
    });
  };
  const images = credits.images || [];
  const fonts = credits.fonts || [];
  fill('#aboutImages', images, (r) => [r.what, r.detail, r.by]);
  fill('#aboutFonts', fonts, (r) => [r.name, r.detail, r.by]);
  // 목록이 비어 있으면 제목도 숨김
  $('#aboutImagesTitle').hidden = images.length === 0;
  $('#aboutFontsTitle').hidden = fonts.length === 0;
  $('#aboutModal').hidden = false;
}

function closeAbout() {
  $('#aboutModal').hidden = true;
}

// ---------- 꾸미기 ----------
// config.json 의 theme: { panelOpacity: 0~1 (표 불투명도), blur: 배경 흐림(px) }
function applyTheme(theme) {
  const root = document.documentElement.style;
  const op = Number(theme.panelOpacity);
  if (Number.isFinite(op)) root.setProperty('--panel-opacity', Math.min(1, Math.max(0.15, op)));
  const blur = Number(theme.blur);
  if (Number.isFinite(blur)) root.setProperty('--blur', `${Math.min(30, Math.max(0, blur))}px`);
}

// 꾸미기 이미지 (data/img)
// 때려쳐.gif → [취소] 버튼 안, 초우마이.gif → [확정] 버튼 안, background.* → 배경.
// gif 는 평소엔 첫 장면으로 멈춰 있다가, 버튼에 마우스를 올리면 처음부터 움직인다.
// 파일이 없으면 그 자리는 숨김.
async function applyImages() {
  const imgs = await bridge.loadImages();

  // [GIF 버튼] 확정 팝업 버튼 안 이모티콘 (지금은 꺼져 있음)
  // 켜는 법: data/img 에 때려쳐.gif, 초우마이.gif 를 넣고
  //          아래 4줄 주석을 풀고, renderer/index.html 의 [GIF 버튼] <img> 두 줄 주석도 같이 풀기
  // 파일 이름을 바꾸고 싶으면 main.js 의 IMAGES 에서 바꾸면 됨
  // await Promise.all([
  //   setupButtonGif('#confirmNo', '#gifCancel', imgs.cancel),     // 취소 버튼 ← 때려쳐.gif
  //   setupButtonGif('#confirmYes', '#gifConfirm', imgs.confirm),  // 확정 버튼 ← 초우마이.gif
  // ]);

  document.body.style.backgroundImage = imgs.background ? `url("${imgs.background}")` : '';
  document.body.classList.toggle('has-bg', Boolean(imgs.background));
}

const gifState = new Map(); // 버튼 selector -> { still, blob, url }

async function setupButtonGif(btnSel, imgSel, dataUrl) {
  const btn = $(btnSel);
  const img = $(imgSel);
  const prev = gifState.get(btnSel);
  if (prev && prev.url) URL.revokeObjectURL(prev.url);

  if (!dataUrl) {
    gifState.delete(btnSel);
    img.removeAttribute('src');
    img.hidden = true;
    return;
  }

  // 첫 장면을 정지 이미지로 만들기
  const still = await new Promise((resolve) => {
    const probe = new Image();
    probe.onload = () => {
      const c = document.createElement('canvas');
      c.width = probe.naturalWidth;
      c.height = probe.naturalHeight;
      c.getContext('2d').drawImage(probe, 0, 0);
      resolve(c.toDataURL('image/png'));
    };
    probe.onerror = () => resolve(dataUrl);
    probe.src = dataUrl;
  });
  const blob = await (await fetch(dataUrl)).blob();
  const st = { still, blob, url: null };
  gifState.set(btnSel, st);
  img.src = still;
  img.hidden = false;

  if (!btn.dataset.gifBound) {
    btn.dataset.gifBound = '1';
    const play = () => {
      const cur = gifState.get(btnSel);
      if (!cur) return;
      if (cur.url) URL.revokeObjectURL(cur.url);
      cur.url = URL.createObjectURL(cur.blob); // 새 주소라서 항상 첫 장면부터 재생
      img.src = cur.url;
      btn.classList.add('playing');
    };
    const stop = () => {
      const cur = gifState.get(btnSel);
      if (!cur) return;
      img.src = cur.still;
      if (cur.url) { URL.revokeObjectURL(cur.url); cur.url = null; }
      btn.classList.remove('playing');
    };
    btn.addEventListener('mouseenter', play);
    btn.addEventListener('focus', play);
    btn.addEventListener('mouseleave', stop);
    btn.addEventListener('blur', stop);
  }
}

// ---------- 체크 & 확정 ----------
function toggleCheck(side) {
  state.checks[side] = !state.checks[side];
  if (state.checks[side]) state.lastChecked = side;
  render();
  if (state.checks.top && state.checks.bottom) openConfirm();
}

function openConfirm() {
  const safe = topName.value.replace(/[\\/:*?"<>|\r\n\t]/g, '').trim() || '협상';
  $('#confirmFile').textContent = `${safe}_${today()}.png 로 저장됩니다`;
  $('#confirmModal').hidden = false;
}

// 확정 팝업에서 [취소] (또는 Esc): 마지막에 누른 체크를 다시 해제
function cancelConfirm() {
  if ($('#confirmModal').hidden) return;
  closeConfirm();
  const side = state.lastChecked;
  if (side && state.checks[side]) {
    state.checks[side] = false;
    render();
  }
}

function closeConfirm() {
  $('#confirmModal').hidden = true;
}

async function confirmAndSave() {
  closeConfirm();
  document.body.classList.add('capturing'); // 전체 삭제 버튼 등 저장 이미지에 안 나올 것 숨김
  // 팝업이 화면에서 사라진 뒤에 캡처되도록 두 프레임 기다림
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  const r = $('#board').getBoundingClientRect();
  const rect = { x: r.left, y: r.top, width: r.width, height: r.height };
  try {
    const { file } = await bridge.saveCapture(rect, topName.value.trim());
    toast(`저장됨: ${file}`);
  } catch (err) {
    console.error(err);
    toast('저장 실패: ' + err.message);
  } finally {
    document.body.classList.remove('capturing');
  }
}

function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3000);
}

init();
