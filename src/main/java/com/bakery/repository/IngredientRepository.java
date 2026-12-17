
package com.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.Ingredient;

public interface IngredientRepository extends JpaRepository<Ingredient, Integer> {
    boolean existsByIngredientNameIgnoreCase(String ingredientName);
}
