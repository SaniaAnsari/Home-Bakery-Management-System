
package com.bakery.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.Payment;

public interface PaymentRepository extends JpaRepository<Payment, Integer> {

    List<Payment> findByOrder_OrderId(Integer orderId);

    boolean existsByOrder_OrderId(Integer orderId);
}
