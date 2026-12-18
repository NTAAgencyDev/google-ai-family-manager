// ============================================
// DASHBOARD PAGE
// ============================================

const Dashboard = {
  _charts: {},
  _dateRange: 'all',

  setDateRange(range) {
    this._dateRange = range || 'all';
    this.render();
  },

  render() {
    const stats = DataManager.getStats(this._dateRange);
    const rangeLabels = {
      all: 'Tất cả thời gian',
      today: 'Hôm nay',
      '7days': '7 ngày qua',
      this_month: 'Tháng này',
      last_month: 'Tháng trước'
    };
    const activeRangeLabel = rangeLabels[this._dateRange] || 'Tất cả thời gian';

    let growthBadge = '📅 Tháng hiện tại';
    let growthClass = 'positive';
    if (stats.monthGrowthPct !== null && stats.monthGrowthPct !== undefined) {
      if (stats.monthGrowthPct >= 0) {
        growthBadge = `📈 +${stats.monthGrowthPct}% so với tháng trước`;
        growthClass = 'positive';
      } else {
        growthBadge = `📉 ${stats.monthGrowthPct}% so với tháng trước`;
        growthClass = 'negative';
      }
    }

    const container = document.getElementById('page-dashboard');
    container.innerHTML = `
      <!-- Date Range Filter Bar -->
      <div class="dashboard-filter-bar glass-panel">
        <div class="dashboard-filter-title">
          <span>📅</span>
          <span>Khoảng thời gian: <strong>${activeRangeLabel}</strong></span>
        </div>
        <div class="dashboard-filter-pills">
          ${Object.entries(rangeLabels).map(([key, label]) => `
            <button type="button" class="filter-pill ${this._dateRange === key ? 'active' : ''}" onclick="Dashboard.setDateRange('${key}')">
              ${label}
            </button>
          `).join('')}
        </div>
      </div>

      <!-- Stats Cards -->
      <div class="stats-grid" style="animation-delay: 0.1s; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
        <div class="stat-card glass-panel" style="cursor:pointer" onclick="App.navigate('orders')">
          <div class="stat-header">
            <div>
              <div class="stat-label">Tổng đơn hàng${this._dateRange !== 'all' ? ` (${activeRangeLabel})` : ''}</div>
              <div class="stat-value">${stats.totalOrders}</div>
              <div class="stat-change positive">✅ ${stats.paidOrders} đã thanh toán${stats.unpaidOrders > 0 ? ` • ⏳ ${stats.unpaidOrders} chờ` : ''}</div>
            </div>
            <div class="stat-icon purple">📦</div>
          </div>
        </div>
        <div class="stat-card glass-panel">
          <div class="stat-header">
            <div>
              <div class="stat-label">Doanh thu thuần${this._dateRange !== 'all' ? ` (${activeRangeLabel})` : ''}</div>
              <div class="stat-value">${Utils.formatCurrency(stats.totalRevenue)}</div>
              <div class="stat-change ${stats.totalRefunded > 0 ? 'negative' : 'positive'}">
                ${stats.totalRefunded > 0 ? `💸 Đã trừ hoàn: ${Utils.formatCurrency(stats.totalRefunded)} (${stats.refundedCount} đơn)` : `💎 Pro: ${Utils.formatCurrency(stats.proRevenue || 0)} • ⚡ Plus: ${Utils.formatCurrency(stats.plusRevenue || 0)}`}
              </div>
            </div>
            <div class="stat-icon green">💵</div>
          </div>
        </div>
        <div class="stat-card glass-panel">
          <div class="stat-header">
            <div>
              <div class="stat-label">Doanh thu tháng này</div>
              <div class="stat-value">${Utils.formatCurrency(stats.currentMonthRevenue || 0)}</div>
              <div class="stat-change ${growthClass}">${growthBadge}</div>
            </div>
            <div class="stat-icon blue">📈</div>
          </div>
        </div>
        <div class="stat-card glass-panel" style="cursor:pointer" onclick="App.navigate('accounts')">
          <div class="stat-header">
            <div>
              <div class="stat-label">Slot & TK Quản lý</div>
              <div class="stat-value">${stats.usedSlots}/${stats.totalSlots}</div>
              <div class="stat-change ${stats.freeSlots > 0 ? 'positive' : 'negative'}">${stats.freeSlots > 0 ? '🟢' : '🔴'} ${stats.freeSlots} trống (${stats.freeSlotsPro || 0} Pro • ${stats.freeSlotsPlus || 0} Plus)${stats.limitFamilyAccounts > 0 ? ` • 🚫 ${stats.limitFamilyAccounts} TK limit` : ''}${stats.lostProAccounts > 0 ? ` • ⚠️ ${stats.lostProAccounts} mất gói` : ''}</div>
            </div>
            <div class="stat-icon orange">👤</div>
          </div>
        </div>
        <div class="stat-card glass-panel" style="cursor:pointer" onclick="App.navigate('renewals')">
          <div class="stat-header">
            <div>
              <div class="stat-label">Cần gia hạn (≤7 ngày)</div>
              <div class="stat-value">${stats.expiringIn7Days || 0}</div>
              <div class="stat-change ${stats.expiredCount > 0 ? 'negative' : 'positive'}">
                ${stats.expiredCount > 0 ? `⚠️ ${stats.expiredCount} đơn đã quá hạn` : '✅ Không có đơn quá hạn'}
              </div>
            </div>
            <div class="stat-icon purple">⏳</div>
          </div>
        </div>
      </div>

      <!-- Charts Row 1 -->
      <div class="dashboard-charts" style="animation-delay: 0.2s;">
        <div class="card glass-panel">
          <div class="card-header">
            <div class="card-title">📈 Doanh thu theo tháng (VND)</div>
          </div>
          <div class="card-body">
            <div class="chart-container">
              <canvas id="revenue-chart"></canvas>
            </div>
          </div>
        </div>
        
        <div class="card glass-panel">
          <div class="card-header">
            <div class="card-title">🥧 Tỉ trọng gói dịch vụ</div>
          </div>
          <div class="card-body">
            <div class="chart-container" style="height: 300px; display:flex; justify-content:center;">
              <canvas id="product-chart"></canvas>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Charts Row 2 -->
      <div class="dashboard-charts" style="animation-delay: 0.3s; grid-template-columns: 1.5fr 1fr; margin-top: 20px;">
        <div class="card glass-panel">
          <div class="card-header">
            <div class="card-title">📊 Tình trạng slot tài khoản</div>
          </div>
          <div class="card-body">
            <div class="chart-container" style="height: 260px;">
              <canvas id="account-chart"></canvas>
            </div>
          </div>
        </div>

        <div class="card glass-panel">
          <div class="card-header">
            <div class="card-title">🏪 Hiệu quả theo Nền tảng</div>
          </div>
          <div class="card-body">
            ${this._renderPlatformStats(stats)}
          </div>
        </div>
      </div>
    `;

    // Add a small delay to ensure DOM is ready and animation starts before chart renders
    setTimeout(() => {
      this._renderCharts(stats);
    }, 100);
  },

  _renderPlatformStats(stats) {
    const list = Object.values(stats.byPlatformStats || {}).sort((a, b) => b.revenue - a.revenue || b.count - a.count);
    if (list.length === 0) {
      return '<div class="text-muted text-center" style="padding: 40px 12px;">Chưa có dữ liệu nền tảng</div>';
    }
    const maxRevenue = Math.max(...list.map(p => p.revenue), 1);
    const colors = ['#6366f1', '#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6'];

    return `
      <div class="platform-list" style="gap: 14px;">
        ${list.map((p, i) => {
          const color = colors[i % colors.length];
          const pct = Math.round((p.revenue / maxRevenue) * 100);
          return `
            <div class="platform-item" style="flex-direction: column; align-items: stretch; gap: 6px;">
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="platform-color" style="background:${color};"></span>
                <span class="platform-name">${Utils.escapeHtml(p.name)}</span>
                <span style="font-size:11px; color:var(--text-muted);">${p.count} đơn</span>
                <span class="platform-count">${Utils.formatCurrency(p.revenue)}</span>
              </div>
              <div class="platform-bar" style="width:100%; height:6px;">
                <div class="platform-bar-fill" style="width:${pct}%; background:${color};"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  _renderCharts(stats) {
    Object.values(this._charts).forEach(chart => { if (chart && typeof chart.destroy === 'function') chart.destroy(); });
    this._charts = {};
    // Determine theme colors for charts
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#64748b';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)';

    // 1. Revenue Line Chart
    const revCtx = document.getElementById('revenue-chart');
    if (revCtx && typeof Chart !== 'undefined') {
      const labels = Object.keys(stats.monthlyRevenue);
      const data = Object.values(stats.monthlyRevenue);

      this._charts.rev = new Chart(revCtx, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [{
            label: 'Doanh thu (VND)',
            data: data,
            borderColor: '#6366f1',
            backgroundColor: 'rgba(99, 102, 241, 0.1)',
            borderWidth: 3,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#6366f1',
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            fill: true,
            tension: 0.4 // Smooth curves
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return Utils.formatCurrency(context.raw);
                }
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: textColor }
            },
            y: {
              grid: { color: gridColor },
              ticks: { 
                color: textColor,
                callback: function(value) {
                  return value >= 1000000 ? (value / 1000000) + 'M' : (value / 1000) + 'K';
                }
              },
              beginAtZero: true
            }
          }
        }
      });
    }

    // 2. Product Pie/Doughnut Chart
    const prodCtx = document.getElementById('product-chart');
    if (prodCtx && typeof Chart !== 'undefined') {
      const prodLabels = Object.keys(stats.byProduct);
      const prodData = Object.values(stats.byProduct);
      
      const chartColors = [
        '#6366f1', // Indigo
        '#3b82f6', // Blue
        '#10b981', // Emerald
        '#f59e0b', // Amber
        '#ec4899', // Pink
        '#8b5cf6'  // Purple
      ];

      this._charts.prod = new Chart(prodCtx, {
        type: 'doughnut',
        data: {
          labels: prodLabels,
          datasets: [{
            data: prodData,
            backgroundColor: chartColors.slice(0, prodLabels.length),
            borderWidth: isDark ? 2 : 0,
            borderColor: isDark ? '#1e293b' : '#ffffff',
            hoverOffset: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '65%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { 
                color: textColor,
                padding: 15,
                usePointStyle: true,
                pointStyle: 'circle'
              }
            }
          }
        }
      });
    }

    // 3. Account Slots Bar Chart
    const accCtx = document.getElementById('account-chart');
    if (accCtx && typeof Chart !== 'undefined') {
      // Get active accounts (exclude lost_pro) and their slot status
      const accounts = DataManager.getAccounts()
        .filter(a => a.status !== 'lost_pro')
        .map(a => ({
          ...a,
          used: DataManager.getAccountSlotCount(a._id)
        }));
      
      // Sort by used slots (descending)
      accounts.sort((a, b) => b.used - a.used);
      
      // Limit to top 15 if there are too many
      const displayAccounts = accounts.slice(0, 15);
      
      const labels = displayAccounts.map(a => (a.email || '').split('@')[0] || `#${a.accNumber}`); // Use email prefix for label
      const usedData = displayAccounts.map(a => a.used);
      const freeData = displayAccounts.map(a => Math.max(0, 5 - a.used)); // 5 slots total per account

      this._charts.acc = new Chart(accCtx, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'Slot đã dùng',
              data: usedData,
              backgroundColor: '#3b82f6',
              borderRadius: 4
            },
            {
              label: 'Slot trống',
              data: freeData,
              backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0',
              borderRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'top',
              labels: { color: textColor }
            },
            tooltip: {
              mode: 'index',
              intersect: false
            }
          },
          scales: {
            x: {
              stacked: true,
              grid: { display: false },
              ticks: { color: textColor }
            },
            y: {
              stacked: true,
              grid: { color: gridColor },
              ticks: { color: textColor, stepSize: 1 },
              max: 5 // Google Family has max 5 members + 1 manager
            }
          }
        }
      });
    }
  }
};
