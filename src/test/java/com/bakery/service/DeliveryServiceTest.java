package com.bakery.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.bakery.entity.Delivery;
import com.bakery.entity.Order;
import com.bakery.entity.Payment;
import com.bakery.repository.DeliveryRepository;
import com.bakery.repository.OrderRepository;
import com.bakery.repository.PaymentRepository;

@ExtendWith(MockitoExtension.class)
class DeliveryServiceTest {

    @Mock private DeliveryRepository deliveryRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private PaymentRepository paymentRepository;

    @InjectMocks private DeliveryService deliveryService;

    @Test
    void markingDeliveredUpdatesOrderAndCodPayment() {
        Order order = new Order();
        order.setOrderId(7);
        order.setOrderStatus("Ready");

        Delivery existing = new Delivery();
        existing.setDeliveryId(12);
        existing.setOrder(order);
        existing.setDeliveryStatus("Out for Delivery");

        Payment codPayment = new Payment();
        codPayment.setPaymentMethod("COD");
        codPayment.setPaymentStatus("Pending");

        Delivery updateReq = new Delivery();
        updateReq.setDeliveryStatus("Delivered");

        when(deliveryRepository.findById(12)).thenReturn(Optional.of(existing));
        when(orderRepository.findByIdForUpdate(7)).thenReturn(Optional.of(order));
        when(paymentRepository.findByOrder_OrderId(7)).thenReturn(List.of(codPayment));
        when(deliveryRepository.save(any(Delivery.class))).thenAnswer(inv -> inv.getArgument(0));

        Delivery updated = deliveryService.update(12, updateReq);

        assertEquals("Delivered", updated.getDeliveryStatus());
        assertEquals("Delivered", order.getOrderStatus());
        assertEquals("Paid", codPayment.getPaymentStatus());
        verify(orderRepository).save(order);
        verify(paymentRepository).save(codPayment);
    }

    @Test
    void markingDeliveredCreatesCodPaymentWhenNoneRecorded() {
        Order order = new Order();
        order.setOrderId(8);
        order.setOrderStatus("Ready");
        order.setTotalAmount(new java.math.BigDecimal("1200.00"));

        Delivery existing = new Delivery();
        existing.setDeliveryId(15);
        existing.setOrder(order);
        existing.setDeliveryStatus("Out for Delivery");

        Delivery updateReq = new Delivery();
        updateReq.setDeliveryStatus("Delivered");

        when(deliveryRepository.findById(15)).thenReturn(Optional.of(existing));
        when(orderRepository.findByIdForUpdate(8)).thenReturn(Optional.of(order));
        when(paymentRepository.findByOrder_OrderId(8)).thenReturn(List.of());
        when(deliveryRepository.save(any(Delivery.class))).thenAnswer(inv -> inv.getArgument(0));

        Delivery updated = deliveryService.update(15, updateReq);

        assertEquals("Delivered", updated.getDeliveryStatus());
        verify(paymentRepository).save(any(Payment.class));
    }
}
