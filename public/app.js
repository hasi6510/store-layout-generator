/* =============================================
   Store Layout Generator — Frontend Logic
   ============================================= */

// ===== 状態管理 =====
const state = {
  floorPlanFile: null,
  referenceFiles: [],
  currentSvg: null,
  currentProjectId: null,
  isGenerating: false
};

// ===== DOM要素 =====
const form            = document.getElementById('generateForm');
const generateBtn     = document.getElementById('generateBtn');
const errorBox        = document.getElementById('errorBox');
const loadingArea     = document.getElementById('loadingArea');
const previewEmpty    = document.getElementById('previewEmpty');
const svgContainer    = document.getElementById('svgContainer');
const svgPreview      = document.getElementById('svgPreview');
const previewActions  = document.getElementById('previewActions');
const downloadBtn     = document.getElementById('downloadBtn');
const copySvgBtn      = document.getElementById('copySvgBtn');

const floorPlanZone   = document.getElementById('floorPlanZone');
const floorPlanInput  = document.getElementById('floorPlanInput');
const floorPlanPlaceholder   = document.getElementById('floorPlanPlaceholder');
const floorPlanPreviewArea   = document.getElementById('floorPlanPreviewArea');

const referencesZone  = document.getElementById('referencesZone');
const referencesInput = document.getElementById('referencesInput');
const referencesPlaceholder  = document.getElementById('referencesPlaceholder');
const referencesPreviewArea  = document.getElementById('referencesPreviewArea');

const steps = [
  document.getElementById('step1'),
  document.getElementById('step2'),
  document.getElementById('step3')
];

// ===== ヒストリー DOM要素 =====
const historyToggle  = document.getElementById('historyToggle');
const historyClose   = document.getElementById('historyClose');
const historyOverlay = document.getElementById('historyOverlay');
const historySidebar = document.getElementById('historySidebar');
const historyList    = document.getElementById('historyList');
const historyCount   = document.getElementById('historyCount');

// ===== ドロップゾーン共通処理 =====
function setupDropZone(zone, input, onFiles) {
  zone.addEventListener('click', (e) => {
    if (!e.target.closest('.thumb-remove') && !e.target.closest('.add-more')) {
      input.click();
    }
  });

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('dragover');
  });

  zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));

  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('dragover');
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    if (files.length > 0) onFiles(files);
  });

  input.addEventListener('change', () => {
    const files = Array.from(input.files);
    if (files.length > 0) onFiles(files);
    input.value = '';
  });
}

// ===== 間取り図 =====
function renderFloorPlanPreview(file) {
  state.floorPlanFile = file;
  floorPlanPlaceholder.style.display = 'none';

  // 既存サムネイルを削除
  floorPlanPreviewArea.querySelectorAll('.thumb-wrap').forEach(el => el.remove());

  const wrap = document.createElement('div');
  wrap.className = 'thumb-wrap';
  wrap.style.width = '100%';
  wrap.style.height = '120px';

  const img = document.createElement('img');
  img.src = URL.createObjectURL(file);
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.objectFit = 'contain';

  const removeBtn = document.createElement('button');
  removeBtn.className = 'thumb-remove';
  removeBtn.textContent = '✕';
  removeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    state.floorPlanFile = null;
    wrap.remove();
    floorPlanPlaceholder.style.display = '';
  });

  wrap.appendChild(img);
  wrap.appendChild(removeBtn);
  floorPlanPreviewArea.appendChild(wrap);
}

setupDropZone(floorPlanZone, floorPlanInput, (files) => {
  renderFloorPlanPreview(files[0]);
});

// ===== 参考画像 =====
function renderReferencePreviews() {
  referencesPreviewArea.querySelectorAll('.preview-grid').forEach(el => el.remove());

  if (state.referenceFiles.length === 0) {
    referencesPlaceholder.style.display = '';
    return;
  }
  referencesPlaceholder.style.display = 'none';

  const grid = document.createElement('div');
  grid.className = 'preview-grid';

  state.referenceFiles.forEach((file, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'thumb-wrap';

    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);

    const removeBtn = document.createElement('button');
    removeBtn.className = 'thumb-remove';
    removeBtn.textContent = '✕';
    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.referenceFiles.splice(idx, 1);
      renderReferencePreviews();
    });

    wrap.appendChild(img);
    wrap.appendChild(removeBtn);
    grid.appendChild(wrap);
  });

  // 追加ボタン（5枚未満の場合）
  if (state.referenceFiles.length < 5) {
    const addBtn = document.createElement('div');
    addBtn.className = 'add-more';
    addBtn.innerHTML = '<span>＋</span><span>追加</span>';
    addBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      referencesInput.click();
    });
    grid.appendChild(addBtn);
  }

  referencesPreviewArea.appendChild(grid);
}

setupDropZone(referencesZone, referencesInput, (files) => {
  const remaining = 5 - state.referenceFiles.length;
  const toAdd = files.slice(0, remaining);
  state.referenceFiles.push(...toAdd);
  renderReferencePreviews();
  if (files.length > remaining) {
    showError(`参考画像は最大5枚までです。${files.length - remaining}枚はスキップされました。`);
  }
});

// ===== エラー表示 =====
function showError(msg) {
  errorBox.textContent = '⚠️ ' + msg;
  errorBox.style.display = '';
  setTimeout(() => { errorBox.style.display = 'none'; }, 8000);
}

function hideError() {
  errorBox.style.display = 'none';
}

// ===== ローディングアニメーション =====
let stepTimer = null;

function startLoadingAnimation() {
  steps.forEach(s => { s.className = 'step'; });
  let current = 0;

  const advance = () => {
    if (current > 0) steps[current - 1].className = 'step done';
    if (current < steps.length) {
      steps[current].className = 'step active';
      current++;
      stepTimer = setTimeout(advance, 18000);
    }
  };
  advance();
}

function stopLoadingAnimation() {
  clearTimeout(stepTimer);
  steps.forEach(s => s.className = 'step done');
}

// ===== UI状態切り替え =====
function setGenerating(flag) {
  state.isGenerating = flag;
  generateBtn.disabled = flag;
  generateBtn.querySelector('.btn-text').textContent = flag ? '生成中...' : 'レイアウトを生成する';
  generateBtn.querySelector('.btn-icon').textContent = flag ? '⏳' : '✨';

  if (flag) {
    hideError();
    previewEmpty.style.display = 'none';
    svgContainer.style.display = 'none';
    previewActions.style.display = 'none';
    loadingArea.style.display = 'flex';
    startLoadingAnimation();
  } else {
    loadingArea.style.display = 'none';
    stopLoadingAnimation();
  }
}

function showSvg(svg) {
  state.currentSvg = svg;
  svgPreview.innerHTML = svg;
  svgContainer.style.display = 'block';
  previewActions.style.display = 'flex';
  previewEmpty.style.display = 'none';
}

// ===== フォーム送信（生成） =====
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (state.isGenerating) return;

  const storeName   = document.getElementById('storeName').value.trim();
  const conceptText = document.getElementById('conceptText').value.trim();

  if (!storeName && !conceptText && !state.floorPlanFile && state.referenceFiles.length === 0) {
    showError('作品名またはコンセプトを入力し、間取り図か参考画像をアップロードしてください。');
    return;
  }

  setGenerating(true);

  try {
    const formData = new FormData();
    formData.append('storeName', storeName);
    formData.append('conceptText', conceptText);
    if (state.floorPlanFile) formData.append('floorPlan', state.floorPlanFile);
    state.referenceFiles.forEach(f => formData.append('references', f));

    const res = await fetch('/api/generate', {
      method: 'POST',
      body: formData
    });

    const data = await res.json();

    if (!data.success || !data.svg) {
      throw new Error(data.error || 'SVGの生成に失敗しました。');
    }

    showSvg(data.svg);
    state.currentProjectId = data.projectId;
    loadHistory(); // サイドバー件数を更新

  } catch (err) {
    console.error(err);
    showError(err.message);
    previewEmpty.style.display = 'flex';
  } finally {
    setGenerating(false);
  }
});

// ===== PNG ダウンロード（クライアントサイド・Puppeteer不要） =====
downloadBtn.addEventListener('click', async () => {
  if (!state.currentSvg) return;

  downloadBtn.innerHTML = '<span>⏳</span> 変換中...';
  downloadBtn.disabled = true;

  try {
    const storeName = document.getElementById('storeName').value.trim() || 'layout';
    await exportPngClientSide(state.currentSvg, storeName);
  } catch (err) {
    showError('PNG保存エラー: ' + err.message);
  } finally {
    downloadBtn.innerHTML = '<span>⬇️</span> PNGでダウンロード';
    downloadBtn.disabled = false;
  }
});

async function exportPngClientSide(svg, filename) {
  const width = 920;
  const height = 1840;
  const scale = 2; // 2倍解像度（高画質）

  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.src = svgUrl;

  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('SVGの読み込みに失敗しました'));
  });

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#0e0e1c';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  URL.revokeObjectURL(svgUrl);

  await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) { reject(new Error('PNG変換に失敗しました')); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${filename}_layout.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      resolve();
    }, 'image/png');
  });
}

// ===== SVG コピー =====
copySvgBtn.addEventListener('click', async () => {
  if (!state.currentSvg) return;
  try {
    await navigator.clipboard.writeText(state.currentSvg);
    showCopyFeedback('SVGコードをコピーしました！');
  } catch (_) {
    showError('クリップボードへのコピーに失敗しました。');
  }
});

function showCopyFeedback(msg) {
  const el = document.createElement('div');
  el.className = 'copy-feedback';
  el.textContent = '✅ ' + msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

// ===== ヒストリー機能 =====

// サイドバー 開閉
function openHistory() {
  historySidebar.classList.add('open');
  historyOverlay.classList.add('open');
  loadHistory();
}

function closeHistory() {
  historySidebar.classList.remove('open');
  historyOverlay.classList.remove('open');
}

historyToggle.addEventListener('click', openHistory);
historyClose.addEventListener('click', closeHistory);
historyOverlay.addEventListener('click', closeHistory);

// 日付フォーマット
function formatDate(iso) {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${day} ${h}:${min}`;
}

// 一覧読み込み
async function loadHistory() {
  try {
    const res = await fetch('/api/projects');
    const projects = await res.json();

    // バッジ更新
    if (projects.length > 0) {
      historyCount.textContent = projects.length;
      historyCount.style.display = '';
    } else {
      historyCount.style.display = 'none';
    }

    renderHistoryList(projects);
  } catch (err) {
    console.error('History load error:', err);
  }
}

// 一覧描画
function renderHistoryList(projects) {
  historyList.innerHTML = '';

  if (projects.length === 0) {
    historyList.innerHTML = '<div class="history-empty">まだ作品がありません。<br>最初のレイアウトを生成してみましょう！</div>';
    return;
  }

  projects.forEach(p => {
    const card = document.createElement('div');
    card.className = 'history-card';
    if (p.id === state.currentProjectId) {
      card.style.borderColor = 'var(--gold)';
    }

    card.innerHTML = `
      <div class="history-card-name">${escapeHtml(p.name || '無題')}</div>
      <div class="history-card-concept">${escapeHtml(p.concept || '')}</div>
      <div class="history-card-date">📅 ${formatDate(p.createdAt)}</div>
      <button class="history-card-delete" title="削除">🗑</button>
    `;

    // カードクリック → SVGを読み込んで表示
    card.addEventListener('click', (e) => {
      if (e.target.closest('.history-card-delete')) return;
      loadProject(p.id);
    });

    // 削除ボタン
    card.querySelector('.history-card-delete').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteProject(p.id, card);
    });

    historyList.appendChild(card);
  });
}

// 1件読み込み・表示
async function loadProject(id) {
  try {
    const res = await fetch(`/api/projects/${id}`);
    if (!res.ok) throw new Error('プロジェクトが見つかりません');
    const project = await res.json();

    // フォームに情報を復元
    document.getElementById('storeName').value = project.name || '';
    document.getElementById('conceptText').value = project.concept || '';

    // SVGを表示
    showSvg(project.svg);
    state.currentProjectId = project.id;

    closeHistory();
  } catch (err) {
    showError('読み込みエラー: ' + err.message);
  }
}

// 削除
async function deleteProject(id, cardEl) {
  if (!confirm('この作品を削除しますか？')) return;
  try {
    await fetch(`/api/projects/${id}`, { method: 'DELETE' });
    cardEl.remove();

    // 削除後に件数更新
    const remaining = historyList.querySelectorAll('.history-card').length;
    if (remaining === 0) {
      historyList.innerHTML = '<div class="history-empty">まだ作品がありません。<br>最初のレイアウトを生成してみましょう！</div>';
      historyCount.style.display = 'none';
    } else {
      historyCount.textContent = remaining;
    }

    // 削除したのが現在表示中のプロジェクトなら画面を初期状態に
    if (id === state.currentProjectId) {
      state.currentSvg = null;
      state.currentProjectId = null;
      svgContainer.style.display = 'none';
      previewActions.style.display = 'none';
      previewEmpty.style.display = 'flex';
    }
  } catch (err) {
    showError('削除エラー: ' + err.message);
  }
}

// XSS対策
function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ===== 初期化 =====
loadHistory();
