/**
 * TPS Wates - Admin JavaScript
 * Central data management + UI utilities
 */

// ============================================================
// DATA STORE - Load once on first access
// ============================================================
const TPS = (function () {
  const STORAGE_KEY = 'tps_wates_data';
  let _data = null;
  let _loaded = false;
  let _loadPromise = null;

  function saveToStorage() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(_data)); } catch (e) { console.warn('Storage error:', e); }
  }

  function loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  async function loadData() {
    if (_loaded && _data) return _data;
    if (_loadPromise) return _loadPromise;

    _loadPromise = (async () => {
      // Try localStorage first
      const stored = loadFromStorage();
      if (stored) {
        _data = stored;
        _loaded = true;
        return _data;
      }
      // Fallback: fetch JSON (may fail in file://, use default)
      try {
        const basePath = getBasePath();
        const resp = await fetch(basePath + 'data/data.json');
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        _data = await resp.json();
        saveToStorage();
        _loaded = true;
        return _data;
      } catch (e) {
        console.warn('Could not fetch data.json, using defaults:', e.message);
        _data = getDefaultData();
        saveToStorage();
        _loaded = true;
        return _data;
      }
    })();

    return _loadPromise;
  }

  function getBasePath() {
    const path = window.location.pathname;
    const parts = path.split('/');
    parts.pop(); // remove filename
    const dir = parts.join('/');
    if (dir) return window.location.origin + dir + '/';
    return window.location.origin + '/';
  }

  function get() { return _data; }

  function save() { saveToStorage(); }

  function reset() {
    localStorage.removeItem(STORAGE_KEY);
    _data = null;
    _loaded = false;
    _loadPromise = null;
  }

  // Helpers
  function genId(prefix) {
    return prefix + Date.now().toString(36).toUpperCase();
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function formatCurrency(n) {
    if (n === undefined || n === null || isNaN(n)) return 'Rp 0';
    return 'Rp ' + Number(n).toLocaleString('id-ID');
  }

  function formatNumber(n) {
    if (n === undefined || n === null || isNaN(n)) return '0';
    return Number(n).toLocaleString('id-ID');
  }

  function formatDate(d) {
    if (!d) return '-';
    const dt = new Date(d + 'T00:00:00');
    return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  // Cross-reference helpers
  function getNamaById(id) {
    if (!_data) return id;
    const n = _data.nama_sampah.find(x => x.id === id);
    return n ? n.nama : id;
  }

  function getJenisByNamaId(namaId) {
    if (!_data) return '-';
    const n = _data.nama_sampah.find(x => x.id === namaId);
    if (!n) return '-';
    const j = _data.jenis_sampah.find(x => x.id === n.jenis_id);
    return j ? j.nama : '-';
  }

  function getHargaByNamaId(namaId) {
    if (!_data) return 0;
    const h = _data.harga_sampah.find(x => x.nama_id === namaId && x.aktif);
    return h ? h.harga_per_kg : 0;
  }

  function getBankById(id) {
    if (!_data) return id;
    const b = _data.bank_sampah_mitra.find(x => x.id === id);
    return b ? b.nama : id;
  }

  return {
    loadData, get, save, reset, genId, today,
    formatCurrency, formatNumber, formatDate,
    getNamaById, getJenisByNamaId, getHargaByNamaId, getBankById
  };
})();

// ============================================================
// UI UTILITIES
// ============================================================
const UI = {
  // Toast notification
  toast(msg, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `<span>${icon}</span><span>${msg}</span>`;
    container.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(100%)'; t.style.transition = 'all 0.3s'; setTimeout(() => t.remove(), 350); }, 3000);
  },

  // Modal helpers
  openModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.add('active');
  },
  closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.remove('active');
  },
  closeAllModals() {
    document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
  },

  // Confirm dialog
  confirm(msg, cb) {
    if (window.confirm(msg)) cb();
  },

  // Format helpers
  rupiahInput(el) {
    el.addEventListener('input', function () {
      let v = this.value.replace(/\D/g, '');
      this.value = v;
    });
  }
};

// ============================================================
// SIDEBAR & NAVIGATION
// ============================================================
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const toggleBtn = document.getElementById('btn-menu-toggle');

  if (!sidebar) return;

  // Mobile toggle
  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      sidebar.classList.toggle('open');
      if (overlay) overlay.classList.toggle('active');
    });
  }

  // Overlay close
  if (overlay) {
    overlay.addEventListener('click', function () {
      sidebar.classList.remove('open');
      overlay.classList.remove('active');
    });
  }

  // Collapsible groups
  document.querySelectorAll('.nav-group-toggle').forEach(function (toggle) {
    toggle.addEventListener('click', function () {
      const target = this.dataset.target;
      const sub = document.getElementById(target);
      if (!sub) return;
      this.classList.toggle('open');
      sub.classList.toggle('open');
    });
  });

  // Set active menu item based on current page
  const currentPage = window.location.pathname.split('/').pop() || 'admin.html';
  document.querySelectorAll('.nav-item[data-page]').forEach(function (item) {
    if (item.dataset.page === currentPage) {
      item.classList.add('active');
      // Open parent group if needed
      const sub = item.closest('.nav-sub-group');
      if (sub) {
        sub.classList.add('open');
        const toggle = document.querySelector(`[data-target="${sub.id}"]`);
        if (toggle) toggle.classList.add('open');
      }
    }
  });

  // Set topbar title
  const titleEl = document.getElementById('page-title');
  const subtitleEl = document.getElementById('page-subtitle');
  const activeItem = document.querySelector('.nav-item.active');
  if (activeItem && titleEl) {
    titleEl.textContent = activeItem.dataset.title || activeItem.querySelector('.nav-label')?.textContent || '';
  }
  if (subtitleEl) {
    subtitleEl.textContent = 'TPS Kelurahan Wates, Mojokerto';
  }

  // Date display
  const dateEl = document.getElementById('topbar-date');
  if (dateEl) {
    const now = new Date();
    const opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
    dateEl.textContent = now.toLocaleDateString('id-ID', opts);
  }
}

// ============================================================
// SIDEBAR HTML - shared across all admin pages
// ============================================================
function renderSidebar() {
  return `
<aside class="sidebar" id="sidebar">
  <div class="sidebar-brand">
    <div class="brand-icon">♻️</div>
    <div class="brand-text">
      <div class="brand-name">TPS Kel. Wates</div>
      <div class="brand-sub">Admin Dashboard</div>
    </div>
  </div>

  <nav class="sidebar-nav">
    <div class="nav-section-label">Menu Utama</div>
    <a href="admin.html" class="nav-item" data-page="admin.html" data-title="Dashboard">
      <span class="nav-icon">📊</span>
      <span class="nav-label">Dashboard</span>
    </a>

    <div class="nav-section-label">TPS Operasional</div>
    <a href="tps-masuk.html" class="nav-item" data-page="tps-masuk.html" data-title="Sampah Masuk TPS">
      <span class="nav-icon">🚛</span>
      <span class="nav-label">Sampah Masuk TPS</span>
    </a>
    <a href="hasil-pilah.html" class="nav-item" data-page="hasil-pilah.html" data-title="Hasil Pilah Sampah">
      <span class="nav-icon">⚖️</span>
      <span class="nav-label">Hasil Pilah Sampah</span>
    </a>
    <a href="rekap-sampah.html" class="nav-item" data-page="rekap-sampah.html" data-title="Rekap Bank Sampah">
      <span class="nav-icon">📋</span>
      <span class="nav-label">Rekap Bank Sampah</span>
    </a>
    <a href="galeri-admin.html" class="nav-item" data-page="galeri-admin.html" data-title="Galeri Dokumentasi">
      <span class="nav-icon">🖼️</span>
      <span class="nav-label">Galeri Dokumentasi</span>
    </a>

    <div class="nav-section-label">Master Data</div>
    <div class="nav-group-toggle" data-target="sub-master">
      <span class="nav-icon">🗂️</span>
      <span class="nav-label">Master Data</span>
      <span class="chevron">▾</span>
    </div>
    <div class="nav-sub-group" id="sub-master">
      <a href="bank-sampah.html" class="nav-item" data-page="bank-sampah.html" data-title="Bank Sampah Mitra">
        <span class="nav-icon">🏦</span>
        <span class="nav-label">Bank Sampah Mitra</span>
      </a>
      <a href="jenis-sampah.html" class="nav-item" data-page="jenis-sampah.html" data-title="Jenis Sampah">
        <span class="nav-icon">🏷️</span>
        <span class="nav-label">Jenis Sampah</span>
      </a>
      <a href="nama-sampah.html" class="nav-item" data-page="nama-sampah.html" data-title="Nama Sampah">
        <span class="nav-icon">📝</span>
        <span class="nav-label">Nama Sampah</span>
      </a>
      <a href="harga-sampah.html" class="nav-item" data-page="harga-sampah.html" data-title="Harga Sampah">
        <span class="nav-icon">💰</span>
        <span class="nav-label">Harga Sampah</span>
      </a>
    </div>
  </nav>

  <div class="sidebar-footer">
    <div class="user-avatar">A</div>
    <div class="user-info">
      <div class="user-name">Admin TPS</div>
      <div class="user-role">Super Admin</div>
    </div>
  </div>
</aside>`;
}

// ============================================================
// TOPBAR HTML
// ============================================================
function renderTopbar(title = 'Dashboard', subtitle = 'TPS Kelurahan Wates') {
  return `
<div class="topbar">
  <div class="topbar-left">
    <button class="btn-menu-toggle" id="btn-menu-toggle">☰</button>
    <div>
      <div class="page-title" id="page-title">${title}</div>
      <div class="page-subtitle" id="page-subtitle">${subtitle}</div>
    </div>
  </div>
  <div class="topbar-right">
    <div class="topbar-date" id="topbar-date"></div>
    <div class="badge-admin">👤 Admin TPS</div>
    <a href="index.html" class="btn btn-ghost btn-sm">🌐 Lihat Website</a>
  </div>
</div>`;
}

// ============================================================
// SIMPLE CANVAS CHARTS (no external libs)
// ============================================================
const Charts = {
  drawBarChart(canvasId, labels, values, colors) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.offsetWidth || 400;
    const H = canvas.offsetHeight || 200;
    canvas.width = W;
    canvas.height = H;

    const pad = { top: 30, right: 20, bottom: 40, left: 50 };
    const chartW = W - pad.left - pad.right;
    const chartH = H - pad.top - pad.bottom;
    const maxVal = Math.max(...values, 1);
    const barW = Math.min(chartW / labels.length * 0.6, 60);
    const gap = chartW / labels.length;

    ctx.clearRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + chartH - (chartH * i / 4);
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(W - pad.right, y); ctx.stroke();
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '10px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(TPS.formatNumber(Math.round(maxVal * i / 4)), pad.left - 5, y + 3);
    }

    // Bars
    values.forEach(function (val, i) {
      const barH = val / maxVal * chartH;
      const x = pad.left + gap * i + (gap - barW) / 2;
      const y = pad.top + chartH - barH;

      const grad = ctx.createLinearGradient(0, y, 0, y + barH);
      grad.addColorStop(0, colors[i % colors.length]);
      grad.addColorStop(1, colors[i % colors.length] + '88');
      ctx.fillStyle = grad;

      // Rounded top
      const r = Math.min(6, barW / 3);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + barW - r, y);
      ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
      ctx.lineTo(x + barW, y + barH);
      ctx.lineTo(x, y + barH);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.fill();

      // Value label
      ctx.fillStyle = '#374151';
      ctx.font = '10px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(val % 1 === 0 ? val : val.toFixed(1), x + barW / 2, y - 6);

      // X label
      ctx.fillStyle = '#6B7280';
      ctx.fillText(labels[i], x + barW / 2, H - 10);
    });
  },

  drawDonutChart(canvasId, values, colors, total) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.offsetWidth || 120;
    canvas.width = size;
    canvas.height = size;

    const cx = size / 2, cy = size / 2;
    const r = size * 0.38;
    const innerR = r * 0.6;
    let angle = -Math.PI / 2;
    const sum = values.reduce((a, b) => a + b, 0) || 1;

    ctx.clearRect(0, 0, size, size);

    values.forEach(function (val, i) {
      const slice = (val / sum) * 2 * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, angle, angle + slice);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      angle += slice;
    });

    // Inner circle (donut hole)
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, 2 * Math.PI);
    ctx.fillStyle = '#fff';
    ctx.fill();
  },

  drawLineChart(canvasId, labels, datasets) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.offsetWidth || 500;
    const H = canvas.offsetHeight || 180;
    canvas.width = W;
    canvas.height = H;

    const pad = { top: 20, right: 20, bottom: 32, left: 55 };
    const chartW = W - pad.left - pad.right;
    const chartH = H - pad.top - pad.bottom;

    const allVals = datasets.flatMap(d => d.values);
    const maxVal = Math.max(...allVals, 1);

    ctx.clearRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + chartH - (chartH * i / 4);
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(W - pad.right, y); ctx.stroke();
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '10px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(TPS.formatNumber(Math.round(maxVal * i / 4)), pad.left - 5, y + 3);
    }

    // X labels
    labels.forEach(function (lbl, i) {
      const x = pad.left + (i / (labels.length - 1 || 1)) * chartW;
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '10px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, x, H - 8);
    });

    // Lines
    datasets.forEach(function (ds) {
      ctx.beginPath();
      ds.values.forEach(function (val, i) {
        const x = pad.left + (i / (labels.length - 1 || 1)) * chartW;
        const y = pad.top + chartH - (val / maxVal) * chartH;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = ds.color;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Area fill
      const lastX = pad.left + chartW;
      const firstX = pad.left;
      ctx.lineTo(lastX, pad.top + chartH);
      ctx.lineTo(firstX, pad.top + chartH);
      ctx.closePath();
      ctx.fillStyle = ds.color + '18';
      ctx.fill();

      // Dots
      ds.values.forEach(function (val, i) {
        const x = pad.left + (i / (labels.length - 1 || 1)) * chartW;
        const y = pad.top + chartH - (val / maxVal) * chartH;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, 2 * Math.PI);
        ctx.fillStyle = ds.color;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    });
  }
};

// ============================================================
// GENERIC CRUD UTILS
// ============================================================
function buildTableRows(items, columns, actions) {
  if (!items || items.length === 0) {
    return `<tr><td colspan="${columns.length + 1}" class="text-center text-muted" style="padding:32px">Belum ada data</td></tr>`;
  }
  return items.map(function (item) {
    const cells = columns.map(function (col) {
      let val = item[col.key];
      if (col.format) val = col.format(val, item);
      return `<td>${val !== undefined && val !== null ? val : '-'}</td>`;
    }).join('');
    const actionBtns = actions.map(function (a) {
      return `<button class="${a.cls}" onclick="${a.fn}('${item.id}')" title="${a.label}">${a.icon}</button>`;
    }).join('');
    return `<tr>${cells}<td><div class="td-actions">${actionBtns}</div></td></tr>`;
  }).join('');
}

// ============================================================
// PAGE INIT - called by each page
// ============================================================
window.addEventListener('DOMContentLoaded', async function () {
  // Inject sidebar and topbar if placeholders exist
  const sidebarPlaceholder = document.getElementById('sidebar-placeholder');
  if (sidebarPlaceholder) {
    sidebarPlaceholder.outerHTML = renderSidebar();
  }
  const topbarPlaceholder = document.getElementById('topbar-placeholder');
  if (topbarPlaceholder) {
    topbarPlaceholder.outerHTML = renderTopbar();
  }

  // Load data
  await TPS.loadData();

  // Init sidebar behaviour
  initSidebar();

  // Call page-specific init if defined
  if (typeof pageInit === 'function') {
    pageInit();
  }
});
