
package com.bakery.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.bakery.entity.OrderItem;

public interface OrderItemRepository
        extends JpaRepository<OrderItem, Integer> {

    List<OrderItem> findByOrder_OrderId(Integer orderId);

    Optional<OrderItem> findByOrder_OrderIdAndProduct_ProductId(
            Integer orderId, Integer productId);

    boolean existsByOrder_OrderId(Integer orderId);

    boolean existsByProduct_ProductId(Integer productId);

    @Query("""
            SELECT CASE WHEN COUNT(oi) > 0 THEN true ELSE false END
            FROM OrderItem oi
            WHERE oi.product.recipe.recipeId = :recipeId
            AND LOWER(oi.order.orderStatus)
                IN ('confirmed', 'preparing', 'ready')
            """)
    boolean existsActiveOrderUsingRecipe(
            @Param("recipeId") Integer recipeId);

    @Query("""
            SELECT CASE WHEN COUNT(oi) > 0 THEN true ELSE false END
            FROM OrderItem oi
            WHERE oi.product.productId = :productId
            AND LOWER(oi.order.orderStatus)
                IN ('confirmed', 'preparing', 'ready')
            """)
    boolean existsActiveOrderUsingProduct(
            @Param("productId") Integer productId);
}
