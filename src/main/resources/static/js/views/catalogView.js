import { api } from "../api.js";
import { closeModal, escapeHtml, formatMoney, openModal, showToast } from "../ui.js";

export async function renderProducts(container) {
  let products = [];
  let categories = [];
  let recipes = [];

  async function refresh() {
    try {
      [products, categories, recipes] = await Promise.all([
        api.getProducts(),
        api.getCategories(),
        api.getRecipes(),
      ]);
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    container.innerHTML = `
      <div class="split-grid">
        <div class="panel">
          <div class="panel-header">
            <h3>Products (${products.length})</h3>
            <button id="btn-new-product" class="btn btn-primary btn-sm" type="button">+ New Product</button>
          </div>
          ${
            products.length === 0
              ? `<div class="empty-state">No products added yet.</div>`
              : `<div class="table-wrap">
                  <table>
                    <thead>
                      <tr><th>Name</th><th>Variant</th><th>Price</th><th>Category</th><th>Recipe</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      ${products
                        .map(
                          (p) => `
                        <tr>
                          <td><strong>${escapeHtml(p.productName)}</strong></td>
                          <td>${escapeHtml(p.variant)}</td>
                          <td>${formatMoney(p.sellingPrice)}</td>
                          <td>${escapeHtml(p.category?.categoryName || "—")}</td>
                          <td>${escapeHtml(p.recipe?.recipeName || "—")}</td>
                          <td class="btn-group">
                            <button class="btn btn-outline btn-sm btn-edit-prod" data-id="${p.productId}" type="button">Edit</button>
                            <button class="btn btn-danger btn-sm btn-del-prod" data-id="${p.productId}" type="button">Delete</button>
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
            <h3>Categories (${categories.length})</h3>
            <button id="btn-new-cat" class="btn btn-primary btn-sm" type="button">+ New Category</button>
          </div>
          ${
            categories.length === 0
              ? `<div class="empty-state">No categories yet.</div>`
              : `<div class="table-wrap">
                  <table>
                    <thead><tr><th>Name</th><th>Description</th><th>Actions</th></tr></thead>
                    <tbody>
                      ${categories
                        .map(
                          (c) => `
                        <tr>
                          <td><strong>${escapeHtml(c.categoryName)}</strong></td>
                          <td>${escapeHtml(c.description || "—")}</td>
                          <td class="btn-group">
                            <button class="btn btn-outline btn-sm btn-edit-cat" data-id="${c.categoryId}" type="button">Edit</button>
                            <button class="btn btn-danger btn-sm btn-del-cat" data-id="${c.categoryId}" type="button">Delete</button>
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

    document.getElementById("btn-new-product").addEventListener("click", () => openProductModal());
    document.getElementById("btn-new-cat").addEventListener("click", () => openCategoryModal());

    container.querySelectorAll(".btn-edit-prod").forEach((b) =>
      b.addEventListener("click", () => {
        const p = products.find((x) => x.productId === Number(b.dataset.id));
        if (p) openProductModal(p);
      })
    );
    container.querySelectorAll(".btn-del-prod").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this product?")) return;
        try {
          await api.deleteProduct(b.dataset.id);
          showToast("Product deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );

    container.querySelectorAll(".btn-edit-cat").forEach((b) =>
      b.addEventListener("click", () => {
        const c = categories.find((x) => x.categoryId === Number(b.dataset.id));
        if (c) openCategoryModal(c);
      })
    );
    container.querySelectorAll(".btn-del-cat").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this category?")) return;
        try {
          await api.deleteCategory(b.dataset.id);
          showToast("Category deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );
  }

  function openProductModal(existing = null) {
    if (recipes.length === 0) {
      showToast("Please create a Recipe first (Products require a Recipe).", "warning");
      return;
    }
    openModal(
      existing ? "Edit Product" : "New Product",
      `
      <form id="prod-form">
        <div class="form-row">
          <div class="form-group">
            <label for="pf-name">Product Name</label>
            <input id="pf-name" type="text" value="${escapeHtml(existing?.productName || "")}" required />
          </div>
          <div class="form-group">
            <label for="pf-variant">Variant / Size</label>
            <input id="pf-variant" type="text" placeholder="e.g. 1 Pound" value="${escapeHtml(existing?.variant || "")}" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="pf-price">Selling Price</label>
            <input id="pf-price" type="number" step="0.01" min="0.01" value="${escapeHtml(existing?.sellingPrice || "")}" required />
          </div>
          <div class="form-group">
            <label for="pf-cat">Category (optional)</label>
            <select id="pf-cat">
              <option value="">None</option>
              ${categories
                .map(
                  (c) =>
                    `<option value="${c.categoryId}" ${existing?.category?.categoryId === c.categoryId ? "selected" : ""}>${escapeHtml(c.categoryName)}</option>`
                )
                .join("")}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label for="pf-recipe">Linked Recipe</label>
          <select id="pf-recipe" required>
            ${recipes
              .map(
                (r) =>
                  `<option value="${r.recipeId}" ${existing?.recipe?.recipeId === r.recipeId ? "selected" : ""}>${escapeHtml(r.recipeName)}</option>`
              )
              .join("")}
          </select>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save Product" : "Create Product"}</button>
      </form>
      `,
      () => {
        document.getElementById("prod-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const catId = document.getElementById("pf-cat").value;
          const payload = {
            productName: document.getElementById("pf-name").value,
            variant: document.getElementById("pf-variant").value,
            sellingPrice: Number(document.getElementById("pf-price").value),
            recipe: { recipeId: Number(document.getElementById("pf-recipe").value) },
            category: catId ? { categoryId: Number(catId) } : null,
          };
          try {
            if (existing) {
              await api.updateProduct(existing.productId, payload);
              showToast("Product updated.", "success");
            } else {
              await api.createProduct(payload);
              showToast("Product created.", "success");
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

  function openCategoryModal(existing = null) {
    openModal(
      existing ? "Edit Category" : "New Category",
      `
      <form id="cat-form">
        <div class="form-group">
          <label for="cf-name">Category Name</label>
          <input id="cf-name" type="text" value="${escapeHtml(existing?.categoryName || "")}" required />
        </div>
        <div class="form-group">
          <label for="cf-desc">Description</label>
          <textarea id="cf-desc" rows="3">${escapeHtml(existing?.description || "")}</textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save Category" : "Create Category"}</button>
      </form>
      `,
      () => {
        document.getElementById("cat-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const payload = {
            categoryName: document.getElementById("cf-name").value,
            description: document.getElementById("cf-desc").value,
          };
          try {
            if (existing) {
              await api.updateCategory(existing.categoryId, payload);
              showToast("Category updated.", "success");
            } else {
              await api.createCategory(payload);
              showToast("Category created.", "success");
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

export async function renderRecipes(container) {
  let recipes = [];
  let recipeIngredients = [];
  let ingredients = [];
  let selectedRecipeId = null;

  async function refresh() {
    try {
      [recipes, recipeIngredients, ingredients] = await Promise.all([
        api.getRecipes(),
        api.getRecipeIngredients(),
        api.getIngredients(),
      ]);
      if (selectedRecipeId && !recipes.some((r) => r.recipeId === selectedRecipeId)) {
        selectedRecipeId = null;
      }
      if (!selectedRecipeId && recipes.length > 0) {
        selectedRecipeId = recipes[0].recipeId;
      }
      draw();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function draw() {
    const selected = recipes.find((r) => r.recipeId === selectedRecipeId) || null;
    const mapped = selected
      ? recipeIngredients.filter((ri) => ri.recipe?.recipeId === selected.recipeId)
      : [];

    container.innerHTML = `
      <div class="split-grid">
        <div class="panel">
          <div class="panel-header">
            <h3>Recipes (${recipes.length})</h3>
            <button id="btn-new-recipe" class="btn btn-primary btn-sm" type="button">+ New Recipe</button>
          </div>
          ${
            recipes.length === 0
              ? `<div class="empty-state">No recipes yet.</div>`
              : `<div class="table-wrap">
                  <table>
                    <thead><tr><th>Name</th><th>Prep (m)</th><th>Bake (m)</th><th>Actions</th></tr></thead>
                    <tbody>
                      ${recipes
                        .map(
                          (r) => `
                        <tr class="recipe-row ${r.recipeId === selectedRecipeId ? "selected-row" : ""}" data-id="${r.recipeId}" style="cursor:pointer;">
                          <td><strong>${escapeHtml(r.recipeName)}</strong></td>
                          <td>${escapeHtml(r.preparationTime ?? "—")}</td>
                          <td>${escapeHtml(r.bakingTime ?? "—")}</td>
                          <td class="btn-group">
                            <button class="btn btn-outline btn-sm btn-edit-rec" data-id="${r.recipeId}" type="button">Edit</button>
                            <button class="btn btn-danger btn-sm btn-del-rec" data-id="${r.recipeId}" type="button">Delete</button>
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
            <h3>${selected ? `Ingredients for ${escapeHtml(selected.recipeName)}` : "Recipe Ingredients"}</h3>
            ${selected ? `<button id="btn-add-ri" class="btn btn-primary btn-sm" type="button">+ Add / Update Ingredient</button>` : ""}
          </div>
          ${
            !selected
              ? `<div class="empty-state">Select a recipe to manage its ingredients.</div>`
              : mapped.length === 0
              ? `<div class="empty-state">No ingredients assigned to this recipe yet.</div>`
              : `<div class="table-wrap">
                  <table>
                    <thead><tr><th>Ingredient</th><th>Quantity</th><th>Unit</th><th></th></tr></thead>
                    <tbody>
                      ${mapped
                        .map(
                          (ri) => `
                        <tr>
                          <td>${escapeHtml(ri.ingredient?.ingredientName || "")}</td>
                          <td><strong>${escapeHtml(ri.quantity)}</strong></td>
                          <td>${escapeHtml(ri.ingredient?.unit || "")}</td>
                          <td>
                            <button class="btn btn-danger btn-sm btn-del-ri" data-rid="${ri.recipe.recipeId}" data-iid="${ri.ingredient.ingredientId}" type="button">Remove</button>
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

    document.getElementById("btn-new-recipe").addEventListener("click", () => openRecipeModal());
    document.getElementById("btn-add-ri")?.addEventListener("click", () => openRecipeIngredientModal(selected));

    container.querySelectorAll(".recipe-row").forEach((row) =>
      row.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        selectedRecipeId = Number(row.dataset.id);
        draw();
      })
    );

    container.querySelectorAll(".btn-edit-rec").forEach((b) =>
      b.addEventListener("click", () => {
        const r = recipes.find((x) => x.recipeId === Number(b.dataset.id));
        if (r) openRecipeModal(r);
      })
    );
    container.querySelectorAll(".btn-del-rec").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Delete this recipe?")) return;
        try {
          await api.deleteRecipe(b.dataset.id);
          showToast("Recipe deleted.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );

    container.querySelectorAll(".btn-del-ri").forEach((b) =>
      b.addEventListener("click", async () => {
        try {
          await api.deleteRecipeIngredient(b.dataset.rid, b.dataset.iid);
          showToast("Ingredient removed from recipe.", "success");
          await refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      })
    );
  }

  function openRecipeModal(existing = null) {
    openModal(
      existing ? "Edit Recipe" : "New Recipe",
      `
      <form id="rec-form">
        <div class="form-group">
          <label for="rf-name">Recipe Name</label>
          <input id="rf-name" type="text" value="${escapeHtml(existing?.recipeName || "")}" required />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="rf-prep">Preparation Time (mins)</label>
            <input id="rf-prep" type="number" min="0" value="${escapeHtml(existing?.preparationTime ?? "")}" />
          </div>
          <div class="form-group">
            <label for="rf-bake">Baking Time (mins)</label>
            <input id="rf-bake" type="number" min="0" value="${escapeHtml(existing?.bakingTime ?? "")}" />
          </div>
        </div>
        <div class="form-group">
          <label for="rf-desc">Description</label>
          <textarea id="rf-desc" rows="3">${escapeHtml(existing?.description || "")}</textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? "Save Recipe" : "Create Recipe"}</button>
      </form>
      `,
      () => {
        document.getElementById("rec-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const prep = document.getElementById("rf-prep").value;
          const bake = document.getElementById("rf-bake").value;
          const payload = {
            recipeName: document.getElementById("rf-name").value,
            preparationTime: prep !== "" ? Number(prep) : null,
            bakingTime: bake !== "" ? Number(bake) : null,
            description: document.getElementById("rf-desc").value,
          };
          try {
            if (existing) {
              await api.updateRecipe(existing.recipeId, payload);
              showToast("Recipe updated.", "success");
            } else {
              const created = await api.createRecipe(payload);
              selectedRecipeId = created.recipeId;
              showToast("Recipe created.", "success");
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

  function openRecipeIngredientModal(recipe) {
    if (ingredients.length === 0) {
      showToast("Please create ingredients first.", "warning");
      return;
    }
    openModal(
      `Assign Ingredient to ${recipe.recipeName}`,
      `
      <form id="ri-form">
        <div class="form-group">
          <label for="ri-ing">Ingredient</label>
          <select id="ri-ing" required>
            ${ingredients
              .map((i) => `<option value="${i.ingredientId}">${escapeHtml(i.ingredientName)} (${escapeHtml(i.unit)})</option>`)
              .join("")}
          </select>
        </div>
        <div class="form-group">
          <label for="ri-qty">Quantity Needed Per Unit</label>
          <input id="ri-qty" type="number" step="0.001" min="0.001" required />
        </div>
        <button type="submit" class="btn btn-primary btn-block">Save Ingredient Requirement</button>
      </form>
      `,
      () => {
        document.getElementById("ri-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          try {
            await api.saveRecipeIngredient({
              recipe: { recipeId: recipe.recipeId },
              ingredient: { ingredientId: Number(document.getElementById("ri-ing").value) },
              quantity: Number(document.getElementById("ri-qty").value),
            });
            showToast("Recipe ingredient saved.", "success");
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
