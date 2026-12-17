
package com.bakery.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Order;
import com.bakery.entity.OrderItem;
import com.bakery.entity.Product;
import com.bakery.repository.OrderItemRepository;
import com.bakery.repository.OrderRepository;
import com.bakery.repository.ProductRepository;

@Service
public class OrderItemService {

    private final OrderItemRepository repository;
    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;

    public OrderItemService(
            OrderItemRepository repository,
            OrderRepository orderRepository,
            ProductRepository productRepository) {

        this.repository = repository;
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
    }

    public List<OrderItem> getAll() {
        return repository.findAll();
    }

    public Optional<OrderItem> getById(Integer id) {
        return repository.findById(id);
    }

    private void validatePendingOrder(Order order) {

        if (!"Pending".equalsIgnoreCase(order.getOrderStatus())) {
            throw new IllegalStateException(
                    "Order items can only be changed while order is Pending.");
        }
    }

    private void recalculateOrderTotal(Integer orderId) {

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found."));

        List<OrderItem> items =
                repository.findByOrder_OrderId(orderId);

        BigDecimal total = BigDecimal.ZERO;

        for (OrderItem item : items) {
            total = total.add(item.getSubtotal());
        }

        order.setTotalAmount(total);
        orderRepository.save(order);
    }

    @Transactional
    public OrderItem save(OrderItem item) {

        if (item.getOrderItemId() != null) {
            throw new IllegalArgumentException(
                    "Use PUT to update an existing order item.");
        }

        if (item.getOrder() == null
                || item.getOrder().getOrderId() == null) {
            throw new IllegalArgumentException("Order ID is required.");
        }

        if (item.getProduct() == null
                || item.getProduct().getProductId() == null) {
            throw new IllegalArgumentException("Product ID is required.");
        }

        if (item.getQuantity() == null || item.getQuantity() <= 0) {
            throw new IllegalArgumentException(
                    "Quantity must be greater than zero.");
        }

        Integer orderId = item.getOrder().getOrderId();

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found."));

        validatePendingOrder(order);

        Product product = productRepository.findById(
                item.getProduct().getProductId())
                .orElseThrow(() -> new RuntimeException("Product not found."));

        if (product.getSellingPrice() == null
                || product.getSellingPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalStateException("Invalid product selling price.");
        }

        Optional<OrderItem> existingLine = repository.findByOrder_OrderIdAndProduct_ProductId(
                orderId, product.getProductId());

        OrderItem saved;
        if (existingLine.isPresent()) {
            OrderItem line = existingLine.get();
            int combinedQty = line.getQuantity() + item.getQuantity();
            line.setQuantity(combinedQty);
            line.setUnitPrice(product.getSellingPrice());
            line.setSubtotal(
                    product.getSellingPrice()
                            .multiply(BigDecimal.valueOf(combinedQty)));
            saved = repository.save(line);
        } else {
            item.setOrder(order);
            item.setProduct(product);
            item.setUnitPrice(product.getSellingPrice());
            item.setSubtotal(
                    product.getSellingPrice()
                            .multiply(BigDecimal.valueOf(item.getQuantity())));
            saved = repository.save(item);
        }

        recalculateOrderTotal(orderId);

        return saved;
    }

    @Transactional
    public OrderItem update(Integer id, OrderItem item) {

        OrderItem existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Order item not found."));

        if (item.getQuantity() == null || item.getQuantity() <= 0) {
            throw new IllegalArgumentException(
                    "Quantity must be greater than zero.");
        }

        Integer orderId = existing.getOrder().getOrderId();

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found."));

        validatePendingOrder(order);

        if (item.getOrder() != null
                && item.getOrder().getOrderId() != null
                && !orderId.equals(item.getOrder().getOrderId())) {
            throw new IllegalArgumentException(
                    "Order item cannot be moved to another order.");
        }

        if (item.getProduct() == null
                || item.getProduct().getProductId() == null) {
            throw new IllegalArgumentException("Product ID is required.");
        }

        Product product = productRepository.findById(
                item.getProduct().getProductId())
                .orElseThrow(() -> new RuntimeException("Product not found."));

        if (product.getSellingPrice() == null
                || product.getSellingPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalStateException("Invalid product selling price.");
        }

        existing.setProduct(product);
        existing.setQuantity(item.getQuantity());
        existing.setUnitPrice(product.getSellingPrice());

        existing.setSubtotal(
                product.getSellingPrice()
                        .multiply(BigDecimal.valueOf(item.getQuantity())));

        OrderItem updated = repository.save(existing);

        recalculateOrderTotal(orderId);

        return updated;
    }

    @Transactional
    public void delete(Integer id) {

        OrderItem existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Order item not found."));

        Integer orderId = existing.getOrder().getOrderId();

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found."));

        validatePendingOrder(order);

        repository.delete(existing);
        repository.flush();

        recalculateOrderTotal(orderId);
    }
}
