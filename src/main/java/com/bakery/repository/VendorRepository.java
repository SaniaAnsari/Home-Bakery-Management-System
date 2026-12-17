
package com.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.Vendor;

public interface VendorRepository extends JpaRepository<Vendor, Integer> {
    boolean existsByVendorNameIgnoreCase(String vendorName);
    boolean existsByEmailIgnoreCase(String email);
}
