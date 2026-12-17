
package com.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.Product;

public interface ProductRepository extends JpaRepository<Product, Integer> {
    boolean existsByCategory_CategoryId(Integer categoryId);
    boolean existsByRecipe_RecipeId(Integer recipeId);
    boolean existsByProductNameIgnoreCaseAndVariantIgnoreCase(
            String productName, String variant);
}
