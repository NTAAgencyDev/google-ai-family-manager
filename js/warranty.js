// ============================================
// WARRANTY PAGE - Quản lý Bảo hành
// ============================================

const Warranty = {
  filterTier: '',
  filterProduct: '',
  filterStatus: '',
  searchQuery: '',

  render() {
    const products = DataManager.getProducts();
    const container = document.getElementById('page-warranty');

    const allItems = this._getAllWarrantyItems();
    const stats = this._getStats(allItems);

    container.innerHTML = `
      <!-- Stats Cards -->
      <div class="stats-grid" style="animation-delay: 0s; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px;">
        <div class="stat-card" style="border-left: 4px solid #6366f1;">
          <div class="stat-value" style="color: #6366f1;">${stats.total}</div>
          <div class="stat-label">🛡️ Tổng có bảo hành</div>
        </div>
        <div class="stat-card" style="border-left: 4px solid #10b981;">
          <div class="stat-value" style="color: #10b981;">${stats.active}</div>
          <div class="stat-label">✅ Còn bảo hành</div>
        </div>
        <div class="stat-card" style="border-left: 4px solid #f59e0b;">
          <div class="stat-value" style="color: #f59e0b;">${stats.expiring}</div>
          <div class="stat-label">⚠️ Sắp hết BH (≤7 ngày)</div>
        </div>
        <div class="stat-card" style="border-left: 4px solid #ef4444;">
          <div class="stat-value" style="color: #ef4444;">${stats.expired}</div>
          <div class="stat-label">❌ Đã hết bảo hành</div>
        </div>
      </div>

      <!-- Toolbar -->
      <div class="toolbar" style="animation-delay: 0.1s;">
        <div class="toolbar-left" style="gap: 8px; flex-wrap: wrap;">
          <select class="form-control" id="warranty-filter-tier" style="min-width:125px" onchange="Warranty.handleFilterChange()">
            <option value="">Tất cả loại</option>
            <option value="pro" ${this.filterTier === 'pro' ? 'selected' : ''}>💎 AI Pro</option>
            <option value="plus" ${this.filterTier === 'plus' ? 'selected' : ''}>⚡ AI Plus</option>
          </select>
          <select class="form-control" id="warranty-filter-product" style="min-width:160px" onchange="Warranty.handleFilterChange()">
            <option value="">Tất cả gói dịch vụ</option>
            ${products.map(p => { const label = Utils.getProductLabel(p); return `<option value="${label}" ${this.filterProduct === label || this.filterProduct === p.name ? 'selected' : ''}>${label}</option>`; }).join('')}
          </select>
          <select class="form-control" id="warranty-filter-status" style="min-width:160px" onchange="Warranty.handleFilterChange()">
            <option value="" ${this.filterStatus === '' ? 'selected' : ''}>Tất cả trạng thái</option>
            <option value="active" ${this.filterStatus === 'active' ? 'selected' : ''}>✅ Còn bảo hành</option>
            <option value="expiring" ${this.filterStatus === 'expiring' ? 'selected' : ''}>⚠️ Sắp hết BH (≤7 ngày)</option>
            <option value="expired" ${this.filterStatus === 'expired' ? 'selected' : ''}>❌ Đã hết bảo hành</option>
            <option value="none" ${this.filterStatus === 'none' ? 'selected' : ''}>⚪ Không có BH</option>
          </select>
          <div class="search-box" style="min-width: 200px;">
            <span class="search-icon">🔍</span>
            <input type="text" placeholder="Tìm email khách hàng..." id="warranty-search" value="${Utils.escapeHtml(this.searchQuery)}" oninput="Warranty.handleSearchChange(this.value)">
          </div>
        </div>
      </div>

      <!-- Table -->
      <div class="card" style="animation-delay: 0.2s;">
        <div class="card-body no-padding">
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Gói dịch vụ</th>
                  <th>Ngày đặt</th>
                  <th>Thời hạn BH</th>
                  <th>Ngày hết BH</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody id="warranty-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    this._renderTable();
  },

  _getAllWarrantyItems() {
    const orders = DataManager.getOrders();
    const products = DataManager.getProducts();
    const items = [];

    orders.forEach(o => {
      if (!o.email || !o.orderDate || o.status !== 'Đã thanh toán') return;

      const orderDate = Utils.parseVietnameseDate(o.orderDate);
      if (!orderDate || isNaN(orderDate)) return;

      // Parse plan duration
      const product = Utils.findProductByLabel(products, o.product);
      let planMonths = Utils.parsePlanMonths(o.product);
      if (!planMonths) {
        planMonths = product && product.duration ? product.duration : 1;
      }

      // Calculate warranty expiry (supports hour, day, month, full)
      const wResult = Utils.calculateWarrantyExpiryDate(orderDate, product, o.product, planMonths);
      const warrantyExpDate = wResult ? wResult.expDate : null;
      const warrantyInfo = wResult ? wResult.info : { value: 0, unit: 'none' };
      const warrantyDurationText = warrantyInfo.unit === 'full'
        ? `${planMonths} tháng (Full)`
        : warrantyInfo.unit === 'hour'
          ? `${warrantyInfo.value} giờ`
          : warrantyInfo.unit === 'day'
            ? `${warrantyInfo.value} ngày`
            : warrantyInfo.unit === 'month'
              ? `${warrantyInfo.value} tháng`
              : '—';

      // Calculate days left
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      let warrantyDaysLeft = null;
      let warrantyStatus = 'none'; // none / active / expiring / expired

      if (warrantyExpDate) {
        const wExp = new Date(warrantyExpDate);
        wExp.setHours(0, 0, 0, 0);
        warrantyDaysLeft = Math.ceil((wExp - now) / (1000 * 60 * 60 * 24));

        if (warrantyDaysLeft < 0) {
          warrantyStatus = 'expired';
        } else if (warrantyDaysLeft <= 7) {
          warrantyStatus = 'expiring';
        } else {
          warrantyStatus = 'active';
        }
      }

      items.push({
        ...o,
        orderDateParsed: orderDate,
        planMonths,
        warrantyDurationText,
        warrantyExpDate,
        warrantyDaysLeft,
        warrantyStatus,
      });
    });

    // Sort: expired first, then expiring, then active, then none
    const statusOrder = { expired: 0, expiring: 1, active: 2, none: 3 };
    items.sort((a, b) => {
      const sa = statusOrder[a.warrantyStatus] ?? 4;
      const sb = statusOrder[b.warrantyStatus] ?? 4;
      if (sa !== sb) return sa - sb;
      // Within same status, sort by warranty expiry date
      if (a.warrantyExpDate && b.warrantyExpDate) return a.warrantyExpDate - b.warrantyExpDate;
      return 0;
    });

    return items;
  },

  _getStats(items) {
    const withWarranty = items.filter(i => i.warrantyStatus !== 'none');
    return {
      total: withWarranty.length,
      active: items.filter(i => i.warrantyStatus === 'active').length,
      expiring: items.filter(i => i.warrantyStatus === 'expiring').length,
      expired: items.filter(i => i.warrantyStatus === 'expired').length,
    };
  },

  _getFilteredItems() {
    let items = this._getAllWarrantyItems();
    const products = DataManager.getProducts();

    if (this.filterTier) {
      items = items.filter(i => Utils.getOrderTier(i, products) === this.filterTier);
    }

    if (this.filterProduct) {
      items = items.filter(i => {
        if (i.product === this.filterProduct) return true;
        const matched = Utils.findProductByLabel(products, i.product);
        return matched && (matched.name === this.filterProduct || Utils.getProductLabel(matched) === this.filterProduct);
      });
    }

    if (this.filterStatus) {
      items = items.filter(i => i.warrantyStatus === this.filterStatus);
    }

    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      items = items.filter(i => (i.email || '').toLowerCase().includes(q));
    }

    return items;
  },

  _renderTable() {
    const tbody = document.getElementById('warranty-tbody');
    if (!tbody) return;

    const items = this._getFilteredItems();

    if (items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted" style="padding:32px">Không có đơn hàng nào khớp với điều kiện</td></tr>';
      return;
    }

    tbody.innerHTML = items.map(item => {
      // Status badge
      let statusBadge = '';
      switch (item.warrantyStatus) {
        case 'active':
          statusBadge = `<span class="badge badge-success" style="background:#10b981;color:#fff;">✅ Còn ${item.warrantyDaysLeft} ngày</span>`;
          break;
        case 'expiring':
          statusBadge = `<span class="badge badge-warning" style="background:#f59e0b;color:#fff;">⚠️ Còn ${item.warrantyDaysLeft} ngày</span>`;
          break;
        case 'expired':
          statusBadge = `<span class="badge badge-danger" style="background:#ef4444;color:#fff;">❌ Hết BH</span>`;
          break;
        default:
          statusBadge = `<span class="badge" style="background:#94a3b8;color:#fff;">⚪ Không có BH</span>`;
      }

      // Warranty info
      const warrantyDuration = item.warrantyDurationText || '—';
      const warrantyExpStr = item.warrantyExpDate ? Utils.formatDate(item.warrantyExpDate) : '—';

      const orderTier = Utils.getOrderTier(item, DataManager.getProducts());
      return `
        <tr>
          <td data-label="Email"><button type="button" class="email-link-btn" onclick="App.openCustomerDrawer('${Utils.escapeHtml(item.email).replace(/'/g, "\\'")}')"><strong>${Utils.escapeHtml(item.email)}</strong></button></td>
          <td data-label="Gói dịch vụ">
            <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
              ${Utils.getTierBadgeHtml(orderTier)}
              <span>${Utils.escapeHtml(item.product)}</span>
            </div>
          </td>
          <td data-label="Ngày đặt">${Utils.formatDate(item.orderDate)}</td>
          <td data-label="Thời hạn BH">${warrantyDuration}</td>
          <td data-label="Hết hạn BH">${warrantyExpStr}</td>
          <td data-label="Trạng thái">${statusBadge}</td>
        </tr>
      `;
    }).join('');
  },

  handleFilterChange() {
    this.filterTier = document.getElementById('warranty-filter-tier')?.value || '';
    this.filterProduct = document.getElementById('warranty-filter-product')?.value || '';
    this.filterStatus = document.getElementById('warranty-filter-status')?.value || '';
    this._renderTable();
  },

  handleSearchChange(value) {
    this.searchQuery = value;
    this._renderTable();
  },

  // Get count of expired warranty orders (for badge)
  getExpiredCount() {
    const orders = DataManager.getOrders();
    let count = 0;

    orders.forEach(o => {
      if (!o.email || !o.orderDate || o.status !== 'Đã thanh toán') return;
      const orderDate = Utils.parseVietnameseDate(o.orderDate);
      if (!orderDate || isNaN(orderDate)) return;

      const product = Utils.findProductByLabel(DataManager.getProducts(), o.product);
      const planMonths = Utils.parsePlanMonths(o.product) || (product && product.duration ? product.duration : 1);
      const wResult = Utils.calculateWarrantyExpiryDate(orderDate, product, o.product, planMonths);
      if (!wResult || !wResult.expDate) return;

      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const wExp = new Date(wResult.expDate);
      wExp.setHours(0, 0, 0, 0);
      const daysLeft = Math.ceil((wExp - now) / (1000 * 60 * 60 * 24));

      if (daysLeft < 0) count++;
    });

    return count;
  },
};
