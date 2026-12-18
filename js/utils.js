// ============================================
// UTILITIES - Format, Toast, CSV, Backup
// ============================================

const Utils = {
  // --- Format ---
  formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN').format(amount) + ' đ';
  },

  formatDate(dateStr) {
    if (!dateStr) return '';
    const d = this.parseLocalDate(dateStr);
    if (!d || isNaN(d)) return String(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  },

  formatDateISO(dateStr) {
    if (!dateStr) return '';
    const d = this.parseLocalDate(dateStr);
    if (!d || isNaN(d)) return String(dateStr);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  getTodayStr() {
    return this.formatDateISO(new Date());
  },

  parseVietnameseDate(dateStr) {
    return this.parseLocalDate(dateStr);
  },

  parseLocalDate(dateStr) {
    if (!dateStr) return null;
    if (dateStr instanceof Date) {
      return new Date(dateStr.getFullYear(), dateStr.getMonth(), dateStr.getDate());
    }

    const value = String(dateStr).trim();
    const isoMatch = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoMatch) {
      return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    }

    const viMatch = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (viMatch) {
      return new Date(Number(viMatch[3]), Number(viMatch[2]) - 1, Number(viMatch[1]));
    }

    const parsed = new Date(value);
    if (isNaN(parsed)) return null;
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  },

  addMonthsSafe(dateStr, months) {
    const source = this.parseLocalDate(dateStr);
    if (!source) return null;

    // Fixed: 1 month = 30 days exactly
    const daysToAdd = Number(months || 0) * 30;
    source.setDate(source.getDate() + daysToAdd);
    return source;
  },

  calculateExpiryDate(startDate, months) {
    const expiry = this.addMonthsSafe(startDate, months);
    if (!expiry) return '';
    return this.formatDateISO(expiry);
  },

  addDays(dateStr, days) {
    const date = this.parseLocalDate(dateStr);
    if (!date) return null;
    date.setDate(date.getDate() + Number(days || 0));
    return date;
  },

  daysBetween(fromDate, toDate) {
    const from = this.parseLocalDate(fromDate);
    const to = this.parseLocalDate(toDate);
    if (!from || !to) return null;
    return Math.round((to - from) / 86400000);
  },

  // Normalize service tier ('pro' | 'plus')
  getTierInfo(tier) {
    if (tier === 'plus') {
      return { id: 'plus', label: 'Google AI Plus', shortLabel: 'Plus', icon: '⚡', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)' };
    }
    return { id: 'pro', label: 'Google AI Pro', shortLabel: 'Pro', icon: '💎', color: '#6366f1', bg: 'rgba(99, 102, 241, 0.14)' };
  },

  getTierBadgeHtml(tier, full = false) {
    const t = this.getTierInfo(tier);
    const text = full ? `${t.icon} ${t.label}` : `${t.icon} ${t.shortLabel}`;
    return `<span class="badge" style="border:1px solid ${t.color}40;color:${t.color};background:${t.bg};font-size:10.5px;padding:1px 6px;">${text}</span>`;
  },

  getProductPriceByTier(p, tier = 'pro') {
    if (!p) return 0;
    if (tier === 'plus') {
      const plusPrice = Number(p.pricePlus);
      return plusPrice > 0 ? plusPrice : (Number(p.price) || 0);
    }
    return Number(p.price) || 0;
  },

  getOrderTier(order, products = []) {
    if (order && (order.tier === 'plus' || order.tier === 'pro')) {
      return order.tier;
    }
    if (order && order.product) {
      if (/plus/i.test(order.product)) return 'plus';
      const matched = this.findProductByLabel(products, order.product);
      if (matched && matched.tier === 'plus') return 'plus';
    }
    return 'pro';
  },

  // Normalize warranty info from a product object
  getProductWarrantyInfo(p) {
    if (!p) return { value: 0, unit: 'none' };
    const unit = p.warrantyUnit || '';
    const val = Number(p.warranty);
    if (unit === 'full' || val === -1) return { value: -1, unit: 'full' };
    if (unit === 'none' || isNaN(val) || val <= 0) return { value: 0, unit: 'none' };
    if (unit === 'hour' || unit === 'day' || unit === 'month') return { value: val, unit };
    // Backward compatibility: positive warranty without unit means months
    return { value: val, unit: 'month' };
  },

  // Short label for dropdown/badge, e.g. "BH 24h", "BH 7 ngày", "BH 3T", "BH Full"
  getWarrantyShortLabel(p) {
    const info = this.getProductWarrantyInfo(p);
    if (info.unit === 'full') return 'BH Full';
    if (info.unit === 'hour') return `BH ${info.value}h`;
    if (info.unit === 'day') return `BH ${info.value} ngày`;
    if (info.unit === 'month') return `BH ${info.value}T`;
    return '';
  },

  // Human-readable text for tables, e.g. "24 giờ", "7 ngày", "3 tháng", "Full", "Không BH"
  getWarrantyDisplayText(p) {
    const info = this.getProductWarrantyInfo(p);
    if (info.unit === 'full') return 'Full';
    if (info.unit === 'hour') return `${info.value} giờ`;
    if (info.unit === 'day') return `${info.value} ngày`;
    if (info.unit === 'month') return `${info.value} tháng`;
    return '—';
  },

  // Generate a detailed label for a product, e.g. "1 Năm (BH 3T) — 69,000đ"
  getProductLabel(p, includePrice = false) {
    if (!p) return '';
    let label = p.name || '';
    const wShort = this.getWarrantyShortLabel(p);
    if (wShort) {
      label += ` (${wShort})`;
    }
    if (includePrice) {
      label += ` — ${this.formatCurrency(p.price)}`;
    }
    return label;
  },

  // Find a product by matching either its label or its name
  findProductByLabel(products, label) {
    if (!label) return null;
    return products.find(p => this.getProductLabel(p) === label) 
        || products.find(p => p.name === label);
  },

  parsePlanMonths(productName) {
    if (!productName) return null;
    const name = String(productName).toLowerCase();
    if (name.includes('1 năm') || name.includes('1nam') || name.includes('12 tháng')) return 12;
    const match = name.match(/(\d+)\s*tháng/i) || name.match(/(\d+)\s*thang/i);
    if (match) return Number(match[1]);
    return null; // Return null if we can't confidently parse it from the name
  },

  parseWarrantyInfo(productName) {
    if (!productName) return { value: 0, unit: 'none' };
    const name = String(productName).toLowerCase();

    if (name.includes('bhf') || name.includes('bảo hành full') || name.includes('bh full')) {
      return { value: -1, unit: 'full' };
    }

    const hourMatch = name.match(/(?:bh|bảo hành)\s*(\d+)\s*(?:h|giờ|gio)/i);
    if (hourMatch) return { value: Number(hourMatch[1]), unit: 'hour' };

    const dayMatch = name.match(/(?:bh|bảo hành)\s*(\d+)\s*(?:d|ngày|ngay)/i);
    if (dayMatch) return { value: Number(dayMatch[1]), unit: 'day' };

    if (name.match(/(?:bh|bảo hành).*1\s*(?:năm|nam)/i)) return { value: 12, unit: 'month' };

    const monthMatch = name.match(/(?:bh|bảo hành)\s*(\d+)\s*(?:tháng|thang|t|m)?/i);
    if (monthMatch) return { value: Number(monthMatch[1]), unit: 'month' };

    return { value: 0, unit: 'none' };
  },

  parseWarrantyMonths(productName) {
    const info = this.parseWarrantyInfo(productName);
    if (info.unit === 'full') return -1;
    if (info.unit === 'month') return info.value;
    if (info.unit === 'day') return info.value / 30;
    if (info.unit === 'hour') return info.value / (24 * 30);
    return 0;
  },

  calculateWarrantyExpiryDate(orderDate, product, productName, planMonths = 1) {
    const start = this.parseLocalDate(orderDate);
    if (!start) return null;

    let info = product ? this.getProductWarrantyInfo(product) : { value: 0, unit: 'none' };
    if (info.unit === 'none' && productName) {
      info = this.parseWarrantyInfo(productName);
    }
    if (info.unit === 'none') return { expDate: null, info };

    const expDate = new Date(start);
    if (info.unit === 'full') {
      expDate.setDate(expDate.getDate() + (Number(planMonths || 1) * 30));
    } else if (info.unit === 'hour') {
      const days = Math.max(1, Math.ceil(info.value / 24));
      expDate.setDate(expDate.getDate() + days);
    } else if (info.unit === 'day') {
      expDate.setDate(expDate.getDate() + info.value);
    } else if (info.unit === 'month') {
      expDate.setDate(expDate.getDate() + (info.value * 30));
    }
    return { expDate, info };
  },

  // --- ID Generation ---
  generateOrderId() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `DH${y}${m}${d}${rand}`;
  },

  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
  },

  // --- Toast Notifications ---
  showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
       container = document.createElement('div');
       container.id = 'toast-container';
       container.className = 'toast-container';
       document.body.appendChild(container);
    }

    const icons = {
      success: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#10b981" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
      error: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#ef4444" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`,
      warning: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#f59e0b" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
      info: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#3b82f6" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-icon">${icons[type] || icons.info}</div>
      <div class="toast-message">${this.escapeHtml(message)}</div>
      <div class="toast-progress"></div>
    `;

    container.appendChild(toast);
    
    // Force reflow
    void toast.offsetWidth;
    toast.classList.add('show');
    
    this._reorderToasts(container);

    setTimeout(() => {
      toast.classList.remove('show');
      toast.style.transform = `translateY(20px) scale(0.95)`;
      setTimeout(() => {
        if (toast.parentElement) {
          toast.remove();
          this._reorderToasts(container);
        }
      }, 300); // Wait for transition
    }, 4000); // 4s display
  },

  _reorderToasts(container) {
    // Reverse because we append child, so last child is newest (bottom)
    const toasts = Array.from(container.querySelectorAll('.toast.show')).reverse();
    toasts.forEach((toast, i) => {
      const y = i * -16; // Move up 16px per toast
      const scale = 1 - (i * 0.05); // Scale down 5% per toast
      const zIndex = 100 - i;
      toast.style.transform = `translateY(${y}px) scale(${scale})`;
      toast.style.zIndex = zIndex;
      // Fade out older toasts
      if (i > 3) toast.style.opacity = '0';
    });
  },

  // --- CSV Export ---
  exportCSV(headers, rows, filename) {
    const BOM = '\uFEFF'; // UTF-8 BOM for Excel
    const csvContent = BOM + [
      headers.join(','),
      ...rows.map(row => row.map(cell => {
        const str = String(cell ?? '');
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      }).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    this._downloadBlob(blob, filename);
  },

  // --- CSV Import (handles messy Google Sheet exports) ---
  parseCSV(text) {
    // Step 1: Merge multiline quoted fields
    // Google Sheet can export emails like: "email@gmail.com\n"
    const mergedLines = this._mergeMultilineFields(text);
    if (mergedLines.length < 2) return [];

    // Step 2: Parse all lines into arrays of values
    const parsedLines = mergedLines.map(l => this._parseCSVLine(l));

    // Step 3: Find the actual header row by looking for known column names
    const knownHeaders = [
      'Acc', 'Mail', 'Email', 'Slot', 'Gói', 'Ghi chú',
      'Username / Mã ĐH', 'Mã ĐH', 'Username', 'Sản phẩm',
      'Trạng thái thanh toán', 'Ngày đặt hàng', 'Giá',
      'Nền tảng bán hàng', 'Nền tảng', 'Username CapCut', 'CapCut Username',
      'Admin', 'Gói tháng', 'Ngày khách đặt', 'Ngày đặt', 'Ngày pay Admin', 'Ngày bắt đầu', 'Ngày hết hạn', 'Trạng thái'
    ];

    let headerRowIdx = -1;
    let headerCols = []; // { name, colIndex }

    for (let i = 0; i < parsedLines.length; i++) {
      const line = parsedLines[i];
      const matches = [];
      for (let c = 0; c < line.length; c++) {
        const val = line[c].trim();
        if (val && knownHeaders.some(h => h.toLowerCase() === val.toLowerCase())) {
          matches.push({ name: val, colIndex: c });
        }
      }
      // Need at least 2 known headers to be considered the header row
      if (matches.length >= 2) {
        headerRowIdx = i;
        headerCols = matches;

        // Also capture any headers between known ones (fill in non-empty cells)
        for (let c = 0; c < line.length; c++) {
          const val = line[c].trim();
          if (val && !matches.some(m => m.colIndex === c)) {
            headerCols.push({ name: val, colIndex: c });
          }
        }
        headerCols.sort((a, b) => a.colIndex - b.colIndex);
        break;
      }
    }

    if (headerRowIdx === -1) {
      // Fallback: use first non-empty row as headers
      for (let i = 0; i < parsedLines.length; i++) {
        const nonEmpty = parsedLines[i].filter(v => v.trim());
        if (nonEmpty.length >= 2) {
          headerRowIdx = i;
          headerCols = parsedLines[i]
            .map((v, idx) => ({ name: v.trim(), colIndex: idx }))
            .filter(h => h.name);
          break;
        }
      }
    }

    if (headerRowIdx === -1) return [];

    // Step 4: Map data rows using the detected header columns
    const rows = [];
    for (let i = headerRowIdx + 1; i < parsedLines.length; i++) {
      const line = parsedLines[i];

      // Skip empty rows (all cells empty)
      const hasData = line.some(v => v.trim());
      if (!hasData) continue;

      const obj = {};
      let hasValue = false;
      headerCols.forEach(h => {
        const val = (line[h.colIndex] || '').trim().replace(/[\r\n]+/g, '');
        obj[h.name] = val;
        if (val) hasValue = true;
      });

      if (hasValue) rows.push(obj);
    }

    return rows;
  },

  // Merge lines that are part of a multiline quoted field
  _mergeMultilineFields(text) {
    const rawLines = text.split(/\r?\n/);
    const merged = [];
    let buffer = '';
    let inQuotes = false;

    for (const line of rawLines) {
      if (!inQuotes) {
        buffer = line;
      } else {
        buffer += ' ' + line; // Join with space instead of newline
      }

      // Count unescaped quotes to determine if we're inside a quoted field
      let quotes = 0;
      for (let i = 0; i < buffer.length; i++) {
        if (buffer[i] === '"') quotes++;
      }
      inQuotes = (quotes % 2 !== 0);

      if (!inQuotes) {
        merged.push(buffer);
        buffer = '';
      }
    }
    if (buffer) merged.push(buffer);

    return merged.filter(l => l.trim());
  },

  _parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (inQuotes) {
        if (char === '"') {
          if (i + 1 < line.length && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          current += char;
        }
      } else {
        if (char === '"') {
          inQuotes = true;
        } else if (char === ',') {
          result.push(current);
          current = '';
        } else {
          current += char;
        }
      }
    }
    result.push(current);
    return result;
  },

  // --- JSON Backup/Restore ---
  exportJSON(data, filename) {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    this._downloadBlob(blob, filename);
  },

  readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  },

  _downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  // --- Debounce ---
  debounce(fn, delay = 300) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  },

  // --- Confirm Dialog ---
  confirm(message) {
    return new Promise((resolve) => {
      const overlay = document.getElementById('confirm-dialog');
      const msgEl = overlay.querySelector('.confirm-message');
      msgEl.textContent = message;
      overlay.classList.add('active');

      const btnConfirm = overlay.querySelector('.btn-confirm-yes');
      const btnCancel = overlay.querySelector('.btn-confirm-no');

      const cleanup = () => {
        overlay.classList.remove('active');
        btnConfirm.removeEventListener('click', onConfirm);
        btnCancel.removeEventListener('click', onCancel);
      };

      const onConfirm = () => { cleanup(); resolve(true); };
      const onCancel = () => { cleanup(); resolve(false); };

      btnConfirm.addEventListener('click', onConfirm);
      btnCancel.addEventListener('click', onCancel);
    });
  },

  // --- Escaping ---
  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};
