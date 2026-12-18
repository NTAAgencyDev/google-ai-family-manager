// ============================================
// ACCOUNTS PAGE
// ============================================

const Accounts = {
  editingId: null,
  viewMode: 'cards', // 'cards' or 'table'

  render() {
    const container = document.getElementById('page-accounts');
    container.innerHTML = `
      <!-- Toolbar -->
      <div class="toolbar">
        <div class="toolbar-left">
          <input type="text" class="form-control search-input" placeholder="🔍 Tìm theo email TK Quản lý..." id="acc-search">
          <select class="form-control" id="filter-acc-tier" style="min-width:130px">
            <option value="">Tất cả loại</option>
            <option value="pro">💎 AI Pro</option>
            <option value="plus">⚡ AI Plus</option>
          </select>
          <select class="form-control" id="filter-slot" style="min-width:160px">
            <option value="">Tất cả trạng thái</option>
            <option value="active">🟢 Đang hoạt động</option>
            <option value="available">Còn slot trống</option>
            <option value="full">Đã full (5/5)</option>
            <option value="limit_family">🚫 Limit Family</option>
            <option value="lost_pro">🔴 Đã mất gói</option>
          </select>
        </div>
        <div class="toolbar-right">
          <button class="btn btn-secondary" onclick="Accounts.toggleView()" id="btn-toggle-view">📋 Xem bảng</button>
          <button class="btn btn-primary" onclick="Accounts.openModal()">➕ Thêm TK Quản lý</button>
        </div>
      </div>

      <!-- Quick Filter Pills -->
      <div class="quick-filter-bar" id="accounts-quick-filters"></div>

      <!-- Content -->
      <div id="accounts-content"></div>
    `;

    this._bindFilters();
    this._renderContent();
  },

  _getFilteredAccounts() {
    let accounts = DataManager.getAccounts();
    const searchEl = document.getElementById('acc-search');
    const tierEl = document.getElementById('filter-acc-tier');
    const filterEl = document.getElementById('filter-slot');

    const search = searchEl ? searchEl.value.toLowerCase() : '';
    const tierFilter = tierEl ? tierEl.value : '';
    const slotFilter = filterEl ? filterEl.value : '';

    if (search) {
      accounts = accounts.filter(a => (a.email || '').toLowerCase().includes(search));
    }

    if (tierFilter) {
      accounts = accounts.filter(a => (a.tier === 'plus' ? 'plus' : 'pro') === tierFilter);
    }

    if (slotFilter === 'active') {
      accounts = accounts.filter(a => a.status !== 'lost_pro' && a.status !== 'limit_family');
    } else if (slotFilter === 'available') {
      accounts = accounts.filter(a => a.status !== 'lost_pro' && a.status !== 'limit_family' && DataManager.getAccountSlotCount(a._id) < 5);
    } else if (slotFilter === 'full') {
      accounts = accounts.filter(a => a.status !== 'lost_pro' && DataManager.getAccountSlotCount(a._id) >= 5);
    } else if (slotFilter === 'limit_family') {
      accounts = accounts.filter(a => a.status === 'limit_family');
    } else if (slotFilter === 'lost_pro') {
      accounts = accounts.filter(a => a.status === 'lost_pro');
    } else if (slotFilter === 'pinned') {
      accounts = accounts.filter(a => !!a.pinned);
    }

    const statusRank = (s) => (s === 'lost_pro' ? 2 : s === 'limit_family' ? 1 : 0);
    return accounts.sort((a, b) => {
      const rankDiff = statusRank(a.status) - statusRank(b.status);
      if (rankDiff !== 0) return rankDiff;
      const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      return (a.accNumber || 0) - (b.accNumber || 0);
    });
  },

  setQuickFilter(val) {
    const filterEl = document.getElementById('filter-slot');
    if (filterEl) {
      filterEl.value = val;
      this._renderContent();
    }
  },

  _renderQuickFilters() {
    const container = document.getElementById('accounts-quick-filters');
    if (!container) return;
    const all = DataManager.getAccounts();
    const current = document.getElementById('filter-slot')?.value || '';

    const availableCount = all.filter(a => a.status !== 'lost_pro' && a.status !== 'limit_family' && DataManager.getAccountSlotCount(a._id) < 5).length;
    const limitCount = all.filter(a => a.status === 'limit_family').length;
    const lostCount = all.filter(a => a.status === 'lost_pro').length;
    const pinnedCount = all.filter(a => !!a.pinned).length;

    const pills = [
      { key: '', label: `Tất cả (${all.length})` },
      { key: 'available', label: `🟢 Còn slot (${availableCount})` },
      { key: 'limit_family', label: `🚫 Limit Family (${limitCount})` },
      { key: 'lost_pro', label: `🔴 Mất gói (${lostCount})` },
      ...(pinnedCount > 0 ? [{ key: 'pinned', label: `⭐ Đã ghim (${pinnedCount})` }] : []),
    ];

    container.innerHTML = pills.map(p => `
      <button type="button" class="filter-pill ${current === p.key ? 'active' : ''}" onclick="Accounts.setQuickFilter('${p.key}')">
        ${p.label}
      </button>
    `).join('');
  },

  _renderContent() {
    this._renderQuickFilters();
    const content = document.getElementById('accounts-content');
    if (!content) return;

    if (this.viewMode === 'cards') {
      this._renderCards(content);
    } else {
      this._renderTable(content);
    }
  },

  _renderCards(container) {
    const accounts = this._getFilteredAccounts();
    const orders = DataManager.getOrders();
    const products = DataManager.getProducts();

    if (accounts.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">👤</div>
          <div class="empty-title">Chưa có Tài khoản Quản lý nào</div>
          <div class="empty-desc">Nhấn "Thêm TK Quản lý" để tạo tài khoản mới</div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="accounts-grid" style="animation-delay: 0.1s;">
        ${accounts.map(a => {
          const members = orders.filter(o => o.accId === a._id);
          const slotCount = members.length;
          const slotPct = (slotCount / 5) * 100;
          const isFull = slotCount >= 5;
          const isLostPro = a.status === 'lost_pro';
          const isLimitFamily = a.status === 'limit_family';
          const limitInfo = isLimitFamily ? DataManager.getLimitUnlockInfo(a) : null;
          const cardStyle = isLostPro
            ? 'border: 1px solid rgba(239,68,68,0.45); background: rgba(239,68,68,0.03); opacity: 0.88;'
            : isLimitFamily
            ? 'border: 1px solid rgba(245,158,11,0.55); background: rgba(245,158,11,0.04);'
            : '';
          const badgeStyle = isLostPro
            ? 'background: linear-gradient(135deg, #64748b, #475569)'
            : isLimitFamily
            ? 'background: linear-gradient(135deg, #f59e0b, #d97706)'
            : isFull
            ? 'background: linear-gradient(135deg, #ef4444, #f97316)'
            : '';

          return `
            <div class="account-card" style="${cardStyle}">
              <div class="account-card-header">
                <div class="acc-number">
                  <div class="acc-badge" style="${badgeStyle}">${a.accNumber}</div>
                  <div class="acc-info">
                    <div class="acc-email">${Utils.escapeHtml(a.email)}</div>
                    <div class="acc-plan" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      ${Utils.getTierBadgeHtml(a.tier)}
                      <span>${Utils.escapeHtml(a.planId || 'Dùng chung mọi gói')}</span>
                      ${isLostPro ? '<span class="badge badge-danger" style="font-size:10px;padding:1px 6px;">🔴 Mất gói</span>' : ''}
                      ${isLimitFamily ? `<span class="badge badge-warning" style="font-size:10px;padding:1px 6px;" title="Tự mở lại sau 30 ngày${limitInfo && limitInfo.limitDate ? ` (từ ${Utils.formatDate(limitInfo.limitDate)})` : ''}">🚫 Limit Family${limitInfo ? ` • còn ${limitInfo.daysRemaining}n` : ''}</span>` : ''}
                    </div>
                  </div>
                </div>
                <div class="acc-actions">
                  <button class="btn-icon ${a.pinned ? 'pinned-star' : ''}" title="${a.pinned ? 'Bỏ ghim ưu tiên' : 'Ghim ưu tiên lên đầu'}" onclick="Accounts.togglePin('${a._id}')">${a.pinned ? '⭐' : '☆'}</button>
                  <button class="btn-icon" title="${isLimitFamily ? 'Mở lại mời (hết Limit)' : 'Báo Limit Family (khoá mời 30 ngày)'}" onclick="Accounts.toggleLimitStatus('${a._id}')">${isLimitFamily ? '🔓' : '🚫'}</button>
                  <button class="btn-icon" title="${isLostPro ? 'Khôi phục gói' : 'Báo mất gói'}" onclick="Accounts.toggleProStatus('${a._id}')">${isLostPro ? '🔄' : '⚠️'}</button>
                  <button class="btn-icon" title="Sửa" onclick="Accounts.openModal('${a._id}')">✏️</button>
                  <button class="btn-icon danger" title="Xoá" onclick="Accounts.deleteAccount('${a._id}')">🗑️</button>
                </div>
              </div>

              ${isLimitFamily && limitInfo && limitInfo.limitDate ? `
                <div style="margin-bottom:10px;padding:6px 10px;border-radius:8px;background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.28);font-size:11.5px;color:var(--text-secondary);display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <span>⏳ Limit từ <strong>${Utils.formatDate(limitInfo.limitDate)}</strong></span>
                  <span>Mở lại: <strong>${Utils.formatDate(limitInfo.unlockDate)}</strong> (${limitInfo.daysRemaining} ngày)</span>
                </div>
              ` : ''}

              ${isLostPro && slotCount > 0 ? `
                <div style="margin-bottom:10px;">
                  <button class="btn btn-secondary" style="width:100%;padding:6px 10px;font-size:12px;border-color:rgba(239,68,68,0.35);color:#ef4444;" onclick="Accounts.openTransferModal('${a._id}')">
                    🔄 Chuyển ${slotCount} khách sang Acc khác (Bảo hành)
                  </button>
                </div>
              ` : ''}

              <!-- Slot Progress -->
              <div class="slot-bar">
                <div class="slot-progress">
                  <div class="slot-progress-fill ${isFull ? 'full' : slotCount >= 4 ? 'warning' : ''}" style="width:${slotPct}%"></div>
                </div>
                <div class="slot-text ${isFull ? 'text-danger' : ''}">${slotCount}/5</div>
              </div>

              <!-- Members -->
              <div class="members-list">
                ${members.map(m => {
                  const prod = Utils.findProductByLabel(products, m.product);
                  return `
                    <div class="member-item">
                      <button type="button" class="member-email email-link-btn" onclick="App.openCustomerDrawer('${Utils.escapeHtml(m.email).replace(/'/g, "\\'")}')">${Utils.escapeHtml(m.email)}</button>
                      <span class="member-product">
                        <span class="badge badge-purple" style="${prod ? `border-color:${prod.color}40; color:${prod.color}; background:${prod.color}15` : ''}">${Utils.escapeHtml(m.product || '')}</span>
                      </span>
                      <button class="btn-icon danger" style="margin-left:4px;font-size:12px" title="Gỡ khỏi acc" onclick="Accounts.removeMember('${m._id}')">✕</button>
                    </div>
                  `;
                }).join('')}
                ${Array.from({ length: Math.max(0, 5 - slotCount) }, () => (
                  isLostPro || isLimitFamily
                    ? `<div class="empty-slot">— Slot trống —</div>`
                    : `<div class="empty-slot empty-slot-clickable" onclick="Accounts.openOrderForSlot('${a._id}')" title="Bấm để lên đơn nhanh vào Acc #${a.accNumber}">➕ Thêm khách vào slot</div>`
                )).join('')}
              </div>

              ${a.note ? `<div class="mt-2 text-muted" style="font-size:11px">📝 ${Utils.escapeHtml(a.note)}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  _renderTable(container) {
    const accounts = this._getFilteredAccounts();

    container.innerHTML = `
      <div class="card">
        <div class="card-body no-padding">
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Acc</th>
                  <th>Loại</th>
                  <th>Email</th>
                  <th>Trạng thái</th>
                  <th>Slot</th>
                  <th>Gói</th>
                  <th>Ghi chú</th>
                  <th style="width:120px">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                ${accounts.length > 0 ? accounts.map(a => {
                  const slotCount = DataManager.getAccountSlotCount(a._id);
                  const isFull = slotCount >= 5;
                  const isLostPro = a.status === 'lost_pro';
                  const isLimitFamily = a.status === 'limit_family';
                  const limitInfo = isLimitFamily ? DataManager.getLimitUnlockInfo(a) : null;
                  const statusHtml = isLostPro
                    ? '<span class="badge badge-danger">🔴 Mất gói</span>'
                    : isLimitFamily
                    ? `<span class="badge badge-warning">🚫 Limit${limitInfo ? ` (${limitInfo.daysRemaining}n)` : ''}</span>`
                    : '<span class="badge badge-success">🟢 Hoạt động</span>';
                  return `
                    <tr style="${isLostPro ? 'opacity:0.75;' : ''}">
                      <td data-label="Acc"><strong>#${a.accNumber}</strong></td>
                      <td data-label="Loại">${Utils.getTierBadgeHtml(a.tier)}</td>
                      <td data-label="Email">${Utils.escapeHtml(a.email)}</td>
                      <td data-label="Trạng thái">${statusHtml}</td>
                      <td data-label="Slot">
                        <div class="slot-bar">
                          <div class="slot-progress" style="min-width:60px">
                            <div class="slot-progress-fill ${isFull ? 'full' : ''}" style="width:${(slotCount / 5) * 100}%"></div>
                          </div>
                          <span class="slot-text ${isFull ? 'text-danger' : ''}">${slotCount}/5</span>
                        </div>
                      </td>
                      <td data-label="Gói"><span class="badge badge-info">${Utils.escapeHtml(a.planId || 'Dùng chung mọi gói')}</span></td>
                      <td data-label="Ghi chú" class="truncate">${Utils.escapeHtml(a.note || '')}</td>
                      <td data-label="Thao tác" class="td-actions">
                        <div style="display:flex;gap:2px">
                          <button class="btn-icon ${a.pinned ? 'pinned-star' : ''}" title="${a.pinned ? 'Bỏ ghim ưu tiên' : 'Ghim ưu tiên'}" onclick="Accounts.togglePin('${a._id}')">${a.pinned ? '⭐' : '☆'}</button>
                          <button class="btn-icon" title="${isLimitFamily ? 'Mở lại mời' : 'Báo Limit Family'}" onclick="Accounts.toggleLimitStatus('${a._id}')">${isLimitFamily ? '🔓' : '🚫'}</button>
                          <button class="btn-icon" title="${isLostPro ? 'Khôi phục gói' : 'Báo mất gói'}" onclick="Accounts.toggleProStatus('${a._id}')">${isLostPro ? '🔄' : '⚠️'}</button>
                          ${isLostPro && slotCount > 0 ? `<button class="btn-icon" title="Chuyển khách sang Acc khác" onclick="Accounts.openTransferModal('${a._id}')">➡️</button>` : ''}
                          <button class="btn-icon" title="Sửa" onclick="Accounts.openModal('${a._id}')">✏️</button>
                          <button class="btn-icon danger" title="Xoá" onclick="Accounts.deleteAccount('${a._id}')">🗑️</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('') : `
                  <tr><td colspan="8" class="text-center text-muted" style="padding:50px">Chưa có Tài khoản Quản lý nào</td></tr>
                `}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  toggleView() {
    this.viewMode = this.viewMode === 'cards' ? 'table' : 'cards';
    const btn = document.getElementById('btn-toggle-view');
    if (btn) {
      btn.textContent = this.viewMode === 'cards' ? '📋 Xem bảng' : '🃏 Xem thẻ';
    }
    this._renderContent();
  },

  _bindFilters() {
    const searchInput = document.getElementById('acc-search');
    const filterTier = document.getElementById('filter-acc-tier');
    const filterSlot = document.getElementById('filter-slot');

    if (searchInput) {
      searchInput.addEventListener('input', Utils.debounce(() => {
        this._renderContent();
      }, 300));
    }

    if (filterTier) {
      filterTier.addEventListener('change', () => {
        this._renderContent();
      });
    }

    if (filterSlot) {
      filterSlot.addEventListener('change', () => {
        this._renderContent();
      });
    }
  },

  // --- Modal ---
  openModal(id = null) {
    this.editingId = id;

    let account = {
      accNumber: '',
      email: '',
      tier: 'pro',
      planId: '',
      status: 'active',
      note: '',
    };

    if (id) {
      const found = DataManager.getAccounts().find(a => a._id === id);
      if (found) account = { ...found };
    }

    const products = DataManager.getProducts();
    const modal = document.getElementById('account-modal');
    const footer = modal.querySelector('.modal-footer');
    if (footer) footer.style.display = '';
    const title = document.getElementById('account-modal-title');
    title.textContent = id ? 'Sửa TK Quản lý' : 'Thêm TK Quản lý mới';

    document.getElementById('account-form').innerHTML = `
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Số thứ tự Acc</label>
          <input type="number" class="form-control" id="f-acc-number" value="${account.accNumber}" placeholder="Tự động" min="1">
          <div class="form-hint">Để trống sẽ tự động tăng</div>
        </div>
        <div class="form-group">
          <label class="form-label">Email TK Quản lý</label>
          <input type="email" class="form-control" id="f-acc-email" value="${Utils.escapeHtml(account.email)}" placeholder="email@gmail.com" required>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Loại dịch vụ Family</label>
          <select class="form-control" id="f-acc-tier">
            <option value="pro" ${account.tier !== 'plus' ? 'selected' : ''}>💎 Google AI Pro</option>
            <option value="plus" ${account.tier === 'plus' ? 'selected' : ''}>⚡ Google AI Plus</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Trạng thái gói</label>
          <select class="form-control" id="f-acc-status" onchange="Accounts.onStatusChange()">
            <option value="active" ${account.status !== 'lost_pro' && account.status !== 'limit_family' ? 'selected' : ''}>🟢 Đang hoạt động</option>
            <option value="limit_family" ${account.status === 'limit_family' ? 'selected' : ''}>🚫 Limit Family (khoá mời 30 ngày)</option>
            <option value="lost_pro" ${account.status === 'lost_pro' ? 'selected' : ''}>🔴 Đã mất gói</option>
          </select>
          <div class="form-hint">Acc bị Limit / Mất gói sẽ không hiện khi lên đơn mới</div>
        </div>
      </div>
      <div class="form-group" id="f-acc-limit-at-group" style="display:${account.status === 'limit_family' ? 'block' : 'none'};">
        <label class="form-label">Ngày bị Limit Family (tự mở lại sau 30 ngày)</label>
        <input type="date" class="form-control" id="f-acc-limit-at" value="${Utils.escapeHtml(account.limitAt || Utils.getTodayStr())}">
      </div>
      <div class="form-group">
        <label class="form-label">Gói dịch vụ cố định (Tuỳ chọn)</label>
        <select class="form-control" id="f-acc-plan">
          <option value="">— Dùng chung mọi gói —</option>
          ${products.map(p => { const label = Utils.getProductLabel(p); const plusText = p.pricePlus > 0 ? ` / Plus: ${Utils.formatCurrency(p.pricePlus)}` : ''; return `<option value="${label}" ${account.planId === label || account.planId === p.name ? 'selected' : ''}>${label} — Pro: ${Utils.formatCurrency(p.price)}${plusText}</option>`; }).join('')}
        </select>
        <div class="form-hint">Để trống nếu dùng chung cho các gói cùng loại</div>
      </div>
      <div class="form-group">
        <label class="form-label">Ghi chú</label>
        <textarea class="form-control" id="f-acc-note" rows="2" placeholder="Ghi chú...">${Utils.escapeHtml(account.note || '')}</textarea>
      </div>
    `;

    modal.classList.add('active');
  },

  closeModal() {
    const modal = document.getElementById('account-modal');
    modal.classList.remove('active');
    const footer = modal.querySelector('.modal-footer');
    if (footer) footer.style.display = '';
    this.editingId = null;
  },

  onStatusChange() {
    const status = document.getElementById('f-acc-status')?.value;
    const limitGroup = document.getElementById('f-acc-limit-at-group');
    const limitInput = document.getElementById('f-acc-limit-at');
    if (limitGroup) {
      limitGroup.style.display = status === 'limit_family' ? 'block' : 'none';
      if (status === 'limit_family' && limitInput && !limitInput.value) {
        limitInput.value = Utils.getTodayStr();
      }
    }
  },

  saveAccount() {
    const statusVal = document.getElementById('f-acc-status')?.value || 'active';
    const limitAtVal = statusVal === 'limit_family'
      ? (document.getElementById('f-acc-limit-at')?.value || Utils.getTodayStr())
      : '';
    const data = {
      email: document.getElementById('f-acc-email').value.trim(),
      tier: document.getElementById('f-acc-tier')?.value === 'plus' ? 'plus' : 'pro',
      planId: document.getElementById('f-acc-plan').value,
      status: statusVal,
      limitAt: limitAtVal,
      note: document.getElementById('f-acc-note').value.trim(),
    };

    const accNum = document.getElementById('f-acc-number').value;
    if (accNum) data.accNumber = Number(accNum);

    if (!data.email) {
      Utils.showToast('Vui lòng nhập email TK Quản lý', 'error');
      return;
    }

    if (this.editingId) {
      DataManager.updateAccount(this.editingId, data);
      Utils.showToast('Đã cập nhật TK Quản lý', 'success');
    } else {
      DataManager.addAccount(data);
      Utils.showToast('Đã thêm TK Quản lý mới', 'success');
    }

    this.closeModal();
    this._renderContent();
    App.updateBadges();
  },

  togglePin(id) {
    const acc = DataManager.getAccounts().find(a => a._id === id);
    if (!acc) return;
    const nextPinned = !acc.pinned;
    DataManager.updateAccount(id, { pinned: nextPinned });
    Utils.showToast(nextPinned ? `Đã ghim ưu tiên Acc #${acc.accNumber}` : `Đã bỏ ghim Acc #${acc.accNumber}`, 'info');
    this._renderContent();
  },

  openOrderForSlot(accId) {
    const acc = DataManager.getAccounts().find(a => a._id === accId);
    if (!acc) return;
    if (acc.status === 'lost_pro' || acc.status === 'limit_family') {
      Utils.showToast('Acc này đang bị khoá, không thể thêm khách mới', 'warning');
      return;
    }
    Orders.openModal(null, {
      accId: acc._id,
      tier: acc.tier === 'plus' ? 'plus' : 'pro',
      planId: acc.planId || '',
    });
  },

  async deleteAccount(id) {
    const members = DataManager.getOrdersByAccount(id);
    const msg = members.length > 0
      ? `Acc này đang có ${members.length} thành viên. Xoá acc sẽ huỷ gán tất cả thành viên. Tiếp tục?`
      : 'Bạn có chắc muốn xoá TK Quản lý này?';

    const confirmed = await Utils.confirm(msg);
    if (!confirmed) return;

    DataManager.deleteAccount(id);
    Utils.showToast('Đã xoá TK Quản lý', 'success');
    this._renderContent();
    App.updateBadges();
  },

  togglePin(id) {
    const acc = DataManager.getAccounts().find(a => a._id === id);
    if (!acc) return;
    const nextPinned = !acc.pinned;
    DataManager.updateAccount(id, { pinned: nextPinned });
    Utils.showToast(nextPinned ? `Đã ghim ưu tiên Acc #${acc.accNumber}` : `Đã bỏ ghim Acc #${acc.accNumber}`, 'info');
    this._renderContent();
  },

  openOrderForSlot(accId) {
    const acc = DataManager.getAccounts().find(a => a._id === accId);
    if (!acc) return;
    if (acc.status === 'lost_pro' || acc.status === 'limit_family') {
      Utils.showToast('Acc này đang bị khoá, không thể thêm khách mới', 'warning');
      return;
    }
    Orders.openModal(null, {
      accId: acc._id,
      tier: acc.tier === 'plus' ? 'plus' : 'pro',
      planId: acc.planId || '',
    });
  },

  async removeMember(orderId) {
    const confirmed = await Utils.confirm('Gỡ thành viên này khỏi TK Quản lý?');
    if (!confirmed) return;

    DataManager.updateOrder(orderId, { accId: '', accNumber: '' });
    Utils.showToast('Đã gỡ thành viên', 'success');
    this._renderContent();
    App.updateBadges();
  },

  togglePin(id) {
    const acc = DataManager.getAccounts().find(a => a._id === id);
    if (!acc) return;
    const nextPinned = !acc.pinned;
    DataManager.updateAccount(id, { pinned: nextPinned });
    Utils.showToast(nextPinned ? `Đã ghim ưu tiên Acc #${acc.accNumber}` : `Đã bỏ ghim Acc #${acc.accNumber}`, 'info');
    this._renderContent();
  },

  openOrderForSlot(accId) {
    const acc = DataManager.getAccounts().find(a => a._id === accId);
    if (!acc) return;
    if (acc.status === 'lost_pro' || acc.status === 'limit_family') {
      Utils.showToast('Acc này đang bị khoá, không thể thêm khách mới', 'warning');
      return;
    }
    Orders.openModal(null, {
      accId: acc._id,
      tier: acc.tier === 'plus' ? 'plus' : 'pro',
      planId: acc.planId || '',
    });
  },

  async toggleProStatus(id) {
    const acc = DataManager.getAccounts().find(a => a._id === id);
    if (!acc) return;
    const isLost = acc.status === 'lost_pro';
    const nextStatus = isLost ? 'active' : 'lost_pro';
    const msg = isLost
      ? `Khôi phục trạng thái "Đang có Pro" cho Acc #${acc.accNumber} (${acc.email})?`
      : `Đánh dấu Acc #${acc.accNumber} (${acc.email}) đã MẤT GÓI PRO? (Acc này sẽ bị khoá khỏi danh sách chọn khi thêm đơn hàng mới)`;

    const confirmed = await Utils.confirm(msg);
    if (!confirmed) return;

    DataManager.updateAccount(id, { status: nextStatus, limitAt: '' });
    Utils.showToast(isLost ? `Đã khôi phục gói cho Acc #${acc.accNumber}` : `Đã đánh dấu Acc #${acc.accNumber} mất gói`, isLost ? 'success' : 'warning');
    this._renderContent();
    App.updateBadges();
  },

  togglePin(id) {
    const acc = DataManager.getAccounts().find(a => a._id === id);
    if (!acc) return;
    const nextPinned = !acc.pinned;
    DataManager.updateAccount(id, { pinned: nextPinned });
    Utils.showToast(nextPinned ? `Đã ghim ưu tiên Acc #${acc.accNumber}` : `Đã bỏ ghim Acc #${acc.accNumber}`, 'info');
    this._renderContent();
  },

  openOrderForSlot(accId) {
    const acc = DataManager.getAccounts().find(a => a._id === accId);
    if (!acc) return;
    if (acc.status === 'lost_pro' || acc.status === 'limit_family') {
      Utils.showToast('Acc này đang bị khoá, không thể thêm khách mới', 'warning');
      return;
    }
    Orders.openModal(null, {
      accId: acc._id,
      tier: acc.tier === 'plus' ? 'plus' : 'pro',
      planId: acc.planId || '',
    });
  },

  async toggleLimitStatus(id) {
    const acc = DataManager.getAccounts().find(a => a._id === id);
    if (!acc) return;
    const isLimited = acc.status === 'limit_family';
    const msg = isLimited
      ? `Mở lại lời mời Family cho Acc #${acc.accNumber} (${acc.email}) ngay bây giờ?`
      : `Đánh dấu Acc #${acc.accNumber} (${acc.email}) bị LIMIT FAMILY?\nAcc sẽ bị ẩn khỏi danh sách gán đơn mới và tự động mở lại sau 30 ngày.`;

    const confirmed = await Utils.confirm(msg);
    if (!confirmed) return;

    if (isLimited) {
      DataManager.updateAccount(id, { status: 'active', limitAt: '' });
      Utils.showToast(`Đã mở lại mời Family cho Acc #${acc.accNumber}`, 'success');
    } else {
      const todayStr = Utils.getTodayStr();
      DataManager.updateAccount(id, { status: 'limit_family', limitAt: todayStr });
      Utils.showToast(`Đã đánh dấu Acc #${acc.accNumber} Limit Family (tự mở lại sau 30 ngày)`, 'warning');
    }
    this._renderContent();
    App.updateBadges();
  },

  togglePin(id) {
    const acc = DataManager.getAccounts().find(a => a._id === id);
    if (!acc) return;
    const nextPinned = !acc.pinned;
    DataManager.updateAccount(id, { pinned: nextPinned });
    Utils.showToast(nextPinned ? `Đã ghim ưu tiên Acc #${acc.accNumber}` : `Đã bỏ ghim Acc #${acc.accNumber}`, 'info');
    this._renderContent();
  },

  openOrderForSlot(accId) {
    const acc = DataManager.getAccounts().find(a => a._id === accId);
    if (!acc) return;
    if (acc.status === 'lost_pro' || acc.status === 'limit_family') {
      Utils.showToast('Acc này đang bị khoá, không thể thêm khách mới', 'warning');
      return;
    }
    Orders.openModal(null, {
      accId: acc._id,
      tier: acc.tier === 'plus' ? 'plus' : 'pro',
      planId: acc.planId || '',
    });
  },

  openTransferModal(sourceId) {
    const accounts = DataManager.getAccounts();
    const sourceAcc = accounts.find(a => a._id === sourceId);
    if (!sourceAcc) return;

    const members = DataManager.getOrdersByAccount(sourceId);
    if (members.length === 0) {
      Utils.showToast('Acc này không có thành viên nào để chuyển', 'info');
      return;
    }

    const targets = accounts.filter(a => {
      if (a._id === sourceId || a.status === 'lost_pro' || a.status === 'limit_family') return false;
      const free = 5 - DataManager.getAccountSlotCount(a._id);
      return free >= members.length;
    }).sort((a, b) => {
      const sameA = a.tier === sourceAcc.tier ? 0 : 1;
      const sameB = b.tier === sourceAcc.tier ? 0 : 1;
      if (sameA !== sameB) return sameA - sameB;
      return (a.accNumber || 0) - (b.accNumber || 0);
    });

    const modal = document.getElementById('account-modal');
    const title = document.getElementById('account-modal-title');
    const footer = modal.querySelector('.modal-footer');
    if (footer) footer.style.display = 'none';
    title.textContent = `🔄 Chuyển ${members.length} khách từ Acc #${sourceAcc.accNumber}`;

    document.getElementById('account-form').innerHTML = `
      <div style="padding:12px;background:rgba(239,68,68,0.06);border:1px solid rgba(239,68,68,0.2);border-radius:var(--radius-md);margin-bottom:16px;font-size:13px;">
        <strong>Nguồn (Mất Pro):</strong> #${sourceAcc.accNumber} — ${Utils.escapeHtml(sourceAcc.email)} (${members.length} khách)
      </div>
      <div class="form-group">
        <label class="form-label required">Chọn Tài khoản Quản lý đích (còn đủ ≥ ${members.length} slot trống)</label>
        <select class="form-control" id="transfer-target-acc">
          <option value="">— Chọn Acc đích —</option>
          ${targets.map(a => {
            const used = DataManager.getAccountSlotCount(a._id);
            const tLabel = Utils.getTierInfo(a.tier).shortLabel;
            return `<option value="${a._id}">#${a.accNumber} [${tLabel}] - ${Utils.escapeHtml(a.email)} (còn ${5 - used} slot trống)</option>`;
          }).join('')}
        </select>
        ${targets.length === 0 ? `<div class="form-hint" style="color:var(--danger);">⚠️ Hiện không có Acc nào còn đủ ${members.length} slot trống. Hãy tạo thêm Acc mới hoặc gỡ bớt khách hết hạn!</div>` : ''}
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;">
        <button type="button" class="btn btn-secondary" onclick="Accounts.closeModal()">Huỷ</button>
        <button type="button" class="btn btn-primary" onclick="Accounts.executeTransfer('${sourceId}')" ${targets.length === 0 ? 'disabled' : ''}>🔄 Chuyển tất cả sang Acc mới</button>
      </div>
    `;

    modal.classList.add('active');
  },

  executeTransfer(sourceId) {
    const targetId = document.getElementById('transfer-target-acc')?.value;
    if (!targetId) {
      Utils.showToast('Vui lòng chọn Tài khoản Quản lý đích', 'warning');
      return;
    }

    const targetAcc = DataManager.getAccounts().find(a => a._id === targetId);
    if (!targetAcc) return;

    const orders = DataManager.getOrders();
    let movedCount = 0;
    orders.forEach(o => {
      if (String(o.accId) === String(sourceId)) {
        o.accId = targetId;
        o.accNumber = String(targetAcc.accNumber);
        movedCount++;
      }
    });

    if (movedCount > 0) {
      DataManager.saveOrders(orders);
      if (SheetsAPI.isConnected()) {
        SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Đơn hàng', orders));
      }
      Utils.showToast(`Đã chuyển ${movedCount} khách sang Acc #${targetAcc.accNumber}`, 'success');
    }

    this.closeModal();
    this._renderContent();
    App.updateBadges();
  },

  togglePin(id) {
    const acc = DataManager.getAccounts().find(a => a._id === id);
    if (!acc) return;
    const nextPinned = !acc.pinned;
    DataManager.updateAccount(id, { pinned: nextPinned });
    Utils.showToast(nextPinned ? `Đã ghim ưu tiên Acc #${acc.accNumber}` : `Đã bỏ ghim Acc #${acc.accNumber}`, 'info');
    this._renderContent();
  },

  openOrderForSlot(accId) {
    const acc = DataManager.getAccounts().find(a => a._id === accId);
    if (!acc) return;
    if (acc.status === 'lost_pro' || acc.status === 'limit_family') {
      Utils.showToast('Acc này đang bị khoá, không thể thêm khách mới', 'warning');
      return;
    }
    Orders.openModal(null, {
      accId: acc._id,
      tier: acc.tier === 'plus' ? 'plus' : 'pro',
      planId: acc.planId || '',
    });
  },
};
