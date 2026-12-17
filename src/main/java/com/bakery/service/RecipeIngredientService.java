
package com.bakery.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Ingredient;
import com.bakery.entity.Recipe;
import com.bakery.entity.RecipeIngredient;
import com.bakery.entity.RecipeIngredientId;
import com.bakery.repository.IngredientRepository;
import com.bakery.repository.OrderItemRepository;
import com.bakery.repository.RecipeIngredientRepository;
import com.bakery.repository.RecipeRepository;

@Service
public class RecipeIngredientService {

    private final RecipeIngredientRepository repository;
    private final RecipeRepository recipeRepository;
    private final IngredientRepository ingredientRepository;
    private final OrderItemRepository orderItemRepository;

    public RecipeIngredientService(
            RecipeIngredientRepository repository,
            RecipeRepository recipeRepository,
            IngredientRepository ingredientRepository,
            OrderItemRepository orderItemRepository) {
        this.repository = repository;
        this.recipeRepository = recipeRepository;
        this.ingredientRepository = ingredientRepository;
        this.orderItemRepository = orderItemRepository;
    }

    public List<RecipeIngredient> getAll() {
        return repository.findAll();
    }

    public Optional<RecipeIngredient> getById(RecipeIngredientId id) {
        return repository.findById(id);
    }

    private void checkRecipeModification(Integer recipeId) {
        if (orderItemRepository.existsActiveOrderUsingRecipe(recipeId)) {
            throw new IllegalStateException(
                    "Recipe ingredients cannot be changed while an order "
                    + "using this recipe is Confirmed, Preparing or Ready.");
        }
    }

    @Transactional
    public RecipeIngredient save(RecipeIngredient item) {
        if (item.getRecipe() == null
                || item.getRecipe().getRecipeId() == null) {
            throw new IllegalArgumentException("Recipe ID is required.");
        }

        if (item.getIngredient() == null
                || item.getIngredient().getIngredientId() == null) {
            throw new IllegalArgumentException("Ingredient ID is required.");
        }

        if (item.getQuantity() == null
                || item.getQuantity().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    "Ingredient quantity must be greater than zero.");
        }

        Integer recipeId = item.getRecipe().getRecipeId();
        Integer ingredientId = item.getIngredient().getIngredientId();

        checkRecipeModification(recipeId);

        Recipe recipe = recipeRepository.findById(recipeId)
                .orElseThrow(() -> new RuntimeException("Recipe not found."));

        Ingredient ingredient = ingredientRepository.findById(ingredientId)
                .orElseThrow(() -> new RuntimeException("Ingredient not found."));

        RecipeIngredientId id = new RecipeIngredientId();
        id.setRecipeId(recipeId);
        id.setIngredientId(ingredientId);

        RecipeIngredient existing = repository.findById(id)
                .orElse(new RecipeIngredient());

        existing.setId(id);
        existing.setRecipe(recipe);
        existing.setIngredient(ingredient);
        existing.setQuantity(item.getQuantity());

        return repository.save(existing);
    }

    @Transactional
    public void delete(RecipeIngredientId id) {
        RecipeIngredient item = repository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Recipe ingredient not found."));

        checkRecipeModification(item.getRecipe().getRecipeId());
        repository.delete(item);
    }
}
