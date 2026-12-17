package com.bakery.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.bakery.entity.Delivery;
import com.bakery.entity.Ingredient;
import com.bakery.entity.Inventory;
import com.bakery.entity.Order;
import com.bakery.entity.OrderItem;
import com.bakery.entity.Payment;
import com.bakery.entity.Product;
import com.bakery.entity.Recipe;
import com.bakery.entity.RecipeIngredient;
import com.bakery.repository.CustomerRepository;
import com.bakery.repository.DeliveryRepository;
import com.bakery.repository.IngredientRepository;
import com.bakery.repository.InventoryRepository;
import com.bakery.repository.OrderItemRepository;
import com.bakery.repository.OrderRepository;
import com.bakery.repository.PaymentRepository;
import com.bakery.repository.RecipeIngredientRepository;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock private OrderRepository orderRepository;
    @Mock private CustomerRepository customerRepository;
    @Mock private OrderItemRepository orderItemRepository;
    @Mock private RecipeIngredientRepository recipeIngredientRepository;
    @Mock private InventoryRepository inventoryRepository;
    @Mock private IngredientRepository ingredientRepository;
    @Mock private DeliveryRepository deliveryRepository;
    @Mock private PaymentRepository paymentRepository;

    @InjectMocks private OrderService orderService;

    private OrderItem createOrderItem(int orderId, int recipeId, int ingredientId, int qty, BigDecimal perUnit) {
        Recipe recipe = new Recipe();
        recipe.setRecipeId(recipeId);

        Product product = new Product();
        product.setRecipe(recipe);

        Ingredient ingredient = new Ingredient();
        ingredient.setIngredientId(ingredientId);
        ingredient.setIngredientName("Flour");
        ingredient.setUnit("kg");

        RecipeIngredient ri = new RecipeIngredient();
        ri.setRecipe(recipe);
        ri.setIngredient(ingredient);
        ri.setQuantity(perUnit);

        Order order = new Order();
        order.setOrderId(orderId);

        OrderItem item = new OrderItem();
        item.setOrder(order);
        item.setProduct(product);
        item.setQuantity(qty);

        when(recipeIngredientRepository.findByRecipe_RecipeId(recipeId)).thenReturn(List.of(ri));
        return item;
    }

    @Test
    void confirmOrderDeductsIngredientsWhenStockIsSufficient() {
        Order order = new Order();
        order.setOrderId(1);
        order.setOrderStatus("Pending");

        OrderItem item = createOrderItem(1, 10, 5, 2, new BigDecimal("1.50"));
        Inventory inventory = new Inventory();
        inventory.setIngredientId(5);
        inventory.setAvailableQuantity(new BigDecimal("5.00"));

        when(orderRepository.findByIdForUpdate(1)).thenReturn(Optional.of(order));
        when(orderItemRepository.findByOrder_OrderId(1)).thenReturn(List.of(item));
        when(inventoryRepository.findByIngredientIdForUpdate(5)).thenReturn(Optional.of(inventory));

        Map<String, Object> result = orderService.confirmOrder(1);

        assertEquals("Confirmed", result.get("orderStatus"));
        assertEquals(new BigDecimal("2.00"), inventory.getAvailableQuantity());
        verify(orderRepository).save(order);
    }

    @Test
    void confirmOrderRemainsPendingWhenIngredientsShort() {
        Order order = new Order();
        order.setOrderId(2);
        order.setOrderStatus("Pending");

        OrderItem item = createOrderItem(2, 10, 5, 4, new BigDecimal("2.00"));
        Inventory inventory = new Inventory();
        inventory.setIngredientId(5);
        inventory.setAvailableQuantity(new BigDecimal("3.00"));

        Ingredient flour = new Ingredient();
        flour.setIngredientId(5);
        flour.setIngredientName("Flour");
        flour.setUnit("kg");

        when(orderRepository.findByIdForUpdate(2)).thenReturn(Optional.of(order));
        when(orderItemRepository.findByOrder_OrderId(2)).thenReturn(List.of(item));
        when(inventoryRepository.findByIngredientIdForUpdate(5)).thenReturn(Optional.of(inventory));
        when(ingredientRepository.findById(5)).thenReturn(Optional.of(flour));

        Map<String, Object> result = orderService.confirmOrder(2);

        assertEquals("Pending", result.get("orderStatus"));
        assertEquals(new BigDecimal("3.00"), inventory.getAvailableQuantity());
    }

    @Test
    void cancelOrderRestoresStockAndCancelsPendingDeliveryAndPayment() {
        Order order = new Order();
        order.setOrderId(3);
        order.setOrderStatus("Confirmed");

        OrderItem item = createOrderItem(3, 10, 5, 2, new BigDecimal("1.50"));
        Inventory inventory = new Inventory();
        inventory.setIngredientId(5);
        inventory.setAvailableQuantity(new BigDecimal("2.00"));

        Delivery delivery = new Delivery();
        delivery.setDeliveryStatus("Pending");

        Payment payment = new Payment();
        payment.setPaymentStatus("Paid");

        when(orderRepository.findByIdForUpdate(3)).thenReturn(Optional.of(order));
        when(deliveryRepository.findByOrder_OrderId(3)).thenReturn(Optional.of(delivery));
        when(orderItemRepository.findByOrder_OrderId(3)).thenReturn(List.of(item));
        when(inventoryRepository.findByIngredientIdForUpdate(5)).thenReturn(Optional.of(inventory));
        when(paymentRepository.findByOrder_OrderId(3)).thenReturn(List.of(payment));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        Order cancelled = orderService.cancelOrder(3);

        assertEquals("Cancelled", cancelled.getOrderStatus());
        assertEquals(new BigDecimal("5.00"), inventory.getAvailableQuantity());
        assertEquals("Cancelled", delivery.getDeliveryStatus());
        assertEquals("Refund Pending", payment.getPaymentStatus());
    }

    @Test
    void cancelOrderThrowsWhenOutForDelivery() {
        Order order = new Order();
        order.setOrderId(4);
        order.setOrderStatus("Ready");

        Delivery delivery = new Delivery();
        delivery.setDeliveryStatus("Out for Delivery");

        when(orderRepository.findByIdForUpdate(4)).thenReturn(Optional.of(order));
        when(deliveryRepository.findByOrder_OrderId(4)).thenReturn(Optional.of(delivery));

        assertThrows(IllegalStateException.class, () -> orderService.cancelOrder(4));
    }

    @Test
    void deletePendingOrderDeletesItemsFirst() {
        Order order = new Order();
        order.setOrderId(5);
        order.setOrderStatus("Pending");

        OrderItem item = new OrderItem();
        item.setOrderItemId(99);

        when(orderRepository.findById(5)).thenReturn(Optional.of(order));
        when(orderItemRepository.findByOrder_OrderId(5)).thenReturn(List.of(item));

        orderService.delete(5);

        verify(orderItemRepository).deleteAll(List.of(item));
        verify(orderRepository).delete(order);
    }
}
