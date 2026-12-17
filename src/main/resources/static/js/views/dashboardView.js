import { api, getSavedUser } from "../api.js";
import { escapeHtml, formatMoney, showToast, statusPill } from "../ui.js";

function padTwo(num) {
  const n = Number(num || 0);
  return n < 10 ? `0${n}` : String(n);
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function getInitials(name) {
  if (!name) return "AA";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const KPI_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 10h16v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8z"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="9" cy="14" r="1"/><circle cx="15" cy="14" r="1"/></svg>`;

export async function renderDashboard(container, navigateTo) {
  container.innerHTML = `<div class="dash-card"><div class="empty-state">Loading dashboard...</div></div>`;

  try {
    const today = new Date().toISOString().slice(0, 10);
    const [summary, todaySummary, orders, customers, deliveries] = await Promise.all([
      api.getDashboardSummary("", ""),
      api.getDashboardSummary(today, today).catch(() => ({ totalRevenue: 0 })),
      api.getOrders().catch(() => []),
      api.getCustomers().catch(() => []),
      api.getDeliveries().catch(() => []),
    ]);

    const user = getSavedUser();
    const displayName = user?.ownerName || user?.username || "Admin";
    const lowItems = summary.lowStockItems || [];
    const statuses = summary.ordersByStatus || {};
    const pendingCount = Number(statuses.Pending || 0);
    const activeDeliveries = (deliveries || []).filter(
      (d) => !["Delivered", "Cancelled"].includes(d.deliveryStatus || "")
    ).length;

    const notifDot = document.getElementById("low-stock-dot");
    if (notifDot) {
      notifDot.classList.toggle("hidden", lowItems.length === 0);
    }

    const recentOrders = [...(orders || [])]
      .sort((a, b) => Number(b.orderId || 0) - Number(a.orderId || 0))
      .slice(0, 4);

    const recentCustomers = [...(customers || [])]
      .sort((a, b) => Number(b.customerId || 0) - Number(a.customerId || 0))
      .slice(0, 4);

    const todaySales = Number(todaySummary?.totalRevenue ?? summary.totalRevenue ?? 0);

    container.innerHTML = `
      <div class="dash-greeting-banner">
        <h1>${getGreeting()}, ${escapeHtml(displayName)}!</h1>
        <p>Here's what's happening with your bakery today</p>
      </div>

      <div class="hbms-kpi-row">
        <div class="hbms-kpi-card">
          <div class="hbms-kpi-top">
            <div class="hbms-kpi-icon">${KPI_ICON}</div>
            <span class="hbms-kpi-label">Total Orders</span>
          </div>
          <div class="hbms-kpi-value">${escapeHtml(summary.totalOrders ?? 0)}</div>
          <div class="hbms-kpi-sub positive">All recorded orders</div>
        </div>

        <div class="hbms-kpi-card">
          <div class="hbms-kpi-top">
            <div class="hbms-kpi-icon">${KPI_ICON}</div>
            <span class="hbms-kpi-label">Today's Sales</span>
          </div>
          <div class="hbms-kpi-value">Rs. ${formatMoney(todaySales)}</div>
          <div class="hbms-kpi-sub positive">Total paid: Rs. ${formatMoney(summary.totalRevenue || 0)}</div>
        </div>

        <div class="hbms-kpi-card">
          <div class="hbms-kpi-top">
            <div class="hbms-kpi-icon">${KPI_ICON}</div>
            <span class="hbms-kpi-label">Pending Orders</span>
          </div>
          <div class="hbms-kpi-value">${padTwo(pendingCount)}</div>
          <div class="hbms-kpi-sub ${pendingCount > 0 ? "alert" : "positive"}">
            ${pendingCount > 0 ? "Needs Attention!!" : "All caught up!"}
          </div>
        </div>

        <div class="hbms-kpi-card">
          <div class="hbms-kpi-top">
            <div class="hbms-kpi-icon">${KPI_ICON}</div>
            <span class="hbms-kpi-label">Low Stock Items</span>
          </div>
          <div class="hbms-kpi-value">${padTwo(lowItems.length)}</div>
          <div class="hbms-kpi-sub ${lowItems.length > 0 ? "alert" : "positive"}">
            ${lowItems.length > 0 ? "Check Inventory!!" : "Stock healthy"}
          </div>
        </div>

        <div class="hbms-kpi-card">
          <div class="hbms-kpi-top">
            <div class="hbms-kpi-icon">${KPI_ICON}</div>
            <span class="hbms-kpi-label">Active Deliveries</span>
          </div>
          <div class="hbms-kpi-value">${padTwo(activeDeliveries)}</div>
          <div class="hbms-kpi-sub info">${activeDeliveries > 0 ? "On the way!!" : "No active dispatches"}</div>
        </div>
      </div>

      <div class="dash-main-grid">
        <div class="dash-card">
          <div class="dash-card-header">
            <h3>Recent Orders</h3>
            <button class="dash-view-all" type="button" data-nav="orders">View All</button>
          </div>
          ${
            recentOrders.length === 0
              ? `<div class="empty-state">No orders yet.</div>`
              : `<div class="table-wrap">
                  <table class="hbms-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Delivery</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${recentOrders
                        .map(
                          (o) => `
                        <tr>
                          <td>#${escapeHtml(o.orderId)}</td>
                          <td>${escapeHtml(o.customer?.customerName || "Walk-in")}</td>
                          <td>Rs. ${formatMoney(o.totalAmount)}</td>
                          <td>${statusPill(o.orderStatus)}</td>
                          <td>${o.deliveryDate ? escapeHtml(String(o.deliveryDate).slice(0, 10)) : "—"}</td>
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>

        <div class="dash-card">
          <div class="dash-card-header">
            <h3>Low Stock Alert</h3>
          </div>
          ${
            lowItems.length === 0
              ? `<div class="empty-state">All ingredient stock levels are healthy.</div>`
              : `<div class="low-stock-list">
                  ${lowItems
                    .slice(0, 4)
                    .map((item) => {
                      const avail = Number(item.availableQuantity || 0);
                      const min = Number(item.minimumQuantity || 1);
                      const pct = Math.min(100, Math.round((avail / (min || 1)) * 100));
                      return `
                      <div class="low-stock-row">
                        <span class="low-stock-dot"></span>
                        <div class="low-stock-info">
                          <strong>${escapeHtml(item.ingredient?.ingredientName || "Ingredient #" + item.ingredientId)}</strong>
                          <span>${escapeHtml(avail)}${escapeHtml(item.ingredient?.unit || "")} - ${pct}%</span>
                        </div>
                      </div>`;
                    })
                    .join("")}
                </div>
                <div style="margin-top: 16px;">
                  <button class="dash-view-all" type="button" data-nav="inventory">View All</button>
                </div>`
          }
        </div>
      </div>

      <div class="dash-main-grid">
        <div class="dash-card">
          <div class="dash-card-header">
            <h3>Recent Customers</h3>
            <button class="dash-view-all" type="button" data-nav="customers">View All</button>
          </div>
          ${
            recentCustomers.length === 0
              ? `<div class="empty-state">No customers recorded yet.</div>`
              : `<div class="recent-customers-list">
                  ${recentCustomers
                    .map(
                      (c) => `
                    <div class="recent-customer-row">
                      <div class="recent-customer-left">
                        <span class="customer-initials">${escapeHtml(getInitials(c.customerName))}</span>
                        <div class="recent-customer-meta">
                          <strong>${escapeHtml(c.customerName)}</strong>
                          <span>${escapeHtml(c.phone || c.email || "—")}</span>
                        </div>
                      </div>
                      <button class="dash-view-all" type="button" data-nav="customers">View</button>
                    </div>`
                    )
                    .join("")}
                </div>`
          }
        </div>

        <div class="dash-card">
          <div class="dash-card-header">
            <h3>Quick Actions</h3>
          </div>
          <div class="quick-actions-grid">
            <button class="quick-action-tile" type="button" data-nav="customers">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
              <span>Add Customer</span>
            </button>
            <button class="quick-action-tile" type="button" data-nav="products">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
              <span>Create Products</span>
            </button>
            <button class="quick-action-tile" type="button" data-nav="reports">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
              <span>Generate Reports</span>
            </button>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (navigateTo) navigateTo(btn.dataset.nav);
      });
    });
  } catch (err) {
    showToast(err.message, "error");
    container.innerHTML = `<div class="dash-card"><div class="empty-state">${escapeHtml(err.message)}</div></div>`;
  }
}

export async function renderReports(container) {
  let startDate = "";
  let endDate = "";

  function buildDailyChartSvg(orders, payments) {
    const dayTotals = new Map();
    const source = (payments || []).filter((p) => (p.paymentStatus || "").toLowerCase() === "paid");

    for (const p of source) {
      if (!p.paymentDate) continue;
      const day = String(p.paymentDate).slice(0, 10);
      if (startDate && day < startDate) continue;
      if (endDate && day > endDate) continue;
      dayTotals.set(day, (dayTotals.get(day) || 0) + Number(p.amount || 0));
    }

    if (dayTotals.size === 0) {
      for (const o of orders || []) {
        if (!o.orderDate) continue;
        const day = String(o.orderDate).slice(0, 10);
        if (startDate && day < startDate) continue;
        if (endDate && day > endDate) continue;
        dayTotals.set(day, (dayTotals.get(day) || 0) + Number(o.totalAmount || 0));
      }
    }

    const entries = [...dayTotals.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-10);
    if (entries.length === 0) {
      return `<div class="empty-state">No revenue data for the selected period yet.</div>`;
    }

    const width = 560;
    const height = 220;
    const padX = 36;
    const padY = 24;
    const maxVal = Math.max(...entries.map((e) => e[1]), 1);
    const stepX = entries.length > 1 ? (width - padX * 2) / (entries.length - 1) : 0;

    const points = entries.map(([, val], idx) => {
      const x = entries.length === 1 ? width / 2 : padX + idx * stepX;
      const y = height - padY - (val / maxVal) * (height - padY * 2);
      return { x, y, val };
    });

    const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

    return `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:230px;display:block;">
        <line x1="${padX}" y1="${padY}" x2="${padX}" y2="${height - padY}" stroke="#ebe2d6" stroke-width="1.2" />
        <line x1="${padX}" y1="${height - padY}" x2="${width - padX}" y2="${height - padY}" stroke="#ebe2d6" stroke-width="1.2" />
        <line x1="${padX}" y1="${(height / 2).toFixed(1)}" x2="${width - padX}" y2="${(height / 2).toFixed(1)}" stroke="#f3ece2" stroke-width="1" />
        ${
          points.length > 1
            ? `<polyline fill="none" stroke="#c56b2e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${polyline}" />`
            : ""
        }
        ${points
          .map(
            (p, idx) => `
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="#c56b2e" />
          <text x="${p.x.toFixed(1)}" y="${height - 6}" text-anchor="middle" font-size="10" fill="#8c7e72">${escapeHtml(entries[idx][0].slice(5))}</text>
        `
          )
          .join("")}
      </svg>
    `;
  }

  async function load() {
    container.innerHTML = `<div class="dash-card"><div class="empty-state">Loading reports &amp; analytics...</div></div>`;
    try {
      const [summary, orders, orderItems, customers, payments] = await Promise.all([
        api.getDashboardSummary(startDate, endDate),
        api.getOrders().catch(() => []),
        api.getOrderItems().catch(() => []),
        api.getCustomers().catch(() => []),
        api.getPayments().catch(() => []),
      ]);

      const totalRevenue = Number(summary.totalRevenue || 0);
      const totalOrders = Number(summary.totalOrders || 0);
      const avgOrderVal = totalOrders > 0 ? totalRevenue / totalOrders : 0;
      const statuses = summary.ordersByStatus || {};

      // Top products by order count / quantity
      const prodStats = new Map();
      for (const item of orderItems || []) {
        const name = item.product?.productName || "Product";
        const prev = prodStats.get(name) || 0;
        prodStats.set(name, prev + Number(item.quantity || 1));
      }
      const topProducts = [...prodStats.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      container.innerHTML = `
        <div class="page-hero-row">
          <div>
            <h1 class="page-hero-title">Reports &amp; analytics</h1>
          </div>
          <form id="rep-filter-form" class="date-range-pill">
            <input id="rep-start" type="date" value="${escapeHtml(startDate)}" aria-label="Start date" />
            <span style="color:#8c7e72;">&ndash;</span>
            <input id="rep-end" type="date" value="${escapeHtml(endDate)}" aria-label="End date" />
            <button type="submit" class="btn btn-outline btn-sm">Apply</button>
            <button id="rep-reset" type="button" class="btn btn-ghost btn-sm">Reset</button>
          </form>
        </div>

        <div style="margin-bottom:18px;">
          <button id="btn-export-report" class="btn-terracotta" type="button">Export report</button>
        </div>

        <div class="hbms-stat-4">
          <div class="hbms-stat-box">
            <div class="stat-label">Total sales</div>
            <div class="stat-value">Rs. ${formatMoney(totalRevenue)}</div>
            <div class="stat-sub green">Net profit: Rs. ${formatMoney(summary.netProfitEstimate || 0)}</div>
          </div>
          <div class="hbms-stat-box">
            <div class="stat-label">Orders</div>
            <div class="stat-value">${escapeHtml(totalOrders)}</div>
            <div class="stat-sub green">Completed &amp; active</div>
          </div>
          <div class="hbms-stat-box">
            <div class="stat-label">Customers</div>
            <div class="stat-value">${escapeHtml((customers || []).length)}</div>
            <div class="stat-sub green">Registered customers</div>
          </div>
          <div class="hbms-stat-box">
            <div class="stat-label">Avg order value</div>
            <div class="stat-value">Rs. ${formatMoney(avgOrderVal)}</div>
            <div class="stat-sub green">Per order average</div>
          </div>
        </div>

        <div class="reports-grid">
          <div class="dash-card">
            <div class="dash-card-header" style="margin-bottom:6px;">
              <h3>Sales overview</h3>
            </div>
            <p style="margin:0 0 14px;font-size:0.83rem;color:#8c7e72;">Daily revenue for selected period</p>
            ${buildDailyChartSvg(orders, payments)}
          </div>

          <div style="display:flex;flex-direction:column;gap:18px;">
            <div class="dash-card">
              <div class="dash-card-header">
                <h3>Top products</h3>
              </div>
              ${
                topProducts.length === 0
                  ? `<div class="empty-state">No product orders yet.</div>`
                  : topProducts
                      .map(
                        ([name, qty]) => `
                      <div class="top-product-row">
                        <span>${escapeHtml(name)}</span>
                        <span class="top-product-count">${escapeHtml(qty)} orders</span>
                      </div>`
                      )
                      .join("")
              }
            </div>

            <div class="dash-card">
              <div class="dash-card-header">
                <h3>Order status</h3>
              </div>
              <div class="status-pills-wrap">
                ${["Ready", "Preparing", "Pending", "Confirmed", "Delivered"]
                  .map((st) => {
                    const count = statuses[st] ?? 0;
                    return `${statusPill(`${st} ${padTwo(count)}`).replace(
                      `pill-${st.toLowerCase()}-${padTwo(count)}`,
                      `pill-${st.toLowerCase()}`
                    )}`;
                  })
                  .join("")}
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById("rep-filter-form").addEventListener("submit", (e) => {
        e.preventDefault();
        startDate = document.getElementById("rep-start").value;
        endDate = document.getElementById("rep-end").value;
        load();
      });

      document.getElementById("rep-reset").addEventListener("click", () => {
        startDate = "";
        endDate = "";
        load();
      });

      document.getElementById("btn-export-report").addEventListener("click", () => {
        const rows = [
          ["Metric", "Value"],
          ["Start Date", startDate || "All Time"],
          ["End Date", endDate || "All Time"],
          ["Total Orders", String(totalOrders)],
          ["Total Paid Revenue", String(totalRevenue)],
          ["Total Purchases", String(summary.totalPurchaseCost || 0)],
          ["Total Expenses", String(summary.totalExpenses || 0)],
          ["Net Profit Estimate", String(summary.netProfitEstimate || 0)],
          ["Avg Order Value", avgOrderVal.toFixed(2)],
        ];
        const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `hbms-report-${startDate || "all"}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Report exported as CSV.", "success");
      });
    } catch (err) {
      showToast(err.message, "error");
      container.innerHTML = `<div class="dash-card"><div class="empty-state">${escapeHtml(err.message)}</div></div>`;
    }
  }

  await load();
}
