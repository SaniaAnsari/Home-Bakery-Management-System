
package com.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.Recipe;

public interface RecipeRepository extends JpaRepository<Recipe, Integer> {
    boolean existsByRecipeNameIgnoreCase(String recipeName);
}
