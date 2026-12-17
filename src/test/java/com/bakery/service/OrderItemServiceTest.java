package com.bakery.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.bakery.entity.Order;
import com.bakery.entity.OrderItem;
import com.bakery.entity.Product;
import com.bakery.repository.OrderItemRepository;
import com.bakery.repository.OrderRepository;
import com.bakery.repository.ProductRepository;

@ExtendWith(MockitoExtension.class)
class OrderItemServiceTest {

    @Mock private OrderItemRepository repository;
    @Mock private OrderRepository orderRepository;
    @Mock private ProductRepository productRepository;

    @InjectMocks private OrderItemService service;

    @Test
    void addingSameProductMergesQuantityAndUpdatesTotal() {
        Order order = new Order();
        order.setOrderId(10);
        order.setOrderStatus("Pending");

        Product product = new Product();
        product.setProductId(3);
        product.setSellingPrice(new BigDecimal("500.00"));

        OrderItem existing = new OrderItem();
        existing.setOrderItemId(21);
        existing.setOrder(order);
        existing.setProduct(product);
        existing.setQuantity(2);
        existing.setUnitPrice(new BigDecimal("500.00"));
        existing.setSubtotal(new BigDecimal("1000.00"));

        OrderItem incoming = new OrderItem();
        incoming.setOrder(order);
        incoming.setProduct(product);
        incoming.setQuantity(1);

        when(orderRepository.findById(10)).thenReturn(Optional.of(order));
        when(productRepository.findById(3)).thenReturn(Optional.of(product));
        when(repository.findByOrder_OrderIdAndProduct_ProductId(10, 3))
                .thenReturn(Optional.of(existing));
        when(repository.save(any(OrderItem.class))).thenAnswer(inv -> inv.getArgument(0));
        when(repository.findByOrder_OrderId(10)).thenReturn(List.of(existing));

        OrderItem result = service.save(incoming);

        assertEquals(3, result.getQuantity());
        assertEquals(new BigDecimal("1500.00"), result.getSubtotal());
        assertEquals(new BigDecimal("1500.00"), order.getTotalAmount());
    }
}
