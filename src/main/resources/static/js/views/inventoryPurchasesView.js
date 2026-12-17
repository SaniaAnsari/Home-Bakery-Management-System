import { api } from "../api.js";
import { closeModal, escapeHtml, formatMoney, openModal, showToast } from "../ui.js";

function padTwo(num) {
  const n = Number(num || 0);
  return n < 10 ? `0${n}` : String(n);
}

export async function renderInventory(container, navigateTo) {
  let ingredients = [];
  let inventory = [];
  let neededOnly = false;
  let searchText = "";

  async function refresh() {
    try {
      [ingredients, inventory] = await Promise.all([
        api.getIngredients(),
        api.getInventory(),
      ]);
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    const activeEl = document.activeElement;
    const keepFocus = activeEl && activeEl.id === "inv-search";
    const selStart = keepFocus ? activeEl.selectionStart : null;
    const selEnd = keepFocus ? activeEl.selectionEnd : null;

    const neededItems = inventory.filter(
      (i) => Number(i.availableQuantity) <= Number(i.minimumQuantity)
    );

    const filtered = inventory.filter((item) => {
      const isNeeded = Number(item.availableQuantity) <= Number(item.minimumQuantity);
      if (neededOnly && !isNeeded) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const name = (item.ingredient?.ingredientName || "").toLowerCase();
        const unit = (item.ingredient?.unit || "").toLowerCase();
        return name.includes(q) || unit.includes(q);
      }
      return true;
    });

    const neededNames = neededItems
      .slice(0, 4)
      .map((i) => i.ingredient?.ingredientName || "Ingredient")
      .join(", ");

    container.innerHTML = `
      <div class="page-hero-row">
        <div>
          <h1 class="page-hero-title">Inventory</h1>
          <p style="margin:4px 0 0;font-size:0.84rem;color:#7d6d5f;">Stock is added automatically when you record a Purchase, and deducted when Orders are confirmed.</p>
        </div>
        <button id="btn-go-purchase" class="btn-terracotta" type="button">+ Record purchase to add stock</button>
      </div>

      <div class="hbms-stat-4">
        <div class="hbms-stat-box">
          <div class="stat-label">Stock needed</div>
          <div class="stat-value">${padTwo(neededItems.length)}</div>
          <div class="stat-sub ${neededItems.length > 0 ? "red" : "green"}">${neededItems.length > 0 ? "Needs restocking" : "All in stock"}</div>
        </div>

        <div class="hbms-stat-box">
          <div class="stat-label">Total ingredients</div>
          <div class="stat-value">${escapeHtml(ingredients.length)}</div>
          <div class="stat-sub green">${escapeHtml(inventory.length)} in inventory</div>
        </div>

        <div class="hbms-stat-box">
          <div class="stat-label">In stock</div>
          <div class="stat-value">${padTwo(Math.max(0, inventory.length - neededItems.length))}</div>
          <div class="stat-sub green">Sufficient stock available</div>
        </div>

        <div class="alert-card-pink">
          <h4>Stock needed alert</h4>
          <p>${neededItems.length > 0 ? escapeHtml(neededNames) : "No ingredients need restocking right now"}</p>
          <button id="btn-view-replenish" class="dash-view-all" type="button">View needed items &rarr;</button>
        </div>
      </div>

      <div class="filter-bar-row">
        <input id="inv-search" type="search" class="filter-search-input" placeholder="Search ingredients..." value="${escapeHtml(searchText)}" />
        <button id="pill-all-inv" class="filter-pill-btn ${!neededOnly ? "active" : ""}" type="button">All status</button>
        <button id="pill-low-inv" class="filter-pill-btn pink ${neededOnly ? "active" : ""}" type="button">Stock needed</button>
      </div>

      <div class="dash-card">
        ${
          filtered.length === 0
            ? `<div class="empty-state">No inventory records yet. Record a Purchase to add ingredient stock.</div>`
            : `<div class="table-wrap">
                <table class="hbms-table">
                  <thead>
                    <tr>
                      <th>Ingredient</th>
                      <th>Current stock</th>
                      <th>Unit</th>
                      <th>Alert Level (Min)</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtered
                      .map((item) => {
                        const isNeeded = Number(item.availableQuantity) <= Number(item.minimumQuantity);
                        return `
                          <tr>
                            <td><strong>${escapeHtml(item.ingredient?.ingredientName || "ID #" + item.ingredientId)}</strong></td>
                            <td>${escapeHtml(item.availableQuantity)}</td>
                            <td>${escapeHtml(item.ingredient?.unit || "—")}</td>
                            <td>${escapeHtml(item.minimumQuantity)} ${escapeHtml(item.ingredient?.unit || "")}</td>
                            <td>${isNeeded ? `<span class="pill pill-cancelled">Stock Needed</span>` : `<span class="pill pill-paid">In Stock</span>`}</td>
                            <td class="btn-group">
                              <button class="btn btn-outline btn-sm btn-edit-inv" data-id="${item.ingredientId}" type="button">Set Alert</button>
                              <button class="btn btn-danger btn-sm btn-del-inv" data-id="${item.ingredientId}" type="button">Delete</button>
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

    const searchInput = document.getElementById("inv-search");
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

    document.getElementById("pill-all-inv").addEventListener("click", () => {
      neededOnly = false;
      draw();
    });
    document.getElementById("pill-low-inv").addEventListener("click", () => {
      neededOnly = true;
      draw();
    });
    document.getElementById("btn-view-replenish").addEventListener("click", () => {
      neededOnly = true;
      draw();
    });
    document.getElementById("btn-go-purchase").addEventListener("click", () => {
      if (navigateTo) navigateTo("purchases");
    });

    container.querySelectorAll(".btn-edit-inv").forEach((b) =>
      b.addEventListener("click", () => {
        const inv = inventory.find((x) => x.ingredientId === Number(b.dataset.id));
        if (inv) openInventoryModal(inv);
      })
    );

    container.querySelectorAll(".btn-del-inv").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this inventory record?")) return;
        try {
          await api.deleteInventory(b.dataset.id);
          showToast("Inventory record deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );
  }

  function openInventoryModal(existing) {
    openModal(
      `Set Alert Level — ${escapeHtml(existing.ingredient?.ingredientName || "")}`,
      `
      <form id="inv-form">
        <p class="helper-note">Current stock is <strong>${escapeHtml(existing.availableQuantity)} ${escapeHtml(existing.ingredient?.unit || "")}</strong> (updated via Purchases &amp; Orders). Set the minimum level below to get a "Stock Needed" alert.</p>
        <div class="form-group">
          <label for="inv-min">Minimum Stock Level (Alert Threshold)</label>
          <input id="inv-min" type="number" step="0.001" min="0" value="${escapeHtml(existing.minimumQuantity ?? "0")}" required />
        </div>
        <button type="submit" class="btn btn-primary btn-block">Save Alert Level</button>
      </form>
      `,
      () => {
        document.getElementById("inv-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          try {
            await api.saveInventory({
              ingredient: { ingredientId: existing.ingredientId },
              availableQuantity: Number(existing.availableQuantity),
              minimumQuantity: Number(document.getElementById("inv-min").value),
            });
            showToast("Minimum alert level updated.", "success");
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

export async function renderIngredients(container) {
  let ingredients = [];
  let searchText = "";

  async function refresh() {
    try {
      ingredients = await api.getIngredients();
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    const activeEl = document.activeElement;
    const keepFocus = activeEl && activeEl.id === "ing-search";
    const selStart = keepFocus ? activeEl.selectionStart : null;
    const selEnd = keepFocus ? activeEl.selectionEnd : null;

    const filtered = ingredients.filter((ing) => {
      if (!searchText.trim()) return true;
      const q = searchText.trim().toLowerCase();
      return (
        (ing.ingredientName || "").toLowerCase().includes(q) ||
        (ing.unit || "").toLowerCase().includes(q)
      );
    });

    container.innerHTML = `
      <div class="page-hero-row">
        <h1 class="page-hero-title">Ingredients</h1>
        <button id="btn-new-ing" class="btn-terracotta" type="button">+ New ingredient</button>
      </div>

      <div class="filter-bar-row">
        <input id="ing-search" type="search" class="filter-search-input" placeholder="Search ingredients..." value="${escapeHtml(searchText)}" />
      </div>

      <div class="dash-card">
        ${
          filtered.length === 0
            ? `<div class="empty-state">No ingredients defined yet.</div>`
            : `<div class="table-wrap">
                <table class="hbms-table">
                  <thead><tr><th>ID</th><th>Ingredient Name</th><th>Unit</th><th>Actions</th></tr></thead>
                  <tbody>
                    ${filtered
                      .map(
                        (ing) => `
                      <tr>
                        <td>#${escapeHtml(ing.ingredientId)}</td>
                        <td><strong>${escapeHtml(ing.ingredientName)}</strong></td>
                        <td>${escapeHtml(ing.unit)}</td>
                        <td class="btn-group">
                          <button class="btn btn-outline btn-sm btn-edit-ing" data-id="${ing.ingredientId}" type="button">Edit</button>
                          <button class="btn btn-danger btn-sm btn-del-ing" data-id="${ing.ingredientId}" type="button">Delete</button>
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

    const searchInput = document.getElementById("ing-search");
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

    document.getElementById("btn-new-ing").addEventListener("click", () => openIngredientModal());

    container.querySelectorAll(".btn-edit-ing").forEach((b) =>
      b.addEventListener("click", () => {
        const ing = ingredients.find((x) => x.ingredientId === Number(b.dataset.id));
        if (ing) openIngredientModal(ing);
      })
    );

    container.querySelectorAll(".btn-del-ing").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this ingredient?")) return;
        try {
          await api.deleteIngredient(b.dataset.id);
          showToast("Ingredient deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );
  }

  function openIngredientModal(existing = null) {
    openModal(
      existing ? "Edit Ingredient" : "New Ingredient",
      `
      <form id="ing-form">
        <div class="form-group">
          <label for="ing-name">Ingredient Name</label>
          <input id="ing-name" type="text" value="${escapeHtml(existing?.ingredientName || "")}" required />
        </div>
        <div class="form-group">
          <label for="ing-unit">Unit (e.g. kg, g, L, pcs)</label>
          <input id="ing-unit" type="text" value="${escapeHtml(existing?.unit || "")}" required />
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save" : "Create"}</button>
      </form>
      `,
      () => {
        document.getElementById("ing-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const payload = {
            ingredientName: document.getElementById("ing-name").value,
            unit: document.getElementById("ing-unit").value,
          };
          try {
            if (existing) {
              await api.updateIngredient(existing.ingredientId, payload);
              showToast("Ingredient updated.", "success");
            } else {
              await api.createIngredient(payload);
              showToast("Ingredient created.", "success");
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

export async function renderVendors(container) {
  let vendors = [];
  let searchText = "";

  async function refresh() {
    try {
      vendors = await api.getVendors();
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    const activeEl = document.activeElement;
    const keepFocus = activeEl && activeEl.id === "ven-search";
    const selStart = keepFocus ? activeEl.selectionStart : null;
    const selEnd = keepFocus ? activeEl.selectionEnd : null;

    const filtered = vendors.filter((v) => {
      if (!searchText.trim()) return true;
      const q = searchText.trim().toLowerCase();
      return (
        (v.vendorName || "").toLowerCase().includes(q) ||
        (v.contactPerson || "").toLowerCase().includes(q) ||
        (v.phone || "").toLowerCase().includes(q)
      );
    });

    container.innerHTML = `
      <div class="page-hero-row">
        <h1 class="page-hero-title">Vendors</h1>
        <button id="btn-new-vendor" class="btn-terracotta" type="button">+ New vendor</button>
      </div>

      <div class="filter-bar-row">
        <input id="ven-search" type="search" class="filter-search-input" placeholder="Search vendors..." value="${escapeHtml(searchText)}" />
      </div>

      <div class="dash-card">
        ${
          filtered.length === 0
            ? `<div class="empty-state">No vendors added yet.</div>`
            : `<div class="table-wrap">
                <table class="hbms-table">
                  <thead><tr><th>Name</th><th>Contact</th><th>Phone</th><th>Email</th><th>Address</th><th>Actions</th></tr></thead>
                  <tbody>
                    ${filtered
                      .map(
                        (v) => `
                      <tr>
                        <td><strong>${escapeHtml(v.vendorName)}</strong></td>
                        <td>${escapeHtml(v.contactPerson || "—")}</td>
                        <td>${escapeHtml(v.phone || "—")}</td>
                        <td>${escapeHtml(v.email || "—")}</td>
                        <td>${escapeHtml(v.address || "—")}</td>
                        <td class="btn-group">
                          <button class="btn btn-outline btn-sm btn-edit-ven" data-id="${v.vendorId}" type="button">Edit</button>
                          <button class="btn btn-danger btn-sm btn-del-ven" data-id="${v.vendorId}" type="button">Delete</button>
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

    const searchInput = document.getElementById("ven-search");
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

    document.getElementById("btn-new-vendor").addEventListener("click", () => openVendorModal());

    container.querySelectorAll(".btn-edit-ven").forEach((b) =>
      b.addEventListener("click", () => {
        const v = vendors.find((x) => x.vendorId === Number(b.dataset.id));
        if (v) openVendorModal(v);
      })
    );

    container.querySelectorAll(".btn-del-ven").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this vendor?")) return;
        try {
          await api.deleteVendor(b.dataset.id);
          showToast("Vendor deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );
  }

  function openVendorModal(existing = null) {
    openModal(
      existing ? "Edit Vendor" : "New Vendor",
      `
      <form id="ven-form">
        <div class="form-row">
          <div class="form-group">
            <label for="vf-name">Vendor Name</label>
            <input id="vf-name" type="text" value="${escapeHtml(existing?.vendorName || "")}" required />
          </div>
          <div class="form-group">
            <label for="vf-contact">Contact Person</label>
            <input id="vf-contact" type="text" value="${escapeHtml(existing?.contactPerson || "")}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="vf-phone">Phone</label>
            <input id="vf-phone" type="text" value="${escapeHtml(existing?.phone || "")}" />
          </div>
          <div class="form-group">
            <label for="vf-email">Email</label>
            <input id="vf-email" type="email" value="${escapeHtml(existing?.email || "")}" />
          </div>
        </div>
        <div class="form-group">
          <label for="vf-addr">Address</label>
          <input id="vf-addr" type="text" value="${escapeHtml(existing?.address || "")}" />
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save Vendor" : "Create Vendor"}</button>
      </form>
      `,
      () => {
        document.getElementById("ven-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const payload = {
            vendorName: document.getElementById("vf-name").value,
            contactPerson: document.getElementById("vf-contact").value,
            phone: document.getElementById("vf-phone").value,
            email: document.getElementById("vf-email").value,
            address: document.getElementById("vf-addr").value,
          };
          try {
            if (existing) {
              await api.updateVendor(existing.vendorId, payload);
              showToast("Vendor updated.", "success");
            } else {
              await api.createVendor(payload);
              showToast("Vendor created.", "success");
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

export async function renderPurchases(container) {
  let vendors = [];
  let purchases = [];
  let purchaseItems = [];
  let ingredients = [];
  let selectedPurchaseId = null;

  async function refresh() {
    try {
      [vendors, purchases, purchaseItems, ingredients] = await Promise.all([
        api.getVendors(),
        api.getPurchases(),
        api.getPurchaseItems(),
        api.getIngredients(),
      ]);
      purchases.sort((a, b) => (b.purchaseId || 0) - (a.purchaseId || 0));
      if (selectedPurchaseId && !purchases.some((p) => p.purchaseId === selectedPurchaseId)) {
        selectedPurchaseId = null;
      }
      if (!selectedPurchaseId && purchases.length > 0) {
        selectedPurchaseId = purchases[0].purchaseId;
      }
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    const selected = purchases.find((p) => p.purchaseId === selectedPurchaseId) || null;
    const items = selected
      ? purchaseItems.filter((pi) => pi.purchase?.purchaseId === selected.purchaseId)
      : [];

    container.innerHTML = `
      <div class="split-grid">
        <div class="panel">
          <div class="panel-header">
            <h3>Purchases (${purchases.length})</h3>
            <button id="btn-new-purchase" class="btn btn-primary btn-sm" type="button">+ New Purchase</button>
          </div>
          ${
            purchases.length === 0
              ? `<div class="empty-state">No purchases recorded yet.</div>`
              : `<div class="table-wrap">
                  <table>
                    <thead><tr><th>ID</th><th>Vendor</th><th>Date</th><th>Total</th><th>Actions</th></tr></thead>
                    <tbody>
                      ${purchases
                        .map(
                          (p) => `
                        <tr class="pur-row ${p.purchaseId === selectedPurchaseId ? "selected-row" : ""}" data-id="${p.purchaseId}" style="cursor:pointer;">
                          <td>#${escapeHtml(p.purchaseId)}</td>
                          <td>${escapeHtml(p.vendor?.vendorName || "")}</td>
                          <td>${escapeHtml(p.purchaseDate)}</td>
                          <td><strong>${formatMoney(p.totalAmount)}</strong></td>
                          <td>
                            <button class="btn btn-danger btn-sm btn-del-pur" data-id="${p.purchaseId}" type="button">Delete</button>
                          </td>
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>

        <div class="panel">
          <div class="panel-header">
            <h3>${selected ? `Items for Purchase #${escapeHtml(selected.purchaseId)}` : "Purchase Items"}</h3>
            ${selected ? `<button id="btn-add-pi" class="btn btn-primary btn-sm" type="button">+ Add Item (Restocks Inventory)</button>` : ""}
          </div>
          ${
            !selected
              ? `<div class="empty-state">Select a purchase to add ingredients and restock inventory.</div>`
              : items.length === 0
              ? `<div class="empty-state">No items in this purchase yet.</div>`
              : `<div class="table-wrap">
                  <table>
                    <thead><tr><th>Ingredient</th><th>Qty</th><th>Unit Price</th><th>Subtotal</th><th></th></tr></thead>
                    <tbody>
                      ${items
                        .map(
                          (i) => `
                        <tr>
                          <td>${escapeHtml(i.ingredient?.ingredientName || "")}</td>
                          <td>${escapeHtml(i.quantity)} ${escapeHtml(i.ingredient?.unit || "")}</td>
                          <td>${formatMoney(i.unitPrice)}</td>
                          <td><strong>${formatMoney(i.subtotal)}</strong></td>
                          <td class="btn-group">
                            <button class="btn btn-outline btn-sm btn-edit-pi" data-id="${i.purchaseItemId}" type="button">Edit</button>
                            <button class="btn btn-danger btn-sm btn-del-pi" data-id="${i.purchaseItemId}" type="button">Remove</button>
                          </td>
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>
      </div>
    `;

    document.getElementById("btn-new-purchase").addEventListener("click", () => openPurchaseModal());
    document.getElementById("btn-add-pi")?.addEventListener("click", () => openPurchaseItemModal(selected));

    container.querySelectorAll(".pur-row").forEach((row) =>
      row.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        selectedPurchaseId = Number(row.dataset.id);
        draw();
      })
    );

    container.querySelectorAll(".btn-del-pur").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this purchase? Any purchased items will be removed and their stock reversed.")) return;
        try {
          await api.deletePurchase(b.dataset.id);
          showToast("Purchase deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );

    container.querySelectorAll(".btn-edit-pi").forEach((b) =>
      b.addEventListener("click", () => {
        const item = purchaseItems.find((x) => x.purchaseItemId === Number(b.dataset.id));
        if (item && selected) openPurchaseItemModal(selected, item);
      })
    );

    container.querySelectorAll(".btn-del-pi").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Remove this item? Inventory stock will be reversed.")) return;
        try {
          await api.deletePurchaseItem(b.dataset.id);
          showToast("Purchase item removed & stock reversed.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );
  }

  function openPurchaseModal() {
    if (vendors.length === 0) {
      showToast("Please add a vendor first.", "warning");
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      "New Purchase",
      `
      <form id="pur-form">
        <div class="form-row">
          <div class="form-group">
            <label for="pur-vendor">Vendor</label>
            <select id="pur-vendor" required>
              ${vendors.map((v) => `<option value="${v.vendorId}">${escapeHtml(v.vendorName)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label for="pur-date">Purchase Date</label>
            <input id="pur-date" type="date" value="${today}" required />
          </div>
        </div>
        <div style="border-top:1px solid var(--border);padding-top:10px;margin-top:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:0.88rem;">Purchase Items (Restocks Inventory)</strong>
            <button id="btn-add-pur-row" type="button" class="btn btn-outline btn-sm">+ Add Item Row</button>
          </div>
          <div id="pur-rows"></div>
        </div>
        <button type="submit" class="btn btn-primary btn-block" style="margin-top:10px;">Create Purchase &amp; Restock</button>
      </form>
      `,
      () => {
        const purRows = document.getElementById("pur-rows");
        function addPurRow() {
          if (ingredients.length === 0) {
            purRows.innerHTML = `<p class="helper-note">No ingredients defined yet. You can create purchase first and add items later.</p>`;
            return;
          }
          const row = document.createElement("div");
          row.className = "pur-item-row";
          row.style.cssText = "display:grid;grid-template-columns:1.6fr 75px 90px auto;gap:8px;align-items:center;margin-bottom:8px;";
          row.innerHTML = `
            <select class="pur-ing">
              <option value="">-- Ingredient --</option>
              ${ingredients
                .map((i) => `<option value="${i.ingredientId}">${escapeHtml(i.ingredientName)} (${escapeHtml(i.unit)})</option>`)
                .join("")}
            </select>
            <input type="number" class="pur-qty" step="0.001" min="0.001" placeholder="Qty" />
            <input type="number" class="pur-price" step="0.01" min="0.01" placeholder="Price" />
            <button type="button" class="btn btn-outline btn-sm pur-row-del">&times;</button>
          `;
          row.querySelector(".pur-row-del").addEventListener("click", () => row.remove());
          purRows.appendChild(row);
        }

        addPurRow();
        document.getElementById("btn-add-pur-row").addEventListener("click", addPurRow);

        document.getElementById("pur-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const submitBtn = e.target.querySelector("button[type='submit']");
          if (submitBtn.disabled) return;
          submitBtn.disabled = true;

          try {
            const rows = [...purRows.querySelectorAll(".pur-item-row")];
            const mergedMap = new Map();

            for (const row of rows) {
              const ingId = Number(row.querySelector(".pur-ing").value);
              const qtyRaw = row.querySelector(".pur-qty").value;
              const priceRaw = row.querySelector(".pur-price").value;
              const qty = Number(qtyRaw || 0);
              const price = Number(priceRaw || 0);

              if (!ingId && !qtyRaw && !priceRaw) continue;
              if (!ingId || qty <= 0 || price <= 0) {
                showToast("Each purchase item needs an ingredient, quantity (> 0), and unit price (> 0).", "warning");
                submitBtn.disabled = false;
                return;
              }
              const prev = mergedMap.get(ingId);
              if (prev) {
                prev.quantity += qty;
                prev.unitPrice = price;
              } else {
                mergedMap.set(ingId, { ingredientId: ingId, quantity: qty, unitPrice: price });
              }
            }

            const validItems = [...mergedMap.values()];
            if (ingredients.length > 0 && validItems.length === 0) {
              showToast("Please add at least one ingredient with quantity and price.", "warning");
              submitBtn.disabled = false;
              return;
            }

            const created = await api.createPurchase({
              vendor: { vendorId: Number(document.getElementById("pur-vendor").value) },
              purchaseDate: document.getElementById("pur-date").value,
            });
            selectedPurchaseId = created.purchaseId;

            for (const item of validItems) {
              await api.createPurchaseItem({
                purchase: { purchaseId: created.purchaseId },
                ingredient: { ingredientId: item.ingredientId },
                quantity: item.quantity,
                unitPrice: item.unitPrice,
              });
            }

            showToast(
              validItems.length > 0
                ? `Purchase #${created.purchaseId} saved, ${validItems.length} item(s) added & inventory restocked!`
                : `Purchase #${created.purchaseId} created.`,
              "success"
            );
            closeModal();
            await refresh();
          } catch (err) {
            submitBtn.disabled = false;
            showToast(err.message, "error");
          }
        });
      }
    );
  }

  function openPurchaseItemModal(purchase, existing = null) {
    const startNewIng = !existing && ingredients.length === 0;
    openModal(
      existing
        ? `Edit Item in Purchase #${purchase.purchaseId}`
        : `Add Item to Purchase #${purchase.purchaseId}`,
      `
      <form id="pi-form">
        <div class="form-group">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <label for="pi-ing" style="margin:0;">Ingredient</label>
            ${
              !existing
                ? `<button id="btn-toggle-new-ing" type="button" class="btn btn-outline btn-sm">${startNewIng ? "Select Existing Ingredient" : "+ New Ingredient"}</button>`
                : ""
            }
          </div>
          <select id="pi-ing" class="${startNewIng ? "hidden" : ""}">
            ${ingredients
              .map(
                (i) =>
                  `<option value="${i.ingredientId}" ${existing?.ingredient?.ingredientId === i.ingredientId ? "selected" : ""}>${escapeHtml(i.ingredientName)} (${escapeHtml(i.unit)})</option>`
              )
              .join("")}
          </select>
        </div>

        <div id="quick-ing-box" class="${startNewIng ? "" : "hidden"}" style="background:var(--surface-alt);padding:12px;border-radius:10px;margin-bottom:13px;">
          <div class="form-row">
            <div class="form-group" style="margin-bottom:0;">
              <label for="qi-name">New Ingredient Name</label>
              <input id="qi-name" type="text" placeholder="e.g. Vanilla Essence" />
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label for="qi-unit">Unit</label>
              <input id="qi-unit" type="text" placeholder="e.g. kg, g, ml, pcs" />
            </div>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="pi-qty">Quantity</label>
            <input id="pi-qty" type="number" step="0.001" min="0.001" value="${escapeHtml(existing?.quantity ?? "")}" required />
          </div>
          <div class="form-group">
            <label for="pi-price">Unit Price</label>
            <input id="pi-price" type="number" step="0.01" min="0.01" value="${escapeHtml(existing?.unitPrice ?? "")}" required />
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save Changes & Adjust Stock" : "Add & Restock"}</button>
      </form>
      `,
      () => {
        let isNewIng = startNewIng;
        const toggleBtn = document.getElementById("btn-toggle-new-ing");
        const ingSelect = document.getElementById("pi-ing");
        const quickBox = document.getElementById("quick-ing-box");

        toggleBtn?.addEventListener("click", () => {
          isNewIng = !isNewIng;
          quickBox.classList.toggle("hidden", !isNewIng);
          ingSelect.classList.toggle("hidden", isNewIng);
          toggleBtn.textContent = isNewIng ? "Select Existing Ingredient" : "+ New Ingredient";
        });

        document.getElementById("pi-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          try {
            let ingredientId;
            if (isNewIng) {
              const ingredientName = document.getElementById("qi-name").value.trim();
              const unit = document.getElementById("qi-unit").value.trim();
              if (!ingredientName || !unit) {
                showToast("New ingredient name and unit are required.", "warning");
                return;
              }
              const createdIng = await api.createIngredient({ ingredientName, unit });
              ingredientId = createdIng.ingredientId;
            } else {
              ingredientId = Number(ingSelect.value);
              if (!ingredientId) {
                showToast("Please select an ingredient.", "warning");
                return;
              }
            }

            const payload = {
              purchase: { purchaseId: purchase.purchaseId },
              ingredient: { ingredientId },
              quantity: Number(document.getElementById("pi-qty").value),
              unitPrice: Number(document.getElementById("pi-price").value),
            };

            if (existing) {
              await api.updatePurchaseItem(existing.purchaseItemId, payload);
              showToast("Purchase item updated and stock adjusted.", "success");
            } else {
              await api.createPurchaseItem(payload);
              showToast("Item added and inventory restocked.", "success");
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

  function openVendorModal(existing = null) {
    openModal(
      existing ? "Edit Vendor" : "New Vendor",
      `
      <form id="ven-form">
        <div class="form-row">
          <div class="form-group">
            <label for="vf-name">Vendor Name</label>
            <input id="vf-name" type="text" value="${escapeHtml(existing?.vendorName || "")}" required />
          </div>
          <div class="form-group">
            <label for="vf-contact">Contact Person</label>
            <input id="vf-contact" type="text" value="${escapeHtml(existing?.contactPerson || "")}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="vf-phone">Phone</label>
            <input id="vf-phone" type="text" value="${escapeHtml(existing?.phone || "")}" />
          </div>
          <div class="form-group">
            <label for="vf-email">Email</label>
            <input id="vf-email" type="email" value="${escapeHtml(existing?.email || "")}" />
          </div>
        </div>
        <div class="form-group">
          <label for="vf-addr">Address</label>
          <input id="vf-addr" type="text" value="${escapeHtml(existing?.address || "")}" />
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save Vendor" : "Create Vendor"}</button>
      </form>
      `,
      () => {
        document.getElementById("ven-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const payload = {
            vendorName: document.getElementById("vf-name").value,
            contactPerson: document.getElementById("vf-contact").value,
            phone: document.getElementById("vf-phone").value,
            email: document.getElementById("vf-email").value,
            address: document.getElementById("vf-addr").value,
          };
          try {
            if (existing) {
              await api.updateVendor(existing.vendorId, payload);
              showToast("Vendor updated.", "success");
            } else {
              await api.createVendor(payload);
              showToast("Vendor created.", "success");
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
