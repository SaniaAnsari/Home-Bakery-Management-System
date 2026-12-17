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

export async function renderOrders(container) {
  let orders = [];
  let orderItems = [];
  let customers = [];
  let products = [];
  let payments = [];
  let deliveries = [];
  let selectedOrderId = null;
  let statusFilter = "ALL";
  let searchText = "";
  let shortageWarning = null;
  let postConfirmLowStock = null;

  async function refresh() {
    try {
      [orders, orderItems, customers, products, payments, deliveries] = await Promise.all([
        api.getOrders(),
        api.getOrderItems(),
        api.getCustomers(),
        api.getProducts(),
        api.getPayments(),
        api.getDeliveries(),
      ]);

      orders.sort((a, b) => (b.orderId || 0) - (a.orderId || 0));
      if (selectedOrderId && !orders.some((o) => o.orderId === selectedOrderId)) {
        selectedOrderId = null;
      }
      if (!selectedOrderId && orders.length > 0) {
        selectedOrderId = orders[0].orderId;
      }
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    const activeEl = document.activeElement;
    const keepSearchFocus = activeEl && activeEl.id === "order-search";
    const selStart = keepSearchFocus ? activeEl.selectionStart : null;
    const selEnd = keepSearchFocus ? activeEl.selectionEnd : null;

    const filtered = orders.filter((o) => {
      if (statusFilter !== "ALL" && o.orderStatus !== statusFilter) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const cname = (o.customer?.customerName || "").toLowerCase();
        const cphone = (o.customer?.phone || "").toLowerCase();
        const oid = String(o.orderId || "");
        return cname.includes(q) || cphone.includes(q) || oid.includes(q);
      }
      return true;
    });

    const selected = orders.find((o) => o.orderId === selectedOrderId) || null;
    const selectedItems = selected
      ? orderItems.filter((i) => i.order?.orderId === selected.orderId)
      : [];

    container.innerHTML = `
      <div class="split-grid">
        <div class="panel">
          <div class="panel-header">
            <h3>Orders (${filtered.length})</h3>
            <div class="toolbar">
              <input id="order-search" type="search" class="inline-input" placeholder="Search customer, phone or ID" value="${escapeHtml(searchText)}" />
              <select id="order-status-filter" class="inline-input">
                <option value="ALL" ${statusFilter === "ALL" ? "selected" : ""}>All Statuses</option>
                ${["Pending", "Confirmed", "Preparing", "Ready", "Delivered", "Cancelled"]
                  .map((s) => `<option value="${s}" ${statusFilter === s ? "selected" : ""}>${s}</option>`)
                  .join("")}
              </select>
              <button id="btn-new-order" class="btn btn-primary btn-sm" type="button">+ New Order</button>
            </div>
          </div>
          ${
            filtered.length === 0
              ? `<div class="empty-state">No orders found.</div>`
              : `<div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Customer</th>
                        <th>Delivery Date</th>
                        <th>Status</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${filtered
                        .map(
                          (o) => `
                        <tr class="order-row ${o.orderId === selectedOrderId ? "selected-row" : ""}" data-id="${o.orderId}" style="cursor:pointer;">
                          <td>#${escapeHtml(o.orderId)}</td>
                          <td>${escapeHtml(o.customer?.customerName || "—")}</td>
                          <td>${formatDateTime(o.deliveryDate)}</td>
                          <td>${statusPill(o.orderStatus)}</td>
                          <td><strong>${formatMoney(o.totalAmount)}</strong></td>
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>

        <div class="panel">
          ${renderOrderDetail(selected, selectedItems)}
        </div>
      </div>
    `;

    const searchInput = document.getElementById("order-search");
    if (keepSearchFocus && searchInput) {
      searchInput.focus();
      if (selStart !== null && selEnd !== null) {
        searchInput.setSelectionRange(selStart, selEnd);
      }
    }

    searchInput.addEventListener("input", (e) => {
      searchText = e.target.value;
      draw();
    });

    document.getElementById("order-status-filter").addEventListener("change", (e) => {
      statusFilter = e.target.value;
      draw();
    });

    document.getElementById("btn-new-order").addEventListener("click", () => openOrderModal());

    container.querySelectorAll(".order-row").forEach((row) => {
      row.addEventListener("click", () => {
        selectedOrderId = Number(row.dataset.id);
        shortageWarning = null;
        postConfirmLowStock = null;
        draw();
      });
    });

    bindDetailActions(selected);
  }

  function renderOrderDetail(order, items) {
    if (!order) {
      return `<div class="empty-state">Select an order to view items and actions.</div>`;
    }
    const isPending = order.orderStatus === "Pending";
    const isConfirmed = order.orderStatus === "Confirmed";
    const isPreparing = order.orderStatus === "Preparing";
    const isReady = order.orderStatus === "Ready";
    const canPay = ["Confirmed", "Preparing", "Ready", "Delivered"].includes(order.orderStatus);
    const canCancel = !["Delivered", "Cancelled"].includes(order.orderStatus);

    const orderPayment = payments.find((p) => p.order?.orderId === order.orderId) || null;
    const orderDelivery = deliveries.find((d) => d.order?.orderId === order.orderId) || null;

    return `
      <div class="panel-header">
        <div>
          <h3>Order #${escapeHtml(order.orderId)}</h3>
          <div class="page-subtitle">
            ${escapeHtml(order.customer?.customerName || "")}
            ${order.customer?.phone ? ` &bull; ${escapeHtml(order.customer.phone)}` : ""}
          </div>
          ${order.customer?.address ? `<div class="page-subtitle">Address: ${escapeHtml(order.customer.address)}</div>` : ""}
        </div>
        ${statusPill(order.orderStatus)}
      </div>

      <div class="btn-group" style="margin-bottom:14px;">
        ${isPending ? `<button id="btn-edit-order" class="btn btn-outline btn-sm" type="button">Edit Order</button>` : ""}
        ${isPending ? `<button id="btn-confirm-order" class="btn btn-success btn-sm" type="button">Confirm &amp; Deduct Stock</button>` : ""}
        ${isConfirmed ? `<button id="btn-preparing-order" class="btn btn-primary btn-sm" type="button">Start Preparing</button>` : ""}
        ${isPreparing ? `<button id="btn-ready-order" class="btn btn-success btn-sm" type="button">Mark Ready</button>` : ""}
        ${canPay && !orderPayment ? `<button id="btn-quick-pay" class="btn btn-outline btn-sm" type="button">+ Record Payment</button>` : ""}
        ${isReady && !orderDelivery ? `<button id="btn-quick-delivery" class="btn btn-primary btn-sm" type="button">+ Schedule Delivery</button>` : ""}
        ${canCancel ? `<button id="btn-cancel-order" class="btn btn-danger btn-sm" type="button">Cancel Order</button>` : ""}
        ${isPending ? `<button id="btn-delete-order" class="btn btn-outline btn-sm" type="button">Delete</button>` : ""}
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px;font-size:0.84rem;">
        <div>Payment: ${orderPayment ? `${escapeHtml(orderPayment.paymentMethod)} ${statusPill(orderPayment.paymentStatus)}` : `<span class="pill pill-pending">Unrecorded</span>`}</div>
        <div>Delivery: ${orderDelivery ? `${statusPill(orderDelivery.deliveryStatus)}${orderDelivery.riderName ? ` (${escapeHtml(orderDelivery.riderName)})` : ""}` : `<span class="page-subtitle">Not scheduled</span>`}</div>
      </div>

      ${
        shortageWarning && shortageWarning.orderId === order.orderId
          ? `<div class="alert-box alert-warning">
              <strong>Insufficient Ingredients — Order remains Pending:</strong>
              <ul style="margin:6px 0 0;padding-left:18px;">
                ${shortageWarning.items
                  .map(
                    (s) =>
                      `<li>${escapeHtml(s.ingredientName)}: need ${escapeHtml(s.requiredQuantity)} ${escapeHtml(s.unit)}, available ${escapeHtml(s.availableQuantity)} ${escapeHtml(s.unit)} (short ${escapeHtml(s.shortageQuantity)})</li>`
                  )
                  .join("")}
              </ul>
            </div>`
          : ""
      }

      ${
        postConfirmLowStock && postConfirmLowStock.orderId === order.orderId
          ? `<div class="alert-box alert-warning">
              <strong>Low-Stock Warning After Confirming:</strong>
              <ul style="margin:6px 0 0;padding-left:18px;">
                ${postConfirmLowStock.items
                  .map(
                    (w) =>
                      `<li>${escapeHtml(w.ingredientName)} is down to ${escapeHtml(w.availableQuantity)} ${escapeHtml(w.unit)} (min ${escapeHtml(w.minimumQuantity)})</li>`
                  )
                  .join("")}
              </ul>
            </div>`
          : ""
      }

      <div class="panel-header" style="margin-top:8px;">
        <h3>Items (${items.length})</h3>
        ${isPending ? `<button id="btn-add-order-item" class="btn btn-primary btn-sm" type="button">+ Add Item</button>` : ""}
      </div>

      ${
        items.length === 0
          ? `<div class="empty-state">No items yet. Add products while order is Pending.</div>`
          : `<div class="table-wrap">
              <table>
                <thead>
                  <tr><th>Product</th><th>Qty</th><th>Unit Price</th><th>Subtotal</th><th></th></tr>
                </thead>
                <tbody>
                  ${items
                    .map(
                      (i) => `
                    <tr>
                      <td>${escapeHtml(i.product?.productName || "")} (${escapeHtml(i.product?.variant || "")})</td>
                      <td>${escapeHtml(i.quantity)}</td>
                      <td>${formatMoney(i.unitPrice)}</td>
                      <td><strong>${formatMoney(i.subtotal)}</strong></td>
                      <td class="btn-group">
                        ${
                          isPending
                            ? `<button class="btn btn-outline btn-sm btn-edit-oi" data-id="${i.orderItemId}" type="button">Edit</button>
                               <button class="btn btn-danger btn-sm btn-del-oi" data-id="${i.orderItemId}" type="button">Remove</button>`
                            : ""
                        }
                      </td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }

      <div style="margin-top:14px;display:flex;justify-content:space-between;font-size:1rem;">
        <span>Order: ${formatDateTime(order.orderDate)} | Delivery: ${formatDateTime(order.deliveryDate)}</span>
        <strong>Total: ${formatMoney(order.totalAmount)}</strong>
      </div>
    `;
  }

  function bindDetailActions(order) {
    if (!order) return;

    document.getElementById("btn-edit-order")?.addEventListener("click", () => openOrderModal(order));
    document.getElementById("btn-add-order-item")?.addEventListener("click", () => openOrderItemModal(order));
    document.getElementById("btn-quick-pay")?.addEventListener("click", () => openQuickPaymentModal(order));
    document.getElementById("btn-quick-delivery")?.addEventListener("click", () => openQuickDeliveryModal(order));

    document.getElementById("btn-confirm-order")?.addEventListener("click", async () => {
      try {
        const res = await api.confirmOrder(order.orderId);
        if (res.lowStockIngredients && res.lowStockIngredients.length > 0) {
          shortageWarning = { orderId: order.orderId, items: res.lowStockIngredients };
          postConfirmLowStock = null;
          showToast(res.message || "Insufficient ingredients.", "warning");
        } else {
          shortageWarning = null;
          postConfirmLowStock =
            res.lowStockWarnings && res.lowStockWarnings.length > 0
              ? { orderId: order.orderId, items: res.lowStockWarnings }
              : null;
          showToast(res.message || "Order confirmed.", "success");
        }
        await refresh();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    document.getElementById("btn-preparing-order")?.addEventListener("click", async () => {
      try {
        await api.updateOrderStatus(order.orderId, "Preparing");
        showToast("Order moved to Preparing.", "success");
        await refresh();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    document.getElementById("btn-ready-order")?.addEventListener("click", async () => {
      try {
        await api.updateOrderStatus(order.orderId, "Ready");
        showToast("Order marked Ready for delivery.", "success");
        await refresh();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    document.getElementById("btn-cancel-order")?.addEventListener("click", async () => {
      if (!confirm(`Cancel Order #${order.orderId}? Confirmed orders will restore deducted stock.`)) return;
      try {
        await api.cancelOrder(order.orderId);
        showToast("Order cancelled.", "success");
        await refresh();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    document.getElementById("btn-delete-order")?.addEventListener("click", async () => {
      if (!confirm(`Delete Pending Order #${order.orderId}?`)) return;
      try {
        await api.deleteOrder(order.orderId);
        showToast("Order deleted.", "success");
        selectedOrderId = null;
        await refresh();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    container.querySelectorAll(".btn-edit-oi").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = orderItems.find((x) => x.orderItemId === Number(btn.dataset.id));
        if (item) openOrderItemModal(order, item);
      });
    });

    container.querySelectorAll(".btn-del-oi").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api.deleteOrderItem(btn.dataset.id);
          showToast("Order item removed.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });
  }

  function toLocalDateTimePayload(raw) {
    if (!raw) return null;
    return raw.length === 16 ? `${raw}:00` : raw;
  }

  function defaultDeliveryDateTime() {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T12:00`;
  }

  function openOrderModal(existing = null) {
    const delDateVal = existing
      ? (existing.deliveryDate ? String(existing.deliveryDate).slice(0, 16) : "")
      : defaultDeliveryDateTime();

    const startNewCustomer = !existing && customers.length === 0;

    openModal(
      existing ? `Edit Order #${existing.orderId}` : "New Customer Order",
      `
      <form id="modal-order-form">
        <div class="form-group">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <label for="mo-customer" style="margin:0;">Customer</label>
            ${
              !existing
                ? `<button id="btn-toggle-quick-cust" type="button" class="btn btn-outline btn-sm">${startNewCustomer ? "Select Existing Customer" : "+ Quick New Customer"}</button>`
                : ""
            }
          </div>
          <select id="mo-customer" class="${startNewCustomer ? "hidden" : ""}">
            ${customers
              .map(
                (c) =>
                  `<option value="${c.customerId}" ${existing?.customer?.customerId === c.customerId ? "selected" : ""}>${escapeHtml(c.customerName)} (${escapeHtml(c.phone)})</option>`
              )
              .join("")}
          </select>
        </div>

        <div id="quick-cust-box" class="${startNewCustomer ? "" : "hidden"}" style="background:var(--surface-alt);padding:12px;border-radius:10px;margin-bottom:13px;">
          <div class="form-row">
            <div class="form-group">
              <label for="qc-name">New Customer Name</label>
              <input id="qc-name" type="text" placeholder="e.g. Ayesha Khan" />
            </div>
            <div class="form-group">
              <label for="qc-phone">Phone</label>
              <input id="qc-phone" type="text" placeholder="e.g. 03001234567" />
            </div>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label for="qc-addr">Delivery Address</label>
            <input id="qc-addr" type="text" placeholder="House, street, area" />
          </div>
        </div>

        <div class="form-group">
          <label for="mo-delivery-date">Expected Delivery Date &amp; Time</label>
          <input id="mo-delivery-date" type="datetime-local" value="${escapeHtml(delDateVal)}" />
        </div>

        <div style="border-top:1px solid var(--border);padding-top:12px;margin-top:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:0.9rem;">Order Items</strong>
            <button id="btn-add-cart-row" type="button" class="btn btn-outline btn-sm">+ Add Product Row</button>
          </div>
          <div id="cart-rows"></div>
          <div style="text-align:right;font-weight:700;margin:8px 0 12px;">
            Estimated Total: <span id="cart-total-preview">0.00</span>
          </div>
        </div>
        ${
          !existing
            ? `
            <div class="form-row">
              <button id="btn-save-pending" type="submit" class="btn btn-outline btn-block">Save as Pending</button>
              <button id="btn-save-confirm" type="button" class="btn btn-primary btn-block">Save &amp; Confirm Order</button>
            </div>
          `
            : `<button type="submit" class="btn btn-primary btn-block">Save Order &amp; Items</button>`
        }
      </form>
      `,
      () => {
        let isQuickCust = startNewCustomer;
        let confirmAfterSave = false;

        const toggleBtn = document.getElementById("btn-toggle-quick-cust");
        const custSelect = document.getElementById("mo-customer");
        const quickBox = document.getElementById("quick-cust-box");

        toggleBtn?.addEventListener("click", () => {
          isQuickCust = !isQuickCust;
          quickBox.classList.toggle("hidden", !isQuickCust);
          custSelect.classList.toggle("hidden", isQuickCust);
          toggleBtn.textContent = isQuickCust ? "Select Existing Customer" : "+ Quick New Customer";
        });

        const cartRowsContainer = document.getElementById("cart-rows");

        function updateCartTotal() {
          if (!cartRowsContainer) return;
          let total = 0;
          cartRowsContainer.querySelectorAll(".cart-row").forEach((row) => {
            const pid = Number(row.querySelector(".cart-prod").value);
            const qty = Number(row.querySelector(".cart-qty").value || 0);
            const prod = products.find((p) => p.productId === pid);
            const lineTotal = prod && qty > 0 ? Number(prod.sellingPrice) * qty : 0;
            row.querySelector(".cart-sub").textContent = formatMoney(lineTotal);
            total += lineTotal;
          });
          const preview = document.getElementById("cart-total-preview");
          if (preview) preview.textContent = formatMoney(total);
        }

        function addCartRow(presetItem = null) {
          if (!cartRowsContainer) return;
          if (products.length === 0) {
            cartRowsContainer.innerHTML = `<p class="helper-note">No products yet — create products first, or save order as Pending and add items later.</p>`;
            return;
          }
          const row = document.createElement("div");
          row.className = "cart-row";
          if (presetItem?.orderItemId) {
            row.dataset.itemId = String(presetItem.orderItemId);
          }
          row.style.cssText = "display:grid;grid-template-columns:1.8fr 72px 86px auto;gap:8px;align-items:center;margin-bottom:8px;";
          const presetPid = presetItem?.product?.productId || "";
          const presetQty = presetItem?.quantity || 1;
          row.innerHTML = `
            <select class="cart-prod">
              <option value="">-- Select Product --</option>
              ${products
                .map(
                  (p) =>
                    `<option value="${p.productId}" ${p.productId === presetPid ? "selected" : ""}>${escapeHtml(p.productName)} (${escapeHtml(p.variant)}) — ${formatMoney(p.sellingPrice)}</option>`
                )
                .join("")}
            </select>
            <input type="number" class="cart-qty" min="1" value="${escapeHtml(presetQty)}" />
            <span class="cart-sub" style="font-size:0.84rem;text-align:right;">0.00</span>
            <button type="button" class="btn btn-outline btn-sm cart-remove">&times;</button>
          `;
          row.querySelector(".cart-prod").addEventListener("change", updateCartTotal);
          row.querySelector(".cart-qty").addEventListener("input", updateCartTotal);
          row.querySelector(".cart-remove").addEventListener("click", () => {
            row.remove();
            updateCartTotal();
          });
          cartRowsContainer.appendChild(row);
        }

        const existingItems = existing
          ? orderItems.filter((i) => i.order?.orderId === existing.orderId)
          : [];

        if (existing) {
          if (existingItems.length > 0) {
            existingItems.forEach((item) => addCartRow(item));
          } else {
            addCartRow();
          }
          updateCartTotal();
        } else {
          addCartRow();
        }

        document.getElementById("btn-add-cart-row")?.addEventListener("click", () => addCartRow());

        if (!existing) {
          document.getElementById("btn-save-confirm")?.addEventListener("click", () => {
            confirmAfterSave = true;
            document.getElementById("modal-order-form").requestSubmit();
          });
          document.getElementById("btn-save-pending")?.addEventListener("click", () => {
            confirmAfterSave = false;
          });
        }

        document.getElementById("modal-order-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const deliveryDateRaw = document.getElementById("mo-delivery-date").value;

          try {
            let customerId;
            if (isQuickCust) {
              const customerName = document.getElementById("qc-name").value.trim();
              const phone = document.getElementById("qc-phone").value.trim();
              const address = document.getElementById("qc-addr").value.trim();
              if (!customerName || !phone) {
                showToast("New customer name and phone are required.", "warning");
                return;
              }
              const newCust = await api.createCustomer({ customerName, phone, address });
              customerId = newCust.customerId;
            } else {
              customerId = Number(custSelect.value);
              if (!customerId) {
                showToast("Please select a customer.", "warning");
                return;
              }
            }

            const payload = {
              customer: { customerId },
              deliveryDate: toLocalDateTimePayload(deliveryDateRaw),
            };

            if (existing) {
              await api.updateOrder(existing.orderId, payload);

              const keptIds = new Set();
              const rowPayload = [];
              cartRowsContainer?.querySelectorAll(".cart-row").forEach((row) => {
                const itemId = row.dataset.itemId ? Number(row.dataset.itemId) : null;
                const pid = Number(row.querySelector(".cart-prod").value);
                const qty = Number(row.querySelector(".cart-qty").value || 0);
                if (pid && qty > 0) {
                  if (itemId) keptIds.add(itemId);
                  rowPayload.push({ itemId, productId: pid, quantity: qty });
                }
              });

              for (const orig of existingItems) {
                if (!keptIds.has(orig.orderItemId)) {
                  await api.deleteOrderItem(orig.orderItemId);
                }
              }

              for (const line of rowPayload) {
                const itemBody = {
                  order: { orderId: existing.orderId },
                  product: { productId: line.productId },
                  quantity: line.quantity,
                };
                if (line.itemId) {
                  await api.updateOrderItem(line.itemId, itemBody);
                } else {
                  await api.createOrderItem(itemBody);
                }
              }

              showToast("Order and items updated.", "success");
            } else {
              const itemsToSave = [];
              cartRowsContainer?.querySelectorAll(".cart-row").forEach((row) => {
                const pid = Number(row.querySelector(".cart-prod").value);
                const qty = Number(row.querySelector(".cart-qty").value || 0);
                if (pid && qty > 0) {
                  itemsToSave.push({ productId: pid, quantity: qty });
                }
              });

              if (confirmAfterSave && itemsToSave.length === 0) {
                showToast("Select at least one product before confirming an order.", "warning");
                confirmAfterSave = false;
                return;
              }

              const created = await api.createOrder(payload);
              selectedOrderId = created.orderId;

              for (const line of itemsToSave) {
                await api.createOrderItem({
                  order: { orderId: created.orderId },
                  product: { productId: line.productId },
                  quantity: line.quantity,
                });
              }

              if (confirmAfterSave) {
                const res = await api.confirmOrder(created.orderId);
                if (res.lowStockIngredients && res.lowStockIngredients.length > 0) {
                  shortageWarning = { orderId: created.orderId, items: res.lowStockIngredients };
                  postConfirmLowStock = null;
                  showToast("Order saved as Pending — insufficient ingredient stock!", "warning");
                } else {
                  shortageWarning = null;
                  postConfirmLowStock =
                    res.lowStockWarnings && res.lowStockWarnings.length > 0
                      ? { orderId: created.orderId, items: res.lowStockWarnings }
                      : null;
                  showToast("Order created and confirmed!", "success");
                }
              } else {
                showToast("Pending order saved.", "success");
              }
            }

            closeModal();
            await refresh();
          } catch (err) {
            confirmAfterSave = false;
            showToast(err.message, "error");
          }
        });
      }
    );
  }

  function openOrderItemModal(order, existing = null) {
    if (products.length === 0) {
      showToast("Please add products first.", "warning");
      return;
    }
    openModal(
      existing
        ? `Edit Item in Order #${order.orderId}`
        : `Add Item to Order #${order.orderId}`,
      `
      <form id="modal-oi-form">
        <div class="form-group">
          <label for="oi-product">Product</label>
          <select id="oi-product" required>
            ${products
              .map(
                (p) =>
                  `<option value="${p.productId}" ${existing?.product?.productId === p.productId ? "selected" : ""}>${escapeHtml(p.productName)} (${escapeHtml(p.variant)}) — ${formatMoney(p.sellingPrice)}</option>`
              )
              .join("")}
          </select>
        </div>
        <div class="form-group">
          <label for="oi-qty">Quantity</label>
          <input id="oi-qty" type="number" min="1" value="${escapeHtml(existing?.quantity ?? 1)}" required />
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save Changes" : "Add Item"}</button>
      </form>
      `,
      () => {
        document.getElementById("modal-oi-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const payload = {
            order: { orderId: order.orderId },
            product: { productId: Number(document.getElementById("oi-product").value) },
            quantity: Number(document.getElementById("oi-qty").value),
          };
          try {
            if (existing) {
              await api.updateOrderItem(existing.orderItemId, payload);
              showToast("Order item updated.", "success");
            } else {
              await api.createOrderItem(payload);
              showToast("Item added.", "success");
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

  function openQuickPaymentModal(order) {
    openModal(
      `Record Payment for Order #${order.orderId}`,
      `
      <form id="quick-pay-form">
        <p class="helper-note">Order Total: <strong>${formatMoney(order.totalAmount)}</strong></p>
        <div class="form-group">
          <label for="qp-method">Payment Method</label>
          <select id="qp-method" required>
            <option value="COD">COD</option>
            <option value="Online (Simulated)">Online (Simulated)</option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Save Payment</button>
      </form>
      `,
      () => {
        document.getElementById("quick-pay-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          try {
            await api.createPayment({
              order: { orderId: order.orderId },
              paymentMethod: document.getElementById("qp-method").value,
            });
            showToast("Payment recorded.", "success");
            closeModal();
            await refresh();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    );
  }

  function openQuickDeliveryModal(order) {
    openModal(
      `Schedule Delivery for Order #${order.orderId}`,
      `
      <form id="quick-del-form">
        <div class="form-row">
          <div class="form-group">
            <label for="qd-rider">Rider Name</label>
            <input id="qd-rider" type="text" placeholder="Optional" />
          </div>
          <div class="form-group">
            <label for="qd-charges">Delivery Charges</label>
            <input id="qd-charges" type="number" step="0.01" min="0" value="0" required />
          </div>
        </div>
        <div class="form-group">
          <label for="qd-addr">Delivery Address</label>
          <input id="qd-addr" type="text" value="${escapeHtml(order.customer?.address || "")}" required />
        </div>
        <button type="submit" class="btn btn-primary btn-block">Schedule Delivery</button>
      </form>
      `,
      () => {
        document.getElementById("quick-del-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          try {
            await api.createDelivery({
              order: { orderId: order.orderId },
              riderName: document.getElementById("qd-rider").value,
              deliveryCharges: Number(document.getElementById("qd-charges").value),
              deliveryAddress: document.getElementById("qd-addr").value,
            });
            showToast("Delivery scheduled.", "success");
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
