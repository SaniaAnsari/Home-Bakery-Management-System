
package com.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.Purchase;

public interface PurchaseRepository extends JpaRepository<Purchase, Integer> {
    boolean existsByVendor_VendorId(Integer vendorId);
}
