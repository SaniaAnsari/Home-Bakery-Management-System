const TOKEN_KEY = "sweetcrust_token";
const USER_KEY = "sweetcrust_user";

let onUnauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorizedHandler = handler;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getSavedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const token = getToken();
  if (token && !options.skipAuth) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!res.ok) {
    if (res.status === 401 && !options.skipAuth && onUnauthorizedHandler) {
      onUnauthorizedHandler();
    }
    const msg = data?.message || data?.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return data;
}

export const api = {
  ownerExists: () => request("/api/users/exists", { skipAuth: true }),
  registerOwner: (body) => request("/api/users", { method: "POST", body, skipAuth: true }),
  login: (body) => request("/api/users/login", { method: "POST", body, skipAuth: true }),
  forgotPassword: (body) => request("/api/users/forgot-password", { method: "POST", body, skipAuth: true }),
  updateUser: (id, body) => request(`/api/users/${id}`, { method: "PUT", body }),

  getDashboardSummary: (startDate, endDate) => {
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    const qs = params.toString();
    return request(`/api/dashboard/summary${qs ? "?" + qs : ""}`);
  },

  // Categories & Products
  getCategories: () => request("/api/categories"),
  createCategory: (body) => request("/api/categories", { method: "POST", body }),
  updateCategory: (id, body) => request(`/api/categories/${id}`, { method: "PUT", body }),
  deleteCategory: (id) => request(`/api/categories/${id}`, { method: "DELETE" }),

  getProducts: () => request("/api/products"),
  createProduct: (body) => request("/api/products", { method: "POST", body }),
  updateProduct: (id, body) => request(`/api/products/${id}`, { method: "PUT", body }),
  deleteProduct: (id) => request(`/api/products/${id}`, { method: "DELETE" }),

  // Recipes & Ingredients
  getRecipes: () => request("/api/recipes"),
  createRecipe: (body) => request("/api/recipes", { method: "POST", body }),
  updateRecipe: (id, body) => request(`/api/recipes/${id}`, { method: "PUT", body }),
  deleteRecipe: (id) => request(`/api/recipes/${id}`, { method: "DELETE" }),

  getRecipeIngredients: () => request("/api/recipe-ingredients"),
  saveRecipeIngredient: (body) => request("/api/recipe-ingredients", { method: "POST", body }),
  deleteRecipeIngredient: (recipeId, ingredientId) =>
    request(`/api/recipe-ingredients/${recipeId}/${ingredientId}`, { method: "DELETE" }),

  getIngredients: () => request("/api/ingredients"),
  createIngredient: (body) => request("/api/ingredients", { method: "POST", body }),
  updateIngredient: (id, body) => request(`/api/ingredients/${id}`, { method: "PUT", body }),
  deleteIngredient: (id) => request(`/api/ingredients/${id}`, { method: "DELETE" }),

  getInventory: () => request("/api/inventory"),
  getLowStock: () => request("/api/inventory/low-stock"),
  saveInventory: (body) => request("/api/inventory", { method: "POST", body }),
  deleteInventory: (id) => request(`/api/inventory/${id}`, { method: "DELETE" }),

  // Vendors & Purchases
  getVendors: () => request("/api/vendors"),
  createVendor: (body) => request("/api/vendors", { method: "POST", body }),
  updateVendor: (id, body) => request(`/api/vendors/${id}`, { method: "PUT", body }),
  deleteVendor: (id) => request(`/api/vendors/${id}`, { method: "DELETE" }),

  getPurchases: () => request("/api/purchases"),
  createPurchase: (body) => request("/api/purchases", { method: "POST", body }),
  updatePurchase: (id, body) => request(`/api/purchases/${id}`, { method: "PUT", body }),
  deletePurchase: (id) => request(`/api/purchases/${id}`, { method: "DELETE" }),

  getPurchaseItems: () => request("/api/purchase-items"),
  createPurchaseItem: (body) => request("/api/purchase-items", { method: "POST", body }),
  updatePurchaseItem: (id, body) => request(`/api/purchase-items/${id}`, { method: "PUT", body }),
  deletePurchaseItem: (id) => request(`/api/purchase-items/${id}`, { method: "DELETE" }),

  // Customers & Orders
  getCustomers: () => request("/api/customers"),
  createCustomer: (body) => request("/api/customers", { method: "POST", body }),
  updateCustomer: (id, body) => request(`/api/customers/${id}`, { method: "PUT", body }),
  deleteCustomer: (id) => request(`/api/customers/${id}`, { method: "DELETE" }),

  getOrders: () => request("/api/orders"),
  createOrder: (body) => request("/api/orders", { method: "POST", body }),
  updateOrder: (id, body) => request(`/api/orders/${id}`, { method: "PUT", body }),
  confirmOrder: (id) => request(`/api/orders/${id}/confirm`, { method: "POST" }),
  cancelOrder: (id) => request(`/api/orders/${id}/cancel`, { method: "POST" }),
  updateOrderStatus: (id, status) =>
    request(`/api/orders/${id}/status`, { method: "PUT", body: { status } }),
  deleteOrder: (id) => request(`/api/orders/${id}`, { method: "DELETE" }),

  getOrderItems: () => request("/api/order-items"),
  createOrderItem: (body) => request("/api/order-items", { method: "POST", body }),
  updateOrderItem: (id, body) => request(`/api/order-items/${id}`, { method: "PUT", body }),
  deleteOrderItem: (id) => request(`/api/order-items/${id}`, { method: "DELETE" }),

  // Payments, Deliveries & Expenses
  getPayments: () => request("/api/payments"),
  createPayment: (body) => request("/api/payments", { method: "POST", body }),
  updatePayment: (id, body) => request(`/api/payments/${id}`, { method: "PUT", body }),
  deletePayment: (id) => request(`/api/payments/${id}`, { method: "DELETE" }),

  getDeliveries: () => request("/api/deliveries"),
  createDelivery: (body) => request("/api/deliveries", { method: "POST", body }),
  updateDelivery: (id, body) => request(`/api/deliveries/${id}`, { method: "PUT", body }),
  deleteDelivery: (id) => request(`/api/deliveries/${id}`, { method: "DELETE" }),

  getExpenses: () => request("/api/expenses"),
  createExpense: (body) => request("/api/expenses", { method: "POST", body }),
  updateExpense: (id, body) => request(`/api/expenses/${id}`, { method: "PUT", body }),
  deleteExpense: (id) => request(`/api/expenses/${id}`, { method: "DELETE" }),
};
