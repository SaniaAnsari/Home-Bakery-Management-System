
package com.bakery.service;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Ingredient;
import com.bakery.repository.IngredientRepository;
import com.bakery.repository.InventoryRepository;
import com.bakery.repository.PurchaseItemRepository;
import com.bakery.repository.RecipeIngredientRepository;

@Service
public class IngredientService {

    private final IngredientRepository repository;
    private final InventoryRepository inventoryRepository;
    private final RecipeIngredientRepository recipeIngredientRepository;
    private final PurchaseItemRepository purchaseItemRepository;

    public IngredientService(
            IngredientRepository repository,
            InventoryRepository inventoryRepository,
            RecipeIngredientRepository recipeIngredientRepository,
            PurchaseItemRepository purchaseItemRepository) {
        this.repository = repository;
        this.inventoryRepository = inventoryRepository;
        this.recipeIngredientRepository = recipeIngredientRepository;
        this.purchaseItemRepository = purchaseItemRepository;
    }

    public List<Ingredient> getAll() {
        return repository.findAll();
    }

    public Optional<Ingredient> getById(Integer id) {
        return repository.findById(id);
    }

    @Transactional
    public Ingredient save(Ingredient ingredient) {
        if (ingredient.getIngredientName() == null
                || ingredient.getIngredientName().trim().isEmpty()) {
            throw new IllegalArgumentException("Ingredient name is required.");
        }

        if (ingredient.getUnit() == null
                || ingredient.getUnit().trim().isEmpty()) {
            throw new IllegalArgumentException("Ingredient unit is required.");
        }

        ingredient.setIngredientName(ingredient.getIngredientName().trim());
        ingredient.setUnit(ingredient.getUnit().trim());

        return repository.save(ingredient);
    }

    @Transactional
    public void delete(Integer id) {
        Ingredient ingredient = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Ingredient not found."));

        if (recipeIngredientRepository.existsByIngredient_IngredientId(id)) {
            throw new IllegalStateException(
                    "Cannot delete ingredient because recipes use it.");
        }

        if (purchaseItemRepository.existsByIngredient_IngredientId(id)) {
            throw new IllegalStateException(
                    "Cannot delete ingredient because purchase history uses it.");
        }

        if (inventoryRepository.existsById(id)) {
            throw new IllegalStateException(
                    "Delete its inventory record first, after checking stock.");
        }

        repository.delete(ingredient);
    }
}
