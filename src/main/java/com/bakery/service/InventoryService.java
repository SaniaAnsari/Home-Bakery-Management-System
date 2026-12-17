
package com.bakery.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Ingredient;
import com.bakery.entity.Inventory;
import com.bakery.repository.IngredientRepository;
import com.bakery.repository.InventoryRepository;

@Service
public class InventoryService {

    private final InventoryRepository repository;
    private final IngredientRepository ingredientRepository;

    public InventoryService(InventoryRepository repository,
                             IngredientRepository ingredientRepository) {
        this.repository = repository;
        this.ingredientRepository = ingredientRepository;
    }

    public List<Inventory> getAll() {
        return repository.findAll();
    }

    public Optional<Inventory> getById(Integer id) {
        return repository.findById(id);
    }

    public List<Inventory> getLowStock() {
        return repository.findAll().stream()
                .filter(i -> i.getAvailableQuantity()
                        .compareTo(i.getMinimumQuantity()) <= 0)
                .collect(Collectors.toList());
    }

    @Transactional
    public Inventory save(Inventory inventory) {
        if (inventory.getIngredient() == null
                || inventory.getIngredient().getIngredientId() == null) {
            throw new IllegalArgumentException("Ingredient ID is required.");
        }

        Integer ingredientId = inventory.getIngredient().getIngredientId();

        Ingredient ingredient = ingredientRepository.findById(ingredientId)
                .orElseThrow(() -> new RuntimeException("Ingredient not found."));

        if (inventory.getAvailableQuantity() == null
                || inventory.getAvailableQuantity().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Available stock cannot be negative.");
        }

        if (inventory.getMinimumQuantity() == null
                || inventory.getMinimumQuantity().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Minimum stock cannot be negative.");
        }

        Inventory existing = repository.findById(ingredientId)
                .orElse(new Inventory());

        existing.setIngredient(ingredient);
        existing.setAvailableQuantity(inventory.getAvailableQuantity());
        existing.setMinimumQuantity(inventory.getMinimumQuantity());

        return repository.save(existing);
    }

    @Transactional
    public void delete(Integer id) {
        Inventory inventory = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Inventory record not found."));

        repository.delete(inventory);
    }
}
