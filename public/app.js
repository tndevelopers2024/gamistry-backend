// ─── Global state ─────────────────────────────────────────────────────────────
let allThemes  = [];
let allPuzzles = [];
let deleteTarget = null;   // { id, type: 'theme'|'puzzle' }
let isEditingTheme  = false;
let isEditingPuzzle = false;
let imageSource = 'upload'; // 'upload' | 'url'

const themeModal   = new bootstrap.Modal(document.getElementById('themeModal'));
const puzzleModal  = new bootstrap.Modal(document.getElementById('puzzleModal'));
const deleteModal  = new bootstrap.Modal(document.getElementById('deleteModal'));

// ─── Init ─────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
    loadThemes();
    loadPuzzles();
    setupDragDrop();
});

// ─── Section switching ────────────────────────────────────────────────────────
function switchSection(name, el) {
    ['levels', 'puzzles'].forEach(s => {
        document.getElementById('section-' + s).style.display = s === name ? '' : 'none';
    });
    document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));
    el.classList.add('active');
}

// ─── API helpers ──────────────────────────────────────────────────────────────
async function api(method, path, body) {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const res  = await fetch('/api' + path, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
}

// For multipart/form-data (image uploads) — no Content-Type header (browser adds boundary)
async function apiForm(method, path, formData) {
    const res  = await fetch('/api' + path, { method, body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
}

// ═══════════════════════════════════════════════════════════
//  WORD SEARCH THEMES (Levels)
// ═══════════════════════════════════════════════════════════

// ─── Load ─────────────────────────────────────────────────────────────────────
async function loadThemes() {
    showLoading('themes-container');
    try {
        allThemes = await api('GET', '/admin/themes');
        updateStats();
        renderThemes();
    } catch (err) {
        showError('Failed to load themes: ' + err.message);
        document.getElementById('themes-container').innerHTML =
            `<div class="empty-state"><i class="bi bi-exclamation-triangle"></i>
             <p>Could not connect to backend.</p></div>`;
    }
}

// ─── Stats ────────────────────────────────────────────────────────────────────
function updateStats() {
    const total    = allThemes.length;
    const active   = allThemes.filter(t => t.isActive).length;
    const inactive = total - active;
    const words    = allThemes.reduce((sum, t) => {
        const unique = new Set([...(t.words.easy || []), ...(t.words.medium || []), ...(t.words.hard || [])]);
        return sum + unique.size;
    }, 0);
    document.getElementById('stat-total').textContent   = total;
    document.getElementById('stat-active').textContent  = active;
    document.getElementById('stat-inactive').textContent = inactive;
    document.getElementById('stat-words').textContent   = words;
}

// ─── Render ───────────────────────────────────────────────────────────────────
function renderThemes() {
    const query       = document.getElementById('search-input').value.toLowerCase().trim();
    const showInactive = document.getElementById('show-inactive').checked;
    const filtered    = allThemes.filter(t => {
        if (!showInactive && !t.isActive) return false;
        if (query && !t.title.toLowerCase().includes(query) && !t.id.includes(query)) return false;
        return true;
    });
    const container = document.getElementById('themes-container');
    if (filtered.length === 0) {
        container.innerHTML =
            `<div class="empty-state"><i class="bi bi-inbox"></i>
             <p>No levels found. Click "Add Level" to create one.</p></div>`;
        return;
    }
    container.innerHTML = `<div class="row g-3">${filtered.map(themeCard).join('')}</div>`;
}

function themeCard(t) {
    const easyCount   = (t.words.easy   || []).length;
    const mediumCount = (t.words.medium || []).length;
    const hardCount   = (t.words.hard   || []).length;
    return `
    <div class="col-12 col-sm-6 col-lg-4">
        <div class="theme-card ${t.isActive ? '' : 'inactive-overlay'}">
            <div class="card-header-custom">
                <span class="emoji">${t.emoji || '🏥'}</span>
                <div class="flex-grow-1">
                    <h6>${escHtml(t.title)}</h6>
                    <span class="badge-pill">${escHtml(t.badge)}</span>
                </div>
                <div class="form-check form-switch ms-2 mb-0">
                    <input class="form-check-input" type="checkbox" title="Toggle active"
                        ${t.isActive ? 'checked' : ''}
                        onchange="toggleActive('${t.id}', this.checked)" />
                </div>
            </div>
            <div class="card-body">
                <div class="word-count-row">
                    <span class="wc-badge wc-easy"><i class="bi bi-circle-fill" style="font-size:.5rem"></i> Easy: ${easyCount} words</span>
                    <span class="wc-badge wc-medium"><i class="bi bi-circle-fill" style="font-size:.5rem"></i> Medium: ${mediumCount} words</span>
                    <span class="wc-badge wc-hard"><i class="bi bi-circle-fill" style="font-size:.5rem"></i> Hard: ${hardCount} words</span>
                </div>
                <div class="d-flex gap-2 justify-content-end mt-1">
                    <button class="btn btn-sm btn-outline-primary" onclick='openEditModal(${JSON.stringify(t)})'>
                        <i class="bi bi-pencil"></i> Edit
                    </button>
                    <button class="btn btn-sm btn-outline-danger" onclick="openDeleteModal('${t.id}', '${escHtml(t.title)}', 'theme')">
                        <i class="bi bi-trash3"></i>
                    </button>
                </div>
            </div>
        </div>
    </div>`;
}

// ─── Modal: Add theme ─────────────────────────────────────────────────────────
function openAddModal() {
    isEditingTheme = false;
    document.getElementById('modal-title').textContent = 'Add Level';
    ['edit-id-original','field-id','field-title','field-badge','field-emoji','words-easy','words-medium','words-hard']
        .forEach(id => { document.getElementById(id).value = ''; });
    document.getElementById('field-id').disabled    = false;
    document.getElementById('field-order').value    = '0';
    document.getElementById('field-active').checked = true;
    switchTab('easy', document.querySelector('.diff-tab'));
    themeModal.show();
}

// ─── Modal: Edit theme ────────────────────────────────────────────────────────
function openEditModal(t) {
    isEditingTheme = true;
    document.getElementById('modal-title').textContent     = 'Edit Level';
    document.getElementById('edit-id-original').value      = t.id;
    document.getElementById('field-id').value              = t.id;
    document.getElementById('field-id').disabled           = true;
    document.getElementById('field-title').value           = t.title;
    document.getElementById('field-badge').value           = t.badge;
    document.getElementById('field-emoji').value           = t.emoji || '';
    document.getElementById('field-order').value           = t.order ?? 0;
    document.getElementById('field-active').checked        = t.isActive;
    document.getElementById('words-easy').value            = (t.words.easy   || []).join(', ');
    document.getElementById('words-medium').value          = (t.words.medium || []).join(', ');
    document.getElementById('words-hard').value            = (t.words.hard   || []).join(', ');
    switchTab('easy', document.querySelector('.diff-tab'));
    themeModal.show();
}

// ─── Save theme ───────────────────────────────────────────────────────────────
async function saveTheme() {
    const id     = document.getElementById('field-id').value.trim().toLowerCase().replace(/\s+/g, '-');
    const title  = document.getElementById('field-title').value.trim();
    const badge  = document.getElementById('field-badge').value.trim().toUpperCase();
    const emoji  = document.getElementById('field-emoji').value.trim();
    const order  = parseInt(document.getElementById('field-order').value) || 0;
    const active = document.getElementById('field-active').checked;
    const easy   = parseWords(document.getElementById('words-easy').value);
    const medium = parseWords(document.getElementById('words-medium').value);
    const hard   = parseWords(document.getElementById('words-hard').value);
    if (!id || !title || !badge) { showError('ID, Title and Badge are required.'); return; }
    const payload = { id, title, badge, emoji, order, isActive: active, words: { easy, medium, hard } };
    try {
        if (isEditingTheme) {
            const origId = document.getElementById('edit-id-original').value;
            await api('PUT', `/admin/themes/${origId}`, payload);
            showSuccess(`"${title}" updated.`);
        } else {
            await api('POST', '/admin/themes', payload);
            showSuccess(`"${title}" created.`);
        }
        themeModal.hide();
        await loadThemes();
    } catch (err) {
        showError(err.message);
    }
}

// ─── Toggle theme active ──────────────────────────────────────────────────────
async function toggleActive(id, value) {
    try {
        await api('PUT', `/admin/themes/${id}`, { isActive: value });
        const t = allThemes.find(x => x.id === id);
        if (t) t.isActive = value;
        updateStats();
        renderThemes();
    } catch (err) {
        showError(err.message);
        await loadThemes();
    }
}

// ─── Seed ─────────────────────────────────────────────────────────────────────
async function seedData() {
    try {
        const result  = await api('POST', '/admin/seed');
        const created = result.results.filter(r => r.status === 'created').length;
        const skipped = result.results.filter(r => r.status !== 'created').length;
        showSuccess(`Seed done: ${created} created, ${skipped} already existed.`);
        await loadThemes();
    } catch (err) {
        showError('Seed failed: ' + err.message);
    }
}

// ─── Tabs (word difficulty) ───────────────────────────────────────────────────
function switchTab(name, btn) {
    ['easy', 'medium', 'hard'].forEach(d => {
        document.getElementById('tab-' + d).style.display = d === name ? '' : 'none';
    });
    document.querySelectorAll('.diff-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

// ═══════════════════════════════════════════════════════════
//  JIGSAW PUZZLES
// ═══════════════════════════════════════════════════════════

// ─── Load ─────────────────────────────────────────────────────────────────────
async function loadPuzzles() {
    showLoading('puzzles-container');
    try {
        allPuzzles = await api('GET', '/admin/puzzles');
        updatePuzzleStats();
        renderPuzzles();
    } catch (err) {
        document.getElementById('puzzles-container').innerHTML =
            `<div class="empty-state"><i class="bi bi-exclamation-triangle"></i>
             <p>Could not load puzzles.<br><small class="text-muted">${escHtml(err.message)}</small></p></div>`;
    }
}

// ─── Stats ────────────────────────────────────────────────────────────────────
function updatePuzzleStats() {
    const total  = allPuzzles.length;
    const active = allPuzzles.filter(p => p.isActive).length;
    const imgs   = allPuzzles.filter(p => p.imageUri).length;
    const levels = allPuzzles.reduce((s, p) => s + (p.levels?.length || 0), 0);
    document.getElementById('pstat-total').textContent  = total;
    document.getElementById('pstat-active').textContent = active;
    document.getElementById('pstat-images').textContent = imgs;
    document.getElementById('pstat-levels').textContent = levels;
}

// ─── Render ───────────────────────────────────────────────────────────────────
function renderPuzzles() {
    const q        = document.getElementById('puzzle-search').value.toLowerCase().trim();
    const filtered = allPuzzles.filter(p =>
        !q || p.title.toLowerCase().includes(q) || p.id.includes(q)
    );
    const container = document.getElementById('puzzles-container');
    if (filtered.length === 0) {
        container.innerHTML =
            `<div class="empty-state"><i class="bi bi-puzzle"></i>
             <p>No puzzles found.<br><small class="text-muted">Click "Add Puzzle" to create one.</small></p></div>`;
        return;
    }
    container.innerHTML = `<div class="row g-3">${filtered.map(puzzleCard).join('')}</div>`;
}

function puzzleCard(p) {
    const imgHtml = p.imageUri
        ? `<img src="${escHtml(p.imageUri)}" alt="${escHtml(p.title)}" loading="lazy"
               onerror="this.style.display='none';this.nextElementSibling.style.display='flex'" />`
        : '';
    const noImgHtml = `
        <div class="no-image" ${p.imageUri ? 'style="display:none"' : ''}>
            <i class="bi bi-image-alt"></i>
            <small>No image uploaded</small>
        </div>`;
    const levelChips = (p.levels || []).map(l =>
        `<span class="level-chip">${escHtml(l.label)} &nbsp;${l.cols}×${l.rows}</span>`
    ).join('');

    return `
    <div class="col-12 col-sm-6 col-lg-4">
        <div class="puzzle-card">
            <div class="puzzle-img-wrap">
                ${imgHtml}
                ${noImgHtml}
                <span class="active-badge ${p.isActive ? 'on' : 'off'}">
                    ${p.isActive ? '● Active' : '○ Inactive'}
                </span>
            </div>
            <div class="puzzle-card-body">
                <h6>${escHtml(p.title)}</h6>
                <div class="full-title">${escHtml(p.fullTitle)}</div>
                <div class="puzzle-levels-row">${levelChips || '<span class="text-muted" style="font-size:.8rem">No levels</span>'}</div>
                <div class="puzzle-card-actions">
                    <div class="toggle-switch">
                        <div class="form-check form-switch mb-0">
                            <input class="form-check-input" type="checkbox" title="Toggle active"
                                ${p.isActive ? 'checked' : ''}
                                onchange="togglePuzzleActive('${p.id}', this.checked)" />
                            <label class="form-check-label text-muted">Active</label>
                        </div>
                    </div>
                    <button class="btn btn-sm btn-outline-primary" onclick='openEditPuzzleModal(${JSON.stringify(p)})'>
                        <i class="bi bi-pencil"></i> Edit
                    </button>
                    <button class="btn btn-sm btn-outline-danger" onclick="openDeleteModal('${p.id}', '${escHtml(p.title)}', 'puzzle')">
                        <i class="bi bi-trash3"></i>
                    </button>
                </div>
            </div>
        </div>
    </div>`;
}

// ─── Image source toggle ──────────────────────────────────────────────────────
function setImageSource(source) {
    imageSource = source;
    document.getElementById('img-source-upload').style.display = source === 'upload' ? '' : 'none';
    document.getElementById('img-source-url').style.display    = source === 'url'    ? '' : 'none';
    document.getElementById('tab-upload-btn').classList.toggle('active', source === 'upload');
    document.getElementById('tab-url-btn').classList.toggle('active',   source === 'url');
}

// ─── Image file handling ──────────────────────────────────────────────────────
function handleImageSelect(input) {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        document.getElementById('img-preview').src      = e.target.result;
        document.getElementById('img-preview-wrap').style.display = '';
        document.getElementById('upload-area').style.display      = 'none';
    };
    reader.readAsDataURL(file);
}

function clearImageFile() {
    document.getElementById('p-field-image').value     = '';
    document.getElementById('img-preview').src         = '';
    document.getElementById('img-preview-wrap').style.display = 'none';
    document.getElementById('upload-area').style.display      = '';
}

function handleUrlPreview(url) {
    const wrap = document.getElementById('url-preview-wrap');
    const img  = document.getElementById('url-preview');
    if (url && url.startsWith('http')) {
        img.src                = url;
        wrap.style.display     = '';
        img.onerror            = () => { wrap.style.display = 'none'; };
        img.onload             = () => { img.onerror = null; };
    } else {
        wrap.style.display = 'none';
    }
}

// ─── Drag & drop ──────────────────────────────────────────────────────────────
function setupDragDrop() {
    const area = document.getElementById('upload-area');
    if (!area) return;
    area.addEventListener('dragover', e => { e.preventDefault(); area.classList.add('drag-over'); });
    area.addEventListener('dragleave', () => area.classList.remove('drag-over'));
    area.addEventListener('drop', e => {
        e.preventDefault();
        area.classList.remove('drag-over');
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            const input    = document.getElementById('p-field-image');
            const dt       = new DataTransfer();
            dt.items.add(file);
            input.files    = dt.files;
            handleImageSelect(input);
        }
    });
}

// ─── Levels table ─────────────────────────────────────────────────────────────
function renderLevelRows(levels) {
    const tbody = document.getElementById('levels-tbody');
    tbody.innerHTML = levels.map((l, i) => levelRow(i + 1, l)).join('');
}

function levelRow(num, l = { label: `Level ${num}`, cols: 3, rows: 4 }) {
    const pieces = (l.cols || 3) * (l.rows || 4);
    return `
    <tr>
        <td class="text-center fw-bold text-muted">${num}</td>
        <td><input class="form-control form-control-sm" type="text" value="${escHtml(l.label || 'Level ' + num)}" placeholder="Level ${num}" /></td>
        <td><input class="form-control form-control-sm" type="number" value="${l.cols || 3}" min="2" max="20" oninput="recalcPieces(this)" /></td>
        <td><input class="form-control form-control-sm" type="number" value="${l.rows || 4}" min="2" max="20" oninput="recalcPieces(this)" /></td>
        <td class="text-center fw-bold" id="pieces-${num - 1}">${pieces}</td>
        <td class="text-center">
            <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" onclick="removeLevelRow(this)" title="Remove">✕</button>
        </td>
    </tr>`;
}

function addPuzzleLevel() {
    const tbody = document.getElementById('levels-tbody');
    const num   = tbody.rows.length + 1;
    const tr    = document.createElement('tr');
    tr.innerHTML = levelRow(num).replace(/<tr>/, '').replace(/<\/tr>$/, '');
    tbody.insertAdjacentHTML('beforeend', levelRow(num));
    renumberLevels();
}

function removeLevelRow(btn) {
    btn.closest('tr').remove();
    renumberLevels();
}

function renumberLevels() {
    const rows = document.querySelectorAll('#levels-tbody tr');
    rows.forEach((row, i) => {
        row.cells[0].textContent = i + 1;
    });
}

function recalcPieces(input) {
    const row    = input.closest('tr');
    const cols   = parseInt(row.cells[2].querySelector('input').value) || 1;
    const rows   = parseInt(row.cells[3].querySelector('input').value) || 1;
    row.cells[4].textContent = cols * rows;
}

function collectLevels() {
    const rows = document.querySelectorAll('#levels-tbody tr');
    return Array.from(rows).map((row, i) => ({
        id:    i + 1,
        label: row.cells[1].querySelector('input').value.trim() || `Level ${i + 1}`,
        cols:  parseInt(row.cells[2].querySelector('input').value) || 3,
        rows:  parseInt(row.cells[3].querySelector('input').value) || 4,
    }));
}

// ─── Modal: Add puzzle ────────────────────────────────────────────────────────
function openAddPuzzleModal() {
    isEditingPuzzle = false;
    document.getElementById('puzzle-modal-title').textContent = 'Add Puzzle';
    document.getElementById('p-edit-id').value          = '';
    document.getElementById('p-field-id').value         = '';
    document.getElementById('p-field-id').disabled      = false;
    document.getElementById('p-field-title').value      = '';
    document.getElementById('p-field-fulltitle').value  = '';
    document.getElementById('p-field-order').value      = '0';
    document.getElementById('p-field-active').checked   = true;
    document.getElementById('p-field-imageurl').value   = '';
    clearImageFile();
    setImageSource('upload');
    renderLevelRows([
        { id: 1, label: 'Level 1', cols: 3, rows: 4 },
        { id: 2, label: 'Level 2', cols: 4, rows: 5 },
        { id: 3, label: 'Level 3', cols: 5, rows: 6 },
    ]);
    puzzleModal.show();
}

// ─── Modal: Edit puzzle ───────────────────────────────────────────────────────
function openEditPuzzleModal(p) {
    isEditingPuzzle = true;
    document.getElementById('puzzle-modal-title').textContent = 'Edit Puzzle';
    document.getElementById('p-edit-id').value          = p.id;
    document.getElementById('p-field-id').value         = p.id;
    document.getElementById('p-field-id').disabled      = true;
    document.getElementById('p-field-title').value      = p.title;
    document.getElementById('p-field-fulltitle').value  = p.fullTitle;
    document.getElementById('p-field-order').value      = p.order ?? 0;
    document.getElementById('p-field-active').checked   = p.isActive;

    // Show existing image
    clearImageFile();
    if (p.imageUri) {
        // Show as URL source with preview
        setImageSource('url');
        document.getElementById('p-field-imageurl').value = p.imageUri;
        handleUrlPreview(p.imageUri);
    } else {
        setImageSource('upload');
    }

    renderLevelRows(p.levels || []);
    puzzleModal.show();
}

// ─── Save puzzle ──────────────────────────────────────────────────────────────
async function savePuzzle() {
    const id        = document.getElementById('p-field-id').value.trim().toLowerCase().replace(/\s+/g, '-');
    const title     = document.getElementById('p-field-title').value.trim();
    const fullTitle = document.getElementById('p-field-fulltitle').value.trim();
    const order     = document.getElementById('p-field-order').value;
    const isActive  = document.getElementById('p-field-active').checked;
    const levels    = collectLevels();

    if (!title) { showError('Title is required.'); return; }
    if (!isEditingPuzzle && !id) { showError('ID is required.'); return; }
    if (levels.length === 0) { showError('Add at least one difficulty level.'); return; }

    const fd = new FormData();
    if (!isEditingPuzzle) fd.append('id', id);
    fd.append('title',     title);
    fd.append('fullTitle', fullTitle || title + ' Puzzle');
    fd.append('order',     order);
    fd.append('isActive',  isActive ? 'true' : 'false');
    fd.append('levels',    JSON.stringify(levels));

    // Image: file upload OR url
    if (imageSource === 'upload') {
        const fileInput = document.getElementById('p-field-image');
        if (fileInput.files[0]) {
            fd.append('image', fileInput.files[0]);
        }
    } else {
        const url = document.getElementById('p-field-imageurl').value.trim();
        if (url) fd.append('imageUri', url);
    }

    const btn = document.getElementById('save-puzzle-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Saving…';

    try {
        if (isEditingPuzzle) {
            const origId = document.getElementById('p-edit-id').value;
            await apiForm('PUT', `/admin/puzzles/${origId}`, fd);
            showSuccess(`"${title}" updated.`);
        } else {
            await apiForm('POST', '/admin/puzzles', fd);
            showSuccess(`"${title}" created.`);
        }
        puzzleModal.hide();
        await loadPuzzles();
    } catch (err) {
        showError(err.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-check-lg me-1"></i> Save Puzzle';
    }
}

// ─── Toggle puzzle active ─────────────────────────────────────────────────────
async function togglePuzzleActive(id, value) {
    try {
        await api('PATCH', `/admin/puzzles/${id}/toggle`, { isActive: value });
        const p = allPuzzles.find(x => x.id === id);
        if (p) p.isActive = value;
        updatePuzzleStats();
        renderPuzzles();
    } catch (err) {
        showError(err.message);
        await loadPuzzles();
    }
}

// ═══════════════════════════════════════════════════════════
//  SHARED: Delete
// ═══════════════════════════════════════════════════════════
function openDeleteModal(id, name, type) {
    deleteTarget = { id, type };
    document.getElementById('delete-name').textContent = name;
    deleteModal.show();
}

async function confirmDelete() {
    if (!deleteTarget) return;
    const { id, type } = deleteTarget;
    try {
        if (type === 'theme') {
            await api('DELETE', `/admin/themes/${id}`);
            showSuccess('Level deleted.');
            await loadThemes();
        } else {
            await api('DELETE', `/admin/puzzles/${id}`);
            showSuccess('Puzzle deleted.');
            await loadPuzzles();
        }
        deleteModal.hide();
    } catch (err) {
        showError(err.message);
    } finally {
        deleteTarget = null;
    }
}

// ═══════════════════════════════════════════════════════════
//  Push Notifications
// ═══════════════════════════════════════════════════════════
async function loadTokenCount() {
    try {
        const res = await api('GET', '/notify/tokens');
        const el  = document.getElementById('device-count');
        if (el) el.textContent = `${res.active} device${res.active !== 1 ? 's' : ''} registered`;
    } catch (_) { }
}

async function sendPush() {
    const title = document.getElementById('push-title')?.value?.trim();
    const body  = document.getElementById('push-body')?.value?.trim();
    if (!title || !body) { showError('Title and body are required.'); return; }
    try {
        const result = await api('POST', '/notify', { title, body });
        showSuccess(`Push sent to ${result.sent} device(s). ${result.failed ? result.failed + ' failed.' : ''}`);
    } catch (err) {
        showError('Push failed: ' + err.message);
    }
}

// ═══════════════════════════════════════════════════════════
//  Utilities
// ═══════════════════════════════════════════════════════════
function parseWords(text) {
    return text.split(',').map(w => w.trim().toUpperCase()).filter(Boolean);
}

function escHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showLoading(containerId) {
    document.getElementById(containerId).innerHTML =
        `<div class="spinner-overlay"><div class="spinner-border text-primary" role="status"></div></div>`;
}

function showSuccess(msg) { toast(msg, 'success', 'bi-check-circle-fill'); }
function showError(msg)   { toast(msg, 'error',   'bi-exclamation-circle-fill'); }

function toast(msg, type, icon) {
    const el       = document.createElement('div');
    el.className   = `toast-msg ${type}`;
    el.innerHTML   = `<i class="bi ${icon}" style="color:${type === 'success' ? '#43a047' : '#e53935'}"></i> ${escHtml(msg)}`;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => el.remove(), 3500);
}
