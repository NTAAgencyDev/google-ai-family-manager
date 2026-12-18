// ============================================
// ORDERS PAGE
// ============================================

const Orders = {
  currentPage: 1,
  perPage: 15,
  filters: {
    search: '',
    tier: '',
    product: '',
    status: '',
    platform: '',
    account: '',
    sort: 'newest',
    quickFilter: 'all'
  },
  editingId: null,
  modalMode: 'single',
  selectedIds: new Set(),

  render() {
    const products = DataManager.getProducts();
    const platforms = DataManager.getPlatforms();
    const accounts = DataManager.getAccounts();

    const container = document.getElementById('page-orders');
    container.innerHTML = `
      <!-- Toolbar -->
      <div class="toolbar">
        <div class="toolbar-left">
          <div class="order-search-wrap">
            <input type="text" class="form-control search-input" placeholder="🔍 Tìm mã ĐH, email (nhiều mục cách nhau dấu phẩy/cách)..." id="order-search" value="${Utils.escapeHtml(this.filters.search)}">
            <button type="button" class="btn btn-secondary btn-multi-search" onclick="Orders.toggleMultiSearch()" title="Dán danh sách nhiều Email / Mã ĐH để tìm cùng lúc">📋 Tìm nhiều</button>
          </div>
          <select class="form-control" id="filter-tier" style="min-width:125px">
            <option value="">Tất cả loại</option>
            <option value="pro" ${this.filters.tier === 'pro' ? 'selected' : ''}>💎 AI Pro</option>
            <option value="plus" ${this.filters.tier === 'plus' ? 'selected' : ''}>⚡ AI Plus</option>
          </select>
          <select class="form-control" id="filter-product" style="min-width:160px">
            <option value="">Tất cả gói dịch vụ</option>
            ${products.map(p => { const label = Utils.getProductLabel(p); return `<option value="${label}" ${this.filters.product === label || this.filters.product === p.name ? 'selected' : ''}>${label}</option>`; }).join('')}
          </select>
          <select class="form-control" id="filter-status" style="min-width:160px">
            <option value="">Tất cả trạng thái</option>
            <option value="Đã thanh toán" ${this.filters.status === 'Đã thanh toán' ? 'selected' : ''}>Đã thanh toán</option>
            <option value="Chưa thanh toán" ${this.filters.status === 'Chưa thanh toán' ? 'selected' : ''}>Chưa thanh toán</option>
          </select>
          <select class="form-control" id="filter-platform" style="min-width:140px">
            <option value="">Tất cả nền tảng</option>
            ${platforms.map(p => `<option value="${p}" ${this.filters.platform === p ? 'selected' : ''}>${p}</option>`).join('')}
          </select>
          <select class="form-control" id="filter-account" style="min-width:140px">
            <option value="">Tất cả tài khoản</option>
            ${accounts.map(a => `<option value="${a._id}" ${this.filters.account === a._id ? 'selected' : ''}>${a.email}</option>`).join('')}
          </select>
          <select class="form-control" id="filter-sort" style="min-width:140px">
            <option value="newest" ${this.filters.sort === 'newest' ? 'selected' : ''}>Mới nhất trước</option>
            <option value="oldest" ${this.filters.sort === 'oldest' ? 'selected' : ''}>Cũ nhất trước</option>
          </select>
        </div>
        <div class="toolbar-right">
          <button class="btn btn-primary" onclick="Orders.openModal()">➕ Thêm đơn hàng</button>
        </div>
      </div>

      <!-- Quick Filter Pills -->
      <div class="quick-filter-bar" id="orders-quick-filters"></div>

      <!-- Multi-Search Panel -->
      <div id="multi-search-panel" class="card glass-panel" style="display:none; margin-bottom: 12px; padding: 14px 16px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; gap:8px; flex-wrap:wrap;">
          <strong style="font-size:13px;">📋 Tìm kiếm nhiều đơn hàng cùng lúc (Email hoặc Mã ĐH, mỗi dòng hoặc dấu phẩy 1 mục)</strong>
          <button type="button" class="btn-icon" onclick="Orders.toggleMultiSearch(false)" title="Đóng">✕</button>
        </div>
        <textarea id="multi-search-textarea" class="form-control" rows="4" placeholder="VD:&#10;khach1@gmail.com&#10;khach2@gmail.com&#10;SV-260922-N4JZ1U"></textarea>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px; gap:8px; flex-wrap:wrap;">
          <span id="multi-search-preview" class="text-muted" style="font-size:12px;">Nhập hoặc dán danh sách để tìm nhiều đơn cùng lúc</span>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-secondary" style="padding:6px 12px;font-size:12.5px;" onclick="Orders.clearSearch()">✕ Xoá tìm kiếm</button>
            <button type="button" class="btn btn-primary" style="padding:6px 14px;font-size:12.5px;" onclick="Orders.applyMultiSearch()">🔍 Tìm tất cả</button>
          </div>
        </div>
      </div>

      <!-- Multi-Search Active Indicator -->
      <div id="multi-search-indicator" style="display:none; margin-bottom: 10px; align-items: center; gap: 8px; flex-wrap: wrap;"></div>

      <!-- Bulk Actions Bar -->
      <div id="bulk-actions-bar" class="card" style="display:none; margin-bottom: 12px; animation-delay: 0.05s;">
        <div class="card-body" style="padding: 10px 16px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
          <span id="bulk-count" style="font-weight: 600; color: var(--primary); font-size: 13px;">0 đơn đã chọn</span>
          <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px;" onclick="Orders.bulkChangeStatus('Đã thanh toán')">✅ Đã thanh toán</button>
          <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px;" onclick="Orders.bulkChangeStatus('Chưa thanh toán')">⏳ Chưa thanh toán</button>
          <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px; color: var(--danger);" onclick="Orders.bulkDelete()">🗑️ Xoá hàng loạt</button>
          <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px; margin-left: auto;" onclick="Orders.clearSelection()">✕ Bỏ chọn</button>
        </div>
      </div>

      <!-- Table -->
      <div class="card" style="animation-delay: 0.1s;">
        <div class="card-body no-padding">
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th style="width:36px"><input type="checkbox" id="select-all-orders" onchange="Orders.toggleSelectAll(this.checked)"></th>
                  <th>Mã ĐH</th>
                  <th>Email</th>
                  <th>Gói dịch vụ</th>
                  <th>Trạng thái</th>
                  <th>Ngày đặt</th>
                  <th>Hết hạn</th>
                  <th>Còn lại</th>
                  <th>Giá</th>
                  <th>Nền tảng</th>
                  <th>Acc</th>
                  <th>Ghi chú</th>
                  <th style="width:90px">Thao tác</th>
                </tr>
              </thead>
              <tbody id="orders-tbody">
              </tbody>
            </table>
          </div>
          <div class="pagination" id="orders-pagination"></div>
        </div>
      </div>
    `;

    this._bindFilters();
    this._renderTable();
  },

  _parseSearchTerms(raw) {
    if (!raw) return [];
    const seen = new Set();
    return String(raw)
      .split(/[\s,;|]+/)
      .map(s => s.trim().toLowerCase())
      .filter(s => {
        if (!s || seen.has(s)) return false;
        seen.add(s);
        return true;
      });
  },

  _getOrderExpiryDiff(o, products) {
    const orderDate = Utils.parseVietnameseDate(o.orderDate);
    if (!orderDate || isNaN(orderDate)) return null;
    const product = Utils.findProductByLabel(products, o.product);
    const months = Utils.parsePlanMonths(o.product) || (product && product.duration ? product.duration : 1);
    const expDate = new Date(orderDate);
    expDate.setDate(expDate.getDate() + (months * 30));
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    expDate.setHours(0, 0, 0, 0);
    return Math.ceil((expDate - now) / (1000 * 60 * 60 * 24));
  },

  setQuickFilter(key) {
    this.filters.quickFilter = key || 'all';
    this.currentPage = 1;
    this._renderTable();
  },

  _renderQuickFilters() {
    const container = document.getElementById('orders-quick-filters');
    if (!container) return;
    const allOrders = DataManager.getOrders();
    const products = DataManager.getProducts();

    let unpaid = 0;
    let expiring = 0;
    let expired = 0;
    let unassigned = 0;

    allOrders.forEach(o => {
      if (o.status !== 'Đã thanh toán') unpaid++;
      if (!o.accId) unassigned++;
      if (o.status === 'Đã thanh toán') {
        const diff = this._getOrderExpiryDiff(o, products);
        if (diff !== null) {
          if (diff < 0) expired++;
          else if (diff <= 7) expiring++;
        }
      }
    });

    const pills = [
      { key: 'all', label: `Tất cả (${allOrders.length})` },
      { key: 'unpaid', label: `⏳ Chưa thanh toán (${unpaid})` },
      { key: 'expiring', label: `⚠️ Sắp hết hạn ≤7n (${expiring})` },
      { key: 'expired', label: `🔴 Đã hết hạn (${expired})` },
      { key: 'unassigned', label: `🔗 Chưa gán Acc (${unassigned})` },
    ];

    container.innerHTML = pills.map(p => `
      <button type="button" class="filter-pill ${this.filters.quickFilter === p.key ? 'active' : ''}" onclick="Orders.setQuickFilter('${p.key}')">
        ${p.label}
      </button>
    `).join('');
  },

  _getFilteredOrders() {
    let orders = DataManager.getOrders();
    const products = DataManager.getProducts();

    if (this.filters.quickFilter && this.filters.quickFilter !== 'all') {
      orders = orders.filter(o => {
        if (this.filters.quickFilter === 'unpaid') return o.status !== 'Đã thanh toán';
        if (this.filters.quickFilter === 'unassigned') return !o.accId;
        if (this.filters.quickFilter === 'expiring') {
          if (o.status !== 'Đã thanh toán') return false;
          const diff = this._getOrderExpiryDiff(o, products);
          return diff !== null && diff >= 0 && diff <= 7;
        }
        if (this.filters.quickFilter === 'expired') {
          if (o.status !== 'Đã thanh toán') return false;
          const diff = this._getOrderExpiryDiff(o, products);
          return diff !== null && diff < 0;
        }
        return true;
      });
    }

    const terms = this._parseSearchTerms(this.filters.search);
    if (terms.length > 0) {
      orders = orders.filter(o => {
        const madon = (o.madon || '').toLowerCase();
        const email = (o.email || '').toLowerCase();
        const note = (o.note || '').toLowerCase();
        return terms.some(t => madon.includes(t) || email.includes(t) || note.includes(t));
      });
    }
    if (this.filters.tier) {
      orders = orders.filter(o => Utils.getOrderTier(o, products) === this.filters.tier);
    }
    if (this.filters.product) {
      const products = DataManager.getProducts();
      orders = orders.filter(o => {
        if (o.product === this.filters.product) return true;
        const matched = Utils.findProductByLabel(products, o.product);
        return matched && (matched.name === this.filters.product || Utils.getProductLabel(matched) === this.filters.product);
      });
    }
    if (this.filters.status) {
      orders = orders.filter(o => o.status === this.filters.status);
    }
    if (this.filters.platform) {
      orders = orders.filter(o => o.platform === this.filters.platform);
    }
    if (this.filters.account) {
      orders = orders.filter(o => o.accId === this.filters.account);
    }

    if (this.filters.sort === 'oldest') {
      orders.sort((a, b) => {
        const da = Utils.parseVietnameseDate(a.orderDate) || new Date(0);
        const db = Utils.parseVietnameseDate(b.orderDate) || new Date(0);
        return da - db;
      });
    } else {
      orders.sort((a, b) => {
        const da = Utils.parseVietnameseDate(a.orderDate) || new Date(0);
        const db = Utils.parseVietnameseDate(b.orderDate) || new Date(0);
        return db - da;
      });
    }

    return orders;
  },

  _renderTable() {
    const orders = this._getFilteredOrders();
    const totalPages = Math.ceil(orders.length / this.perPage) || 1;
    if (this.currentPage > totalPages) this.currentPage = totalPages;

    const start = (this.currentPage - 1) * this.perPage;
    const pageOrders = orders.slice(start, start + this.perPage);
    const products = DataManager.getProducts();
    const accounts = DataManager.getAccounts();

    const tbody = document.getElementById('orders-tbody');
    if (!tbody) return;

    if (pageOrders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="13" class="text-center text-muted" style="padding:50px">
        <div class="empty-state">
          <div class="empty-icon">📭</div>
          <div class="empty-title">Chưa có đơn hàng</div>
          <div class="empty-desc">Nhấn "Thêm đơn hàng" để tạo đơn mới</div>
        </div>
      </td></tr>`;
    } else {
      const now = new Date(); now.setHours(0,0,0,0);
      tbody.innerHTML = pageOrders.map(o => {
        const product = Utils.findProductByLabel(products, o.product);
        const productLabel = product ? Utils.getProductLabel(product) : o.product;
        const orderTier = (product && product.tier === 'plus') || /plus/i.test(o.product || '') ? 'plus' : 'pro';
        const acc = accounts.find(a => a._id === o.accId);
        const accDisplay = acc ? `#${acc.accNumber}` : (o.accNumber || '—');
        const isChecked = this.selectedIds.has(o._id);

        // Calculate expiry & remaining days
        let expiryStr = '—';
        let remainStr = '—';
        let remainClass = '';
        if (o.orderDate && o.status === 'Đã thanh toán') {
          const orderDate = Utils.parseVietnameseDate(o.orderDate);
          if (orderDate && !isNaN(orderDate)) {
            const dur = product ? (product.duration || 1) : (Utils.parsePlanMonths(o.product) || 1);
            const expDate = new Date(orderDate);
            expDate.setDate(expDate.getDate() + (dur * 30));
            expiryStr = Utils.formatDate(expDate);
            const diffDays = Math.ceil((expDate - now) / 86400000);
            if (diffDays < 0) {
              remainStr = `<span style="color:var(--danger);font-weight:600">Hết hạn</span>`;
              remainClass = 'text-danger';
            } else if (diffDays <= 7) {
              remainStr = `<span style="color:var(--warning);font-weight:600">${diffDays} ngày</span>`;
            } else {
              remainStr = `${diffDays} ngày`;
            }
          }
        }

        return `
          <tr style="${isChecked ? 'background: var(--primary-alpha, rgba(99,102,241,0.08))' : ''}">
            <td><input type="checkbox" ${isChecked ? 'checked' : ''} onchange="Orders.toggleSelect('${o._id}', this.checked)"></td>
            <td data-label="Mã ĐH"><strong>${Utils.escapeHtml(o.madon || '')}</strong></td>
            <td data-label="Email" class="truncate" title="Bấm xem hồ sơ khách hàng: ${Utils.escapeHtml(o.email || '')}">
              ${o.email ? `<button type="button" class="email-link-btn" onclick="App.openCustomerDrawer('${Utils.escapeHtml(o.email).replace(/'/g, "\\'")}')">${Utils.escapeHtml(o.email)}</button>` : ''}
            </td>
            <td data-label="Gói dịch vụ">
              <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
                ${Utils.getTierBadgeHtml(orderTier)}
                <span class="badge badge-purple" style="${product ? `border-color:${product.color}40; color:${product.color}; background:${product.color}15` : ''}">${Utils.escapeHtml(productLabel || '')}</span>
              </div>
            </td>
            <td data-label="Trạng thái"><span class="badge ${o.status === 'Đã thanh toán' ? 'badge-success' : 'badge-warning'}">${Utils.escapeHtml(o.status || '')}</span></td>
            <td data-label="Ngày đặt">${Utils.escapeHtml(Utils.formatDate(o.orderDate))}</td>
            <td data-label="Hết hạn" style="font-size:12px">${expiryStr}</td>
            <td data-label="Còn lại" style="font-size:12px">${remainStr}</td>
            <td data-label="Giá" style="font-weight:600">${Utils.formatCurrency(o.price || 0)}</td>
            <td data-label="Nền tảng"><span class="badge badge-info">${Utils.escapeHtml(o.platform || '')}</span></td>
            <td data-label="TK Quản lý"><span class="badge badge-blue">${Utils.escapeHtml(accDisplay)}</span></td>
            <td data-label="Ghi chú" class="truncate" title="${Utils.escapeHtml(o.note || '')}">${Utils.escapeHtml(o.note || '')}</td>
            <td data-label="Thao tác" class="td-actions">
              <div style="display:flex;gap:2px">
                <button class="btn-icon" title="Tính hoàn tiền" onclick="Refund.openModal('${o._id}')">💸</button>
                <button class="btn-icon" title="Sửa" onclick="Orders.openModal('${o._id}')">✏️</button>
                <button class="btn-icon danger" title="Xoá" onclick="Orders.deleteOrder('${o._id}')">🗑️</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    // Update bulk bar, quick filters & multi-search indicator
    this._renderQuickFilters();
    this._updateBulkBar();
    this._updateMultiSearchIndicator(orders.length);

    // Pagination
    this._renderPagination(orders.length, totalPages);
  },

  _renderPagination(total, totalPages) {
    const pag = document.getElementById('orders-pagination');
    if (!pag) return;

    pag.innerHTML = `
      <div class="pagination-info">Hiển thị ${Math.min((this.currentPage - 1) * this.perPage + 1, total)}-${Math.min(this.currentPage * this.perPage, total)} / ${total} đơn hàng</div>
      <div class="pagination-buttons">
        <button ${this.currentPage <= 1 ? 'disabled' : ''} onclick="Orders.goPage(${this.currentPage - 1})">‹</button>
        ${Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
          let page;
          if (totalPages <= 7) {
            page = i + 1;
          } else if (this.currentPage <= 4) {
            page = i + 1;
          } else if (this.currentPage >= totalPages - 3) {
            page = totalPages - 6 + i;
          } else {
            page = this.currentPage - 3 + i;
          }
          return `<button class="${page === this.currentPage ? 'active' : ''}" onclick="Orders.goPage(${page})">${page}</button>`;
        }).join('')}
        <button ${this.currentPage >= totalPages ? 'disabled' : ''} onclick="Orders.goPage(${this.currentPage + 1})">›</button>
      </div>
    `;
  },

  goPage(page) {
    this.currentPage = page;
    this._renderTable();
  },

  _bindFilters() {
    const searchInput = document.getElementById('order-search');
    const filterTier = document.getElementById('filter-tier');
    const filterProduct = document.getElementById('filter-product');
    const filterStatus = document.getElementById('filter-status');
    const filterPlatform = document.getElementById('filter-platform');
    const filterAccount = document.getElementById('filter-account');

    if (searchInput) {
      searchInput.addEventListener('paste', (e) => {
        const pasted = (e.clipboardData || window.clipboardData)?.getData('text') || '';
        if (/[\r\n]/.test(pasted)) {
          e.preventDefault();
          const normalized = this._parseSearchTerms(pasted).join(', ');
          searchInput.value = normalized;
          this.filters.search = normalized;
          this.currentPage = 1;
          this._renderTable();
        }
      });

      searchInput.addEventListener('input', Utils.debounce((e) => {
        this.filters.search = e.target.value;
        this.currentPage = 1;
        this._renderTable();
      }, 300));


      document.getElementById('filter-sort')?.addEventListener('change', (e) => {
        this.filters.sort = e.target.value;
        this.currentPage = 1;
        this._renderTable();
      });
    }

    const multiArea = document.getElementById('multi-search-textarea');
    if (multiArea) {
      multiArea.addEventListener('input', () => {
        const count = this._parseSearchTerms(multiArea.value).length;
        const preview = document.getElementById('multi-search-preview');
        if (preview) {
          preview.textContent = count > 0 ? `Đã nhận ${count} từ khoá tìm kiếm` : 'Nhập hoặc dán danh sách để tìm nhiều đơn cùng lúc';
        }
      });
    }

    [filterTier, filterProduct, filterStatus, filterPlatform, filterAccount].forEach(el => {
      if (el) {
        el.addEventListener('change', () => {
          this.filters.tier = filterTier ? filterTier.value : '';
          this.filters.product = filterProduct.value;
          this.filters.status = filterStatus.value;
          this.filters.platform = filterPlatform.value;
          this.filters.account = filterAccount.value;
          this.currentPage = 1;
          this._renderTable();
        });
      }
    });
  },

  toggleMultiSearch(forceState = null) {
    const panel = document.getElementById('multi-search-panel');
    const area = document.getElementById('multi-search-textarea');
    if (!panel) return;
    const isHidden = panel.style.display === 'none' || !panel.style.display;
    const show = forceState !== null ? forceState : isHidden;
    panel.style.display = show ? 'block' : 'none';
    if (show && area) {
      const terms = this._parseSearchTerms(this.filters.search);
      if (terms.length > 0 && !area.value.trim()) {
        area.value = terms.join('\n');
      }
      const preview = document.getElementById('multi-search-preview');
      if (preview) {
        const count = this._parseSearchTerms(area.value).length;
        preview.textContent = count > 0 ? `Đã nhận ${count} từ khoá tìm kiếm` : 'Nhập hoặc dán danh sách để tìm nhiều đơn cùng lúc';
      }
      setTimeout(() => area.focus(), 30);
    }
  },

  applyMultiSearch() {
    const area = document.getElementById('multi-search-textarea');
    const searchInput = document.getElementById('order-search');
    const terms = this._parseSearchTerms(area ? area.value : '');
    const joined = terms.join(', ');
    this.filters.search = joined;
    if (searchInput) searchInput.value = joined;
    this.currentPage = 1;
    this._renderTable();
    this.toggleMultiSearch(false);
  },

  clearSearch() {
    const searchInput = document.getElementById('order-search');
    const area = document.getElementById('multi-search-textarea');
    this.filters.search = '';
    if (searchInput) searchInput.value = '';
    if (area) area.value = '';
    this.currentPage = 1;
    this._renderTable();
    const preview = document.getElementById('multi-search-preview');
    if (preview) preview.textContent = 'Nhập hoặc dán danh sách để tìm nhiều đơn cùng lúc';
  },

  _updateMultiSearchIndicator(matchedCount) {
    const el = document.getElementById('multi-search-indicator');
    if (!el) return;
    const terms = this._parseSearchTerms(this.filters.search);
    if (terms.length <= 1) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    el.style.display = 'flex';
    el.innerHTML = `
      <span class="badge badge-info" style="font-size:12px;padding:4px 10px;">
        🔍 Đang tìm <strong>${terms.length}</strong> từ khoá • <strong>${matchedCount}</strong> đơn khớp
      </span>
      <button type="button" class="btn btn-secondary" style="padding:3px 10px;font-size:12px;" onclick="Orders.clearSearch()">✕ Xoá tìm kiếm</button>
    `;
  },

  // --- Modal ---
  openModal(id = null, prefill = null) {
    this.editingId = id;
    this.modalMode = 'single';
    const products = DataManager.getProducts();
    const platforms = DataManager.getPlatforms();
    const availableAccounts = DataManager.getAvailableAccounts();
    const allAccounts = DataManager.getAccounts();

    const saveBtn = document.getElementById('order-save-btn');
    if (saveBtn) saveBtn.textContent = '💾 Lưu';

    let order = {
      madon: Utils.generateOrderId(),
      email: '',
      tier: (prefill && prefill.tier === 'plus') ? 'plus' : 'pro',
      product: products[0]?.name || '',
      status: 'Đã thanh toán',
      orderDate: new Date().toISOString().slice(0, 10),
      price: Utils.getProductPriceByTier(products[0], (prefill && prefill.tier === 'plus') ? 'plus' : 'pro'),
      platform: platforms[0] || '',
      accId: (prefill && prefill.accId) || '',
      note: '',
    };

    if (!id && prefill && prefill.planId) {
      const matchedProd = Utils.findProductByLabel(products, prefill.planId);
      if (matchedProd) {
        order.product = Utils.getProductLabel(matchedProd);
        order.price = Utils.getProductPriceByTier(matchedProd, order.tier);
      }
    }

    if (id) {
      const found = DataManager.getOrders().find(o => o._id === id);
      if (found) {
        order = { ...found };
        order.tier = Utils.getOrderTier(order, products);
        // Convert date format for input
        if (order.orderDate && order.orderDate.includes('/')) {
          order.orderDate = Utils.formatDateISO(order.orderDate);
        }
      }
    }

    // When editing, show all accounts (including full ones if currently assigned to this order)
    const accountOptions = this._getSortedAccounts(id ? allAccounts : availableAccounts);
    const sortedAvailableAccounts = this._getSortedAccounts(availableAccounts);

    const modal = document.getElementById('order-modal');
    const title = document.getElementById('order-modal-title');
    title.textContent = id ? 'Sửa đơn hàng' : 'Thêm đơn hàng mới';

    document.getElementById('order-form').innerHTML = `
      ${!id ? `
      <div style="display:flex;gap:8px;margin-bottom:18px;padding:4px;background:var(--bg-input);border-radius:var(--radius-md);border:1px solid var(--border-color);">
        <button type="button" id="tab-mode-single" class="btn btn-primary" style="flex:1;padding:8px 12px;font-size:13px;" onclick="Orders.switchModalMode('single')">➕ Thêm 1 đơn</button>
        <button type="button" id="tab-mode-bulk" class="btn btn-secondary" style="flex:1;padding:8px 12px;font-size:13px;background:transparent;border-color:transparent;" onclick="Orders.switchModalMode('bulk')">⚡ Thêm nhiều đơn</button>
      </div>
      ` : ''}

      <div id="single-order-fields">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Mã đơn hàng</label>
          <input type="text" class="form-control" id="f-madon" value="${Utils.escapeHtml(order.madon)}" placeholder="Tự động tạo">
        </div>
        <div class="form-group">
          <label class="form-label">Email khách hàng</label>
          <input type="email" class="form-control" id="f-email" value="${Utils.escapeHtml(order.email)}" placeholder="email@gmail.com" required>
          <div id="f-email-warning" class="form-hint" style="display:none;color:#d97706;margin-top:4px;font-weight:500;"></div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Loại dịch vụ</label>
          <select class="form-control" id="f-tier">
            <option value="pro" ${order.tier !== 'plus' ? 'selected' : ''}>💎 Google AI Pro</option>
            <option value="plus" ${order.tier === 'plus' ? 'selected' : ''}>⚡ Google AI Plus</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Gói dịch vụ</label>
          <select class="form-control" id="f-product">
            ${products.map(p => { const label = Utils.getProductLabel(p); const pPrice = Utils.getProductPriceByTier(p, order.tier); return `<option value="${label}" data-price="${p.price}" data-price-plus="${p.pricePlus || 0}" ${order.product === label || order.product === p.name ? 'selected' : ''}>${label} — ${Utils.formatCurrency(pPrice)}</option>`; }).join('')}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Giá (VNĐ)</label>
          <input type="number" class="form-control" id="f-price" value="${order.price}" min="0" step="1000">
        </div>
        <div class="form-group">
          <label class="form-label">Ngày đặt hàng</label>
          <input type="date" class="form-control" id="f-date" value="${order.orderDate}">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Trạng thái thanh toán</label>
          <select class="form-control" id="f-status">
            <option value="Đã thanh toán" ${order.status === 'Đã thanh toán' ? 'selected' : ''}>✅ Đã thanh toán</option>
            <option value="Chưa thanh toán" ${order.status === 'Chưa thanh toán' ? 'selected' : ''}>⏳ Chưa thanh toán</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Nền tảng bán hàng</label>
          <select class="form-control" id="f-platform">
            ${platforms.map(p => `<option value="${p}" ${order.platform === p ? 'selected' : ''}>${p}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Gán vào Tài khoản Quản lý</label>
        <select class="form-control" id="f-acc">
          <option value="">— Chưa gán —</option>
          ${accountOptions.filter(a => (a.tier === 'plus' ? 'plus' : 'pro') === order.tier || a._id === order.accId).map(a => {
            const slots = DataManager.getAccountSlotCount(a._id);
            const isLostPro = a.status === 'lost_pro';
            const isLimitFamily = a.status === 'limit_family';
            const isBlocked = isLostPro || isLimitFamily;
            const isCurrent = order.accId === a._id;
            const disabledAttr = isBlocked && !isCurrent ? 'disabled' : '';
            const statusTag = isLostPro ? ' [MẤT GÓI]' : isLimitFamily ? ' [LIMIT FAMILY]' : '';
            const tShort = Utils.getTierInfo(a.tier).shortLabel;
            return `<option value="${a._id}" data-plan="${a.planId || ''}" data-tier="${a.tier || 'pro'}" ${isCurrent ? 'selected' : ''} ${disabledAttr}>#${a.accNumber} [${tShort}] - ${a.email} [${a.planId || 'Dùng chung'}] (${slots}/5)${statusTag}</option>`;
          }).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Ghi chú</label>
        <textarea class="form-control" id="f-note" rows="2" placeholder="Ghi chú...">${Utils.escapeHtml(order.note || '')}</textarea>
      </div>
      
      ${id ? `
      <!-- RENEWAL & HISTORY SECTION -->
      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px dashed var(--border-color);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <label class="form-label" style="margin: 0;">Lịch sử giao dịch & Gia hạn</label>
          <button type="button" class="btn btn-primary" style="padding: 6px 12px; font-size: 13px;" onclick="Orders.renewOrder('${id}')">
            ⚡ Gia hạn 1-Click
          </button>
        </div>
        <div style="background: var(--bg-input); border-radius: var(--radius-md); padding: 12px; max-height: 150px; overflow-y: auto;">
          ${(order.history && order.history.length > 0) ? order.history.map((h, i) => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: ${i === order.history.length - 1 ? 'none' : '1px solid var(--border-color-light)'};">
              <div>
                <div style="font-weight: 500; color: var(--text-primary); font-size: 13px;">${h.type === 'new' ? '🆕 Đăng ký mới' : '🔄 Gia hạn'}</div>
                <div style="color: var(--text-muted); font-size: 11px;">${Utils.formatDate(h.date)} • ${Utils.escapeHtml(h.product || '')}</div>
              </div>
              <div style="font-weight: 600; color: var(--success); font-size: 13px;">
                +${Utils.formatCurrency(h.price || 0)}
              </div>
            </div>
          `).join('') : '<div style="color: var(--text-muted); font-size: 12px; text-align: center; padding: 8px;">Chưa có lịch sử giao dịch</div>'}
        </div>
      </div>
      ` : ''}
      </div>

      ${!id ? `
      <div id="bulk-order-fields" style="display:none;">
        <!-- Collapsible Defaults Card -->
        <div class="bulk-card collapsed" id="bulk-defaults-card" style="margin-bottom:14px;border-color:rgba(99,102,241,0.25);">
          <div class="bulk-card-header" onclick="document.getElementById('bulk-defaults-card').classList.toggle('collapsed')" style="background:rgba(99,102,241,0.06);">
            <div class="bulk-card-title">
              <span style="font-size:12px;font-weight:700;color:var(--accent-primary);">⚙️ GIÁ TRỊ MẶC ĐỊNH CHO THẺ MỚI</span>
              <span class="text-muted" style="font-size:11px;">(Nhấn để mở tuỳ chỉnh chung)</span>
            </div>
            <div class="bulk-card-actions" onclick="event.stopPropagation()">
              <button type="button" class="btn btn-secondary" style="padding:3px 9px;font-size:11px;" onclick="Orders.applyDefaultsToAllRows()">⚡ Áp dụng tất cả</button>
              <span class="bulk-card-chevron" onclick="document.getElementById('bulk-defaults-card').classList.toggle('collapsed')" style="cursor:pointer;padding:2px 4px;">▾</span>
            </div>
          </div>
          <div class="bulk-card-body">
            <div class="form-group">
              <label class="form-label">Loại dịch vụ mặc định</label>
              <select class="form-control" id="b-tier">
                <option value="pro" selected>💎 Google AI Pro</option>
                <option value="plus">⚡ Google AI Plus</option>
              </select>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Ngày đặt mặc định</label>
                <input type="date" class="form-control" id="b-date" value="${order.orderDate}">
              </div>
              <div class="form-group">
                <label class="form-label">Trạng thái mặc định</label>
                <select class="form-control" id="b-status">
                  <option value="Đã thanh toán" selected>✅ Đã thanh toán</option>
                  <option value="Chưa thanh toán">⏳ Chưa thanh toán</option>
                </select>
              </div>
            </div>
            <div class="form-row" style="margin-bottom:0;">
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Nền tảng mặc định</label>
                <select class="form-control" id="b-platform">
                  ${platforms.map(p => `<option value="${p}">${p}</option>`).join('')}
                </select>
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">TK Quản lý mặc định</label>
                <select class="form-control" id="b-acc">
                  <option value="">— Chưa gán —</option>
                  ${sortedAvailableAccounts.map(a => {
                    const slots = DataManager.getAccountSlotCount(a._id);
                    return `<option value="${a._id}" data-plan="${a.planId || ''}" data-slots="${slots}">#${a.accNumber} - ${a.email} [${a.planId || 'Dùng chung'}] (còn ${5 - slots})</option>`;
                  }).join('')}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
          <label class="form-label" style="margin:0;">🗂️ Danh sách thẻ đơn hàng (<span id="b-card-count">0</span>)</label>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" style="padding:5px 9px;font-size:11.5px;" onclick="Orders.toggleAllBulkCards(true)">Thu gọn hết</button>
            <button type="button" class="btn btn-secondary" style="padding:5px 9px;font-size:11.5px;" onclick="Orders.toggleAllBulkCards(false)">Mở hết</button>
            <button type="button" class="btn btn-secondary" style="padding:5px 10px;font-size:12px;" onclick="Orders.togglePasteBox()">📋 Dán nhanh Email</button>
            <button type="button" class="btn btn-primary" style="padding:5px 10px;font-size:12px;" onclick="Orders.addBulkRow()">+ Thêm thẻ đơn</button>
          </div>
        </div>

        <div id="b-paste-container" style="display:none;margin-bottom:12px;padding:10px;background:var(--bg-input);border:1px dashed var(--accent-primary);border-radius:var(--radius-md);">
          <textarea id="b-paste-textarea" class="form-control" rows="3" placeholder="Dán danh sách email (mỗi dòng 1 email)..." style="font-size:12px;margin-bottom:8px;"></textarea>
          <div style="display:flex;justify-content:flex-end;gap:6px;">
            <button type="button" class="btn btn-secondary" style="padding:4px 10px;font-size:12px;" onclick="Orders.togglePasteBox()">Đóng</button>
            <button type="button" class="btn btn-primary" style="padding:4px 10px;font-size:12px;" onclick="Orders.applyPastedEmails()">✅ Tạo thẻ đơn hàng</button>
          </div>
        </div>

        <div id="b-cards-container" class="bulk-cards-stack"></div>
        <div id="b-slot-info" class="form-hint" style="margin-top:8px;font-weight:500;"></div>
        <div id="b-email-warnings" style="display:none;margin-top:8px;padding:8px 12px;border-radius:var(--radius-sm);background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);color:#d97706;font-size:12px;line-height:1.5;"></div>
      </div>
      ` : ''}
    `;

    const tierSelect = document.getElementById('f-tier');
    const productSelect = document.getElementById('f-product');
    const accSelect = document.getElementById('f-acc');
    const priceInput = document.getElementById('f-price');

    const refreshSingleProductLabels = (tier) => {
      Array.from(productSelect.options).forEach((opt, idx) => {
        const prod = products[idx];
        if (!prod) return;
        const label = Utils.getProductLabel(prod);
        const pPrice = Utils.getProductPriceByTier(prod, tier);
        opt.textContent = `${label} — ${Utils.formatCurrency(pPrice)}`;
      });
    };

    const refreshSingleAccounts = (tier, selectedProduct) => {
      const currentAccValue = accSelect.value;
      const filteredAccounts = accountOptions.filter(a => {
        const accTier = a.tier === 'plus' ? 'plus' : 'pro';
        if (accTier !== tier && a._id !== currentAccValue) return false;
        return (!a.planId || a.planId === selectedProduct) || a._id === currentAccValue;
      });
      accSelect.innerHTML = '<option value="">— Chưa gán —</option>' +
        filteredAccounts.map(a => {
          const slots = DataManager.getAccountSlotCount(a._id);
          const isLostPro = a.status === 'lost_pro';
          const isLimitFamily = a.status === 'limit_family';
          const isBlocked = isLostPro || isLimitFamily;
          const isCurrent = currentAccValue === a._id;
          const disabledAttr = isBlocked && !isCurrent ? 'disabled' : '';
          const statusTag = isLostPro ? ' [MẤT GÓI]' : isLimitFamily ? ' [LIMIT FAMILY]' : '';
          const tShort = Utils.getTierInfo(a.tier).shortLabel;
          return `<option value="${a._id}" data-plan="${a.planId || ''}" data-tier="${a.tier || 'pro'}" ${isCurrent ? 'selected' : ''} ${disabledAttr}>#${a.accNumber} [${tShort}] - ${a.email} [${a.planId || 'Dùng chung'}] (${slots}/5)${statusTag}</option>`;
        }).join('');
    };

    const updateSinglePriceFromSelection = () => {
      const tier = tierSelect ? tierSelect.value : 'pro';
      const selectedProd = Utils.findProductByLabel(products, productSelect.value);
      if (selectedProd) {
        priceInput.value = Utils.getProductPriceByTier(selectedProd, tier);
      }
    };

    if (tierSelect) {
      tierSelect.addEventListener('change', function () {
        const tier = this.value;
        refreshSingleProductLabels(tier);
        updateSinglePriceFromSelection();
        refreshSingleAccounts(tier, productSelect.value);
      });
    }

    // Auto-fill price when product changes
    productSelect.addEventListener('change', function () {
      updateSinglePriceFromSelection();
      const tier = tierSelect ? tierSelect.value : 'pro';
      refreshSingleAccounts(tier, this.value);
    });

    // When account changes → auto-sync tier & product if needed
    accSelect.addEventListener('change', function () {
      const selected = this.options[this.selectedIndex];
      const plan = selected ? selected.getAttribute('data-plan') : '';
      const accTier = selected ? selected.getAttribute('data-tier') : '';

      if (accTier && tierSelect && tierSelect.value !== accTier) {
        tierSelect.value = accTier;
        refreshSingleProductLabels(accTier);
        updateSinglePriceFromSelection();
      }

      if (plan) {
        for (let i = 0; i < productSelect.options.length; i++) {
          if (productSelect.options[i].value === plan) {
            productSelect.selectedIndex = i;
            productSelect.disabled = true;
            updateSinglePriceFromSelection();
            break;
          }
        }
        Utils.showToast(`Gói tự động chọn: ${plan} (theo TK Quản lý)`, 'info');
      } else {
        productSelect.disabled = false;
      }
    });

    // Auto-fill order data & check duplicate active email when email changes
    const emailInput = document.getElementById('f-email');
    const checkSingleEmailWarning = () => {
      const warnEl = document.getElementById('f-email-warning');
      if (!warnEl) return;
      const email = emailInput.value.trim();
      const activeMatch = email ? this._checkActiveOrderByEmail(email, id) : null;
      if (activeMatch) {
        const accText = activeMatch.accNumber ? ` ở Acc #${activeMatch.accNumber}` : '';
        warnEl.textContent = `⚠️ Khách này đang có đơn còn ${activeMatch.diffDays} ngày${accText} (${activeMatch.order.product}) — kiểm tra tránh trùng slot!`;
        warnEl.style.display = 'block';
      } else {
        warnEl.style.display = 'none';
      }
    };

    emailInput.addEventListener('input', Utils.debounce(checkSingleEmailWarning, 250));
    emailInput.addEventListener('blur', function() {
      checkSingleEmailWarning();
      const email = this.value.trim().toLowerCase();
      if (!email || id) return;
      
      const orders = DataManager.getOrders();
      const previousOrder = orders.sort((a,b) => {
         const da = Utils.parseVietnameseDate(a.orderDate) || new Date(0);
         const db = Utils.parseVietnameseDate(b.orderDate) || new Date(0);
         return db - da;
      }).find(o => o.email.toLowerCase() === email);
      
      if (previousOrder) {
        if (previousOrder.platform) document.getElementById('f-platform').value = previousOrder.platform;
        if (previousOrder.note) document.getElementById('f-note').value = previousOrder.note;
        Utils.showToast('Đã tự động điền thông tin khách cũ', 'info');
      }
    });
    if (id && order.email) checkSingleEmailWarning();

    // If editing and already has an account assigned, lock product
    if (id && order.accId) {
      const acc = allAccounts.find(a => a._id === order.accId);
      if (acc && acc.planId) {
        productSelect.disabled = true;
      }
    }

    if (!id) {
      this.addBulkRow();
    }

    const modalDialog = modal.querySelector('.modal');
    if (modalDialog) {
      modalDialog.style.maxWidth = '';
      modalDialog.style.width = '';
    }
    modal.classList.add('active');
    setTimeout(() => document.getElementById('f-email')?.focus(), 50);
  },

  switchModalMode(mode) {
    this.modalMode = mode;
    const singleFields = document.getElementById('single-order-fields');
    const bulkFields = document.getElementById('bulk-order-fields');
    const tabSingle = document.getElementById('tab-mode-single');
    const tabBulk = document.getElementById('tab-mode-bulk');
    const modalDialog = document.querySelector('#order-modal .modal');
    if (!singleFields || !bulkFields) return;

    if (mode === 'bulk') {
      singleFields.style.display = 'none';
      bulkFields.style.display = 'block';
      if (modalDialog) {
        modalDialog.style.maxWidth = '740px';
        modalDialog.style.width = '';
      }
      if (tabSingle) { tabSingle.className = 'btn btn-secondary'; tabSingle.style.background = 'transparent'; tabSingle.style.borderColor = 'transparent'; }
      if (tabBulk) { tabBulk.className = 'btn btn-primary'; tabBulk.style.background = ''; tabBulk.style.borderColor = ''; }
      this.updateBulkSlotInfo();
    } else {
      singleFields.style.display = 'block';
      bulkFields.style.display = 'none';
      if (modalDialog) {
        modalDialog.style.maxWidth = '';
        modalDialog.style.width = '';
      }
      if (tabSingle) { tabSingle.className = 'btn btn-primary'; tabSingle.style.background = ''; tabSingle.style.borderColor = ''; }
      if (tabBulk) { tabBulk.className = 'btn btn-secondary'; tabBulk.style.background = 'transparent'; tabBulk.style.borderColor = 'transparent'; }
      const saveBtn = document.getElementById('order-save-btn');
      if (saveBtn) saveBtn.textContent = '💾 Lưu';
    }
  },

  addBulkRow(emailOrDefaults = '', madon = '', note = '', collapseOthers = false) {
    const container = document.getElementById('b-cards-container');
    if (!container) return;

    const opts = typeof emailOrDefaults === 'object' && emailOrDefaults !== null
      ? emailOrDefaults
      : { email: emailOrDefaults, madon, note };

    if (collapseOthers) {
      Array.from(container.querySelectorAll('.bulk-card')).forEach(c => c.classList.add('collapsed'));
    }

    const products = DataManager.getProducts();
    const platforms = DataManager.getPlatforms();
    const sortedAccounts = this._getSortedAccounts(DataManager.getAvailableAccounts());

    const defaultDate = opts.orderDate !== undefined ? opts.orderDate : (document.getElementById('b-date')?.value || new Date().toISOString().slice(0, 10));
    const defaultStatus = opts.status !== undefined ? opts.status : (document.getElementById('b-status')?.value || 'Đã thanh toán');
    const defaultPlatform = opts.platform !== undefined ? opts.platform : (document.getElementById('b-platform')?.value || platforms[0] || '');
    const defaultAccId = opts.accId !== undefined ? opts.accId : (document.getElementById('b-acc')?.value || '');

    const selectedAcc = sortedAccounts.find(a => a._id === defaultAccId);
    const defaultTier = opts.tier || (selectedAcc ? (selectedAcc.tier === 'plus' ? 'plus' : 'pro') : (document.getElementById('b-tier')?.value || 'pro'));
    const lockedPlan = selectedAcc && selectedAcc.planId ? selectedAcc.planId : '';
    const defaultProduct = lockedPlan || opts.product || Utils.getProductLabel(products[0]);
    const matchedProd = Utils.findProductByLabel(products, defaultProduct) || products[0];
    const defaultPrice = opts.price !== undefined ? opts.price : Utils.getProductPriceByTier(matchedProd, defaultTier);

    const idx = container.children.length + 1;
    const card = document.createElement('div');
    card.className = `bulk-card${opts.collapsed ? ' collapsed' : ''}`;
    card.innerHTML = `
      <div class="bulk-card-header" onclick="Orders.toggleBulkCard(this)">
        <div class="bulk-card-title">
          <span class="bulk-card-num">${idx}</span>
          <span class="bulk-card-email">${opts.email ? Utils.escapeHtml(opts.email) : '<span style="color:var(--text-muted);font-weight:400;">Chưa nhập email...</span>'}</span>
          <div class="bulk-card-meta"></div>
        </div>
        <div class="bulk-card-actions" onclick="event.stopPropagation()">
          <button type="button" class="btn-icon" onclick="Orders.duplicateBulkRow(this)" title="Nhân bản thẻ này" style="font-size:13px;">📄</button>
          <button type="button" class="btn-icon danger" onclick="Orders.removeBulkRow(this)" title="Xoá thẻ">✕</button>
          <span class="bulk-card-chevron" onclick="Orders.toggleBulkCard(this.closest('.bulk-card-header'))" style="cursor:pointer;padding:2px 4px;">▾</span>
        </div>
      </div>
      <div class="bulk-card-body">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Mã đơn hàng</label>
            <input type="text" class="form-control b-madon" value="${Utils.escapeHtml(opts.madon || '')}" placeholder="Tự động tạo">
          </div>
          <div class="form-group">
            <label class="form-label required">Email khách hàng</label>
            <input type="email" class="form-control b-email" value="${Utils.escapeHtml(opts.email || '')}" placeholder="email@gmail.com" oninput="Orders.onBulkCardFieldChange(this)" onkeydown="if(event.key==='Enter'){event.preventDefault();Orders.addBulkRow('', '', '', true);}">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Loại dịch vụ</label>
            <select class="form-control b-row-tier" onchange="Orders.onBulkRowTierChange(this)">
              <option value="pro" ${defaultTier !== 'plus' ? 'selected' : ''}>💎 Google AI Pro</option>
              <option value="plus" ${defaultTier === 'plus' ? 'selected' : ''}>⚡ Google AI Plus</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Gói dịch vụ</label>
            <select class="form-control b-row-product" onchange="Orders.onBulkRowProductChange(this)" ${lockedPlan ? 'disabled' : ''}>
              ${products.map(p => {
                const label = Utils.getProductLabel(p);
                const pPrice = Utils.getProductPriceByTier(p, defaultTier);
                return `<option value="${label}" data-price="${p.price}" data-price-plus="${p.pricePlus || 0}" ${defaultProduct === label ? 'selected' : ''}>${label} — ${Utils.formatCurrency(pPrice)}</option>`;
              }).join('')}
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Giá (VNĐ)</label>
            <input type="number" class="form-control b-row-price" value="${defaultPrice}" min="0" step="1000" oninput="Orders.onBulkCardFieldChange(this)">
          </div>
          <div class="form-group">
            <label class="form-label">Ngày đặt hàng</label>
            <input type="date" class="form-control b-row-date" value="${Utils.escapeHtml(defaultDate)}" onchange="Orders.onBulkCardFieldChange(this)">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Trạng thái thanh toán</label>
            <select class="form-control b-row-status" onchange="Orders.onBulkCardFieldChange(this)">
              <option value="Đã thanh toán" ${defaultStatus === 'Đã thanh toán' ? 'selected' : ''}>✅ Đã thanh toán</option>
              <option value="Chưa thanh toán" ${defaultStatus === 'Chưa thanh toán' ? 'selected' : ''}>⏳ Chưa thanh toán</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Nền tảng bán hàng</label>
            <select class="form-control b-row-platform" onchange="Orders.onBulkCardFieldChange(this)">
              ${platforms.map(p => `<option value="${Utils.escapeHtml(p)}" ${defaultPlatform === p ? 'selected' : ''}>${Utils.escapeHtml(p)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-row" style="margin-bottom:0;">
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label">Gán vào Tài khoản Quản lý</label>
            <select class="form-control b-row-acc" onchange="Orders.onBulkRowAccChange(this)">
              <option value="">— Chưa gán —</option>
              ${sortedAccounts.map(a => {
                const slots = DataManager.getAccountSlotCount(a._id);
                const tShort = Utils.getTierInfo(a.tier).shortLabel;
                return `<option value="${a._id}" data-plan="${a.planId || ''}" data-tier="${a.tier || 'pro'}" data-slots="${slots}" data-num="${a.accNumber}" ${defaultAccId === a._id ? 'selected' : ''}>#${a.accNumber} [${tShort}] - ${a.email} [${a.planId || 'Dùng chung'}] (còn ${5 - slots})</option>`;
              }).join('')}
            </select>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label">Ghi chú</label>
            <input type="text" class="form-control b-note" value="${Utils.escapeHtml(opts.note || '')}" placeholder="Ghi chú riêng cho đơn này...">
          </div>
        </div>
      </div>
    `;
    container.appendChild(card);
    this.updateBulkCardSummary(card);
    this.updateBulkSlotInfo();
    if (!opts.collapsed && !opts.email) {
      setTimeout(() => card.querySelector('.b-email')?.focus(), 30);
    }
  },

  toggleBulkCard(headerEl) {
    const card = headerEl?.closest('.bulk-card');
    if (card) card.classList.toggle('collapsed');
  },

  toggleAllBulkCards(collapse) {
    const container = document.getElementById('b-cards-container');
    if (!container) return;
    Array.from(container.querySelectorAll('.bulk-card')).forEach(c => {
      c.classList.toggle('collapsed', collapse);
    });
  },

  onBulkCardFieldChange(el) {
    const card = el?.closest('.bulk-card');
    if (card) this.updateBulkCardSummary(card);
    this.updateBulkSlotInfo();
  },

  updateBulkCardSummary(card) {
    if (!card) return;
    const email = card.querySelector('.b-email')?.value.trim() || '';
    const tier = card.querySelector('.b-row-tier')?.value || 'pro';
    const product = card.querySelector('.b-row-product')?.value || '';
    const price = Number(card.querySelector('.b-row-price')?.value) || 0;
    const platform = card.querySelector('.b-row-platform')?.value || '';
    const accSel = card.querySelector('.b-row-acc');
    const accOpt = accSel && accSel.value ? accSel.options[accSel.selectedIndex] : null;
    const accNum = accOpt ? accOpt.getAttribute('data-num') : '';

    const emailEl = card.querySelector('.bulk-card-email');
    if (emailEl) {
      emailEl.innerHTML = email
        ? Utils.escapeHtml(email)
        : '<span style="color:var(--text-muted);font-weight:400;">Chưa nhập email...</span>';
    }

    const metaEl = card.querySelector('.bulk-card-meta');
    if (metaEl) {
      metaEl.innerHTML = `
        ${Utils.getTierBadgeHtml(tier)}
        <span class="badge badge-purple" style="font-size:10.5px;padding:2px 7px;">${Utils.escapeHtml(product)}</span>
        <span style="font-size:11px;font-weight:600;color:var(--success);">${Utils.formatCurrency(price)}</span>
        ${accNum ? `<span class="badge badge-blue" style="font-size:10.5px;padding:2px 7px;">#${Utils.escapeHtml(accNum)}</span>` : ''}
        ${platform ? `<span class="badge badge-info" style="font-size:10.5px;padding:2px 7px;">${Utils.escapeHtml(platform)}</span>` : ''}
      `;
    }
  },

  duplicateBulkRow(btn) {
    const card = btn.closest('.bulk-card');
    if (!card) return;
    this.addBulkRow({
      email: '',
      madon: '',
      tier: card.querySelector('.b-row-tier')?.value,
      product: card.querySelector('.b-row-product')?.value,
      price: Number(card.querySelector('.b-row-price')?.value) || 0,
      status: card.querySelector('.b-row-status')?.value,
      orderDate: card.querySelector('.b-row-date')?.value,
      platform: card.querySelector('.b-row-platform')?.value,
      accId: card.querySelector('.b-row-acc')?.value,
      note: card.querySelector('.b-note')?.value || ''
    }, '', '', true);
  },

  applyDefaultsToAllRows() {
    const container = document.getElementById('b-cards-container');
    if (!container) return;
    const defaultTier = document.getElementById('b-tier')?.value || 'pro';
    const defaultDate = document.getElementById('b-date')?.value || '';
    const defaultStatus = document.getElementById('b-status')?.value || 'Đã thanh toán';
    const defaultPlatform = document.getElementById('b-platform')?.value || '';
    const defaultAccId = document.getElementById('b-acc')?.value || '';

    Array.from(container.querySelectorAll('.bulk-card')).forEach(card => {
      const tierSel = card.querySelector('.b-row-tier');
      if (tierSel) {
        tierSel.value = defaultTier;
        this.onBulkRowTierChange(tierSel);
      }
      if (defaultDate) card.querySelector('.b-row-date').value = defaultDate;
      card.querySelector('.b-row-status').value = defaultStatus;
      if (defaultPlatform) card.querySelector('.b-row-platform').value = defaultPlatform;
      const accSel = card.querySelector('.b-row-acc');
      if (accSel) {
        accSel.value = defaultAccId;
        this.onBulkRowAccChange(accSel);
      }
      this.updateBulkCardSummary(card);
    });
    this.updateBulkSlotInfo();
    Utils.showToast('Đã áp dụng giá trị mặc định xuống tất cả thẻ', 'info');
  },

  onBulkRowTierChange(selectEl) {
    const card = selectEl.closest('.bulk-card');
    if (!card) return;
    const tier = selectEl.value || 'pro';
    const prodSelect = card.querySelector('.b-row-product');
    if (prodSelect) {
      const products = DataManager.getProducts();
      Array.from(prodSelect.options).forEach((opt, idx) => {
        const prod = products[idx];
        if (!prod) return;
        const label = Utils.getProductLabel(prod);
        const pPrice = Utils.getProductPriceByTier(prod, tier);
        opt.textContent = `${label} — ${Utils.formatCurrency(pPrice)}`;
      });
      this.onBulkRowProductChange(prodSelect);
    } else {
      this.updateBulkCardSummary(card);
    }
  },

  onBulkRowAccChange(selectEl) {
    const card = selectEl.closest('.bulk-card');
    if (!card) return;
    const opt = selectEl.options[selectEl.selectedIndex];
    const plan = opt ? opt.getAttribute('data-plan') : '';
    const accTier = opt ? opt.getAttribute('data-tier') : '';
    const tierSelect = card.querySelector('.b-row-tier');
    if (accTier && tierSelect && tierSelect.value !== accTier) {
      tierSelect.value = accTier;
      this.onBulkRowTierChange(tierSelect);
    }
    const prodSelect = card.querySelector('.b-row-product');
    if (prodSelect) {
      if (plan) {
        prodSelect.value = plan;
        prodSelect.disabled = true;
        this.onBulkRowProductChange(prodSelect);
      } else {
        prodSelect.disabled = false;
      }
    }
    this.updateBulkCardSummary(card);
    this.updateBulkSlotInfo();
  },

  onBulkRowProductChange(selectEl) {
    const card = selectEl.closest('.bulk-card');
    const priceInput = card ? card.querySelector('.b-row-price') : null;
    const tier = card ? (card.querySelector('.b-row-tier')?.value || 'pro') : 'pro';
    const opt = selectEl.options[selectEl.selectedIndex];
    const price = tier === 'plus'
      ? (Number(opt?.getAttribute('data-price-plus')) > 0 ? opt.getAttribute('data-price-plus') : opt?.getAttribute('data-price'))
      : opt?.getAttribute('data-price');
    if (priceInput && price !== null && price !== undefined) {
      priceInput.value = price;
    }
    this.updateBulkCardSummary(card);
  },

  removeBulkRow(btn) {
    const container = document.getElementById('b-cards-container');
    if (!container) return;
    if (container.children.length <= 1) {
      const card = container.querySelector('.bulk-card');
      if (card) {
        card.querySelectorAll('input').forEach(i => { if (i.type !== 'date' && !i.classList.contains('b-row-price')) i.value = ''; });
        this.updateBulkCardSummary(card);
      }
    } else {
      btn.closest('.bulk-card').remove();
      Array.from(container.querySelectorAll('.bulk-card-num')).forEach((el, i) => { el.textContent = i + 1; });
    }
    this.updateBulkSlotInfo();
  },

  togglePasteBox() {
    const box = document.getElementById('b-paste-container');
    if (!box) return;
    const isHidden = box.style.display === 'none';
    box.style.display = isHidden ? 'block' : 'none';
    if (isHidden) document.getElementById('b-paste-textarea')?.focus();
  },

  applyPastedEmails() {
    const textarea = document.getElementById('b-paste-textarea');
    const container = document.getElementById('b-cards-container');
    if (!textarea || !container) return;

    const lines = textarea.value.split(/[\r\n,;]+/).map(s => s.trim()).filter(Boolean);
    if (lines.length === 0) {
      Utils.showToast('Chưa có email nào để thêm', 'warning');
      return;
    }

    // Remove empty placeholder cards before adding pasted cards
    Array.from(container.querySelectorAll('.bulk-card')).forEach(card => {
      const emailVal = card.querySelector('.b-email')?.value.trim();
      const madonVal = card.querySelector('.b-madon')?.value.trim();
      if (!emailVal && !madonVal) card.remove();
    });

    lines.forEach((email, idx) => this.addBulkRow({ email, collapsed: idx > 0 }));
    Array.from(container.querySelectorAll('.bulk-card-num')).forEach((el, i) => { el.textContent = i + 1; });

    textarea.value = '';
    document.getElementById('b-paste-container').style.display = 'none';
    Utils.showToast(`Đã tạo ${lines.length} thẻ đơn hàng`, 'success');
    this.updateBulkSlotInfo();
  },

  _getSortedAccounts(accounts) {
    return [...accounts].sort((a, b) => {
      const pinA = a.pinned ? 1 : 0;
      const pinB = b.pinned ? 1 : 0;
      if (pinA !== pinB) return pinB - pinA; // Pinned priority accounts first
      const slotsA = DataManager.getAccountSlotCount(a._id);
      const slotsB = DataManager.getAccountSlotCount(b._id);
      const fullA = slotsA >= 5 ? 1 : 0;
      const fullB = slotsB >= 5 ? 1 : 0;
      if (fullA !== fullB) return fullA - fullB; // Available accounts first
      if (slotsA !== slotsB) return slotsB - slotsA; // Nearly-full (4/5, 3/5...) first to fill Family quickly
      return (a.accNumber || 0) - (b.accNumber || 0);
    });
  },

  _checkActiveOrderByEmail(email, excludeOrderId = null) {
    const clean = (email || '').trim().toLowerCase();
    if (!clean) return null;
    const orders = DataManager.getOrders();
    const products = DataManager.getProducts();
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    for (const o of orders) {
      if (excludeOrderId && o._id === excludeOrderId) continue;
      if ((o.email || '').trim().toLowerCase() !== clean) continue;
      if (o.status !== 'Đã thanh toán' || !o.orderDate) continue;

      const orderDate = Utils.parseVietnameseDate(o.orderDate);
      if (!orderDate || isNaN(orderDate)) continue;

      const product = Utils.findProductByLabel(products, o.product);
      const dur = product ? (product.duration || 1) : (Utils.parsePlanMonths(o.product) || 1);
      const expDate = new Date(orderDate);
      expDate.setDate(expDate.getDate() + (dur * 30));
      const diffDays = Math.ceil((expDate - now) / 86400000);
      if (diffDays >= 0) {
        return { order: o, diffDays, accNumber: o.accNumber || '' };
      }
    }
    return null;
  },

  updateBulkSlotInfo() {
    if (this.modalMode !== 'bulk') return;
    const container = document.getElementById('b-cards-container');
    const infoEl = document.getElementById('b-slot-info');
    const warnBox = document.getElementById('b-email-warnings');
    const saveBtn = document.getElementById('order-save-btn');
    const countEl = document.getElementById('b-card-count');
    if (!container) return;

    const cards = Array.from(container.querySelectorAll('.bulk-card'));
    if (countEl) countEl.textContent = cards.length;

    const emailInputs = Array.from(container.querySelectorAll('.b-email'));
    const validEmails = emailInputs.map(inp => inp.value.trim()).filter(Boolean);
    const validCount = validEmails.length;
    if (saveBtn) {
      saveBtn.textContent = validCount > 0 ? `💾 Lưu ${validCount} đơn hàng` : '💾 Lưu đơn hàng';
    }

    if (warnBox) {
      const seen = new Set();
      const dupInBatch = new Set();
      const activeInDb = [];

      validEmails.forEach(em => {
        const lower = em.toLowerCase();
        if (seen.has(lower)) {
          dupInBatch.add(em);
        } else {
          seen.add(lower);
          const match = this._checkActiveOrderByEmail(em);
          if (match) {
            const accTxt = match.accNumber ? ` (Acc #${match.accNumber}, còn ${match.diffDays} ngày)` : ` (còn ${match.diffDays} ngày)`;
            activeInDb.push(`${Utils.escapeHtml(em)}${accTxt}`);
          }
        }
      });

      const warnings = [];
      if (dupInBatch.size > 0) {
        warnings.push(`⚠️ Trùng lặp ngay trong danh sách đang nhập: <strong>${Array.from(dupInBatch).map(e => Utils.escapeHtml(e)).join(', ')}</strong>`);
      }
      if (activeInDb.length > 0) {
        warnings.push(`⚠️ Khách đang có đơn còn hạn trong hệ thống: <strong>${activeInDb.join('; ')}</strong>`);
      }

      if (warnings.length > 0) {
        warnBox.innerHTML = warnings.join('<br>');
        warnBox.style.display = 'block';
      } else {
        warnBox.style.display = 'none';
      }
    }

    if (infoEl) {
      const accCounts = {};
      cards.forEach(card => {
        const email = card.querySelector('.b-email')?.value.trim();
        const accSel = card.querySelector('.b-row-acc');
        const accId = accSel?.value || '';
        if (!email || !accId) return;
        if (!accCounts[accId]) {
          const opt = accSel.options[accSel.selectedIndex];
          accCounts[accId] = {
            count: 0,
            used: Number(opt?.getAttribute('data-slots') || 0),
            num: opt?.getAttribute('data-num') || '?'
          };
        }
        accCounts[accId].count += 1;
      });

      const overMsgs = [];
      const okMsgs = [];
      Object.values(accCounts).forEach(item => {
        const free = 5 - item.used;
        if (item.count > free) {
          overMsgs.push(`Acc #${item.num} chỉ còn ${free} slot (đang chọn ${item.count} đơn)`);
        } else {
          okMsgs.push(`Acc #${item.num}: ${item.used + item.count}/5 slot`);
        }
      });

      if (overMsgs.length > 0) {
        infoEl.textContent = `⚠️ Vượt giới hạn slot: ${overMsgs.join(' • ')}`;
        infoEl.style.color = 'var(--danger)';
      } else if (okMsgs.length > 0) {
        infoEl.textContent = `✅ Trạng thái slot sau khi lưu: ${okMsgs.join(' • ')}`;
        infoEl.style.color = 'var(--success)';
      } else {
        infoEl.textContent = '';
        infoEl.style.color = '';
      }
    }
  },

  closeModal() {
    const modal = document.getElementById('order-modal');
    modal.classList.remove('active');
    const modalDialog = modal.querySelector('.modal');
    if (modalDialog) {
      modalDialog.style.maxWidth = '';
      modalDialog.style.width = '';
    }
    this.editingId = null;
    this.modalMode = 'single';
    const saveBtn = document.getElementById('order-save-btn');
    if (saveBtn) saveBtn.textContent = '💾 Lưu';
  },

  saveOrder() {
    if (this.modalMode === 'bulk' && !this.editingId) {
      const container = document.getElementById('b-cards-container');
      const cards = container ? Array.from(container.querySelectorAll('.bulk-card')) : [];
      const accounts = DataManager.getAccounts();

      const newOrders = [];
      const accAddCounts = {};
      cards.forEach(card => {
        const email = card.querySelector('.b-email')?.value.trim() || '';
        if (!email) return;
        const madon = card.querySelector('.b-madon')?.value.trim() || '';
        const tier = card.querySelector('.b-row-tier')?.value === 'plus' ? 'plus' : 'pro';
        const product = card.querySelector('.b-row-product')?.value || Utils.getProductLabel(DataManager.getProducts()[0]);
        const price = Number(card.querySelector('.b-row-price')?.value) || 0;
        const status = card.querySelector('.b-row-status')?.value || 'Đã thanh toán';
        const orderDate = card.querySelector('.b-row-date')?.value || new Date().toISOString().slice(0, 10);
        const platform = card.querySelector('.b-row-platform')?.value || '';
        const accId = card.querySelector('.b-row-acc')?.value || '';
        const note = card.querySelector('.b-note')?.value.trim() || '';

        let accNumber = '';
        if (accId) {
          const acc = accounts.find(a => a._id === accId);
          accNumber = acc ? String(acc.accNumber) : '';
          accAddCounts[accId] = (accAddCounts[accId] || 0) + 1;
        }

        newOrders.push({
          madon,
          email,
          tier,
          product,
          status,
          orderDate,
          price,
          platform,
          accId,
          accNumber,
          note,
        });
      });

      if (newOrders.length === 0) {
        Utils.showToast('Vui lòng nhập ít nhất 1 email khách hàng', 'error');
        return;
      }

      for (const [accId, addCount] of Object.entries(accAddCounts)) {
        const currentSlots = DataManager.getAccountSlotCount(accId);
        if (currentSlots + addCount > 5) {
          const acc = accounts.find(a => a._id === accId);
          Utils.showToast(`TK Quản lý #${acc ? acc.accNumber : '?'} chỉ còn ${5 - currentSlots} slot trống, không đủ cho ${addCount} đơn`, 'error');
          return;
        }
      }

      DataManager.addOrdersBatch(newOrders);
      Utils.showToast(`Đã thêm thành công ${newOrders.length} đơn hàng mới`, 'success');
      this.closeModal();
      this._renderTable();
      App.updateBadges();
      return;
    }

    const data = {
      madon: document.getElementById('f-madon').value.trim(),
      email: document.getElementById('f-email').value.trim(),
      tier: document.getElementById('f-tier')?.value === 'plus' ? 'plus' : 'pro',
      product: document.getElementById('f-product').value,
      status: document.getElementById('f-status').value,
      orderDate: document.getElementById('f-date').value,
      price: Number(document.getElementById('f-price').value) || 0,
      platform: document.getElementById('f-platform').value,
      accId: document.getElementById('f-acc').value,
      note: document.getElementById('f-note').value.trim(),
    };

    if (!data.email) {
      Utils.showToast('Vui lòng nhập email khách hàng', 'error');
      return;
    }

    // Set accNumber for display
    if (data.accId) {
      const acc = DataManager.getAccounts().find(a => a._id === data.accId);
      const isReassign = this.editingId && DataManager.getOrders().find(o => o._id === this.editingId)?.accId === data.accId;
      if (acc && acc.status === 'lost_pro' && !isReassign) {
        Utils.showToast('Tài khoản Quản lý này đã mất gói, không thể gán đơn mới!', 'error');
        return;
      }
      if (acc && acc.status === 'limit_family' && !isReassign) {
        Utils.showToast('Tài khoản Quản lý này đang bị Limit Family, không thể gán đơn mới!', 'error');
        return;
      }
      data.accNumber = acc ? String(acc.accNumber) : '';

      // Check slot limit
      const currentSlots = DataManager.getAccountSlotCount(data.accId);
      if (!isReassign && currentSlots >= 5) {
        Utils.showToast('Tài khoản Quản lý này đã đầy (5/5 slot)', 'error');
        return;
      }
    } else {
      data.accNumber = '';
    }

    if (this.editingId) {
      DataManager.updateOrder(this.editingId, data);
      Utils.showToast('Đã cập nhật đơn hàng', 'success');
    } else {
      DataManager.addOrder(data);
      Utils.showToast('Đã thêm đơn hàng mới', 'success');
    }

    this.closeModal();
    this._renderTable();
    // Update sidebar badge
    App.updateBadges();
  },

  async deleteOrder(id) {
    const confirmed = await Utils.confirm('Bạn có chắc muốn xoá đơn hàng này?');
    if (!confirmed) return;

    DataManager.deleteOrder(id);
    Utils.showToast('Đã xoá đơn hàng', 'success');
    this._renderTable();
    App.updateBadges();
  },

  exportOrders() {
    const orders = this._getFilteredOrders();
    const headers = ['Mã ĐH', 'Email', 'Gói dịch vụ', 'Trạng thái', 'Ngày đặt', 'Giá', 'Nền tảng', 'Acc', 'Ghi chú'];
    const rows = orders.map(o => [
      o.madon, o.email, o.product, o.status, o.orderDate,
      o.price, o.platform, o.accNumber || '', o.note || ''
    ]);
    Utils.exportCSV(headers, rows, `donhang_${new Date().toISOString().slice(0, 10)}.csv`);
    Utils.showToast('Đã xuất file CSV', 'success');
  },

  async renewOrder(id) {
    const order = DataManager.getOrders().find(o => o._id === id);
    if (!order) {
      Utils.showToast('Không tìm thấy đơn hàng', 'error');
      return;
    }

    const products = DataManager.getProducts();
    const product = Utils.findProductByLabel(products, order.product);
    if (!product) {
      Utils.showToast('Không tìm thấy thông tin gói dịch vụ này để gia hạn', 'error');
      return;
    }

    const confirmed = await Utils.confirm(`Bạn có chắc chắn muốn gia hạn đơn hàng này thêm ${product.duration || 1} tháng?`);
    if (!confirmed) return;

    try {
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      // Parse current order date
      let currentOrderDate = Utils.parseVietnameseDate(order.orderDate);
      if (!currentOrderDate || isNaN(currentOrderDate)) {
        currentOrderDate = new Date();
        currentOrderDate.setHours(0, 0, 0, 0);
      }

      // Calculate current expiration date
      const durationMonths = product.duration || 1;
      const currentExpDate = new Date(currentOrderDate);
      currentExpDate.setDate(currentExpDate.getDate() + (durationMonths * 30));

      let newStartDate;
      if (currentExpDate > now) {
        // If not yet expired, extend from the old expiration date
        newStartDate = new Date(currentExpDate);
      } else {
        // If already expired, start from today
        newStartDate = new Date(now);
      }

      const orderTier = Utils.getOrderTier(order, products);
      const renewPrice = Utils.getProductPriceByTier(product, orderTier);
      const newPrice = (Number(order.price) || 0) + renewPrice;

      const history = order.history || [];
      // Initialize if empty
      if (history.length === 0) {
        history.push({
          type: 'new',
          date: Utils.formatDateISO(currentOrderDate),
          price: Number(order.price) || 0,
          product: order.product
        });
      }

      // Add renewal transaction
      history.push({
        type: 'renew',
        date: Utils.formatDateISO(new Date()),
        price: renewPrice,
        product: product.name
      });

      const updatedData = {
        orderDate: Utils.formatDateISO(newStartDate),
        price: newPrice,
        history: history
      };

      DataManager.updateOrder(id, updatedData);
      Utils.showToast('Gia hạn đơn hàng thành công', 'success');

      // Re-render modal to show updated history/price immediately, and refresh table
      this.openModal(id);
      this._renderTable();
      App.updateBadges();
    } catch (error) {
      console.error(error);
      Utils.showToast('Có lỗi xảy ra khi gia hạn', 'error');
    }
  },

  // === BULK SELECTION ===
  toggleSelect(id, checked) {
    if (checked) {
      this.selectedIds.add(id);
    } else {
      this.selectedIds.delete(id);
    }
    this._renderTable();
  },

  toggleSelectAll(checked) {
    const orders = this._getFilteredOrders();
    const start = (this.currentPage - 1) * this.perPage;
    const pageOrders = orders.slice(start, start + this.perPage);
    
    if (checked) {
      pageOrders.forEach(o => this.selectedIds.add(o._id));
    } else {
      pageOrders.forEach(o => this.selectedIds.delete(o._id));
    }
    this._renderTable();
  },

  clearSelection() {
    this.selectedIds.clear();
    this._renderTable();
  },

  _updateBulkBar() {
    const bar = document.getElementById('bulk-actions-bar');
    const count = document.getElementById('bulk-count');
    if (!bar || !count) return;

    if (this.selectedIds.size > 0) {
      bar.style.display = 'block';
      count.textContent = `${this.selectedIds.size} đơn đã chọn`;
    } else {
      bar.style.display = 'none';
    }
  },

  async bulkChangeStatus(newStatus) {
    if (this.selectedIds.size === 0) return;
    const confirmed = await Utils.confirm(`Đổi trạng thái ${this.selectedIds.size} đơn hàng thành "${newStatus}"?`);
    if (!confirmed) return;

    this.selectedIds.forEach(id => {
      DataManager.updateOrder(id, { status: newStatus });
    });

    Utils.showToast(`Đã đổi trạng thái ${this.selectedIds.size} đơn hàng`, 'success');
    this.selectedIds.clear();
    this._renderTable();
    App.updateBadges();
  },

  async bulkDelete() {
    if (this.selectedIds.size === 0) return;
    const confirmed = await Utils.confirm(`⚠️ Xoá vĩnh viễn ${this.selectedIds.size} đơn hàng? Không thể hoàn tác!`);
    if (!confirmed) return;

    this.selectedIds.forEach(id => {
      DataManager.deleteOrder(id);
    });

    Utils.showToast(`Đã xoá ${this.selectedIds.size} đơn hàng`, 'success');
    this.selectedIds.clear();
    this._renderTable();
    App.updateBadges();
  },
};
