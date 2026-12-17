
package com.bakery.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.RecipeIngredient;
import com.bakery.entity.RecipeIngredientId;

public interface RecipeIngredientRepository
        extends JpaRepository<RecipeIngredient, RecipeIngredientId> {

    List<RecipeIngredient> findByRecipe_RecipeId(Integer recipeId);

    boolean existsByIngredient_IngredientId(Integer ingredientId);

    boolean existsByRecipe_RecipeId(Integer recipeId);
}
