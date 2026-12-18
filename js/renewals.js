// ============================================
// RENEWALS PAGE
// ============================================

const Renewals = {
  render() {
    const products = DataManager.getProducts();

    const container = document.getElementById('page-renewals');
    container.innerHTML = `
      <!-- Toolbar -->
      <div class="toolbar">
        <div class="toolbar-left">
          <select class="form-control" id="filter-tier-renewals" style="min-width:125px" onchange="Renewals.handleFilterChange()">
            <option value="">Tất cả loại</option>
            <option value="pro">💎 AI Pro</option>
            <option value="plus">⚡ AI Plus</option>
          </select>
          <select class="form-control" id="filter-product-renewals" style="min-width:160px" onchange="Renewals.handleFilterChange()">
            <option value="">Tất cả gói dịch vụ</option>
            ${products.map(p => { const label = Utils.getProductLabel(p); return `<option value="${label}">${label}</option>`; }).join('')}
          </select>
          <select class="form-control" id="filter-days" style="min-width:160px" onchange="Renewals.handleFilterChange()">
            <option value="7">Sắp hết hạn (trong 7 ngày)</option>
            <option value="15">Sắp hết hạn (trong 15 ngày)</option>
            <option value="30">Sắp hết hạn (trong 30 ngày)</option>
            <option value="0">Đã hết hạn</option>
            <option value="-1">Tất cả</option>
          </select>
        </div>
      </div>

      <!-- Table -->
      <div class="card" style="animation-delay: 0.1s;">
        <div class="card-body no-padding">
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Mã ĐH</th>
                  <th>Gói dịch vụ</th>
                  <th>Ngày đặt</th>
                  <th>Ngày hết hạn</th>
                  <th>Acc</th>
                  <th>Trạng thái</th>
                  <th style="width: 110px;">Thao tác</th>
                </tr>
              </thead>
              <tbody id="renewals-tbody">
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    this._renderTable();
  },

  handleFilterChange() {
    this._renderTable();
  },

  _getExpiringOrders() {
    const orders = DataManager.getOrders();
    const products = DataManager.getProducts();
    const daysFilter = parseInt(document.getElementById('filter-days').value);
    const tierFilter = document.getElementById('filter-tier-renewals')?.value || '';
    const productFilter = document.getElementById('filter-product-renewals').value;
    
    const now = new Date();
    // Reset time for accurate day difference
    now.setHours(0, 0, 0, 0);

    const expiringOrders = [];

    orders.forEach(o => {
      // Only process valid orders with email and date
      if (!o.email || !o.orderDate || o.status !== 'Đã thanh toán') return;
      if (tierFilter && Utils.getOrderTier(o, products) !== tierFilter) return;
      if (productFilter) {
        const matched = Utils.findProductByLabel(products, o.product);
        const isMatchProd = o.product === productFilter || (matched && (matched.name === productFilter || Utils.getProductLabel(matched) === productFilter));
        if (!isMatchProd) return;
      }

      const orderDate = Utils.parseVietnameseDate(o.orderDate);
      if (!orderDate || isNaN(orderDate)) return;

      const product = Utils.findProductByLabel(products, o.product);
      
      let durationMonths = Utils.parsePlanMonths(o.product);
      if (!durationMonths) {
        durationMonths = product && product.duration ? product.duration : 1;
      }

      // Calculate expiration date
      const expDate = new Date(orderDate);
      expDate.setDate(expDate.getDate() + (durationMonths * 30));
      
      const diffTime = expDate - now;
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      let isMatch = false;
      if (daysFilter === -1) {
        isMatch = true; // All
      } else if (daysFilter === 0) {
        isMatch = diffDays <= 0; // Already expired (including today)
      } else {
        // Expiring in X days (including already expired or exactly today)
        isMatch = diffDays <= daysFilter;
      }

      if (isMatch) {
        expiringOrders.push({
          ...o,
          expDate,
          diffDays,
          durationMonths
        });
      }
    });

    // Sort by expiration date (closest or most expired first)
    return expiringOrders.sort((a, b) => a.expDate - b.expDate);
  },

  _renderTable() {
    const tbody = document.getElementById('renewals-tbody');
    if (!tbody) return;

    const orders = this._getExpiringOrders();

    if (orders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted" style="padding:32px">Không có đơn hàng nào khớp với điều kiện</td></tr>';
      return;
    }

    tbody.innerHTML = orders.map(o => {
      let statusBadge = '';
      if (o.diffDays < 0) {
        statusBadge = '<span class="badge badge-danger">Đã hết hạn</span>';
      } else if (o.diffDays === 0) {
        statusBadge = '<span class="badge badge-warning">Hết hạn hôm nay</span>';
      } else {
        statusBadge = `<span class="badge badge-warning">Còn ${o.diffDays} ngày</span>`;
      }

      const productsList = DataManager.getProducts();
      const productObj = Utils.findProductByLabel(productsList, o.product);
      const productLabel = productObj ? Utils.getProductLabel(productObj) : o.product;
      const orderTier = Utils.getOrderTier(o, productsList);
      const accounts = DataManager.getAccounts();
      const acc = accounts.find(a => a._id === o.accId);
      const accDisplay = acc ? `#${acc.accNumber}` : (o.accNumber ? `#${o.accNumber}` : '—');

      return `
        <tr>
          <td data-label="Email"><button type="button" class="email-link-btn" onclick="App.openCustomerDrawer('${Utils.escapeHtml(o.email).replace(/'/g, "\\'")}')"><strong>${Utils.escapeHtml(o.email)}</strong></button></td>
          <td data-label="Mã ĐH">${Utils.escapeHtml(o.madon)}</td>
          <td data-label="Gói dịch vụ">
            <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
              ${Utils.getTierBadgeHtml(orderTier)}
              <span class="badge" style="${productObj ? `border:1px solid ${productObj.color}40; color:${productObj.color}; background:${productObj.color}15` : ''}">${Utils.escapeHtml(productLabel)}</span>
            </div>
          </td>
          <td data-label="Ngày đặt">${Utils.formatDate(o.orderDate)}</td>
          <td data-label="Hết hạn">${Utils.formatDate(o.expDate)}</td>
          <td data-label="TK Quản lý"><span class="badge badge-blue">${Utils.escapeHtml(accDisplay)}</span></td>
          <td data-label="Trạng thái">${statusBadge}</td>
          <td data-label="Thao tác" class="td-actions">
            <div style="display:flex;gap:4px">
              <button class="btn-icon" title="Gia hạn 1-Click" onclick="Renewals.quickRenew('${o._id}')">⚡</button>
              <button class="btn-icon danger" title="Gỡ khỏi Family & Xoá đơn hàng" onclick="Renewals.unassignAccount('${o._id}')">🗑️</button>
              <button class="btn-icon" title="Mở chi tiết đơn" onclick="Orders.openModal('${o._id}')">✏️</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  async quickRenew(orderId) {
    await Orders.renewOrder(orderId);
    Orders.closeModal();
    this._renderTable();
    App.updateBadges();
  },

  async unassignAccount(orderId) {
    const order = DataManager.getOrders().find(o => o._id === orderId);
    if (!order) return;
    const confirmed = await Utils.confirm(`Gỡ khách "${order.email}" khỏi Family và XOÁ VĨNH VIỄN đơn hàng này?`);
    if (!confirmed) return;

    DataManager.deleteOrder(orderId);
    Utils.showToast('Đã gỡ khỏi Family và xoá đơn hàng', 'success');
    this._renderTable();
    App.updateBadges();
  }
};
