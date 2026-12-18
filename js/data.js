// ============================================
// DATA MANAGER - localStorage CRUD
// ============================================

const DataManager = {
  KEYS: {
    ORDERS: 'gaf_orders',
    ACCOUNTS: 'gaf_accounts',
    PLATFORMS: 'gaf_platforms',
    PRODUCTS: 'gaf_products',
    SETTINGS: 'gaf_settings',
  },

  // --- Default Data ---
  getDefaultPlatforms() {
    return ['taphoammo', 'Zalo', 'datammo', 'shopmini'];
  },

  getDefaultProducts() {
    return [
      { id: 'chinchu_thang', name: 'Chính chủ/Tháng', price: 40000, color: '#8b5cf6', duration: 1 },
      { id: '3thang', name: '3 Tháng', price: 100000, color: '#ec4899', duration: 3 },
      { id: '6thang', name: '6 Tháng', price: 180000, color: '#4f46e5', duration: 6 },
      { id: '1nam', name: '1 Năm Add Farm', price: 300000, color: '#f97316', duration: 12 },
      { id: 'chinchu', name: 'Chính chủ', price: 50000, color: '#14b8a6', duration: 1 },
    ];
  },

  // --- Init ---
  init() {
    if (!localStorage.getItem(this.KEYS.PLATFORMS)) {
      this.savePlatforms(this.getDefaultPlatforms());
    }
    if (!localStorage.getItem(this.KEYS.PRODUCTS)) {
      this.saveProducts(this.getDefaultProducts());
    } else {
      // Migrate old conflicting colors
      let products = JSON.parse(localStorage.getItem(this.KEYS.PRODUCTS) || '[]');
      let migrated = false;
      
      const safeColors = ['#8b5cf6', '#ec4899', '#4f46e5', '#f97316', '#14b8a6', '#d946ef', '#7c3aed'];
      let colorIndex = 0;

      products.forEach(p => {
        const isConflicting = ['#10b981', '#0ea5e9', '#06b6d4', '#3b82f6', '#f59e0b', '#ef4444', '#059669', '#db2777'].includes(p.color);
        if (isConflicting) {
          p.color = safeColors[colorIndex % safeColors.length];
          colorIndex++;
          migrated = true;
        }
      });
      if (migrated) this.saveProducts(products);
    }
    if (!localStorage.getItem(this.KEYS.ORDERS)) {
      localStorage.setItem(this.KEYS.ORDERS, JSON.stringify([]));
    }
    if (!localStorage.getItem(this.KEYS.ACCOUNTS)) {
      localStorage.setItem(this.KEYS.ACCOUNTS, JSON.stringify([]));
    }
  },


  // ==========================================
  // ORDERS
  // ==========================================
  getOrders() {
    return JSON.parse(localStorage.getItem(this.KEYS.ORDERS) || '[]');
  },

  saveOrders(orders) {
    localStorage.setItem(this.KEYS.ORDERS, JSON.stringify(orders));
  },

  addOrder(order) {
    const orders = this.getOrders();
    order._id = Utils.generateId();
    order.madon = order.madon || Utils.generateOrderId();
    order.createdAt = new Date().toISOString();
    order.history = order.history || [{
      type: 'new',
      date: new Date().toISOString(),
      price: order.price,
      product: order.product
    }];
    orders.unshift(order);
    this.saveOrders(orders);
    this._recalcSlots();
    // Sync to Google Sheet
    SheetsAPI.queueSync(() => SheetsAPI.addRow('Đơn hàng', order));
    return order;
  },

  addOrdersBatch(orderList) {
    if (!Array.isArray(orderList) || orderList.length === 0) return [];
    const orders = this.getOrders();
    const nowIso = new Date().toISOString();
    const created = orderList.map(item => {
      const order = {
        ...item,
        _id: Utils.generateId(),
        madon: item.madon || Utils.generateOrderId(),
        createdAt: nowIso,
        history: item.history || [{
          type: 'new',
          date: nowIso,
          price: item.price,
          product: item.product
        }]
      };
      return order;
    });

    // Unshift in reverse so the first item stays at top
    for (let i = created.length - 1; i >= 0; i--) {
      orders.unshift(created[i]);
    }
    this.saveOrders(orders);
    this._recalcSlots();
    // Single batch sync to Google Sheet
    SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Đơn hàng', orders));
    return created;
  },

  updateOrder(id, updates) {
    const orders = this.getOrders();
    const idx = orders.findIndex(o => o._id === id);
    if (idx === -1) return null;
    orders[idx] = { ...orders[idx], ...updates };
    this.saveOrders(orders);
    this._recalcSlots();
    // Sync to Google Sheet
    const updatedOrder = orders[idx];
    SheetsAPI.queueSync(() => SheetsAPI.updateRow('Đơn hàng', id, updatedOrder));
    return updatedOrder;
  },

  deleteOrder(id) {
    let orders = this.getOrders();
    orders = orders.filter(o => o._id !== id);
    this.saveOrders(orders);
    this._recalcSlots();
    // Sync to Google Sheet
    SheetsAPI.queueSync(() => SheetsAPI.deleteRow('Đơn hàng', id));
  },

  getOrdersByAccount(accId) {
    return this.getOrders().filter(o => String(o.accId) === String(accId));
  },

  // ==========================================
  // ACCOUNTS
  // ==========================================
  LIMIT_FAMILY_DAYS: 30,

  getLimitUnlockInfo(account) {
    if (!account || account.status !== 'limit_family') return null;
    const raw = account.limitAt || '';
    if (!raw) return { limitDate: null, unlockDate: null, daysElapsed: 0, daysRemaining: this.LIMIT_FAMILY_DAYS, isExpired: false };
    let limitDate;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const [y, m, d] = raw.split('-').map(Number);
      limitDate = new Date(y, m - 1, d);
    } else {
      limitDate = Utils.parseVietnameseDate(raw) || new Date(raw);
    }
    if (!limitDate || isNaN(limitDate)) {
      return { limitDate: null, unlockDate: null, daysElapsed: 0, daysRemaining: this.LIMIT_FAMILY_DAYS, isExpired: false };
    }
    limitDate.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const unlockDate = new Date(limitDate);
    unlockDate.setDate(unlockDate.getDate() + this.LIMIT_FAMILY_DAYS);
    const daysElapsed = Math.max(0, Math.floor((today - limitDate) / 86400000));
    const daysRemaining = Math.max(0, this.LIMIT_FAMILY_DAYS - daysElapsed);
    return {
      limitDate,
      unlockDate,
      daysElapsed,
      daysRemaining,
      isExpired: daysElapsed >= this.LIMIT_FAMILY_DAYS,
    };
  },

  getAccounts() {
    const rawAccounts = JSON.parse(localStorage.getItem(this.KEYS.ACCOUNTS) || '[]');
    const unlockedQueue = [];
    const accounts = rawAccounts.map(a => {
      const normalized = {
        ...a,
        tier: a.tier === 'plus' ? 'plus' : 'pro',
        limitAt: a.limitAt || '',
        pinned: a.pinned === true || String(a.pinned).toLowerCase() === 'true'
      };
      if (normalized.status === 'limit_family' && normalized.limitAt) {
        const info = this.getLimitUnlockInfo(normalized);
        if (info && info.isExpired) {
          normalized.status = 'active';
          normalized.limitAt = '';
          unlockedQueue.push(normalized);
        }
      }
      return normalized;
    });
    if (unlockedQueue.length > 0) {
      this.saveAccounts(accounts);
      if (typeof SheetsAPI !== 'undefined' && SheetsAPI.queueSync) {
        unlockedQueue.forEach(acc => {
          SheetsAPI.queueSync(() => SheetsAPI.updateRow('Acc mẹ', acc._id, acc));
        });
      }
    }
    return accounts;
  },

  saveAccounts(accounts) {
    localStorage.setItem(this.KEYS.ACCOUNTS, JSON.stringify(accounts));
  },

  addAccount(account) {
    const accounts = this.getAccounts();
    account._id = Utils.generateId();
    account.accNumber = account.accNumber || (accounts.length > 0
      ? Math.max(...accounts.map(a => a.accNumber || 0)) + 1
      : 1);
    account.createdAt = new Date().toISOString();
    accounts.push(account);
    this.saveAccounts(accounts);
    // Sync to Google Sheet
    SheetsAPI.queueSync(() => SheetsAPI.addRow('Acc mẹ', account));
    return account;
  },

  updateAccount(id, updates) {
    const accounts = this.getAccounts();
    const idx = accounts.findIndex(a => a._id === id);
    if (idx === -1) return null;
    accounts[idx] = { ...accounts[idx], ...updates };
    this.saveAccounts(accounts);
    // Sync to Google Sheet
    const updatedAcc = accounts[idx];
    SheetsAPI.queueSync(() => SheetsAPI.updateRow('Acc mẹ', id, updatedAcc));
    return updatedAcc;
  },

  deleteAccount(id) {
    let accounts = this.getAccounts();
    accounts = accounts.filter(a => a._id !== id);
    this.saveAccounts(accounts);
    // Also unassign orders from this account
    const orders = this.getOrders();
    orders.forEach(o => {
      if (o.accId === id) {
        o.accId = '';
        o.accNumber = '';
      }
    });
    this.saveOrders(orders);
    // Full sync both sheets (account deleted + orders modified)
    SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Acc mẹ', this.getAccounts()));
    SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Đơn hàng', this.getOrders()));
  },

  getAccountSlotCount(accId) {
    return this.getOrders().filter(o => String(o.accId) === String(accId)).length;
  },

  getAvailableAccounts() {
    const accounts = this.getAccounts();
    return accounts.filter(a => a.status !== 'lost_pro' && a.status !== 'limit_family' && this.getAccountSlotCount(a._id) < 5);
  },

  // Derive account info from its assigned orders
  getAccountSummary(accId) {
    const orders = this.getOrders().filter(o => String(o.accId) === String(accId));
    const paidOrders = orders.filter(o => o.status === 'Đã thanh toán');
    const products = this.getProducts();

    if (paidOrders.length === 0) {
      return { plans: [], slotCount: orders.length, mainPlan: 'Chưa có khách' };
    }

    // Collect unique product names used in this account
    const planNames = [...new Set(paidOrders.map(o => o.product))];
    const mainProduct = Utils.findProductByLabel(products, paidOrders[0].product);

    return {
      plans: planNames,
      slotCount: orders.length,
      mainPlan: planNames.join(', '),
      duration: mainProduct ? mainProduct.duration : null,
      warranty: mainProduct ? mainProduct.warranty : 0,
    };
  },

  _recalcSlots() {
    // Slot counts are computed dynamically, no stored field needed
  },

  // ==========================================
  // PLATFORMS
  // ==========================================
  getPlatforms() {
    return JSON.parse(localStorage.getItem(this.KEYS.PLATFORMS) || '[]');
  },

  savePlatforms(platforms) {
    localStorage.setItem(this.KEYS.PLATFORMS, JSON.stringify(platforms));
  },

  addPlatform(name) {
    const platforms = this.getPlatforms();
    if (platforms.includes(name)) return false;
    platforms.push(name);
    this.savePlatforms(platforms);
    // Sync to Google Sheet
    SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Nền tảng', platforms.map(n => ({ name: n }))));
    return true;
  },

  removePlatform(name) {
    let platforms = this.getPlatforms();
    platforms = platforms.filter(p => p !== name);
    this.savePlatforms(platforms);
    // Sync to Google Sheet
    SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Nền tảng', platforms.map(n => ({ name: n }))));
  },

  // ==========================================
  // PRODUCTS
  // ==========================================
  getProducts() {
    const products = JSON.parse(localStorage.getItem(this.KEYS.PRODUCTS) || '[]');
    return products.map(p => ({
      ...p,
      price: Number(p.price) || 0,
      pricePlus: p.pricePlus !== undefined && p.pricePlus !== '' ? Number(p.pricePlus) : 0,
      duration: p.duration !== undefined ? Number(p.duration) : 1,
      warranty: p.warranty !== undefined ? Number(p.warranty) : 0,
      warrantyUnit: p.warrantyUnit || (Number(p.warranty) === -1 ? 'full' : (Number(p.warranty) > 0 ? 'month' : 'none'))
    }));
  },

  saveProducts(products) {
    localStorage.setItem(this.KEYS.PRODUCTS, JSON.stringify(products));
    // Sync to Google Sheet
    SheetsAPI.queueSync(() => SheetsAPI.syncSheet('Sản phẩm', products));
  },

  // --- General Settings ---
  getSettings() {
    try {
      return JSON.parse(localStorage.getItem(this.KEYS.SETTINGS) || '{}');
    } catch { return {}; }
  },

  getSetting(key) {
    const settings = this.getSettings();
    return settings[key];
  },

  setSetting(key, value) {
    const settings = this.getSettings();
    settings[key] = value;
    localStorage.setItem(this.KEYS.SETTINGS, JSON.stringify(settings));
  },

  getProductById(id) {
    return this.getProducts().find(p => p.id === id);
  },

  getProductByName(name) {
    return Utils.findProductByLabel(this.getProducts(), name);
  },


  // STATS
  // ==========================================
  getStats(dateRange = 'all') {
    const allOrders = this.getOrders();
    const accounts = this.getAccounts();
    const products = this.getProducts();

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    let rangeStart = null;
    let rangeEnd = null;
    if (dateRange === 'today') {
      rangeStart = new Date(now);
      rangeEnd = new Date(now);
      rangeEnd.setHours(23, 59, 59, 999);
    } else if (dateRange === '7days') {
      rangeStart = new Date(now);
      rangeStart.setDate(rangeStart.getDate() - 6);
      rangeEnd = new Date(now);
      rangeEnd.setHours(23, 59, 59, 999);
    } else if (dateRange === 'this_month') {
      rangeStart = new Date(now.getFullYear(), now.getMonth(), 1);
      rangeEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    } else if (dateRange === 'last_month') {
      rangeStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      rangeEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    }

    const orders = rangeStart
      ? allOrders.filter(o => {
          const d = Utils.parseVietnameseDate(o.orderDate);
          return d && !isNaN(d) && d >= rangeStart && d <= rangeEnd;
        })
      : allOrders;

    const paidOrders = orders.filter(o => o.status === 'Đã thanh toán');
    const allPaidOrders = allOrders.filter(o => o.status === 'Đã thanh toán');

    const grossRevenue = paidOrders.reduce((sum, o) => sum + (Number(o.price) || 0), 0);
    const refundedOrders = orders.filter(o => o.refundStatus === 'refunded');
    const totalRefunded = refundedOrders.reduce((sum, o) => sum + (Number(o.refundAmount) || 0), 0);
    const totalRevenue = Math.max(0, grossRevenue - totalRefunded);

    const totalOrders = orders.length;
    const activeAccounts = accounts.filter(a => a.status !== 'lost_pro');
    const lostProAccounts = accounts.filter(a => a.status === 'lost_pro').length;
    const limitFamilyAccounts = accounts.filter(a => a.status === 'limit_family').length;
    const invitableAccounts = accounts.filter(a => a.status !== 'lost_pro' && a.status !== 'limit_family');
    const totalAccounts = activeAccounts.length;
    const totalSlots = totalAccounts * 5;
    const usedSlots = activeAccounts.reduce((sum, a) => sum + this.getAccountSlotCount(a._id), 0);
    const freeSlots = invitableAccounts.reduce((sum, a) => sum + Math.max(0, 5 - this.getAccountSlotCount(a._id)), 0);
    const fullAccounts = activeAccounts.filter(a => this.getAccountSlotCount(a._id) >= 5).length;

    const proAccountsList = invitableAccounts.filter(a => a.tier !== 'plus');
    const plusAccountsList = invitableAccounts.filter(a => a.tier === 'plus');
    const freeSlotsPro = proAccountsList.reduce((sum, a) => sum + Math.max(0, 5 - this.getAccountSlotCount(a._id)), 0);
    const freeSlotsPlus = plusAccountsList.reduce((sum, a) => sum + Math.max(0, 5 - this.getAccountSlotCount(a._id)), 0);

    let proRevenue = 0;
    let plusRevenue = 0;
    paidOrders.forEach(o => {
      const tier = Utils.getOrderTier(o, products);
      const netAmt = Math.max(0, (Number(o.price) || 0) - (o.refundStatus === 'refunded' ? (Number(o.refundAmount) || 0) : 0));
      if (tier === 'plus') plusRevenue += netAmt;
      else proRevenue += netAmt;
    });

    // Revenue by month (last 6 months - always computed across all paid orders)
    const monthlyRevenue = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getMonth() + 1}/${d.getFullYear()}`;
      monthlyRevenue[key] = 0;
    }

    const thisMonthKey = `${now.getMonth() + 1}/${now.getFullYear()}`;
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthKey = `${lastMonthDate.getMonth() + 1}/${lastMonthDate.getFullYear()}`;

    let expiringIn7Days = 0;
    let expiredCount = 0;

    allPaidOrders.forEach(o => {
      const d = Utils.parseVietnameseDate(o.orderDate);
      if (d && !isNaN(d)) {
        const key = `${d.getMonth() + 1}/${d.getFullYear()}`;
        const netOrderAmount = Math.max(0, (Number(o.price) || 0) - (o.refundStatus === 'refunded' ? (Number(o.refundAmount) || 0) : 0));
        if (key in monthlyRevenue) {
          monthlyRevenue[key] += netOrderAmount;
        }

        // Check expiry
        const product = Utils.findProductByLabel(products, o.product);
        const durationMonths = Utils.parsePlanMonths(o.product) || (product && product.duration ? product.duration : 1);
        const expDate = new Date(d);
        expDate.setDate(expDate.getDate() + (durationMonths * 30));
        const diffDays = Math.ceil((expDate - now) / 86400000);
        if (diffDays < 0) {
          expiredCount++;
        } else if (diffDays <= 7) {
          expiringIn7Days++;
        }
      }
    });

    const currentMonthRevenue = monthlyRevenue[thisMonthKey] || 0;
    const lastMonthRevenue = monthlyRevenue[lastMonthKey] || 0;
    let monthGrowthPct = null;
    if (lastMonthRevenue > 0) {
      monthGrowthPct = Math.round(((currentMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100);
    }

    // By platform (count & net revenue)
    const byPlatform = {};
    const byPlatformStats = {};
    orders.forEach(o => {
      const p = o.platform || 'Khác';
      byPlatform[p] = (byPlatform[p] || 0) + 1;
      if (!byPlatformStats[p]) {
        byPlatformStats[p] = { name: p, count: 0, paidCount: 0, revenue: 0 };
      }
      byPlatformStats[p].count += 1;
      if (o.status === 'Đã thanh toán') {
        byPlatformStats[p].paidCount += 1;
        const netAmt = Math.max(0, (Number(o.price) || 0) - (o.refundStatus === 'refunded' ? (Number(o.refundAmount) || 0) : 0));
        byPlatformStats[p].revenue += netAmt;
      }
    });

    // By product
    const byProduct = {};
    orders.forEach(o => {
      const p = o.product || 'Khác';
      byProduct[p] = (byProduct[p] || 0) + 1;
    });

    return {
      totalRevenue,
      grossRevenue,
      totalRefunded,
      refundedCount: refundedOrders.length,
      currentMonthRevenue,
      lastMonthRevenue,
      monthGrowthPct,
      expiringIn7Days,
      expiredCount,
      totalOrders,
      totalAccounts,
      lostProAccounts,
      limitFamilyAccounts,
      proAccountsCount: proAccountsList.length,
      plusAccountsCount: plusAccountsList.length,
      freeSlotsPro,
      freeSlotsPlus,
      proRevenue,
      plusRevenue,
      totalSlots,
      usedSlots,
      freeSlots,
      fullAccounts,
      monthlyRevenue,
      byPlatform,
      byPlatformStats,
      byProduct,
      paidOrders: paidOrders.length,
      unpaidOrders: orders.filter(o => o.status !== 'Đã thanh toán').length,
    };
  },

  // ==========================================
  // IMPORT FROM CSV (Google Sheet export)
  // ==========================================
  importOrdersFromCSV(rows) {
    const orders = this.getOrders();
    let imported = 0;

    rows.forEach(row => {
      // Map sheet columns to our data structure
      let madon = row['Username / Mã ĐH'] || row['Mã ĐH'] || row['Username'] || row['madon'] || '';
      let email = (row['Email'] || row['email'] || '').replace(/[\r\n\s]+/g, '').trim();
      const product = row['Sản phẩm'] || row['product'] || '';
      const status = row['Trạng thái thanh toán'] || row['status'] || 'Đã thanh toán';
      const orderDate = row['Ngày đặt hàng'] || row['orderDate'] || '';
      const priceStr = row['Giá'] || row['price'] || '0';
      const platform = row['Nền tảng bán hàng'] || row['platform'] || '';
      const accNumber = row['Acc'] || row['accNumber'] || '';
      const note = row['Ghi chú'] || row['note'] || '';

      // Skip rows that have neither email nor madon (likely empty or junk rows)
      if (!email && !madon) return;

      // Parse price (handle "40.000 đ" or "40000" formats)
      const price = Number(priceStr.replace(/[^\d]/g, '')) || 0;

      // Find matching account by accNumber
      let accId = '';
      if (accNumber) {
        const accounts = this.getAccounts();
        const acc = accounts.find(a => String(a.accNumber) === String(accNumber));
        if (acc) accId = acc._id;
      }

      // Check for existing duplicate to prevent double import.
      // Since 'Username / Mã ĐH' sometimes contains non-unique Names (like 'Trung Hậu')
      // instead of unique IDs, we check a combination of fields.
      const isDuplicate = orders.some(o => {
        const matchMadon = madon ? (o.madon === madon) : true;
        return matchMadon && 
               o.email === email && 
               o.product === product && 
               o.orderDate === orderDate && 
               o.accNumber === String(accNumber);
      });

      if (isDuplicate) return;

      // If madon is missing, generate one automatically
      madon = madon || Utils.generateOrderId();

      const order = {
        _id: Utils.generateId(),
        madon,
        email,
        product,
        status,
        orderDate,
        price,
        platform,
        accId,
        accNumber: String(accNumber),
        note,
        createdAt: new Date().toISOString(),
      };

      orders.push(order);
      imported++;
    });

    this.saveOrders(orders);
    return imported;
  },

  importAccountsFromCSV(rows) {
    const accounts = this.getAccounts();
    let imported = 0;

    rows.forEach(row => {
      const accNumber = Number(row['Acc'] || row['accNumber'] || 0);
      // Handle various header names and clean whitespace/newlines
      let email = (row['Mail'] || row['Email'] || row['email'] || '').replace(/[\r\n\s]+/g, '').trim();
      const plan = (row['Gói'] || row['plan'] || '').trim();
      const note = (row['Ghi chú'] || row['note'] || '').trim();

      if (!email) return;

      // Check for existing duplicate by email
      if (accounts.some(a => a.email === email)) return;

      const account = {
        _id: Utils.generateId(),
        accNumber,
        email,
        planId: plan,
        note,
        createdAt: new Date().toISOString(),
      };

      accounts.push(account);
      imported++;
    });

    this.saveAccounts(accounts);
    return imported;
  },


  exportBackup() {
    const data = {
      version: 5,
      exportedAt: new Date().toISOString(),
      orders: this.getOrders(),
      accounts: this.getAccounts(),
      platforms: this.getPlatforms(),
      products: this.getProducts(),
      settings: this.getSettings(),
    };
    Utils.exportJSON(data, `google-ai-family-manager-backup-${Utils.formatDateISO(new Date())}.json`);
    return data;
  },

  restoreBackup(data) {
    if (!data || typeof data !== 'object') throw new Error('File backup không hợp lệ');
    if (Array.isArray(data.orders)) this.saveOrders(data.orders);
    if (Array.isArray(data.accounts)) this.saveAccounts(data.accounts);
    if (Array.isArray(data.platforms)) this.savePlatforms(data.platforms);
    if (Array.isArray(data.products)) this.saveProducts(data.products);
    if (data.settings && typeof data.settings === 'object') {
      localStorage.setItem(this.KEYS.SETTINGS, JSON.stringify({ ...this.getSettings(), ...data.settings }));
    }
  },
};
