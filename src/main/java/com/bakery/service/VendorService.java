
package com.bakery.service;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Vendor;
import com.bakery.repository.PurchaseRepository;
import com.bakery.repository.VendorRepository;

@Service
public class VendorService {

    private final VendorRepository repository;
    private final PurchaseRepository purchaseRepository;

    public VendorService(VendorRepository repository,
                         PurchaseRepository purchaseRepository) {
        this.repository = repository;
        this.purchaseRepository = purchaseRepository;
    }

    public List<Vendor> getAll() {
        return repository.findAll();
    }

    public Optional<Vendor> getById(Integer id) {
        return repository.findById(id);
    }

    @Transactional
    public Vendor save(Vendor vendor) {
        if (vendor.getVendorName() == null
                || vendor.getVendorName().trim().isEmpty()) {
            throw new IllegalArgumentException("Vendor name is required.");
        }

        vendor.setVendorName(vendor.getVendorName().trim());

        if (vendor.getEmail() != null && !vendor.getEmail().trim().isEmpty()
                && !vendor.getEmail().trim()
                        .matches("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+$")) {
            throw new IllegalArgumentException("Invalid vendor email.");
        }

        return repository.save(vendor);
    }

    @Transactional
    public void delete(Integer id) {
        Vendor vendor = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Vendor not found."));

        if (purchaseRepository.existsByVendor_VendorId(id)) {
            throw new IllegalStateException(
                    "Cannot delete vendor because purchases are linked to this vendor.");
        }

        repository.delete(vendor);
    }
}
