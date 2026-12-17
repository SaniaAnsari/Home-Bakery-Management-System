import { api } from "../api.js";
import {
  closeModal,
  escapeHtml,
  formatDateTime,
  formatMoney,
  openModal,
  showToast,
  statusPill,
} from "../ui.js";

export async function renderCustomers(container) {
  let customers = [];
  let query = "";

  async function refresh() {
    try {
      customers = await api.getCustomers();
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    const activeEl = document.activeElement;
    const keepSearchFocus = activeEl && activeEl.id === "cust-search";
    const selStart = keepSearchFocus ? activeEl.selectionStart : null;
    const selEnd = keepSearchFocus ? activeEl.selectionEnd : null;

    const filtered = customers.filter((c) => {
      if (!query.trim()) return true;
      const q = query.trim().toLowerCase();
      return (
        (c.customerName || "").toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q)
      );
    });

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h3>Customers (${filtered.length})</h3>
          <div class="toolbar">
            <input id="cust-search" type="search" class="inline-input" placeholder="Search name or phone" value="${escapeHtml(query)}" />
            <button id="btn-new-cust" class="btn btn-primary btn-sm" type="button">+ New Customer</button>
          </div>
        </div>
        ${
          filtered.length === 0
            ? `<div class="empty-state">No customers found.</div>`
            : `<div class="table-wrap">
                <table>
                  <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Address</th><th>Actions</th></tr></thead>
                  <tbody>
                    ${filtered
                      .map(
                        (c) => `
                      <tr>
                        <td><strong>${escapeHtml(c.customerName)}</strong></td>
                        <td>${escapeHtml(c.phone)}</td>
                        <td>${escapeHtml(c.email || "—")}</td>
                        <td>${escapeHtml(c.address || "—")}</td>
                        <td class="btn-group">
                          <button class="btn btn-outline btn-sm btn-edit-cust" data-id="${c.customerId}" type="button">Edit</button>
                          <button class="btn btn-danger btn-sm btn-del-cust" data-id="${c.customerId}" type="button">Delete</button>
                        </td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;

    const custSearch = document.getElementById("cust-search");
    if (keepSearchFocus && custSearch) {
      custSearch.focus();
      if (selStart !== null && selEnd !== null) {
        custSearch.setSelectionRange(selStart, selEnd);
      }
    }

    custSearch.addEventListener("input", (e) => {
      query = e.target.value;
      draw();
    });
    document.getElementById("btn-new-cust").addEventListener("click", () => openCustomerModal());

    container.querySelectorAll(".btn-edit-cust").forEach((b) =>
      b.addEventListener("click", () => {
        const c = customers.find((x) => x.customerId === Number(b.dataset.id));
        if (c) openCustomerModal(c);
      })
    );
    container.querySelectorAll(".btn-del-cust").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this customer?")) return;
        try {
          await api.deleteCustomer(b.dataset.id);
          showToast("Customer deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );
  }

  function openCustomerModal(existing = null) {
    openModal(
      existing ? "Edit Customer" : "New Customer",
      `
      <form id="cust-form">
        <div class="form-row">
          <div class="form-group">
            <label for="cu-name">Customer Name</label>
            <input id="cu-name" type="text" value="${escapeHtml(existing?.customerName || "")}" required />
          </div>
          <div class="form-group">
            <label for="cu-phone">Phone</label>
            <input id="cu-phone" type="text" value="${escapeHtml(existing?.phone || "")}" required />
          </div>
        </div>
        <div class="form-group">
          <label for="cu-email">Email (optional)</label>
          <input id="cu-email" type="email" value="${escapeHtml(existing?.email || "")}" />
        </div>
        <div class="form-group">
          <label for="cu-addr">Address</label>
          <textarea id="cu-addr" rows="2">${escapeHtml(existing?.address || "")}</textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save Customer" : "Create Customer"}</button>
      </form>
      `,
      () => {
        document.getElementById("cust-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const payload = {
            customerName: document.getElementById("cu-name").value,
            phone: document.getElementById("cu-phone").value,
            email: document.getElementById("cu-email").value,
            address: document.getElementById("cu-addr").value,
          };
          try {
            if (existing) {
              await api.updateCustomer(existing.customerId, payload);
              showToast("Customer updated.", "success");
            } else {
              await api.createCustomer(payload);
              showToast("Customer created.", "success");
            }
            closeModal();
            await refresh();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    );
  }

  await refresh();
}

function padTwo(num) {
  const n = Number(num || 0);
  return n < 10 ? `0${n}` : String(n);
}

export async function renderPayments(container) {
  let payments = [];
  let orders = [];
  let searchText = "";
  let statusFilter = "ALL";

  async function refresh() {
    try {
      [payments, orders] = await Promise.all([api.getPayments(), api.getOrders()]);
      payments.sort((a, b) => Number(b.paymentId || 0) - Number(a.paymentId || 0));
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    const activeEl = document.activeElement;
    const keepFocus = activeEl && activeEl.id === "pay-search";
    const selStart = keepFocus ? activeEl.selectionStart : null;
    const selEnd = keepFocus ? activeEl.selectionEnd : null;

    const paidTotal = payments
      .filter((p) => (p.paymentStatus || "").toLowerCase() === "paid")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const pendingList = payments.filter((p) => (p.paymentStatus || "").toLowerCase() === "pending");
    const pendingTotal = pendingList.reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const filtered = payments.filter((p) => {
      if (statusFilter !== "ALL" && p.paymentStatus !== statusFilter) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const oid = String(p.order?.orderId || "");
        const cname = (p.order?.customer?.customerName || "").toLowerCase();
        const method = (p.paymentMethod || "").toLowerCase();
        return oid.includes(q) || cname.includes(q) || method.includes(q);
      }
      return true;
    });

    container.innerHTML = `
      <div class="page-hero-row">
        <h1 class="page-hero-title">Payments</h1>
        <button id="btn-new-pay" class="btn-terracotta" type="button">+ Record payment</button>
      </div>

      <div class="hbms-stat-4">
        <div class="hbms-stat-box">
          <div class="stat-label">Total collected</div>
          <div class="stat-value">Rs. ${formatMoney(paidTotal)}</div>
          <div class="stat-sub green">Paid payments</div>
        </div>
        <div class="hbms-stat-box">
          <div class="stat-label">Pending COD</div>
          <div class="stat-value">Rs. ${formatMoney(pendingTotal)}</div>
          <div class="stat-sub amber">${padTwo(pendingList.length)} awaiting settlement</div>
        </div>
        <div class="hbms-stat-box">
          <div class="stat-label">Total records</div>
          <div class="stat-value">${escapeHtml(payments.length)}</div>
          <div class="stat-sub green">All payment entries</div>
        </div>
        <div class="alert-card-beige">
          <h4>Payment tip</h4>
          <p style="margin:0;font-size:0.83rem;color:#5b473b;">COD payments settle automatically when a delivery is marked Delivered.</p>
        </div>
      </div>

      <div class="filter-bar-row">
        <input id="pay-search" type="search" class="filter-search-input" placeholder="Search order, customer or method..." value="${escapeHtml(searchText)}" />
        <button id="pill-pay-all" class="filter-pill-btn ${statusFilter === "ALL" ? "active" : ""}" type="button">All statuses</button>
        <button id="pill-pay-paid" class="filter-pill-btn ${statusFilter === "Paid" ? "active" : ""}" type="button">Paid</button>
        <button id="pill-pay-pending" class="filter-pill-btn ${statusFilter === "Pending" ? "active" : ""}" type="button">Pending</button>
      </div>

      <div class="dash-card">
        ${
          filtered.length === 0
            ? `<div class="empty-state">No payments recorded yet.</div>`
            : `<div class="table-wrap">
                <table class="hbms-table">
                  <thead><tr><th>Order</th><th>Customer</th><th>Method</th><th>Amount</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    ${filtered
                      .map(
                        (p) => `
                      <tr>
                        <td>#${escapeHtml(p.order?.orderId)}</td>
                        <td>${escapeHtml(p.order?.customer?.customerName || "—")}</td>
                        <td>${escapeHtml(p.paymentMethod)}</td>
                        <td><strong>Rs. ${formatMoney(p.amount)}</strong></td>
                        <td>${formatDateTime(p.paymentDate)}</td>
                        <td>${statusPill(p.paymentStatus)}</td>
                        <td class="btn-group">
                          ${
                            p.paymentStatus === "Pending"
                              ? `<button class="btn btn-outline btn-sm btn-edit-pay" data-id="${p.paymentId}" type="button">Edit</button>
                                 <button class="btn btn-danger btn-sm btn-del-pay" data-id="${p.paymentId}" type="button">Delete</button>`
                              : "—"
                          }
                        </td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;

    const searchInput = document.getElementById("pay-search");
    if (keepFocus && searchInput) {
      searchInput.focus();
      if (selStart !== null && selEnd !== null) {
        searchInput.setSelectionRange(selStart, selEnd);
      }
    }

    searchInput.addEventListener("input", (e) => {
      searchText = e.target.value;
      draw();
    });

    document.getElementById("pill-pay-all").addEventListener("click", () => {
      statusFilter = "ALL";
      draw();
    });
    document.getElementById("pill-pay-paid").addEventListener("click", () => {
      statusFilter = "Paid";
      draw();
    });
    document.getElementById("pill-pay-pending").addEventListener("click", () => {
      statusFilter = "Pending";
      draw();
    });

    document.getElementById("btn-new-pay").addEventListener("click", () => openPaymentModal());

    container.querySelectorAll(".btn-edit-pay").forEach((b) =>
      b.addEventListener("click", () => {
        const p = payments.find((x) => x.paymentId === Number(b.dataset.id));
        if (p) openPaymentModal(p);
      })
    );
    container.querySelectorAll(".btn-del-pay").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this payment?")) return;
        try {
          await api.deletePayment(b.dataset.id);
          showToast("Payment deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );
  }

  function openPaymentModal(existing = null) {
    const eligibleOrders = orders.filter((o) =>
      ["Confirmed", "Preparing", "Ready", "Delivered"].includes(o.orderStatus)
    );
    if (!existing && eligibleOrders.length === 0) {
      showToast("Only Confirmed/Preparing/Ready/Delivered orders can receive payment.", "warning");
      return;
    }

    openModal(
      existing ? `Update Payment #${existing.paymentId}` : "Record Payment",
      `
      <form id="pay-form">
        ${
          existing
            ? ""
            : `<div class="form-group">
                <label for="py-order">Order</label>
                <select id="py-order" required>
                  ${eligibleOrders
                    .map(
                      (o) =>
                        `<option value="${o.orderId}">Order #${o.orderId} — ${escapeHtml(o.customer?.customerName || "")} (${formatMoney(o.totalAmount)})</option>`
                    )
                    .join("")}
                </select>
              </div>`
        }
        <div class="form-group">
          <label for="py-method">Payment Method</label>
          <select id="py-method" required>
            <option value="COD" ${existing?.paymentMethod === "COD" ? "selected" : ""}>COD</option>
            <option value="Online (Simulated)" ${existing?.paymentMethod === "Online (Simulated)" ? "selected" : ""}>Online (Simulated)</option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save Method" : "Save Payment"}</button>
      </form>
      `,
      () => {
        document.getElementById("pay-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const paymentMethod = document.getElementById("py-method").value;
          try {
            if (existing) {
              await api.updatePayment(existing.paymentId, { paymentMethod });
              showToast("Payment updated.", "success");
            } else {
              await api.createPayment({
                order: { orderId: Number(document.getElementById("py-order").value) },
                paymentMethod,
              });
              showToast("Payment recorded.", "success");
            }
            closeModal();
            await refresh();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    );
  }

  await refresh();
}

export async function renderDelivery(container) {
  let deliveries = [];
  let payments = [];
  let orders = [];
  let searchText = "";
  let todayOnly = false;

  async function refresh() {
    try {
      [deliveries, payments, orders] = await Promise.all([
        api.getDeliveries(),
        api.getPayments().catch(() => []),
        api.getOrders(),
      ]);
      deliveries.sort((a, b) => Number(b.deliveryId || 0) - Number(a.deliveryId || 0));
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    const activeEl = document.activeElement;
    const keepFocus = activeEl && activeEl.id === "del-search";
    const selStart = keepFocus ? activeEl.selectionStart : null;
    const selEnd = keepFocus ? activeEl.selectionEnd : null;

    const todayStr = new Date().toISOString().slice(0, 10);
    const pendingCount = deliveries.filter((d) => d.deliveryStatus === "Pending").length;
    const outCount = deliveries.filter((d) => d.deliveryStatus === "Out for Delivery").length;
    const deliveredToday = deliveries.filter(
      (d) =>
        d.deliveryStatus === "Delivered" &&
        (!d.deliveryDate || String(d.deliveryDate).slice(0, 10) === todayStr)
    ).length;
    const todayDeliveries = deliveries.filter(
      (d) => !d.deliveryDate || String(d.deliveryDate).slice(0, 10) === todayStr
    ).length;

    const filtered = deliveries.filter((d) => {
      if (todayOnly && d.deliveryDate && String(d.deliveryDate).slice(0, 10) !== todayStr) {
        return false;
      }
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const oid = String(d.order?.orderId || "");
        const cname = (d.order?.customer?.customerName || "").toLowerCase();
        const addr = (d.deliveryAddress || "").toLowerCase();
        const rider = (d.riderName || "").toLowerCase();
        return oid.includes(q) || cname.includes(q) || addr.includes(q) || rider.includes(q);
      }
      return true;
    });

    container.innerHTML = `
      <div class="page-hero-row">
        <h1 class="page-hero-title">Delivery queue</h1>
        <button id="btn-new-del" class="btn-terracotta" type="button">+ Assign delivery</button>
      </div>

      <div class="hbms-stat-4">
        <div class="hbms-stat-box">
          <div class="stat-label">Today's deliveries</div>
          <div class="stat-value">${padTwo(todayDeliveries)}</div>
          <div class="stat-sub amber">${padTwo(pendingCount)} awaiting pickup</div>
        </div>

        <div class="hbms-stat-box">
          <div class="stat-label">Out for delivery</div>
          <div class="stat-value">${padTwo(outCount)}</div>
          <div class="stat-sub green">${outCount > 0 ? "On the way" : "None in transit"}</div>
        </div>

        <div class="hbms-stat-box">
          <div class="stat-label">Delivered today</div>
          <div class="stat-value">${padTwo(deliveredToday)}</div>
          <div class="stat-sub green">Completed dispatches</div>
        </div>

        <div class="alert-card-beige">
          <h4>Next slot</h4>
          <div class="slot-time">6:00&ndash;8:00 PM</div>
          <div class="stat-sub muted">${padTwo(pendingCount + outCount)} orders scheduled</div>
        </div>
      </div>

      <div class="filter-bar-row">
        <input id="del-search" type="search" class="filter-search-input" placeholder="Search order or customer..." value="${escapeHtml(searchText)}" />
        <button id="pill-del-all" class="filter-pill-btn ${!todayOnly ? "active" : ""}" type="button">All statuses</button>
        <button id="pill-del-today" class="filter-pill-btn ${todayOnly ? "active" : ""}" type="button">Today</button>
      </div>

      <div class="dash-card">
        ${
          filtered.length === 0
            ? `<div class="empty-state">No deliveries scheduled yet.</div>`
            : `<div class="table-wrap">
                <table class="hbms-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Address</th>
                      <th>Date / Slot</th>
                      <th>Driver</th>
                      <th>Payment</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtered
                      .map((d) => {
                        const pay = payments.find((p) => p.order?.orderId === d.order?.orderId);
                        const payLabel = pay ? pay.paymentStatus : "COD";
                        return `
                        <tr>
                          <td><strong>HB-${escapeHtml(d.order?.orderId)}</strong></td>
                          <td>${escapeHtml(d.order?.customer?.customerName || "—")}</td>
                          <td>${escapeHtml(d.deliveryAddress)}</td>
                          <td>${d.deliveryDate ? formatDateTime(d.deliveryDate) : "Scheduled"}</td>
                          <td>${escapeHtml(d.riderName || "Unassigned")}</td>
                          <td>${escapeHtml(payLabel)}</td>
                          <td>${statusPill(d.deliveryStatus)}</td>
                          <td class="btn-group">
                            ${
                              d.deliveryStatus === "Pending"
                                ? `<button class="btn btn-primary btn-sm btn-del-out" data-id="${d.deliveryId}" type="button">Dispatch</button>
                                   <button class="btn btn-danger btn-sm btn-del-remove" data-id="${d.deliveryId}" type="button">Delete</button>`
                                : d.deliveryStatus === "Out for Delivery"
                                ? `<button class="btn btn-success btn-sm btn-del-done" data-id="${d.deliveryId}" type="button">Mark Delivered</button>`
                                : "—"
                            }
                          </td>
                        </tr>`;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;

    const searchInput = document.getElementById("del-search");
    if (keepFocus && searchInput) {
      searchInput.focus();
      if (selStart !== null && selEnd !== null) {
        searchInput.setSelectionRange(selStart, selEnd);
      }
    }

    searchInput.addEventListener("input", (e) => {
      searchText = e.target.value;
      draw();
    });

    document.getElementById("pill-del-all").addEventListener("click", () => {
      todayOnly = false;
      draw();
    });
    document.getElementById("pill-del-today").addEventListener("click", () => {
      todayOnly = true;
      draw();
    });

    document.getElementById("btn-new-del").addEventListener("click", () => openDeliveryModal());

    container.querySelectorAll(".btn-del-out").forEach((b) =>
      b.addEventListener("click", async () => {
        try {
          await api.updateDelivery(b.dataset.id, { deliveryStatus: "Out for Delivery" });
          showToast("Delivery is Out for Delivery.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );

    container.querySelectorAll(".btn-del-done").forEach((b) =>
      b.addEventListener("click", async () => {
        try {
          await api.updateDelivery(b.dataset.id, { deliveryStatus: "Delivered" });
          showToast("Order marked Delivered & COD payment settled.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );

    container.querySelectorAll(".btn-del-remove").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this delivery?")) return;
        try {
          await api.deleteDelivery(b.dataset.id);
          showToast("Delivery deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );
  }

  function openDeliveryModal() {
    const readyOrders = orders.filter((o) => o.orderStatus === "Ready");
    if (readyOrders.length === 0) {
      showToast("Deliveries can only be scheduled for Ready orders.", "warning");
      return;
    }

    openModal(
      "Assign Delivery",
      `
      <form id="del-form">
        <div class="form-group">
          <label for="dl-order">Ready Order</label>
          <select id="dl-order" required>
            ${readyOrders
              .map(
                (o) =>
                  `<option value="${o.orderId}" data-addr="${escapeHtml(o.customer?.address || "")}">Order #${o.orderId} — ${escapeHtml(o.customer?.customerName || "")}</option>`
              )
              .join("")}
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="dl-rider">Driver / Rider Name</label>
            <input id="dl-rider" type="text" placeholder="Optional" />
          </div>
          <div class="form-group">
            <label for="dl-charges">Delivery Charges</label>
            <input id="dl-charges" type="number" step="0.01" min="0" value="0" required />
          </div>
        </div>
        <div class="form-group">
          <label for="dl-addr">Delivery Address</label>
          <input id="dl-addr" type="text" value="${escapeHtml(readyOrders[0]?.customer?.address || "")}" required />
        </div>
        <button type="submit" class="btn btn-primary btn-block">Assign Delivery</button>
      </form>
      `,
      () => {
        const orderSelect = document.getElementById("dl-order");
        orderSelect.addEventListener("change", () => {
          const opt = orderSelect.options[orderSelect.selectedIndex];
          document.getElementById("dl-addr").value = opt.dataset.addr || "";
        });

        document.getElementById("del-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          try {
            await api.createDelivery({
              order: { orderId: Number(orderSelect.value) },
              riderName: document.getElementById("dl-rider").value,
              deliveryCharges: Number(document.getElementById("dl-charges").value),
              deliveryAddress: document.getElementById("dl-addr").value,
            });
            showToast("Delivery assigned.", "success");
            closeModal();
            await refresh();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    );
  }

  await refresh();
}

export async function renderExpenses(container) {
  let expenses = [];

  async function refresh() {
    try {
      expenses = await api.getExpenses();
      expenses.sort((a, b) => String(b.expenseDate || "").localeCompare(String(a.expenseDate || "")));
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    const total = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <div>
            <h3>Expenses (${expenses.length})</h3>
            <div class="page-subtitle">Total Recorded: <strong>${formatMoney(total)}</strong></div>
          </div>
          <button id="btn-new-exp" class="btn btn-primary btn-sm" type="button">+ New Expense</button>
        </div>
        ${
          expenses.length === 0
            ? `<div class="empty-state">No expenses recorded yet.</div>`
            : `<div class="table-wrap">
                <table>
                  <thead><tr><th>Title</th><th>Category</th><th>Date</th><th>Amount</th><th>Description</th><th>Actions</th></tr></thead>
                  <tbody>
                    ${expenses
                      .map(
                        (ex) => `
                      <tr>
                        <td><strong>${escapeHtml(ex.expenseTitle)}</strong></td>
                        <td>${escapeHtml(ex.category)}</td>
                        <td>${escapeHtml(ex.expenseDate)}</td>
                        <td><strong>${formatMoney(ex.amount)}</strong></td>
                        <td>${escapeHtml(ex.description || "—")}</td>
                        <td class="btn-group">
                          <button class="btn btn-outline btn-sm btn-edit-exp" data-id="${ex.expenseId}" type="button">Edit</button>
                          <button class="btn btn-danger btn-sm btn-del-exp" data-id="${ex.expenseId}" type="button">Delete</button>
                        </td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;

    document.getElementById("btn-new-exp").addEventListener("click", () => openExpenseModal());
    container.querySelectorAll(".btn-edit-exp").forEach((b) =>
      b.addEventListener("click", () => {
        const ex = expenses.find((x) => x.expenseId === Number(b.dataset.id));
        if (ex) openExpenseModal(ex);
      })
    );
    container.querySelectorAll(".btn-del-exp").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this expense?")) return;
        try {
          await api.deleteExpense(b.dataset.id);
          showToast("Expense deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );
  }

  function openExpenseModal(existing = null) {
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      existing ? "Edit Expense" : "New Expense",
      `
      <form id="exp-form">
        <div class="form-row">
          <div class="form-group">
            <label for="ex-title">Expense Title</label>
            <input id="ex-title" type="text" value="${escapeHtml(existing?.expenseTitle || "")}" required />
          </div>
          <div class="form-group">
            <label for="ex-cat">Category</label>
            <input id="ex-cat" type="text" placeholder="e.g. Gas, Packaging, Utilities" value="${escapeHtml(existing?.category || "")}" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="ex-amt">Amount</label>
            <input id="ex-amt" type="number" step="0.01" min="0.01" value="${escapeHtml(existing?.amount || "")}" required />
          </div>
          <div class="form-group">
            <label for="ex-date">Expense Date</label>
            <input id="ex-date" type="date" value="${escapeHtml(existing?.expenseDate || today)}" required />
          </div>
        </div>
        <div class="form-group">
          <label for="ex-desc">Description</label>
          <textarea id="ex-desc" rows="2">${escapeHtml(existing?.description || "")}</textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save Expense" : "Create Expense"}</button>
      </form>
      `,
      () => {
        document.getElementById("exp-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const payload = {
            expenseTitle: document.getElementById("ex-title").value,
            category: document.getElementById("ex-cat").value,
            amount: Number(document.getElementById("ex-amt").value),
            expenseDate: document.getElementById("ex-date").value,
            description: document.getElementById("ex-desc").value,
          };
          try {
            if (existing) {
              await api.updateExpense(existing.expenseId, payload);
              showToast("Expense updated.", "success");
            } else {
              await api.createExpense(payload);
              showToast("Expense created.", "success");
            }
            closeModal();
            await refresh();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    );
  }

  await refresh();
}
