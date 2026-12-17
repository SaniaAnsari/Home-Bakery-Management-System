
package com.bakery.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Customer;
import com.bakery.entity.Delivery;
import com.bakery.entity.Ingredient;
import com.bakery.entity.Inventory;
import com.bakery.entity.Order;
import com.bakery.entity.OrderItem;
import com.bakery.entity.Payment;
import com.bakery.entity.RecipeIngredient;
import com.bakery.repository.CustomerRepository;
import com.bakery.repository.DeliveryRepository;
import com.bakery.repository.IngredientRepository;
import com.bakery.repository.InventoryRepository;
import com.bakery.repository.OrderItemRepository;
import com.bakery.repository.OrderRepository;
import com.bakery.repository.PaymentRepository;
import com.bakery.repository.RecipeIngredientRepository;

@Service
public class OrderService {

    private final OrderRepository repository;
    private final CustomerRepository customerRepository;
    private final OrderItemRepository orderItemRepository;
    private final RecipeIngredientRepository recipeIngredientRepository;
    private final InventoryRepository inventoryRepository;
    private final IngredientRepository ingredientRepository;
    private final DeliveryRepository deliveryRepository;
    private final PaymentRepository paymentRepository;

    public OrderService(
            OrderRepository repository,
            CustomerRepository customerRepository,
            OrderItemRepository orderItemRepository,
            RecipeIngredientRepository recipeIngredientRepository,
            InventoryRepository inventoryRepository,
            IngredientRepository ingredientRepository,
            DeliveryRepository deliveryRepository,
            PaymentRepository paymentRepository) {

        this.repository = repository;
        this.customerRepository = customerRepository;
        this.orderItemRepository = orderItemRepository;
        this.recipeIngredientRepository = recipeIngredientRepository;
        this.inventoryRepository = inventoryRepository;
        this.ingredientRepository = ingredientRepository;
        this.deliveryRepository = deliveryRepository;
        this.paymentRepository = paymentRepository;
    }

    public List<Order> getAll() {
        return repository.findAll();
    }

    public Optional<Order> getById(Integer id) {
        return repository.findById(id);
    }

    // Create order without deducting stock.
    @Transactional
    public Order save(Order order) {

        if (order.getCustomer() == null
                || order.getCustomer().getCustomerId() == null) {
            throw new IllegalArgumentException("Customer ID is required.");
        }

        Customer customer = customerRepository.findById(
                order.getCustomer().getCustomerId())
                .orElseThrow(() -> new RuntimeException("Customer not found."));

        order.setCustomer(customer);
        order.setOrderDate(LocalDateTime.now());
        order.setOrderStatus("Pending");
        order.setTotalAmount(BigDecimal.ZERO);

        return repository.save(order);
    }

    // Only Pending orders can be updated.
    @Transactional
    public Order update(Integer id, Order updatedOrder) {

        Order existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Order not found."));

        if (!"Pending".equalsIgnoreCase(existing.getOrderStatus())) {
            throw new IllegalStateException(
                    "Only Pending orders can be updated.");
        }

        if (updatedOrder.getCustomer() == null
                || updatedOrder.getCustomer().getCustomerId() == null) {
            throw new IllegalArgumentException("Customer ID is required.");
        }

        Customer customer = customerRepository.findById(
                updatedOrder.getCustomer().getCustomerId())
                .orElseThrow(() -> new RuntimeException("Customer not found."));

        existing.setCustomer(customer);
        existing.setDeliveryDate(updatedOrder.getDeliveryDate());

        return repository.save(existing);
    }

    // Calculate ingredient requirements for all order items.
    private Map<Integer, BigDecimal> calculateRequiredIngredients(
            Integer orderId) {

        List<OrderItem> items =
                orderItemRepository.findByOrder_OrderId(orderId);

        if (items.isEmpty()) {
            throw new IllegalStateException(
                    "Cannot confirm an order without order items.");
        }

        Map<Integer, BigDecimal> required = new HashMap<>();

        for (OrderItem item : items) {

            if (item.getQuantity() == null || item.getQuantity() <= 0) {
                throw new IllegalStateException(
                        "Invalid quantity in order item.");
            }

            if (item.getProduct() == null
                    || item.getProduct().getRecipe() == null) {
                throw new IllegalStateException(
                        "Product recipe is missing.");
            }

            Integer recipeId =
                    item.getProduct().getRecipe().getRecipeId();

            List<RecipeIngredient> recipeIngredients =
                    recipeIngredientRepository.findByRecipe_RecipeId(recipeId);

            if (recipeIngredients.isEmpty()) {
                throw new IllegalStateException(
                        "No ingredients defined for recipe ID: " + recipeId);
            }

            for (RecipeIngredient recipeIngredient : recipeIngredients) {

                if (recipeIngredient.getIngredient() == null
                        || recipeIngredient.getQuantity() == null
                        || recipeIngredient.getQuantity()
                                .compareTo(BigDecimal.ZERO) <= 0) {
                    throw new IllegalStateException(
                            "Invalid ingredient quantity in recipe ID: "
                                    + recipeId);
                }

                Integer ingredientId =
                        recipeIngredient.getIngredient().getIngredientId();

                BigDecimal quantityNeeded =
                        recipeIngredient.getQuantity()
                                .multiply(BigDecimal.valueOf(item.getQuantity()));

                required.merge(
                        ingredientId,
                        quantityNeeded,
                        BigDecimal::add);
            }
        }

        return required;
    }

    // Confirm order only when all required ingredients are available.
    @Transactional
    public Map<String, Object> confirmOrder(Integer id) {

        Order order = repository.findByIdForUpdate(id)
                .orElseThrow(() -> new RuntimeException("Order not found."));

        String status = order.getOrderStatus();

        if ("Confirmed".equalsIgnoreCase(status)
                || "Preparing".equalsIgnoreCase(status)
                || "Ready".equalsIgnoreCase(status)
                || "Delivered".equalsIgnoreCase(status)) {

            return Map.of(
                    "message", "Order has already been confirmed.",
                    "orderStatus", status);
        }

        if (!"Pending".equalsIgnoreCase(status)) {
            throw new IllegalStateException(
                    "Only Pending orders can be confirmed.");
        }

        Map<Integer, BigDecimal> required =
                new TreeMap<>(calculateRequiredIngredients(id));

        List<Map<String, Object>> shortages = new ArrayList<>();
        Map<Integer, Inventory> lockedInventories = new HashMap<>();

        // Check all ingredients before deducting anything.
        for (Map.Entry<Integer, BigDecimal> entry : required.entrySet()) {

            Integer ingredientId = entry.getKey();
            BigDecimal requiredQuantity = entry.getValue();

            Inventory inventory = inventoryRepository
                    .findByIngredientIdForUpdate(ingredientId)
                    .orElse(null);

            BigDecimal availableQuantity = inventory == null
                    ? BigDecimal.ZERO
                    : inventory.getAvailableQuantity();

            if (inventory != null) {
                lockedInventories.put(ingredientId, inventory);
            }

            if (availableQuantity.compareTo(requiredQuantity) < 0) {

                Ingredient ingredient = ingredientRepository.findById(
                        ingredientId)
                        .orElseThrow(() ->
                                new RuntimeException("Ingredient not found."));

                Map<String, Object> shortage = new HashMap<>();

                shortage.put("ingredientId", ingredientId);
                shortage.put("ingredientName", ingredient.getIngredientName());
                shortage.put("unit", ingredient.getUnit());
                shortage.put("requiredQuantity", requiredQuantity);
                shortage.put("availableQuantity", availableQuantity);
                shortage.put(
                        "shortageQuantity",
                        requiredQuantity.subtract(availableQuantity));

                shortages.add(shortage);
            }
        }

        // If stock is insufficient, order remains Pending.
        if (!shortages.isEmpty()) {

            return Map.of(
                    "message",
                    "Insufficient ingredients. Order remains Pending.",
                    "orderStatus",
                    "Pending",
                    "lowStockIngredients",
                    shortages);
        }

        // Deduct stock only after all ingredients pass the check.
        List<Map<String, Object>> lowStockWarnings = new ArrayList<>();
        for (Map.Entry<Integer, BigDecimal> entry : required.entrySet()) {

            Inventory inventory = lockedInventories.get(entry.getKey());

            inventory.setAvailableQuantity(
                    inventory.getAvailableQuantity().subtract(entry.getValue()));

            inventoryRepository.save(inventory);

            if (inventory.getMinimumQuantity() != null
                    && inventory.getAvailableQuantity()
                            .compareTo(inventory.getMinimumQuantity()) <= 0) {
                Ingredient ing = inventory.getIngredient();
                Map<String, Object> warning = new HashMap<>();
                warning.put("ingredientId", entry.getKey());
                warning.put("ingredientName", ing != null ? ing.getIngredientName() : "Ingredient #" + entry.getKey());
                warning.put("unit", ing != null ? ing.getUnit() : "");
                warning.put("availableQuantity", inventory.getAvailableQuantity());
                warning.put("minimumQuantity", inventory.getMinimumQuantity());
                lowStockWarnings.add(warning);
            }
        }

        order.setOrderStatus("Confirmed");
        repository.save(order);

        Map<String, Object> response = new HashMap<>();
        response.put("message", "Order confirmed and ingredient stock deducted.");
        response.put("orderStatus", "Confirmed");
        response.put("orderId", id);
        if (!lowStockWarnings.isEmpty()) {
            response.put("lowStockWarnings", lowStockWarnings);
        }
        return response;
    }

    // Only Confirmed -> Preparing -> Ready.
    // Delivered must be handled by DeliveryService.
    @Transactional
    public Order updateProgressStatus(Integer id, String newStatus) {

        Order order = repository.findByIdForUpdate(id)
                .orElseThrow(() -> new RuntimeException("Order not found."));

        String currentStatus = order.getOrderStatus();

        if ("Preparing".equalsIgnoreCase(newStatus)
                && "Confirmed".equalsIgnoreCase(currentStatus)) {

            order.setOrderStatus("Preparing");

        } else if ("Ready".equalsIgnoreCase(newStatus)
                && "Preparing".equalsIgnoreCase(currentStatus)) {

            order.setOrderStatus("Ready");

        } else {

            throw new IllegalStateException(
                    "Allowed transitions: Confirmed -> Preparing -> Ready. "
                    + "Delivered status must be updated through Delivery module.");
        }

        return repository.save(order);
    }

    // Restore stock when a confirmed order is cancelled.
    @Transactional
    public Order cancelOrder(Integer id) {

        Order order = repository.findByIdForUpdate(id)
                .orElseThrow(() -> new RuntimeException("Order not found."));

        String status = order.getOrderStatus();

        if ("Delivered".equalsIgnoreCase(status)) {
            throw new IllegalStateException(
                    "Delivered orders cannot be cancelled.");
        }

        if ("Cancelled".equalsIgnoreCase(status)) {
            throw new IllegalStateException("Order is already cancelled.");
        }

        Optional<Delivery> deliveryOpt = deliveryRepository.findByOrder_OrderId(id);
        if (deliveryOpt.isPresent()) {
            Delivery delivery = deliveryOpt.get();
            String deliveryStatus = delivery.getDeliveryStatus();
            if ("Out for Delivery".equalsIgnoreCase(deliveryStatus)
                    || "Delivered".equalsIgnoreCase(deliveryStatus)) {
                throw new IllegalStateException(
                        "Cannot cancel order while delivery is " + deliveryStatus + ".");
            }
            delivery.setDeliveryStatus("Cancelled");
            deliveryRepository.save(delivery);
        }

        if ("Confirmed".equalsIgnoreCase(status)
                || "Preparing".equalsIgnoreCase(status)
                || "Ready".equalsIgnoreCase(status)) {

            Map<Integer, BigDecimal> required =
                    new TreeMap<>(calculateRequiredIngredients(id));

            for (Map.Entry<Integer, BigDecimal> entry : required.entrySet()) {

                Inventory inventory = inventoryRepository
                        .findByIngredientIdForUpdate(entry.getKey())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Inventory record not found for ingredient ID: "
                                                + entry.getKey()));

                inventory.setAvailableQuantity(
                        inventory.getAvailableQuantity().add(entry.getValue()));

                inventoryRepository.save(inventory);
            }
        }

        // Pending orders have not deducted stock.
        order.setOrderStatus("Cancelled");

        List<Payment> payments = paymentRepository.findByOrder_OrderId(id);
        for (Payment payment : payments) {
            if ("Paid".equalsIgnoreCase(payment.getPaymentStatus())) {
                payment.setPaymentStatus("Refund Pending");
                paymentRepository.save(payment);
            } else if ("Pending".equalsIgnoreCase(payment.getPaymentStatus())) {
                payment.setPaymentStatus("Cancelled");
                paymentRepository.save(payment);
            }
        }

        return repository.save(order);
    }

    @Transactional
    public void delete(Integer id) {

        Order order = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Order not found."));

        if (!"Pending".equalsIgnoreCase(order.getOrderStatus())) {
            throw new IllegalStateException(
                    "Only Pending orders can be deleted.");
        }

        List<OrderItem> items = orderItemRepository.findByOrder_OrderId(id);
        if (!items.isEmpty()) {
            orderItemRepository.deleteAll(items);
        }

        repository.delete(order);
    }
}
