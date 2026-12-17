
package com.bakery.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Order;
import com.bakery.entity.Payment;
import com.bakery.repository.OrderRepository;
import com.bakery.repository.PaymentRepository;

@Service
public class PaymentService {

    private final PaymentRepository repository;
    private final OrderRepository orderRepository;

    public PaymentService(PaymentRepository repository,
                          OrderRepository orderRepository) {
        this.repository = repository;
        this.orderRepository = orderRepository;
    }

    public List<Payment> getAll() {
        return repository.findAll();
    }

    public Optional<Payment> getById(Integer id) {
        return repository.findById(id);
    }

    @Transactional
    public Payment save(Payment payment) {

        if (payment.getOrder() == null ||
                payment.getOrder().getOrderId() == null) {
            throw new RuntimeException("Order ID is required.");
        }

        Order order = orderRepository.findById(
                payment.getOrder().getOrderId())
                .orElseThrow(() -> new RuntimeException("Order not found."));

        String status = order.getOrderStatus();

        if (!"Confirmed".equalsIgnoreCase(status)
                && !"Preparing".equalsIgnoreCase(status)
                && !"Ready".equalsIgnoreCase(status)
                && !"Delivered".equalsIgnoreCase(status)) {
            throw new RuntimeException(
                    "Payment is allowed only for confirmed orders.");
        }

        String method = payment.getPaymentMethod();

        if (method == null || method.isBlank()) {
            throw new RuntimeException("Payment method is required.");
        }

        method = method.trim();

        if (!method.equalsIgnoreCase("COD")
                && !method.equalsIgnoreCase("Online (Simulated)")) {
            throw new RuntimeException(
                    "Use COD or Online (Simulated).");
        }

        List<Payment> existingPayments =
                repository.findByOrder_OrderId(order.getOrderId());

        boolean alreadyExists = existingPayments.stream().anyMatch(
                p -> payment.getPaymentId() == null
                        || !p.getPaymentId().equals(payment.getPaymentId()));

        if (alreadyExists) {
            throw new RuntimeException(
                    "Payment already exists for this order.");
        }

        payment.setOrder(order);
        payment.setAmount(order.getTotalAmount());
        payment.setPaymentDate(LocalDateTime.now());

        if (method.equalsIgnoreCase("COD")) {
            payment.setPaymentMethod("COD");
            payment.setPaymentStatus(
                    "Delivered".equalsIgnoreCase(status)
                            ? "Paid" : "Pending");
        } else {
            payment.setPaymentMethod("Online (Simulated)");
            payment.setPaymentStatus("Paid");
        }

        return repository.save(payment);
    }

    @Transactional
    public Payment update(Integer id, Payment updatedPayment) {

        Payment existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Payment not found."));

        if ("Paid".equalsIgnoreCase(existing.getPaymentStatus())) {
            throw new RuntimeException("Paid payment cannot be changed.");
        }

        String method = updatedPayment.getPaymentMethod();

        if (method == null || method.isBlank()) {
            throw new RuntimeException("Payment method is required.");
        }

        method = method.trim();

        if (!method.equalsIgnoreCase("COD")
                && !method.equalsIgnoreCase("Online (Simulated)")) {
            throw new RuntimeException("Invalid payment method.");
        }

        existing.setPaymentMethod(method);

        if (method.equalsIgnoreCase("COD")) {
            existing.setPaymentStatus("Pending");
        } else {
            existing.setPaymentStatus("Paid");
            existing.setPaymentDate(LocalDateTime.now());
        }

        return repository.save(existing);
    }

    @Transactional
    public void delete(Integer id) {

        Payment payment = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Payment not found."));

        if ("Paid".equalsIgnoreCase(payment.getPaymentStatus())) {
            throw new RuntimeException("Paid payment cannot be deleted.");
        }

        repository.delete(payment);
    }
}
