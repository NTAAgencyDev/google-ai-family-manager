// ============================================
// APP - Main Application Controller
// ============================================

const App = {
  currentPage: 'dashboard',
  editingProductIndex: null,

  init() {
    DataManager.init();
    
    // Load Theme
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      const btn = document.getElementById('theme-toggle');
      if (btn) btn.textContent = '☀️';
    }

    this._bindNavigation();
    this._bindGlobalEvents();
    
    // Check Authentication state
    if (SheetsAPI.isAuthenticated()) {
      this._showApp();
    } else {
      this._showLogin();
    }
  },

  _showApp() {
    const loginEl = document.getElementById('login-screen');
    const appEl = document.getElementById('app-layout');
    if (loginEl) loginEl.style.display = 'none';
    if (appEl) appEl.style.display = 'flex';
    this._handleHash();
    this.updateBadges();
    this._initSheetSync();
  },

  _showLogin() {
    const loginEl = document.getElementById('login-screen');
    const appEl = document.getElementById('app-layout');
    if (loginEl) loginEl.style.display = 'flex';
    if (appEl) appEl.style.display = 'none';
    setTimeout(() => document.getElementById('login-pwd-input')?.focus(), 100);
  },

  async handleLogin() {
    const pwdInput = document.getElementById('login-pwd-input');
    const btnText = document.querySelector('#login-submit-btn .btn-text');
    const btnLoader = document.querySelector('#login-submit-btn .btn-loader');
    const errorMsg = document.getElementById('login-error');
    const pwd = pwdInput ? pwdInput.value.trim() : '';

    if (!pwd) {
      errorMsg.textContent = 'Vui lòng nhập mật khẩu Admin!';
      errorMsg.style.display = 'block';
      this._shakeLogin();
      return;
    }

    const savedLocalPwd = DataManager.getSetting('adminPassword');
    if (savedLocalPwd && pwd !== savedLocalPwd) {
      errorMsg.textContent = '❌ Mật khẩu Admin không chính xác!';
      errorMsg.style.display = 'block';
      this._shakeLogin();
      return;
    }

    btnText.style.display = 'none';
    btnLoader.style.display = 'inline-block';
    errorMsg.style.display = 'none';
    document.getElementById('login-submit-btn').disabled = true;

    SheetsAPI.setPassword(pwd, true);

    try {
      if (SheetsAPI.isConnected()) {
        await SheetsAPI.fullPull();
        const remotePwd = DataManager.getSetting('adminPassword');
        if (remotePwd && pwd !== remotePwd) {
          throw new Error('Unauthorized: Sai mật khẩu Admin');
        }
        if (!remotePwd) {
          // Lần đầu tiên đăng nhập khi chưa có mật khẩu trên Sheet -> lưu mật khẩu này làm mật khẩu Admin
          DataManager.setSetting('adminPassword', pwd);
          SheetsAPI.queueSync(() => SheetsAPI.fullSync());
        }
      }
      sessionStorage.setItem('gaf_auth_session', '1');
      Utils.showToast('🔓 Đăng nhập hệ thống thành công!', 'success');
      this._showApp();
    } catch (err) {
      if (String(err.message).includes('Unauthorized') || String(err.message).includes('Sai mật khẩu')) {
        SheetsAPI.setPassword('');
        sessionStorage.removeItem('gaf_auth_session');
        errorMsg.textContent = '❌ Mật khẩu Admin không đúng!';
      } else {
        errorMsg.textContent = '❌ Lỗi kết nối: ' + err.message;
      }
      errorMsg.style.display = 'block';
      this._shakeLogin();
    } finally {
      btnText.style.display = 'inline-block';
      btnLoader.style.display = 'none';
      document.getElementById('login-submit-btn').disabled = false;
    }
  },

  _shakeLogin() {
    const card = document.querySelector('.login-card');
    if (!card) return;
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
  },

  toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    const btn = document.getElementById('theme-toggle');
    
    if (newTheme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      btn.textContent = '☀️';
    } else {
      document.documentElement.removeAttribute('data-theme');
      btn.textContent = '🌙';
    }
    
    localStorage.setItem('theme', newTheme);
  },

  handleLogout() {
    SheetsAPI.setPassword('');
    sessionStorage.removeItem('gaf_auth_session');
    const pwdInput = document.getElementById('login-pwd-input');
    if (pwdInput) pwdInput.value = '';
    const errEl = document.getElementById('login-error');
    if (errEl) errEl.style.display = 'none';
    Utils.showToast('🔒 Đã khoá và đăng xuất khỏi phiên làm việc', 'info');
    this._showLogin();
  },

  // --- Google Sheets auto-sync on startup ---
  async _initSheetSync() {
    if (!SheetsAPI.isConnected()) {
      SheetsAPI._updateSyncUI('idle');
      return;
    }
    const hasCached = DataManager.getOrders().length > 0 || DataManager.getAccounts().length > 0;
    if (!hasCached) {
      this._showSkeleton(this.currentPage);
    }
    try {
      SheetsAPI._updateSyncUI('syncing');
      await SheetsAPI.fullPull();
      const remotePwd = DataManager.getSetting('adminPassword');
      if (remotePwd && SheetsAPI.getPassword() !== remotePwd) {
        SheetsAPI.setPassword('');
        sessionStorage.removeItem('gaf_auth_session');
        this._showLogin();
        return;
      }
      SheetsAPI._updateSyncUI('connected');
      // Re-render current page with fresh data
      this._renderPage(this.currentPage);
      this.updateBadges();
    } catch (err) {
      console.error('Auto-sync failed:', err);
      if (String(err.message).includes('Unauthorized')) {
        SheetsAPI.setPassword('');
        sessionStorage.removeItem('gaf_auth_session');
        this._showLogin();
        return;
      }
      SheetsAPI._updateSyncUI('error');
      if (!hasCached) this._renderPage(this.currentPage);
    }
  },

  _showSkeleton(page) {
    const target = document.getElementById(`page-${page}`);
    if (!target) return;
    if (page === 'dashboard') {
      target.innerHTML = `
        <div class="stats-grid">
          ${Array(5).fill('<div class="stat-card glass-panel"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-value"></div><div class="skeleton skeleton-line"></div></div>').join('')}
        </div>
        <div class="dashboard-charts">
          <div class="card glass-panel"><div class="card-body"><div class="skeleton skeleton-chart"></div></div></div>
          <div class="card glass-panel"><div class="card-body"><div class="skeleton skeleton-chart"></div></div></div>
        </div>
      `;
    } else {
      target.innerHTML = `
        <div class="card glass-panel" style="padding:20px;">
          <div class="skeleton skeleton-title" style="width:240px;margin-bottom:18px;"></div>
          ${Array(6).fill('<div class="skeleton skeleton-row"></div>').join('')}
        </div>
      `;
    }
  },

  // --- Navigation ---
  navigate(page) {
    this.currentPage = page;
    window.location.hash = page;

    // Update nav active state
    document.querySelectorAll('.nav-item[data-page]').forEach(el => {
      el.classList.toggle('active', el.dataset.page === page);
    });

    // Keep the parent group of the active page expanded.
    document.querySelectorAll('.nav-group').forEach(group => {
      const containsActivePage = !!group.querySelector(`.nav-item[data-page="${page}"]`);
      group.classList.toggle('open', containsActivePage);
      group.classList.toggle('has-active', containsActivePage);
      group.querySelector('.nav-group-toggle')?.setAttribute('aria-expanded', String(containsActivePage));
    });

    // Show/hide pages
    document.querySelectorAll('.page-section').forEach(el => {
      el.classList.toggle('active', el.id === `page-${page}`);
    });

    // Update title
    const titles = {
      dashboard: '📊 Tổng quan',
      orders: '📋 Quản lý đơn hàng',
      accounts: '👤 Tài khoản Quản lý',
      renewals: '⏳ Quản lý gia hạn',
      warranty: '🛡️ Quản lý bảo hành',
      settings: '⚙️ Cài đặt',
    };
    document.getElementById('page-title').textContent = titles[page] || '';
    const globalSearch = document.getElementById('global-search');
    if (globalSearch) {
      globalSearch.placeholder = 'Tìm đơn hàng, email, TK...';
    }

    // Render page
    this._renderPage(page);

    // Close mobile sidebar
    document.querySelector('.sidebar')?.classList.remove('open');
  },

  _renderPage(page) {
    switch (page) {
      case 'dashboard':
        Dashboard.render();
        break;
      case 'orders':
        Orders.render();
        break;
      case 'accounts':
        Accounts.render();
        break;
      case 'renewals':
        Renewals.render();
        break;
      case 'warranty':
        Warranty.render();
        break;
      case 'settings':
        this._renderSettings();
        break;
    }
  },

  _handleHash() {
    let hash = window.location.hash.slice(1) || 'dashboard';

    this.navigate(hash);
  },

  _bindNavigation() {
    document.querySelectorAll('.nav-item[data-page]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        this.navigate(el.dataset.page);
      });
    });

    document.querySelectorAll('.nav-group-toggle').forEach(toggle => {
      toggle.addEventListener('click', () => {
        const group = toggle.closest('.nav-group');
        const willOpen = !group.classList.contains('open');
        document.querySelectorAll('.nav-group').forEach(item => {
          item.classList.remove('open');
          item.querySelector('.nav-group-toggle')?.setAttribute('aria-expanded', 'false');
        });
        group.classList.toggle('open', willOpen);
        toggle.setAttribute('aria-expanded', String(willOpen));
      });
    });

    window.addEventListener('hashchange', () => this._handleHash());
  },

  _bindGlobalEvents() {
    // Mobile menu toggle
    const menuToggle = document.getElementById('menu-toggle');
    if (menuToggle) {
      menuToggle.addEventListener('click', () => {
        document.querySelector('.sidebar').classList.toggle('open');
      });
    }

    // Close sidebar on overlay click (mobile)
    document.addEventListener('click', (e) => {
      const sidebar = document.querySelector('.sidebar');
      const menuBtn = document.getElementById('menu-toggle');
      if (sidebar?.classList.contains('open') &&
        !sidebar.contains(e.target) &&
        !menuBtn?.contains(e.target)) {
        sidebar.classList.remove('open');
      }
    });

    // Modal close on overlay click
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.classList.remove('active');
        }
      });
    });

    // ESC key closes modals & Ctrl+K opens Command Palette
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const cmdModal = document.getElementById('cmd-palette-modal');
        if (cmdModal && cmdModal.classList.contains('active')) {
          this.closeCommandPalette();
        } else {
          this.openCommandPalette();
        }
        return;
      }
      if (e.key === 'Escape') {
        this.closeCustomerDrawer();
        document.querySelectorAll('.modal-overlay.active').forEach(m => {
          m.classList.remove('active');
        });
        return;
      }

      // Ctrl+Enter / Cmd+Enter saves active modal
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (document.getElementById('order-modal')?.classList.contains('active')) {
          e.preventDefault();
          Orders.saveOrder();
        } else if (document.getElementById('account-modal')?.classList.contains('active')) {
          e.preventDefault();
          Accounts.saveAccount();
        } else if (document.getElementById('product-modal')?.classList.contains('active')) {
          e.preventDefault();
          this.saveProduct();
        }
        return;
      }

      // Ignore single-key shortcuts when typing or when modal/drawer is open
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
      const hasOpenOverlay = !!document.querySelector('.modal-overlay.active') || document.getElementById('customer-drawer-overlay')?.classList.contains('active');
      if (isTyping || hasOpenOverlay || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        Orders.openModal();
        return;
      }

      const pageShortcuts = {
        '1': 'dashboard',
        '2': 'orders',
        '3': 'accounts',
        '4': 'renewals',
        '5': 'warranty',
        '6': 'settings',
      };
      if (pageShortcuts[e.key]) {
        e.preventDefault();
        this.navigate(pageShortcuts[e.key]);
      }
    });

    // Warn before closing tab if Sheets sync queue is still pending
    window.addEventListener('beforeunload', (e) => {
      if (typeof SheetsAPI !== 'undefined' && SheetsAPI.hasPendingSync && SheetsAPI.hasPendingSync()) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    // Command Palette input & keyboard navigation
    const cmdInput = document.getElementById('cmd-palette-input');
    if (cmdInput) {
      cmdInput.addEventListener('input', () => {
        this._cmdSelectedIdx = 0;
        this._renderCommandResults(cmdInput.value);
      });
      cmdInput.addEventListener('keydown', (e) => {
        const items = this._cmdItems || [];
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (items.length > 0) {
            this._cmdSelectedIdx = (this._cmdSelectedIdx + 1) % items.length;
            this._highlightCommandItem();
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (items.length > 0) {
            this._cmdSelectedIdx = (this._cmdSelectedIdx - 1 + items.length) % items.length;
            this._highlightCommandItem();
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (items.length > 0) {
            this._executeCommandItem(this._cmdSelectedIdx || 0);
          }
        }
      });
    }
  },

  _cmdItems: [],
  _cmdSelectedIdx: 0,

  openCommandPalette() {
    const modal = document.getElementById('cmd-palette-modal');
    const input = document.getElementById('cmd-palette-input');
    if (!modal || !input) return;
    modal.classList.add('active');
    input.value = '';
    this._cmdSelectedIdx = 0;
    this._renderCommandResults('');
    setTimeout(() => input.focus(), 40);
  },

  closeCommandPalette() {
    const modal = document.getElementById('cmd-palette-modal');
    if (modal) modal.classList.remove('active');
  },

  openCustomerDrawer(email) {
    const cleanEmail = (email || '').trim();
    if (!cleanEmail) return;
    const overlay = document.getElementById('customer-drawer-overlay');
    const titleEl = document.getElementById('customer-drawer-email');
    const bodyEl = document.getElementById('customer-drawer-body');
    if (!overlay || !titleEl || !bodyEl) return;

    titleEl.textContent = cleanEmail;

    const products = DataManager.getProducts();
    const accounts = DataManager.getAccounts();
    const allOrders = DataManager.getOrders()
      .filter(o => (o.email || '').trim().toLowerCase() === cleanEmail.toLowerCase())
      .sort((a, b) => {
        const da = Utils.parseVietnameseDate(a.orderDate) || new Date(0);
        const db = Utils.parseVietnameseDate(b.orderDate) || new Date(0);
        return db - da;
      });

    const paidOrders = allOrders.filter(o => o.status === 'Đã thanh toán');
    const totalSpent = paidOrders.reduce((sum, o) => {
      const refunded = o.refundStatus === 'refunded' ? (Number(o.refundAmount) || 0) : 0;
      return sum + Math.max(0, (Number(o.price) || 0) - refunded);
    }, 0);

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const activeCount = paidOrders.filter(o => {
      const d = Utils.parseVietnameseDate(o.orderDate);
      if (!d || isNaN(d)) return false;
      const prod = Utils.findProductByLabel(products, o.product);
      const months = Utils.parsePlanMonths(o.product) || (prod && prod.duration ? prod.duration : 1);
      const exp = new Date(d);
      exp.setDate(exp.getDate() + months * 30);
      return exp >= now;
    }).length;

    bodyEl.innerHTML = `
      <div class="customer-summary-grid">
        <div class="customer-stat-box">
          <div class="customer-stat-label">Tổng đơn</div>
          <div class="customer-stat-val">${allOrders.length}</div>
        </div>
        <div class="customer-stat-box">
          <div class="customer-stat-label">Đang hiệu lực</div>
          <div class="customer-stat-val" style="color:#10b981">${activeCount}</div>
        </div>
        <div class="customer-stat-box">
          <div class="customer-stat-label">Tổng chi tiêu</div>
          <div class="customer-stat-val" style="color:var(--accent-primary)">${Utils.formatCurrency(totalSpent)}</div>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin:16px 0 10px;">
        <strong style="font-size:13px;">📜 Lịch sử đơn hàng (${allOrders.length})</strong>
        <button type="button" class="btn btn-secondary" style="padding:4px 10px;font-size:12px;" onclick="navigator.clipboard?.writeText('${Utils.escapeHtml(cleanEmail).replace(/'/g, "\\'")}');Utils.showToast('Đã copy email khách','info')">📋 Copy Email</button>
      </div>

      <div class="customer-order-list">
        ${allOrders.length === 0 ? '<div class="text-muted text-center" style="padding:24px;">Không có đơn hàng nào</div>' : allOrders.map(o => {
          const prod = Utils.findProductByLabel(products, o.product);
          const tier = Utils.getOrderTier(o, products);
          const acc = accounts.find(a => a._id === o.accId);
          const accText = acc ? `#${acc.accNumber} (${acc.email})` : (o.accNumber ? `#${o.accNumber}` : 'Chưa gán');

          let expHtml = '';
          const d = Utils.parseVietnameseDate(o.orderDate);
          if (d && !isNaN(d)) {
            const months = Utils.parsePlanMonths(o.product) || (prod && prod.duration ? prod.duration : 1);
            const exp = new Date(d);
            exp.setDate(exp.getDate() + months * 30);
            const diff = Math.ceil((exp - now) / 86400000);
            const expColor = diff < 0 ? '#ef4444' : diff <= 7 ? '#f59e0b' : '#10b981';
            expHtml = `<span style="color:${expColor};font-weight:600;">${Utils.formatDate(exp)} (${diff < 0 ? `quá hạn ${Math.abs(diff)}n` : `còn ${diff}n`})</span>`;
          }

          return `
            <div class="customer-order-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong>${Utils.escapeHtml(o.madon || '—')}</strong>
                  ${Utils.getTierBadgeHtml(tier)}
                  <span class="badge badge-purple">${Utils.escapeHtml(o.product || '')}</span>
                </div>
                <span class="badge ${o.status === 'Đã thanh toán' ? 'badge-success' : 'badge-warning'}">${Utils.escapeHtml(o.status || '')}</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:8px;display:grid;gap:4px;">
                <div>📅 Đặt: <strong>${Utils.formatDate(o.orderDate)}</strong> ${expHtml ? `• Hết hạn: ${expHtml}` : ''}</div>
                <div>👤 Acc: <strong>${Utils.escapeHtml(accText)}</strong> • 🏪 ${Utils.escapeHtml(o.platform || '—')} • 💵 <strong>${Utils.formatCurrency(o.price || 0)}</strong></div>
                ${o.note ? `<div>📝 ${Utils.escapeHtml(o.note)}</div>` : ''}
              </div>
              <div style="display:flex;gap:6px;margin-top:10px;justify-content:flex-end;">
                <button type="button" class="btn btn-secondary" style="padding:4px 10px;font-size:12px;" onclick="App.closeCustomerDrawer();Orders.openModal('${o._id}')">✏️ Chi tiết / Sửa</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    overlay.classList.add('active');
  },

  closeCustomerDrawer() {
    document.getElementById('customer-drawer-overlay')?.classList.remove('active');
  },

  _renderCommandResults(rawQuery) {
    const container = document.getElementById('cmd-palette-results');
    if (!container) return;
    const q = (rawQuery || '').trim().toLowerCase();
    const items = [];

    const navPages = [
      { type: 'page', page: 'dashboard', icon: '📊', title: 'Tổng quan', sub: 'Xem thống kê doanh thu & slot' },
      { type: 'page', page: 'orders', icon: '📋', title: 'Quản lý đơn hàng', sub: 'Danh sách & thêm đơn hàng' },
      { type: 'page', page: 'accounts', icon: '👤', title: 'Tài khoản Quản lý', sub: 'Quản lý Acc mẹ & slot Family' },
      { type: 'page', page: 'renewals', icon: '⏳', title: 'Quản lý gia hạn', sub: 'Đơn sắp hết hạn & quá hạn' },
      { type: 'page', page: 'warranty', icon: '🛡️', title: 'Quản lý bảo hành', sub: 'Theo dõi thời hạn bảo hành' },
      { type: 'page', page: 'settings', icon: '⚙️', title: 'Cài đặt', sub: 'Gói dịch vụ, nền tảng & Google Sheets' },
    ];

    if (!q) {
      navPages.forEach(p => items.push(p));
    } else {
      // 1. Matching Orders
      const orders = DataManager.getOrders();
      const matchedOrders = orders.filter(o =>
        (o.email || '').toLowerCase().includes(q) ||
        (o.madon || '').toLowerCase().includes(q) ||
        (o.platform || '').toLowerCase().includes(q) ||
        (o.note || '').toLowerCase().includes(q)
      ).slice(0, 8);

      matchedOrders.forEach(o => {
        const tier = Utils.getOrderTier(o, DataManager.getProducts());
        const tierIcon = tier === 'plus' ? '⚡' : '💎';
        items.push({
          type: 'order',
          query: o.madon || o.email,
          icon: '📋',
          title: `${o.email || '(Không có email)'}${o.madon ? ` • ${o.madon}` : ''}`,
          sub: `${tierIcon} ${o.product || ''} • ${Utils.formatCurrency(o.price)} • ${o.status || ''}`,
          badge: 'Đơn hàng'
        });
      });

      // 2. Matching Accounts
      const accounts = DataManager.getAccounts();
      const matchedAccs = accounts.filter(a =>
        (a.email || '').toLowerCase().includes(q) ||
        (`#${a.accNumber}`).includes(q) ||
        (a.note || '').toLowerCase().includes(q)
      ).slice(0, 6);

      matchedAccs.forEach(a => {
        const used = DataManager.getAccountSlotCount(a._id);
        const tierIcon = a.tier === 'plus' ? '⚡ Plus' : '💎 Pro';
        items.push({
          type: 'account',
          email: a.email,
          icon: '👤',
          title: `#${a.accNumber} — ${a.email}`,
          sub: `${tierIcon} • ${used}/5 slot${a.status === 'lost_pro' ? ' • 🔴 Mất gói' : ''}`,
          badge: 'TK Quản lý'
        });
      });

      // 3. Matching Pages
      navPages.forEach(p => {
        if (p.title.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q)) {
          items.push(p);
        }
      });
    }

    this._cmdItems = items;
    if (items.length === 0) {
      container.innerHTML = `<div class="cmd-empty">Không tìm thấy kết quả phù hợp cho "<strong>${Utils.escapeHtml(rawQuery)}</strong>"</div>`;
      return;
    }

    container.innerHTML = items.map((item, idx) => `
      <div class="cmd-item ${idx === this._cmdSelectedIdx ? 'active' : ''}" data-cmd-idx="${idx}" onclick="App._executeCommandItem(${idx})" onmouseenter="App._cmdSelectedIdx=${idx};App._highlightCommandItem()">
        <span class="cmd-item-icon">${item.icon}</span>
        <div class="cmd-item-body">
          <div class="cmd-item-title">${Utils.escapeHtml(item.title)}</div>
          <div class="cmd-item-sub">${Utils.escapeHtml(item.sub)}</div>
        </div>
        ${item.badge ? `<span class="cmd-item-badge">${Utils.escapeHtml(item.badge)}</span>` : ''}
      </div>
    `).join('');
  },

  _highlightCommandItem() {
    document.querySelectorAll('#cmd-palette-results .cmd-item').forEach((el, idx) => {
      el.classList.toggle('active', idx === this._cmdSelectedIdx);
      if (idx === this._cmdSelectedIdx) {
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  },

  _executeCommandItem(idx) {
    const item = (this._cmdItems || [])[idx];
    if (!item) return;
    this.closeCommandPalette();

    if (item.type === 'page') {
      this.navigate(item.page);
    } else if (item.type === 'order') {
      this.navigate('orders');
      setTimeout(() => {
        const orderSearch = document.getElementById('order-search');
        if (orderSearch) {
          orderSearch.value = item.query || '';
          orderSearch.dispatchEvent(new Event('input'));
        }
      }, 80);
    } else if (item.type === 'account') {
      this.navigate('accounts');
      setTimeout(() => {
        const accSearch = document.getElementById('acc-search');
        if (accSearch) {
          accSearch.value = item.email || '';
          accSearch.dispatchEvent(new Event('input'));
        }
      }, 80);
    }
  },

  updateBadges() {
    const stats = DataManager.getStats();
    const ordersBadge = document.getElementById('badge-orders');
    const accBadge = document.getElementById('badge-accounts');
    const renewalsBadge = document.getElementById('badge-renewals');

    if (ordersBadge) {
      ordersBadge.textContent = stats.totalOrders;
      ordersBadge.style.display = stats.totalOrders > 0 ? '' : 'none';
    }
    if (accBadge) {
      accBadge.textContent = stats.totalAccounts;
      accBadge.style.display = stats.totalAccounts > 0 ? '' : 'none';
    }
    if (renewalsBadge) {
      // Calculate expired orders (<= 0 days)
      const orders = DataManager.getOrders();
      const products = DataManager.getProducts();
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      let expiringCount = 0;

      orders.forEach(o => {
        if (!o.email || !o.orderDate || o.status !== 'Đã thanh toán') return;
        const orderDate = Utils.parseVietnameseDate(o.orderDate);
        if (!orderDate || isNaN(orderDate)) return;
        const product = Utils.findProductByLabel(products, o.product);
        let durationMonths = Utils.parsePlanMonths(o.product);
        if (!durationMonths) {
          durationMonths = product && product.duration ? product.duration : 1;
        }
        const expDate = new Date(orderDate);
        expDate.setDate(expDate.getDate() + (durationMonths * 30));
        const diffTime = expDate - now;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays <= 0) {
          expiringCount++;
        }
      });

      renewalsBadge.textContent = expiringCount;
      renewalsBadge.style.display = expiringCount > 0 ? '' : 'none';
    }

    // Warranty badge
    const warrantyBadge = document.getElementById('badge-warranty');
    if (warrantyBadge) {
      const warrantyExpired = Warranty.getExpiredCount();
      warrantyBadge.textContent = warrantyExpired;
      warrantyBadge.style.display = warrantyExpired > 0 ? '' : 'none';
    }
  },

  // --- Settings Page ---
  _renderSettings() {
    const container = document.getElementById('page-settings');
    const platforms = DataManager.getPlatforms();
    const products = DataManager.getProducts();


    const isConnected = SheetsAPI.isConnected();

    container.innerHTML = `
      <!-- Google Sheets Connection -->
      <div class="card mb-4" style="border-color: rgba(59, 130, 246, 0.3)">
        <div class="card-header">
          <div class="card-title">🔗 Trạng thái Database</div>
          <span id="settings-sync-status" class="sync-indicator ${isConnected ? 'sync-success' : 'sync-idle'}">${isConnected ? '🟢 Đã kết nối' : '⏸ Chưa kết nối'}</span>
        </div>
        <div class="card-body">
          ${isConnected ? `
          <div style="padding: 16px; background: rgba(16, 185, 129, 0.08); border-radius: var(--radius-md); border: 1px solid rgba(16, 185, 129, 0.2); margin-bottom: 20px;">
            <p style="font-size: 14px; color: #10b981; margin: 0; display: flex; align-items: center; gap: 8px;">
              <span>✅</span>Hệ thống đang được kết nối an toàn tới Google Sheets Database.
            </p>
          </div>
          <p class="text-muted mb-3" style="font-size:12px">Đồng bộ thủ công nếu cần thiết (Hệ thống vốn đã tự động đồng bộ khi bạn thêm/sửa/xoá dữ liệu):</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="btn btn-success" onclick="App.pullFromSheet()" id="btn-pull">
              📥 Kéo dữ liệu từ Sheet
            </button>
            <button class="btn btn-primary" onclick="App.pushToSheet()" id="btn-push">
              📤 Đẩy dữ liệu lên Sheet
            </button>
            <button class="btn btn-secondary" onclick="App.fullSync()" id="btn-full-sync">
              🔄 Đồng bộ 2 chiều
            </button>
          </div>
          ` : `
          <div style="margin-top:16px;padding:16px;background:rgba(245,158,11,0.08);border-radius:var(--radius-md);border:1px solid rgba(245,158,11,0.2)">
            <p style="font-size:13px;color:#fbbf24;margin:0">⚠️ Bị ngắt kết nối. Vui lòng tải lại trang và Đăng nhập lại.</p>
          </div>
          `}
        </div>
      </div>

      <!-- Admin Security Settings -->
      <div class="card mb-4" style="border-color: rgba(245, 158, 11, 0.3)">
        <div class="card-header">
          <div class="card-title">🔐 Bảo mật Trang Quản Trị (Admin Password)</div>
        </div>
        <div class="card-body">
          <p class="text-muted mb-3" style="font-size:12px">Đặt mật khẩu bảo vệ trang Admin và Google Sheets API. Khi bật, bất kỳ ai truy cập link web sẽ phải nhập đúng mật khẩu mới xem hoặc chỉnh sửa được dữ liệu (Cổng tra cứu của khách hàng vẫn hoạt động bình thường).</p>
          <div class="form-row" style="align-items: flex-end;">
            <div class="form-group" style="margin-bottom:0">
              <label class="form-label">Mật khẩu Admin</label>
              <input type="password" class="form-control" id="settings-admin-pwd" value="${Utils.escapeHtml(DataManager.getSetting('adminPassword') || SheetsAPI.getPassword() || '')}" placeholder="Nhập mật khẩu bảo vệ...">
            </div>
            <div style="display:flex; gap:8px;">
              <button class="btn btn-primary" onclick="App.saveAdminPassword()">💾 Lưu Mật khẩu</button>
              <button class="btn btn-secondary" onclick="const inp = document.getElementById('settings-admin-pwd'); inp.type = inp.type === 'password' ? 'text' : 'password';">👁️ Hiện/Ẩn</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Platform Management -->
      <div class="card mb-4">
        <div class="card-header">
          <div class="card-title">🏪 Quản lý nền tảng bán hàng</div>
        </div>
        <div class="card-body">
          <p class="text-muted mb-4" style="font-size:12px">Thêm, xoá và sắp xếp thứ tự các nền tảng bán hàng. Kéo thả biểu tượng <strong>⋮⋮</strong> (hoặc bấm ▲ ▼) để đổi thứ tự hiển thị trong form đơn hàng.</p>
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th style="width:40px;text-align:center;"></th>
                  <th>Tên nền tảng</th>
                  <th style="width:140px;">Thao tác</th>
                </tr>
              </thead>
              <tbody id="platforms-tbody">
                ${platforms.map((p, i) => `
                  <tr class="product-row platform-row" draggable="true" data-index="${i}">
                    <td style="text-align:center;"><span class="drag-handle" title="Kéo để sắp xếp thứ tự">⋮⋮</span></td>
                    <td><strong>${Utils.escapeHtml(p)}</strong></td>
                    <td>
                      <div style="display:flex;align-items:center;gap:2px;">
                        <button class="btn-icon" title="Lên" onclick="App.movePlatform(${i}, -1)" ${i === 0 ? 'disabled style="opacity:0.3"' : ''}>▲</button>
                        <button class="btn-icon" title="Xuống" onclick="App.movePlatform(${i}, 1)" ${i === platforms.length - 1 ? 'disabled style="opacity:0.3"' : ''}>▼</button>
                        <button class="btn-icon text-danger" title="Xoá" onclick="App.removePlatform('${Utils.escapeHtml(p).replace(/'/g, "\\'")}')">🗑️</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div class="mt-4" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            <input type="text" class="form-control" id="new-platform-input" placeholder="Nhập tên nền tảng mới..." style="max-width:240px;" onkeydown="if(event.key==='Enter'){event.preventDefault();App.addPlatformFromInput();}">
            <button class="btn btn-primary" onclick="App.addPlatformFromInput()">➕ Thêm nền tảng</button>
            <button class="btn btn-secondary" onclick="App.normalizePlatforms()" title="Đồng nhất viết hoa chữ cái đầu">✨ Chuẩn hoá tên Nền tảng</button>
          </div>
        </div>
      </div>

      <!-- Product Management -->
      <div class="card mb-4">
        <div class="card-header">
          <div class="card-title">🏷️ Cấu hình Gói dịch vụ & Bảng giá</div>
        </div>
        <div class="card-body">
          <p class="text-muted mb-4" style="font-size:12px">Thiết lập danh mục gói dịch vụ, thời hạn, bảo hành và bảng giá tương ứng. Kéo thả biểu tượng <strong>⋮⋮</strong> (hoặc bấm ▲ ▼) để sắp xếp thứ tự hiển thị trên toàn hệ thống.</p>
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th style="width:40px;text-align:center;"></th>
                  <th>Tên gói</th>
                  <th>💎 Giá Pro</th>
                  <th>⚡ Giá Plus</th>
                  <th>Thời hạn (tháng)</th>
                  <th>Bảo hành</th>
                  <th>Màu</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody id="products-tbody">
                ${products.map((p, i) => `
                  <tr class="product-row" draggable="true" data-index="${i}">
                    <td style="text-align:center;"><span class="drag-handle" title="Kéo để sắp xếp thứ tự">⋮⋮</span></td>
                    <td><strong>${Utils.escapeHtml(p.name)}</strong></td>
                    <td>${Utils.formatCurrency(p.price)}</td>
                    <td>${p.pricePlus > 0 ? Utils.formatCurrency(p.pricePlus) : '<span class="text-muted">—</span>'}</td>
                    <td>${p.duration} tháng</td>
                    <td>${Utils.getWarrantyDisplayText(p)}</td>
                    <td><span style="display:inline-block;width:16px;height:16px;border-radius:50%;background:${p.color};vertical-align:middle"></span></td>
                    <td>
                      <div style="display:flex;align-items:center;gap:2px;">
                        <button class="btn-icon" title="Lên" onclick="App.moveProduct(${i}, -1)" ${i === 0 ? 'disabled style="opacity:0.3"' : ''}>▲</button>
                        <button class="btn-icon" title="Xuống" onclick="App.moveProduct(${i}, 1)" ${i === products.length - 1 ? 'disabled style="opacity:0.3"' : ''}>▼</button>
                        <button class="btn-icon" title="Sửa" onclick="App.editProduct(${i})">✏️</button>
                        <button class="btn-icon text-danger" title="Xoá" onclick="App.deleteProduct(${i})">🗑️</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div class="mt-4">
            <button class="btn btn-secondary" onclick="App.openProductModal()">➕ Thêm gói dịch vụ</button>
          </div>
        </div>
      </div>

      <!-- Bot Telegram -->
      <div class="card mb-4">
        <div class="card-header">
          <div class="card-title">🤖 Thông báo Telegram & Gia hạn tự động</div>
        </div>
        <div class="card-body">
          <p class="text-muted mb-4" style="font-size:12px">Cấu hình Bot Telegram để nhận thông báo đơn hàng mới, gia hạn tự động qua webhook.</p>
          <div class="form-group mb-3">
            <label class="form-label">Telegram Bot Token</label>
            <input type="text" class="form-control" id="settings-telegram-token" value="${Utils.escapeHtml(DataManager.getSetting('telegramBotToken') || '')}" placeholder="123456789:ABCDEF...">
          </div>
          <div class="form-group mb-3">
            <label class="form-label">Telegram Chat ID</label>
            <input type="text" class="form-control" id="settings-telegram-chatid" value="${Utils.escapeHtml(DataManager.getSetting('telegramChatId') || '')}" placeholder="VD: 12345678">
          </div>
          <div class="mt-2">
            <button class="btn btn-primary" onclick="App.saveTelegramSettings()">💾 Lưu Cài đặt Telegram</button>
          </div>
        </div>
      </div>

      <!-- Bank Settings (VietQR) -->
      <div class="card mb-4">
        <div class="card-header">
          <div class="card-title">🏦 Thông tin Ngân hàng (VietQR)</div>
        </div>
        <div class="card-body">
          <p class="text-muted mb-4" style="font-size:12px">Thông tin ngân hàng để tự động tạo mã QR trên Cổng thông tin khách hàng.</p>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Mã ngân hàng (Bin/ShortName)</label>
              <input type="text" class="form-control" id="settings-bank-id" value="${Utils.escapeHtml(DataManager.getSetting('bankId') || '')}" placeholder="VD: MB, VCB, TCB, 970422...">
            </div>
            <div class="form-group">
              <label class="form-label">Số tài khoản</label>
              <input type="text" class="form-control" id="settings-bank-acc" value="${Utils.escapeHtml(DataManager.getSetting('bankAccount') || '')}" placeholder="VD: 1903123456789">
            </div>
          </div>
          <div class="form-group mb-3">
            <label class="form-label">Tên chủ tài khoản</label>
            <input type="text" class="form-control" id="settings-bank-name" value="${Utils.escapeHtml(DataManager.getSetting('bankName') || '')}" placeholder="VD: NGUYEN VAN A">
          </div>
          <div class="mt-2">
            <button class="btn btn-primary" onclick="App.saveBankSettings()">💾 Lưu Cài đặt Ngân hàng</button>
          </div>
        </div>
      </div>

      <!-- Import/Export -->
      <div class="card mb-4">
        <div class="card-header">
          <div class="card-title">📥 Import dữ liệu từ CSV</div>
        </div>
        <div class="card-body">
          <p class="text-muted mb-4" style="font-size:12px">Import dữ liệu từ Google Sheet (xuất dạng CSV). Hỗ trợ import đơn hàng và Tài khoản Quản lý.</p>

          <div class="form-row mb-4">
            <div>
              <div class="settings-title">📋 Import đơn hàng</div>
              <div class="import-area" onclick="document.getElementById('import-orders-file').click()">
                <div class="import-icon">📄</div>
                <div class="import-text">Click để chọn file CSV đơn hàng</div>
                <div class="import-hint">Headers: Username / Mã ĐH, Email, Sản phẩm, Trạng thái thanh toán, Ngày đặt hàng, Giá, Nền tảng bán hàng, Acc, Ghi chú</div>
              </div>
              <input type="file" id="import-orders-file" accept=".csv" style="display:none" onchange="App.importOrdersCSV(event)">
            </div>
            <div>
              <div class="settings-title">👤 Import Tài khoản Quản lý</div>
              <div class="import-area" onclick="document.getElementById('import-accounts-file').click()">
                <div class="import-icon">📄</div>
                <div class="import-text">Click để chọn file CSV Tài khoản Quản lý</div>
                <div class="import-hint">Headers: Acc, Mail, Gói, Ghi chú</div>
              </div>
              <input type="file" id="import-accounts-file" accept=".csv" style="display:none" onchange="App.importAccountsCSV(event)">
            </div>
          </div>
        </div>
      </div>

      <!-- Backup -->
      <div class="card">
        <div class="card-header">
          <div class="card-title">💾 Sao lưu & Khôi phục</div>
        </div>
        <div class="card-body">
          <p class="text-muted mb-4" style="font-size:12px">Xuất toàn bộ dữ liệu ra file JSON để sao lưu, hoặc khôi phục từ file backup.</p>
          <div style="display:flex;gap:12px;flex-wrap:wrap">
            <button class="btn btn-primary" onclick="DataManager.exportBackup(); Utils.showToast('Đã xuất file backup', 'success')">📤 Xuất Backup (JSON)</button>
            <button class="btn btn-secondary" onclick="document.getElementById('restore-file-input2').click()">📥 Khôi phục từ Backup</button>
            <input type="file" id="restore-file-input2" accept=".json" style="display:none" onchange="App.restoreBackup(event)">
          </div>
        </div>
      </div>
    `;

    this._bindDragDropList('platforms-tbody', '.platform-row', (from, to) => this.reorderPlatforms(from, to));
    this._bindDragDropList('products-tbody', '.product-row', (from, to) => this.reorderProducts(from, to));
  },

  _bindDragDropList(tbodyId, rowSelector, onReorder) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;

    let dragStartIndex = null;
    let dropPosition = 'bottom';

    const clearOverClasses = () => {
      tbody.querySelectorAll(rowSelector).forEach(r => {
        r.classList.remove('drag-over-top', 'drag-over-bottom');
      });
    };

    tbody.querySelectorAll(rowSelector).forEach(row => {
      row.addEventListener('dragstart', (e) => {
        dragStartIndex = Number(row.dataset.index);
        row.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(dragStartIndex));
      });

      row.addEventListener('dragover', (e) => {
        e.preventDefault();
        const targetIndex = Number(row.dataset.index);
        if (dragStartIndex === null || targetIndex === dragStartIndex) return;

        clearOverClasses();
        const rect = row.getBoundingClientRect();
        const offset = e.clientY - rect.top;
        if (offset < rect.height / 2) {
          dropPosition = 'top';
          row.classList.add('drag-over-top');
        } else {
          dropPosition = 'bottom';
          row.classList.add('drag-over-bottom');
        }
      });

      row.addEventListener('dragleave', () => {
        row.classList.remove('drag-over-top', 'drag-over-bottom');
      });

      row.addEventListener('drop', (e) => {
        e.preventDefault();
        const targetIndex = Number(row.dataset.index);
        clearOverClasses();
        if (dragStartIndex === null || targetIndex === dragStartIndex) return;

        let toIndex = dropPosition === 'bottom' ? targetIndex + 1 : targetIndex;
        if (dragStartIndex < toIndex) toIndex -= 1;
        onReorder(dragStartIndex, toIndex);
      });

      row.addEventListener('dragend', () => {
        row.classList.remove('dragging');
        clearOverClasses();
        dragStartIndex = null;
      });
    });
  },

  reorderPlatforms(fromIndex, toIndex) {
    const platforms = DataManager.getPlatforms();
    if (fromIndex < 0 || fromIndex >= platforms.length || toIndex < 0 || toIndex >= platforms.length || fromIndex === toIndex) {
      return;
    }
    const [moved] = platforms.splice(fromIndex, 1);
    platforms.splice(toIndex, 0, moved);
    DataManager.savePlatforms(platforms);
    if (SheetsAPI.isConnected()) {
      SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Nền tảng', platforms.map(n => ({ name: n }))));
    }
    Utils.showToast(`Đã cập nhật thứ tự nền tảng "${moved}"`, 'success');
    this._renderSettings();
  },

  movePlatform(index, direction) {
    this.reorderPlatforms(index, index + direction);
  },

  reorderProducts(fromIndex, toIndex) {
    const products = DataManager.getProducts();
    if (fromIndex < 0 || fromIndex >= products.length || toIndex < 0 || toIndex >= products.length || fromIndex === toIndex) {
      return;
    }
    const [moved] = products.splice(fromIndex, 1);
    products.splice(toIndex, 0, moved);
    DataManager.saveProducts(products);
    Utils.showToast(`Đã cập nhật thứ tự gói "${moved.name}"`, 'success');
    this._renderSettings();
  },

  moveProduct(index, direction) {
    this.reorderProducts(index, index + direction);
  },

  // --- Platform management ---
  addPlatformFromInput() {
    const input = document.getElementById('new-platform-input');
    const name = input ? input.value.trim() : '';
    if (!name) {
      Utils.showToast('Vui lòng nhập tên nền tảng bán hàng', 'warning');
      input?.focus();
      return;
    }
    if (DataManager.addPlatform(name)) {
      Utils.showToast(`Đã thêm nền tảng "${name}"`, 'success');
      this._renderSettings();
    } else {
      Utils.showToast('Nền tảng này đã tồn tại', 'warning');
    }
  },

  removePlatform(name) {
    DataManager.removePlatform(name);
    Utils.showToast(`Đã xoá nền tảng "${name}"`, 'success');
    this._renderSettings();
  },

  // --- Product management ---
  onWarrantyUnitChange() {
    const unitEl = document.getElementById('product-warranty-unit');
    const valEl = document.getElementById('product-warranty-value');
    const hintEl = document.getElementById('product-warranty-hint');
    if (!unitEl || !valEl || !hintEl) return;

    const unit = unitEl.value;
    if (unit === 'none') {
      valEl.style.display = 'none';
      hintEl.textContent = 'Gói này không kèm bảo hành';
    } else if (unit === 'full') {
      valEl.style.display = 'none';
      hintEl.textContent = 'Bảo hành trọn thời hạn sử dụng của gói';
    } else if (unit === 'hour') {
      valEl.style.display = '';
      if (!valEl.value || Number(valEl.value) < 1) valEl.value = '24';
      hintEl.textContent = 'Ví dụ: nhập 24 → hiển thị "BH 24h"';
    } else if (unit === 'day') {
      valEl.style.display = '';
      if (!valEl.value || Number(valEl.value) < 1) valEl.value = '7';
      hintEl.textContent = 'Ví dụ: nhập 3 hoặc 7 → hiển thị "BH 3 ngày", "BH 7 ngày"';
    } else {
      valEl.style.display = '';
      if (!valEl.value || Number(valEl.value) < 1) valEl.value = '1';
      hintEl.textContent = 'Ví dụ: nhập 1, 3 hoặc 6 → hiển thị "BH 1T", "BH 3T", "BH 6T"';
    }
  },

  openProductModal(index = null) {
    this.editingProductIndex = index;
    const modal = document.getElementById('product-modal');
    const title = document.getElementById('product-modal-title');
    const nameInput = document.getElementById('product-name');
    const priceInput = document.getElementById('product-price');
    const pricePlusInput = document.getElementById('product-price-plus');
    const durationInput = document.getElementById('product-duration');
    const warrantyUnitInput = document.getElementById('product-warranty-unit');
    const warrantyValInput = document.getElementById('product-warranty-value');

    if (index !== null) {
      const products = DataManager.getProducts();
      const p = products[index];
      const wInfo = Utils.getProductWarrantyInfo(p);
      title.textContent = 'Sửa thông tin gói dịch vụ';
      nameInput.value = p.name;
      priceInput.value = p.price;
      if (pricePlusInput) pricePlusInput.value = p.pricePlus || 0;
      durationInput.value = p.duration;
      warrantyUnitInput.value = wInfo.unit;
      warrantyValInput.value = wInfo.value > 0 ? wInfo.value : '1';
    } else {
      title.textContent = 'Thêm gói dịch vụ mới';
      document.getElementById('product-form').reset();
      priceInput.value = '40000';
      if (pricePlusInput) pricePlusInput.value = '0';
      durationInput.value = '1';
      warrantyUnitInput.value = 'none';
      warrantyValInput.value = '1';
    }

    this.onWarrantyUnitChange();
    modal.classList.add('active');
  },

  closeProductModal() {
    document.getElementById('product-modal').classList.remove('active');
    this.editingProductIndex = null;
  },

  saveProduct() {
    const name = document.getElementById('product-name').value.trim();
    const price = document.getElementById('product-price').value;
    const pricePlus = document.getElementById('product-price-plus')?.value || 0;
    const duration = document.getElementById('product-duration').value;
    const warrantyUnit = document.getElementById('product-warranty-unit')?.value || 'none';
    const warrantyRawVal = Number(document.getElementById('product-warranty-value')?.value) || 0;

    if (!name || !price || !duration) {
      Utils.showToast('Vui lòng điền đủ thông tin', 'warning');
      return;
    }

    let warranty = 0;
    if (warrantyUnit === 'full') {
      warranty = -1;
    } else if (warrantyUnit === 'none') {
      warranty = 0;
    } else {
      if (warrantyRawVal <= 0) {
        Utils.showToast('Vui lòng nhập thời gian bảo hành lớn hơn 0', 'warning');
        return;
      }
      warranty = warrantyRawVal;
    }

    const products = DataManager.getProducts();

    if (this.editingProductIndex !== null) {
      // Edit mode
      const oldProduct = { ...products[this.editingProductIndex] };
      const oldName = oldProduct.name;
      const oldLabel = Utils.getProductLabel(oldProduct);
      const isUniqueOldName = products.filter(p => p.name === oldName).length === 1;

      products[this.editingProductIndex].name = name;
      products[this.editingProductIndex].price = Number(price);
      products[this.editingProductIndex].pricePlus = Number(pricePlus) || 0;
      products[this.editingProductIndex].duration = Number(duration);
      products[this.editingProductIndex].warranty = warranty;
      products[this.editingProductIndex].warrantyUnit = warrantyUnit;

      const newLabel = Utils.getProductLabel(products[this.editingProductIndex]);

      // Update all existing orders & accounts if product label/name changed
      if (oldLabel !== newLabel || oldName !== name) {
        const isMatchOldProduct = (val) => val === oldLabel || (isUniqueOldName && val === oldName);

        const orders = DataManager.getOrders();
        let ordersChanged = false;
        orders.forEach(o => {
          if (isMatchOldProduct(o.product)) {
            o.product = newLabel;
            ordersChanged = true;
          }
        });
        if (ordersChanged) {
          DataManager.saveOrders(orders);
          if (SheetsAPI.isConnected()) {
            SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Đơn hàng', orders));
          }
        }

        const accounts = DataManager.getAccounts();
        let accountsChanged = false;
        accounts.forEach(a => {
          if (isMatchOldProduct(a.planId)) {
            a.planId = newLabel;
            accountsChanged = true;
          }
        });
        if (accountsChanged) {
          DataManager.saveAccounts(accounts);
          if (SheetsAPI.isConnected()) {
            SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Acc mẹ', accounts));
          }
        }
      }

      Utils.showToast('Đã cập nhật gói dịch vụ và đồng bộ đơn hàng', 'success');
    } else {
      // Add mode
      const colors = ['#8b5cf6', '#ec4899', '#4f46e5', '#f97316', '#14b8a6', '#d946ef', '#7c3aed'];
      let id = name.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'prod';
      if (products.some(p => p.id === id)) {
        id = `${id}_${Date.now().toString(36)}`;
      }
      products.push({
        id,
        name: name,
        price: Number(price),
        pricePlus: Number(pricePlus) || 0,
        color: colors[products.length % colors.length],
        duration: Number(duration),
        warranty,
        warrantyUnit,
      });
      Utils.showToast(`Đã thêm gói dịch vụ "${name}"`, 'success');
    }

    DataManager.saveProducts(products);
    this.closeProductModal();
    this._renderSettings();
    this.updateBadges();
  },

  editProduct(index) {
    this.openProductModal(index);
  },

  async deleteProduct(index) {
    const products = DataManager.getProducts();
    const p = products[index];
    if (!p) return;

    const confirmed = await Utils.confirm(`Bạn có chắc chắn muốn xoá gói dịch vụ "${p.name}"?`);
    if (!confirmed) return;

    products.splice(index, 1);
    DataManager.saveProducts(products);
    Utils.showToast(`Đã xoá gói dịch vụ "${p.name}"`, 'success');
    this._renderSettings();
  },

  saveAdminPassword() {
    const pwd = document.getElementById('settings-admin-pwd').value.trim();
    if (!pwd) {
      Utils.showToast('Vui lòng nhập mật khẩu Admin', 'warning');
      return;
    }
    DataManager.setSetting('adminPassword', pwd);
    SheetsAPI.setPassword(pwd, true);
    sessionStorage.setItem('gaf_auth_session', '1');
    App.pushToSheet();
    Utils.showToast('🔐 Đã cập nhật mật khẩu Admin thành công', 'success');
  },

  saveTelegramSettings() {
    DataManager.setSetting('telegramBotToken', document.getElementById('settings-telegram-token').value.trim());
    DataManager.setSetting('telegramChatId', document.getElementById('settings-telegram-chatid').value.trim());
    App.pushToSheet();
    Utils.showToast('Đã lưu cấu hình Telegram', 'success');
  },

  saveBankSettings() {
    DataManager.setSetting('bankId', document.getElementById('settings-bank-id').value.trim());
    DataManager.setSetting('bankAccount', document.getElementById('settings-bank-acc').value.trim());
    DataManager.setSetting('bankName', document.getElementById('settings-bank-name').value.trim());
    App.pushToSheet();
    Utils.showToast('Đã lưu cấu hình Ngân hàng', 'success');
  },

  // --- Advanced Tools ---
  normalizePlatforms() {
    const orders = DataManager.getOrders();
    let changed = 0;
    
    orders.forEach(o => {
      if (o.platform) {
        // Capitalize first letter, lower the rest (datammo -> Datammo)
        const normalized = o.platform.charAt(0).toUpperCase() + o.platform.slice(1).toLowerCase();
        if (o.platform !== normalized) {
          o.platform = normalized;
          changed++;
        }
      }
    });

    if (changed > 0) {
      DataManager.saveOrders(orders);
      if (SheetsAPI.isConnected()) {
        SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Đơn hàng', orders));
      }
      Utils.showToast(`Đã chuẩn hoá thành công ${changed} đơn hàng`, 'success');
      this.updateBadges();
    } else {
      Utils.showToast('Tất cả nền tảng đã chuẩn, không cần thay đổi', 'info');
    }
  },

  // --- Import CSV ---
  async importOrdersCSV(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const text = await Utils.readFile(file);
      const rows = Utils.parseCSV(text);
      const count = DataManager.importOrdersFromCSV(rows);
      Utils.showToast(`Đã import ${count} đơn hàng mới`, 'success');
      this.updateBadges();
      // Sync imported data to Google Sheet
      if (SheetsAPI.isConnected() && count > 0) {
        SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Đơn hàng', DataManager.getOrders()));
      }
    } catch (err) {
      Utils.showToast('Lỗi đọc file CSV: ' + err.message, 'error');
    }
    event.target.value = '';
  },

  async importAccountsCSV(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const text = await Utils.readFile(file);
      const rows = Utils.parseCSV(text);
      const count = DataManager.importAccountsFromCSV(rows);
      Utils.showToast(`Đã import ${count} TK Quản lý mới`, 'success');
      this.updateBadges();
      // Sync imported data to Google Sheet
      if (SheetsAPI.isConnected() && count > 0) {
        SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Acc mẹ', DataManager.getAccounts()));
      }
    } catch (err) {
      Utils.showToast('Lỗi đọc file CSV: ' + err.message, 'error');
    }
    event.target.value = '';
  },

  async restoreBackup(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const text = await Utils.readFile(file);
      DataManager.restoreBackup(JSON.parse(text));
      Utils.showToast('Đã khôi phục backup thành công', 'success');
      this._renderPage(this.currentPage);
      this.updateBadges();
      if (SheetsAPI.isConnected()) SheetsAPI.queueSync(() => SheetsAPI.fullSync());
    } catch (err) {
      Utils.showToast('Lỗi khôi phục backup: ' + err.message, 'error');
    }
    event.target.value = '';
  },

  // ==========================================
  // GOOGLE SHEETS CONNECTION
  // ==========================================
  async pullFromSheet() {
    try {
      Utils.showToast('Đang kéo dữ liệu từ Google Sheet...', 'info');
      await SheetsAPI.fullPull();
      Utils.showToast('✅ Đã cập nhật dữ liệu từ Google Sheet', 'success');
      this._renderPage(this.currentPage);
      this.updateBadges();
    } catch (err) {
      Utils.showToast('❌ Lỗi: ' + err.message, 'error');
    }
  },

  async pushToSheet() {
    try {
      Utils.showToast('Đang đẩy dữ liệu lên Google Sheet...', 'info');
      await SheetsAPI.fullSync();
      Utils.showToast('✅ Đã đẩy dữ liệu lên Google Sheet', 'success');
    } catch (err) {
      Utils.showToast('❌ Lỗi: ' + err.message, 'error');
    }
  },

  async fullSync() {
    try {
      Utils.showToast('Đang đồng bộ 2 chiều...', 'info');
      // Pull first, then push to merge
      await SheetsAPI.fullPull();
      await SheetsAPI.fullSync();
      Utils.showToast('✅ Đồng bộ thành công', 'success');
      this._renderPage(this.currentPage);
      this.updateBadges();
    } catch (err) {
      Utils.showToast('❌ Lỗi: ' + err.message, 'error');
    }
  },
};

// --- Initialize on DOM ready ---
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
