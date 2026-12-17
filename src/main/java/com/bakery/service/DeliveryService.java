
package com.bakery.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Delivery;
import com.bakery.entity.Order;
import com.bakery.entity.Payment;
import com.bakery.repository.DeliveryRepository;
import com.bakery.repository.OrderRepository;
import com.bakery.repository.PaymentRepository;

@Service
public class DeliveryService {

    private final DeliveryRepository repository;
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;

    public DeliveryService(DeliveryRepository repository,
                           OrderRepository orderRepository,
                           PaymentRepository paymentRepository) {
        this.repository = repository;
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
    }

    public List<Delivery> getAll() {
        return repository.findAll();
    }

    public Optional<Delivery> getById(Integer id) {
        return repository.findById(id);
    }

    @Transactional
    public Delivery save(Delivery delivery) {

        if (delivery.getOrder() == null
                || delivery.getOrder().getOrderId() == null) {
            throw new RuntimeException("Order ID is required.");
        }

        Integer orderId = delivery.getOrder().getOrderId();

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found."));

        if (!"Ready".equalsIgnoreCase(order.getOrderStatus())) {
            throw new RuntimeException(
                    "Delivery can only be created for Ready orders.");
        }

        if (repository.existsByOrder_OrderId(orderId)) {
            throw new RuntimeException(
                    "Delivery already exists for this order.");
        }

        if (delivery.getDeliveryAddress() == null
                || delivery.getDeliveryAddress().isBlank()) {
            throw new RuntimeException("Delivery address is required.");
        }

        if (delivery.getDeliveryCharges() == null) {
            delivery.setDeliveryCharges(BigDecimal.ZERO);
        }

        if (delivery.getDeliveryCharges().compareTo(BigDecimal.ZERO) < 0) {
            throw new RuntimeException(
                    "Delivery charges cannot be negative.");
        }

        delivery.setOrder(order);
        delivery.setDeliveryStatus("Pending");

        if (delivery.getDeliveryDate() == null) {
            delivery.setDeliveryDate(LocalDateTime.now());
        }

        return repository.save(delivery);
    }

    @Transactional
    public Delivery update(Integer id, Delivery updatedDelivery) {

        Delivery existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Delivery not found."));

        if ("Delivered".equalsIgnoreCase(existing.getDeliveryStatus())) {
            throw new RuntimeException(
                    "Delivered record cannot be changed.");
        }

        if (updatedDelivery.getRiderName() != null) {
            existing.setRiderName(updatedDelivery.getRiderName());
        }

        if (updatedDelivery.getDeliveryAddress() != null
                && !updatedDelivery.getDeliveryAddress().isBlank()) {
            existing.setDeliveryAddress(
                    updatedDelivery.getDeliveryAddress());
        }

        if (updatedDelivery.getDeliveryCharges() != null) {
            if (updatedDelivery.getDeliveryCharges()
                    .compareTo(BigDecimal.ZERO) < 0) {
                throw new RuntimeException(
                        "Delivery charges cannot be negative.");
            }

            existing.setDeliveryCharges(
                    updatedDelivery.getDeliveryCharges());
        }

        String newStatus = updatedDelivery.getDeliveryStatus();

        if (newStatus != null) {

            newStatus = newStatus.trim();

            if ("Out for Delivery".equalsIgnoreCase(newStatus)) {

                if (!"Pending".equalsIgnoreCase(
                        existing.getDeliveryStatus())) {
                    throw new RuntimeException(
                            "Only Pending delivery can move to Out for Delivery.");
                }

                existing.setDeliveryStatus("Out for Delivery");

            } else if ("Delivered".equalsIgnoreCase(newStatus)) {

                if (!"Out for Delivery".equalsIgnoreCase(
                        existing.getDeliveryStatus())) {
                    throw new RuntimeException(
                            "Delivery must be Out for Delivery first.");
                }

                Order order = orderRepository.findByIdForUpdate(
                        existing.getOrder().getOrderId())
                        .orElseThrow(() -> new RuntimeException("Order not found."));

                if (!"Ready".equalsIgnoreCase(order.getOrderStatus())) {
                    throw new RuntimeException(
                            "Only Ready orders can be delivered.");
                }

                existing.setDeliveryStatus("Delivered");
                existing.setDeliveryDate(LocalDateTime.now());

                order.setOrderStatus("Delivered");
                order.setDeliveryDate(LocalDateTime.now());
                orderRepository.save(order);

                List<Payment> payments =
                        paymentRepository.findByOrder_OrderId(
                                order.getOrderId());

                if (payments.isEmpty()
                        && order.getTotalAmount() != null
                        && order.getTotalAmount().compareTo(BigDecimal.ZERO) > 0) {
                    Payment codPayment = new Payment();
                    codPayment.setOrder(order);
                    codPayment.setPaymentMethod("COD");
                    codPayment.setPaymentStatus("Paid");
                    codPayment.setAmount(order.getTotalAmount());
                    codPayment.setPaymentDate(LocalDateTime.now());
                    paymentRepository.save(codPayment);
                } else {
                    for (Payment payment : payments) {
                        if ("COD".equalsIgnoreCase(
                                payment.getPaymentMethod())) {
                            payment.setPaymentStatus("Paid");
                            payment.setPaymentDate(LocalDateTime.now());
                            paymentRepository.save(payment);
                        }
                    }
                }

            } else {
                throw new RuntimeException(
                        "Allowed status: Out for Delivery or Delivered.");
            }
        }

        return repository.save(existing);
    }

    @Transactional
    public void delete(Integer id) {

        Delivery delivery = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Delivery not found."));

        if ("Delivered".equalsIgnoreCase(delivery.getDeliveryStatus())) {
            throw new RuntimeException(
                    "Delivered record cannot be deleted.");
        }

        repository.delete(delivery);
    }
}
