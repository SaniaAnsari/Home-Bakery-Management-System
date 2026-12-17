
package com.bakery.service;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Recipe;
import com.bakery.repository.OrderItemRepository;
import com.bakery.repository.ProductRepository;
import com.bakery.repository.RecipeIngredientRepository;
import com.bakery.repository.RecipeRepository;

@Service
public class RecipeService {

    private final RecipeRepository recipeRepository;
    private final ProductRepository productRepository;
    private final OrderItemRepository orderItemRepository;
    private final RecipeIngredientRepository recipeIngredientRepository;

    public RecipeService(
            RecipeRepository recipeRepository,
            ProductRepository productRepository,
            OrderItemRepository orderItemRepository,
            RecipeIngredientRepository recipeIngredientRepository) {
        this.recipeRepository = recipeRepository;
        this.productRepository = productRepository;
        this.orderItemRepository = orderItemRepository;
        this.recipeIngredientRepository = recipeIngredientRepository;
    }

    public List<Recipe> getAllRecipes() {
        return recipeRepository.findAll();
    }

    public Optional<Recipe> getRecipeById(Integer id) {
        return recipeRepository.findById(id);
    }

    @Transactional
    public Recipe saveRecipe(Recipe recipe) {
        if (recipe.getRecipeName() == null
                || recipe.getRecipeName().trim().isEmpty()) {
            throw new IllegalArgumentException("Recipe name is required.");
        }

        if (recipe.getPreparationTime() != null
                && recipe.getPreparationTime() < 0) {
            throw new IllegalArgumentException(
                    "Preparation time cannot be negative.");
        }

        if (recipe.getBakingTime() != null
                && recipe.getBakingTime() < 0) {
            throw new IllegalArgumentException(
                    "Baking time cannot be negative.");
        }

        if (recipe.getRecipeId() != null
                && orderItemRepository.existsActiveOrderUsingRecipe(
                        recipe.getRecipeId())) {
            throw new IllegalStateException(
                    "Recipe cannot be edited while an order using it is active.");
        }

        recipe.setRecipeName(recipe.getRecipeName().trim());
        return recipeRepository.save(recipe);
    }

    @Transactional
    public void deleteRecipe(Integer id) {
        Recipe recipe = recipeRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Recipe not found."));

        if (orderItemRepository.existsActiveOrderUsingRecipe(id)) {
            throw new IllegalStateException(
                    "Cannot delete recipe while an order using it is active.");
        }

        if (productRepository.existsByRecipe_RecipeId(id)) {
            throw new IllegalStateException(
                    "Cannot delete recipe because products are linked to it.");
        }

        recipeIngredientRepository.deleteAll(
                recipeIngredientRepository.findByRecipe_RecipeId(id));

        recipeRepository.delete(recipe);
    }
}
