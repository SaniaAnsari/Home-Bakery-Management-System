
package com.bakery.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.PurchaseItem;

public interface PurchaseItemRepository
        extends JpaRepository<PurchaseItem, Integer> {

    List<PurchaseItem> findByPurchase_PurchaseId(Integer purchaseId);

    Optional<PurchaseItem> findByPurchase_PurchaseIdAndIngredient_IngredientId(
            Integer purchaseId,
            Integer ingredientId);

    boolean existsByPurchase_PurchaseId(Integer purchaseId);

    boolean existsByIngredient_IngredientId(Integer ingredientId);
}
