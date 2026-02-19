// ─── State ────────────────────────────────────────────────────────────────────
let allThemes = [];
let deleteTarget = null;
let isEditing = false;

const themeModal = new bootstrap.Modal(document.getElementById('themeModal'));
const deleteModal = new bootstrap.Modal(document.getElementById('deleteModal'));

// ─── Init ─────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
    loadThemes();
    loadTokenCount();
});

// ─── Push Notifications ───────────────────────────────────────────────────────
async function loadTokenCount() {
    try {
        const res = await api('GET', '/notify/tokens');
        const el = document.getElementById('device-count');
        if (el) el.textContent = `${res.active} device${res.active !== 1 ? 's' : ''} registered`;
    } catch (_) { }
}

async function sendPush() {
    const title = document.getElementById('push-title')?.value?.trim();
    const body = document.getElementById('push-body')?.value?.trim();
    if (!title || !body) { showError('Title and body are required.'); return; }
    try {
        const result = await api('POST', '/notify', { title, body });
        showSuccess(`Push sent to ${result.sent} device(s). ${result.failed ? result.failed + ' failed.' : ''}`);
    } catch (err) {
        showError('Push failed: ' + err.message);
    }
}

// ─── API ──────────────────────────────────────────────────────────────────────
async function api(method, path, body) {
    const opts = {
        method,
        headers: { 'Content-Type': 'application/json' },
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch('/api' + path, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
}

// ─── Load Themes ──────────────────────────────────────────────────────────────
async function loadThemes() {
    showLoading();
    try {
        allThemes = await api('GET', '/admin/themes');
        updateStats();
        renderThemes();
    } catch (err) {
        showError('Failed to load themes: ' + err.message);
        document.getElementById('themes-container').innerHTML =
            `<div class="empty-state"><i class="bi bi-exclamation-triangle"></i>
             <p>Could not connect to backend.<br/><small class="text-muted">Make sure MongoDB is running and the server is started.</small></p></div>`;
    }
}

// ─── Stats ────────────────────────────────────────────────────────────────────
function updateStats() {
    const total = allThemes.length;
    const active = allThemes.filter(t => t.isActive).length;
    const inactive = total - active;
    const words = allThemes.reduce((sum, t) => {
        const unique = new Set([...(t.words.easy || []), ...(t.words.medium || []), ...(t.words.hard || [])]);
        return sum + unique.size;
    }, 0);

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-active').textContent = active;
    document.getElementById('stat-inactive').textContent = inactive;
    document.getElementById('stat-words').textContent = words;
}

// ─── Render Themes ────────────────────────────────────────────────────────────
function renderThemes() {
    const query = document.getElementById('search-input').value.toLowerCase().trim();
    const showInactive = document.getElementById('show-inactive').checked;

    const filtered = allThemes.filter(t => {
        if (!showInactive && !t.isActive) return false;
        if (query && !t.title.toLowerCase().includes(query) && !t.id.includes(query)) return false;
        return true;
    });

    const container = document.getElementById('themes-container');

    if (filtered.length === 0) {
        container.innerHTML =
            `<div class="empty-state">
                <i class="bi bi-inbox"></i>
                <p>No levels found.<br/><small class="text-muted">Click "Add Level" to create one, or "Seed Medical Data" to load defaults.</small></p>
             </div>`;
        return;
    }

    container.innerHTML =
        `<div class="row g-3">${filtered.map(themeCard).join('')}</div>`;
}

function themeCard(t) {
    const easyCount = (t.words.easy || []).length;
    const mediumCount = (t.words.medium || []).length;
    const hardCount = (t.words.hard || []).length;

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
                    <button class="btn btn-sm btn-outline-danger" onclick="openDeleteModal('${t.id}', '${escHtml(t.title)}')">
                        <i class="bi bi-trash3"></i>
                    </button>
                </div>
            </div>
        </div>
    </div>`;
}

// ─── Modal: Add ───────────────────────────────────────────────────────────────
function openAddModal() {
    isEditing = false;
    document.getElementById('modal-title').textContent = 'Add Level';
    document.getElementById('edit-id-original').value = '';
    document.getElementById('field-id').value = '';
    document.getElementById('field-id').disabled = false;
    document.getElementById('field-title').value = '';
    document.getElementById('field-badge').value = '';
    document.getElementById('field-emoji').value = '';
    document.getElementById('field-order').value = '0';
    document.getElementById('field-active').checked = true;
    document.getElementById('words-easy').value = '';
    document.getElementById('words-medium').value = '';
    document.getElementById('words-hard').value = '';
    switchTab('easy', document.querySelector('.diff-tab'));
    themeModal.show();
}

// ─── Modal: Edit ──────────────────────────────────────────────────────────────
function openEditModal(t) {
    isEditing = true;
    document.getElementById('modal-title').textContent = 'Edit Level';
    document.getElementById('edit-id-original').value = t.id;
    document.getElementById('field-id').value = t.id;
    document.getElementById('field-id').disabled = true;   // ID cannot change
    document.getElementById('field-title').value = t.title;
    document.getElementById('field-badge').value = t.badge;
    document.getElementById('field-emoji').value = t.emoji || '';
    document.getElementById('field-order').value = t.order ?? 0;
    document.getElementById('field-active').checked = t.isActive;
    document.getElementById('words-easy').value = (t.words.easy || []).join(', ');
    document.getElementById('words-medium').value = (t.words.medium || []).join(', ');
    document.getElementById('words-hard').value = (t.words.hard || []).join(', ');
    switchTab('easy', document.querySelector('.diff-tab'));
    themeModal.show();
}

// ─── Save ─────────────────────────────────────────────────────────────────────
async function saveTheme() {
    const id = document.getElementById('field-id').value.trim().toLowerCase().replace(/\s+/g, '-');
    const title = document.getElementById('field-title').value.trim();
    const badge = document.getElementById('field-badge').value.trim().toUpperCase();
    const emoji = document.getElementById('field-emoji').value.trim();
    const order = parseInt(document.getElementById('field-order').value) || 0;
    const active = document.getElementById('field-active').checked;
    const easy = parseWords(document.getElementById('words-easy').value);
    const medium = parseWords(document.getElementById('words-medium').value);
    const hard = parseWords(document.getElementById('words-hard').value);

    if (!id || !title || !badge) {
        showError('ID, Title and Badge are required.');
        return;
    }

    const payload = { id, title, badge, emoji, order, isActive: active, words: { easy, medium, hard } };

    try {
        if (isEditing) {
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

// ─── Toggle Active ────────────────────────────────────────────────────────────
async function toggleActive(id, value) {
    try {
        await api('PUT', `/admin/themes/${id}`, { isActive: value });
        const t = allThemes.find(x => x.id === id);
        if (t) t.isActive = value;
        updateStats();
        renderThemes();
    } catch (err) {
        showError(err.message);
        await loadThemes(); // re-sync
    }
}

// ─── Delete ───────────────────────────────────────────────────────────────────
function openDeleteModal(id, name) {
    deleteTarget = id;
    document.getElementById('delete-name').textContent = name;
    deleteModal.show();
}

async function confirmDelete() {
    if (!deleteTarget) return;
    try {
        await api('DELETE', `/admin/themes/${deleteTarget}`);
        showSuccess('Level deleted.');
        deleteModal.hide();
        await loadThemes();
    } catch (err) {
        showError(err.message);
    } finally {
        deleteTarget = null;
    }
}

// ─── Seed ─────────────────────────────────────────────────────────────────────
async function seedData() {
    try {
        const result = await api('POST', '/admin/seed');
        const created = result.results.filter(r => r.status === 'created').length;
        const skipped = result.results.filter(r => r.status !== 'created').length;
        showSuccess(`Seed done: ${created} created, ${skipped} already existed.`);
        await loadThemes();
    } catch (err) {
        showError('Seed failed: ' + err.message);
    }
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
function switchTab(name, btn) {
    ['easy', 'medium', 'hard'].forEach(d => {
        document.getElementById('tab-' + d).style.display = d === name ? '' : 'none';
    });
    document.querySelectorAll('.diff-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function parseWords(text) {
    return text.split(',').map(w => w.trim().toUpperCase()).filter(Boolean);
}

function escHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function showLoading() {
    document.getElementById('themes-container').innerHTML =
        `<div class="spinner-overlay"><div class="spinner-border text-primary" role="status"></div></div>`;
}

function showSuccess(msg) {
    toast(msg, 'success', 'bi-check-circle-fill');
}

function showError(msg) {
    toast(msg, 'error', 'bi-exclamation-circle-fill');
}

function toast(msg, type, icon) {
    const el = document.createElement('div');
    el.className = `toast-msg ${type}`;
    el.innerHTML = `<i class="bi ${icon}" style="color:${type === 'success' ? '#43a047' : '#e53935'}"></i> ${escHtml(msg)}`;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => el.remove(), 3500);
}
