import {
  api,
  clearAuth,
  getSavedUser,
  getToken,
  saveAuth,
  setUnauthorizedHandler,
} from "./api.js";
import { closeModal, escapeHtml, openModal, showToast } from "./ui.js";
import { renderDashboard, renderReports } from "./views/dashboardView.js";
import { renderOrders } from "./views/ordersView.js";
import { renderProducts, renderRecipes } from "./views/catalogView.js";
import {
  renderIngredients,
  renderInventory,
  renderPurchases,
  renderVendors,
} from "./views/inventoryPurchasesView.js";
import {
  renderCustomers,
  renderDelivery,
  renderExpenses,
  renderPayments,
} from "./views/operationsView.js";

let currentView = "dashboard";

const authScreen = document.getElementById("auth-screen");
const appShell = document.getElementById("app-shell");
const mainContent = document.getElementById("main-content");
const sidebar = document.getElementById("sidebar");

const VIEW_META = {
  dashboard: {
    title: "Dashboard",
    render: (container) => renderDashboard(container, navigateTo),
  },
  orders: {
    title: "Orders",
    render: renderOrders,
  },
  products: {
    title: "Products",
    render: renderProducts,
  },
  customers: {
    title: "Customers",
    render: renderCustomers,
  },
  inventory: {
    title: "Inventory",
    render: (container) => renderInventory(container, navigateTo),
  },
  ingredients: {
    title: "Ingredients",
    render: renderIngredients,
  },
  recipes: {
    title: "Recipes",
    render: renderRecipes,
  },
  vendors: {
    title: "Vendors",
    render: renderVendors,
  },
  purchases: {
    title: "Purchases",
    render: renderPurchases,
  },
  payments: {
    title: "Payments",
    render: renderPayments,
  },
  expenses: {
    title: "Expenses",
    render: renderExpenses,
  },
  delivery: {
    title: "Delivery",
    render: renderDelivery,
  },
  reports: {
    title: "Reports",
    render: renderReports,
  },
  settings: {
    title: "Settings",
    render: renderSettingsView,
  },
};

function setAuthView(view) {
  const loginView = document.getElementById("login-view");
  const forgotView = document.getElementById("forgot-view");
  const registerView = document.getElementById("register-view");
  const tabLogin = document.getElementById("tab-auth-login");
  const tabSignup = document.getElementById("tab-auth-signup");

  loginView.classList.toggle("hidden", view !== "login");
  forgotView.classList.toggle("hidden", view !== "forgot");
  registerView.classList.toggle("hidden", view !== "register");

  if (tabLogin && tabSignup) {
    tabLogin.classList.toggle("active", view === "login" || view === "forgot");
    tabSignup.classList.toggle("active", view === "register");
  }
}

async function showAuthScreen() {
  appShell.classList.add("hidden");
  authScreen.classList.remove("hidden");

  const notice = document.getElementById("setup-exists-notice");
  const regSubmit = document.querySelector("#register-form button[type='submit']");

  try {
    const res = await api.ownerExists();
    if (res.ownerExists) {
      notice?.classList.remove("hidden");
      if (regSubmit) regSubmit.disabled = true;
      setAuthView("login");
    } else {
      notice?.classList.add("hidden");
      if (regSubmit) regSubmit.disabled = false;
      setAuthView("register");
    }
  } catch {
    notice?.classList.add("hidden");
    if (regSubmit) regSubmit.disabled = false;
    setAuthView("login");
  }
}

function showAppShell() {
  authScreen.classList.add("hidden");
  appShell.classList.remove("hidden");
  const user = getSavedUser();
  document.getElementById("owner-badge").textContent = user?.ownerName || user?.username || "Admin";
  navigateTo(currentView);
}

export async function navigateTo(viewKey) {
  const meta = VIEW_META[viewKey] || VIEW_META.dashboard;
  currentView = viewKey in VIEW_META ? viewKey : "dashboard";

  document.getElementById("page-title").textContent = meta.title;

  document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === currentView);
  });

  sidebar.classList.remove("open");
  await meta.render(mainContent);
}

function renderSettingsView(container) {
  const user = getSavedUser();
  if (!user) return;
  container.innerHTML = `
    <div class="panel" style="max-width: 560px;">
      <div class="panel-header">
        <h3>Owner Account Settings</h3>
      </div>
      <form id="settings-profile-form">
        <div class="form-group">
          <label for="st-name">Owner Name</label>
          <input id="st-name" type="text" value="${escapeHtml(user.ownerName || "")}" required />
        </div>
        <div class="form-group">
          <label for="st-username">Username</label>
          <input id="st-username" type="text" value="${escapeHtml(user.username || "")}" required />
        </div>
        <div class="form-group">
          <label for="st-email">Email</label>
          <input id="st-email" type="email" value="${escapeHtml(user.email || "")}" />
        </div>
        <div class="form-group">
          <label for="st-pass">New Password (leave blank to keep current)</label>
          <input id="st-pass" type="password" minlength="8" placeholder="Optional new password" />
        </div>
        <button type="submit" class="btn btn-primary">Save Changes</button>
      </form>
    </div>
  `;

  document.getElementById("settings-profile-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const pass = document.getElementById("st-pass").value;
    const payload = {
      ownerName: document.getElementById("st-name").value,
      username: document.getElementById("st-username").value,
      email: document.getElementById("st-email").value,
      passwordHash: pass ? pass : null,
    };
    try {
      const updated = await api.updateUser(user.userId, payload);
      saveAuth(getToken(), updated);
      document.getElementById("owner-badge").textContent = updated.ownerName || updated.username || "Admin";
      showToast("Profile updated. Re-login if username changed.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

function openOwnerProfileModal() {
  const user = getSavedUser();
  if (!user) return;
  openModal(
    "Owner Profile",
    `
    <form id="profile-form">
      <div class="form-group">
        <label for="pr-name">Owner Name</label>
        <input id="pr-name" type="text" value="${escapeHtml(user.ownerName || "")}" required />
      </div>
      <div class="form-group">
        <label for="pr-username">Username</label>
        <input id="pr-username" type="text" value="${escapeHtml(user.username || "")}" required />
      </div>
      <div class="form-group">
        <label for="pr-email">Email</label>
        <input id="pr-email" type="email" value="${escapeHtml(user.email || "")}" />
      </div>
      <div class="form-group">
        <label for="pr-pass">New Password (leave blank to keep current)</label>
        <input id="pr-pass" type="password" minlength="8" placeholder="Optional new password" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">Update Profile</button>
    </form>
    `,
    () => {
      document.getElementById("profile-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const pass = document.getElementById("pr-pass").value;
        const payload = {
          ownerName: document.getElementById("pr-name").value,
          username: document.getElementById("pr-username").value,
          email: document.getElementById("pr-email").value,
          passwordHash: pass ? pass : null,
        };
        try {
          const updated = await api.updateUser(user.userId, payload);
          saveAuth(getToken(), updated);
          document.getElementById("owner-badge").textContent = updated.ownerName || updated.username || "Admin";
          showToast("Profile updated. Re-login if username changed.", "success");
          closeModal();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    }
  );
}

function bindEvents() {
  setUnauthorizedHandler(() => {
    clearAuth();
    showToast("Session expired. Please sign in again.", "warning");
    showAuthScreen();
  });

  document.getElementById("btn-forgot-password").addEventListener("click", () => {
    const emailVal = document.getElementById("login-username").value;
    if (emailVal) document.getElementById("forgot-identifier").value = emailVal;
    setAuthView("forgot");
  });

  document.getElementById("btn-back-to-login").addEventListener("click", () => setAuthView("login"));
  document.getElementById("btn-show-register")?.addEventListener("click", () => setAuthView("register"));
  document.getElementById("btn-show-login")?.addEventListener("click", () => setAuthView("login"));
  document.getElementById("tab-auth-login")?.addEventListener("click", () => setAuthView("login"));
  document.getElementById("tab-auth-signup")?.addEventListener("click", () => setAuthView("register"));

  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-username").value;
    const password = document.getElementById("login-password").value;
    try {
      const res = await api.login({ email, password });
      saveAuth(res.token, res.user);
      showToast("Welcome back!", "success");
      showAppShell();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("forgot-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const identifier = document.getElementById("forgot-identifier").value;
    const newPassword = document.getElementById("forgot-new-password").value;
    const confirmPassword = document.getElementById("forgot-confirm-password").value;

    if (newPassword !== confirmPassword) {
      showToast("Passwords do not match.", "error");
      return;
    }

    try {
      const res = await api.forgotPassword({ email: identifier, newPassword });
      showToast(res.message || "Password reset successful.", "success");
      document.getElementById("login-username").value = identifier;
      document.getElementById("login-password").value = "";
      document.getElementById("forgot-form").reset();
      setAuthView("login");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("register-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      ownerName: document.getElementById("reg-owner-name").value,
      username: document.getElementById("reg-username").value,
      email: document.getElementById("reg-email").value,
      passwordHash: document.getElementById("reg-password").value,
    };
    try {
      await api.registerOwner(payload);
      showToast("Owner account created! Please log in.", "success");
      document.getElementById("login-username").value = payload.email || payload.username;
      setAuthView("login");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.view));
  });

  document.getElementById("btn-logout").addEventListener("click", () => {
    clearAuth();
    showAuthScreen();
  });

  document.getElementById("btn-owner-profile").addEventListener("click", openOwnerProfileModal);

  document.getElementById("btn-notifications").addEventListener("click", () => {
    navigateTo("inventory");
  });

  document.getElementById("global-search").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const q = e.target.value.trim().toLowerCase();
    if (!q) return;
    if (q.includes("order")) navigateTo("orders");
    else if (q.includes("cust")) navigateTo("customers");
    else if (q.includes("prod")) navigateTo("products");
    else if (q.includes("inv") || q.includes("stock")) navigateTo("inventory");
    else if (q.includes("rec")) navigateTo("recipes");
    else if (q.includes("exp")) navigateTo("expenses");
    else if (q.includes("deliv")) navigateTo("delivery");
    else if (q.includes("rep")) navigateTo("reports");
    else navigateTo("orders");
  });

  document.getElementById("btn-menu-toggle").addEventListener("click", () => {
    sidebar.classList.toggle("open");
  });

  document.getElementById("modal-close").addEventListener("click", closeModal);
  document.getElementById("modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });
}

bindEvents();
if (getToken() && getSavedUser()) {
  showAppShell();
} else {
  showAuthScreen();
}
