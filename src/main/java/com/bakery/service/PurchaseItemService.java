
package com.bakery.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Ingredient;
import com.bakery.entity.Inventory;
import com.bakery.entity.Purchase;
import com.bakery.entity.PurchaseItem;
import com.bakery.repository.IngredientRepository;
import com.bakery.repository.InventoryRepository;
import com.bakery.repository.PurchaseItemRepository;
import com.bakery.repository.PurchaseRepository;

@Service
public class PurchaseItemService {

    private final PurchaseItemRepository repository;
    private final InventoryRepository inventoryRepository;
    private final IngredientRepository ingredientRepository;
    private final PurchaseRepository purchaseRepository;

    public PurchaseItemService(
            PurchaseItemRepository repository,
            InventoryRepository inventoryRepository,
            IngredientRepository ingredientRepository,
            PurchaseRepository purchaseRepository) {

        this.repository = repository;
        this.inventoryRepository = inventoryRepository;
        this.ingredientRepository = ingredientRepository;
        this.purchaseRepository = purchaseRepository;
    }

    public List<PurchaseItem> getAll() {
        return repository.findAll();
    }

    public Optional<PurchaseItem> getById(Integer id) {
        return repository.findById(id);
    }

    @Transactional
    public PurchaseItem save(PurchaseItem item) {

        if (item.getPurchase() == null
                || item.getPurchase().getPurchaseId() == null) {
            throw new IllegalArgumentException("Purchase is required.");
        }

        if (item.getIngredient() == null
                || item.getIngredient().getIngredientId() == null) {
            throw new IllegalArgumentException("Ingredient is required.");
        }

        if (item.getQuantity() == null
                || item.getQuantity().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    "Quantity must be greater than zero.");
        }

        if (item.getUnitPrice() == null
                || item.getUnitPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    "Unit price must be greater than zero.");
        }

        Purchase purchase = purchaseRepository.findById(
                item.getPurchase().getPurchaseId())
                .orElseThrow(() -> new RuntimeException("Purchase not found."));

        Ingredient newIngredient = ingredientRepository.findById(
                item.getIngredient().getIngredientId())
                .orElseThrow(() -> new RuntimeException("Ingredient not found."));

        BigDecimal quantity = item.getQuantity();
        BigDecimal unitPrice = item.getUnitPrice();
        BigDecimal subtotal = quantity.multiply(unitPrice);

        // Add new purchase item (merge if same ingredient already exists in this purchase)
        if (item.getPurchaseItemId() == null) {
            Optional<PurchaseItem> duplicate = repository
                    .findByPurchase_PurchaseIdAndIngredient_IngredientId(
                            purchase.getPurchaseId(),
                            newIngredient.getIngredientId());

            if (duplicate.isPresent()) {
                PurchaseItem existingItem = duplicate.get();
                BigDecimal combinedQty = existingItem.getQuantity().add(quantity);
                existingItem.setQuantity(combinedQty);
                existingItem.setUnitPrice(unitPrice);
                existingItem.setSubtotal(combinedQty.multiply(unitPrice));

                adjustStock(newIngredient, quantity);
                PurchaseItem updated = repository.save(existingItem);
                updatePurchaseTotal(purchase.getPurchaseId());
                return updated;
            }

            item.setPurchase(purchase);
            item.setIngredient(newIngredient);
            item.setSubtotal(subtotal);

            adjustStock(newIngredient, quantity);

            PurchaseItem saved = repository.save(item);

            updatePurchaseTotal(purchase.getPurchaseId());

            return saved;
        }

        // Update existing purchase item
        PurchaseItem existing = repository.findById(
                item.getPurchaseItemId())
                .orElseThrow(() ->
                        new RuntimeException("Purchase item not found."));

        Purchase oldPurchase = existing.getPurchase();
        Ingredient oldIngredient = existing.getIngredient();

        BigDecimal oldQuantity = existing.getQuantity();

        if (oldIngredient.getIngredientId()
                .equals(newIngredient.getIngredientId())) {

            BigDecimal difference = quantity.subtract(oldQuantity);

            adjustStock(newIngredient, difference);

        } else {

            adjustStock(oldIngredient, oldQuantity.negate());
            adjustStock(newIngredient, quantity);
        }

        existing.setPurchase(purchase);
        existing.setIngredient(newIngredient);
        existing.setQuantity(quantity);
        existing.setUnitPrice(unitPrice);
        existing.setSubtotal(subtotal);

        PurchaseItem updated = repository.save(existing);

        updatePurchaseTotal(oldPurchase.getPurchaseId());

        if (!oldPurchase.getPurchaseId()
                .equals(purchase.getPurchaseId())) {
            updatePurchaseTotal(purchase.getPurchaseId());
        }

        return updated;
    }

    private void adjustStock(
            Ingredient ingredient,
            BigDecimal quantityChange) {

        Integer ingredientId = ingredient.getIngredientId();

        Inventory inventory = inventoryRepository
                .findByIngredientIdForUpdate(ingredientId)
                .orElse(null);

        if (inventory == null) {

            if (quantityChange.compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalStateException(
                        "Inventory record does not exist. Cannot reverse stock.");
            }

            inventory = new Inventory();
            inventory.setIngredient(ingredient);
            inventory.setAvailableQuantity(BigDecimal.ZERO);
            inventory.setMinimumQuantity(BigDecimal.ZERO);
        }

        BigDecimal updatedStock =
                inventory.getAvailableQuantity().add(quantityChange);

        if (updatedStock.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalStateException(
                    "Cannot reverse purchase. Available stock is insufficient.");
        }

        inventory.setAvailableQuantity(updatedStock);

        inventoryRepository.save(inventory);
    }

    private void updatePurchaseTotal(Integer purchaseId) {

        List<PurchaseItem> items =
                repository.findByPurchase_PurchaseId(purchaseId);

        BigDecimal total = BigDecimal.ZERO;

        for (PurchaseItem item : items) {
            total = total.add(item.getSubtotal());
        }

        Purchase purchase = purchaseRepository.findById(purchaseId)
                .orElseThrow(() -> new RuntimeException("Purchase not found."));

        purchase.setTotalAmount(total);

        purchaseRepository.save(purchase);
    }

    @Transactional
    public void delete(Integer id) {

        PurchaseItem item = repository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Purchase item not found."));

        Integer purchaseId = item.getPurchase().getPurchaseId();

        adjustStock(
                item.getIngredient(),
                item.getQuantity().negate());

        repository.delete(item);
        repository.flush();

        updatePurchaseTotal(purchaseId);
    }
}
