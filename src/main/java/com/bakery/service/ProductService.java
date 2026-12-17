
package com.bakery.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Category;
import com.bakery.entity.Product;
import com.bakery.entity.Recipe;
import com.bakery.repository.CategoryRepository;
import com.bakery.repository.OrderItemRepository;
import com.bakery.repository.ProductRepository;
import com.bakery.repository.RecipeRepository;

@Service
public class ProductService {

    private final ProductRepository repository;
    private final RecipeRepository recipeRepository;
    private final CategoryRepository categoryRepository;
    private final OrderItemRepository orderItemRepository;

    public ProductService(
            ProductRepository repository,
            RecipeRepository recipeRepository,
            CategoryRepository categoryRepository,
            OrderItemRepository orderItemRepository) {

        this.repository = repository;
        this.recipeRepository = recipeRepository;
        this.categoryRepository = categoryRepository;
        this.orderItemRepository = orderItemRepository;
    }

    // Get all products
    public List<Product> getAll() {
        return repository.findAll();
    }

    // Get product by ID
    public Optional<Product> getById(Integer id) {
        return repository.findById(id);
    }

    // Add or update product
    @Transactional
    public Product save(Product product) {

        // Validate product name
        if (product.getProductName() == null
                || product.getProductName().trim().isEmpty()) {

            throw new IllegalArgumentException(
                    "Product name is required.");
        }

        // Validate variant
        if (product.getVariant() == null
                || product.getVariant().trim().isEmpty()) {

            throw new IllegalArgumentException(
                    "Product variant is required.");
        }

        // Validate selling price
        if (product.getSellingPrice() == null
                || product.getSellingPrice()
                        .compareTo(BigDecimal.ZERO) <= 0) {

            throw new IllegalArgumentException(
                    "Selling price must be greater than zero.");
        }

        // Recipe is required
        if (product.getRecipe() == null
                || product.getRecipe().getRecipeId() == null) {

            throw new IllegalArgumentException(
                    "Product recipe is required.");
        }

        Integer recipeId =
                product.getRecipe().getRecipeId();

        // Check recipe exists
        Recipe recipe = recipeRepository.findById(recipeId)
                .orElseThrow(() ->
                        new RuntimeException("Recipe not found."));

        // Protect recipe used by active orders
        if (product.getProductId() != null) {

            Product existing = repository.findById(
                    product.getProductId())
                    .orElseThrow(() ->
                            new RuntimeException("Product not found."));

            Integer oldRecipeId =
                    existing.getRecipe().getRecipeId();

            boolean recipeChanged =
                    !oldRecipeId.equals(recipeId);

            if (recipeChanged
                    && orderItemRepository.existsActiveOrderUsingProduct(
                            product.getProductId())) {

                throw new IllegalStateException(
                        "Product recipe cannot be changed while an order "
                        + "using this product is Confirmed, Preparing or Ready.");
            }
        }

        String productName = product.getProductName().trim();
        String variant = product.getVariant().trim();

        // Prevent duplicate product name + variant
        boolean duplicate =
                repository.existsByProductNameIgnoreCaseAndVariantIgnoreCase(
                        productName, variant);

        if (duplicate) {

            boolean sameRecord = product.getProductId() != null
                    && repository.findById(product.getProductId())
                            .map(existing ->
                                    existing.getProductName()
                                            .equalsIgnoreCase(productName)
                                    && existing.getVariant()
                                            .equalsIgnoreCase(variant))
                            .orElse(false);

            if (!sameRecord) {
                throw new IllegalArgumentException(
                        "This product name and variant already exist.");
            }
        }

        product.setProductName(productName);
        product.setVariant(variant);
        product.setRecipe(recipe);

        // Category is optional
        if (product.getCategory() != null
                && product.getCategory().getCategoryId() != null) {

            Integer categoryId =
                    product.getCategory().getCategoryId();

            Category category = categoryRepository.findById(categoryId)
                    .orElseThrow(() ->
                            new RuntimeException("Category not found."));

            product.setCategory(category);

        } else {
            product.setCategory(null);
        }

        return repository.save(product);
    }

    // Delete product
    @Transactional
    public void delete(Integer id) {

        Product product = repository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Product not found."));

        // Do not delete product with order history
        if (orderItemRepository.existsByProduct_ProductId(id)) {

            throw new IllegalStateException(
                    "Cannot delete product because order history "
                    + "is linked to it.");
        }

        repository.delete(product);
    }
}
