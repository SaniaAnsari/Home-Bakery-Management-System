
package com.bakery.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.Delivery;

public interface DeliveryRepository extends JpaRepository<Delivery, Integer> {

    boolean existsByOrder_OrderId(Integer orderId);

    Optional<Delivery> findByOrder_OrderId(Integer orderId);
}
