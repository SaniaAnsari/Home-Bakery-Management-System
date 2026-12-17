
package com.bakery.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Purchase;
import com.bakery.entity.PurchaseItem;
import com.bakery.entity.Vendor;
import com.bakery.repository.PurchaseItemRepository;
import com.bakery.repository.PurchaseRepository;
import com.bakery.repository.VendorRepository;

@Service
public class PurchaseService {

    private final PurchaseRepository repository;
    private final VendorRepository vendorRepository;
    private final PurchaseItemRepository purchaseItemRepository;
    private final PurchaseItemService purchaseItemService;

    public PurchaseService(
            PurchaseRepository repository,
            VendorRepository vendorRepository,
            PurchaseItemRepository purchaseItemRepository,
            PurchaseItemService purchaseItemService) {

        this.repository = repository;
        this.vendorRepository = vendorRepository;
        this.purchaseItemRepository = purchaseItemRepository;
        this.purchaseItemService = purchaseItemService;
    }

    public List<Purchase> getAll() {
        return repository.findAll();
    }

    public Optional<Purchase> getById(Integer id) {
        return repository.findById(id);
    }

    // Add new purchase
    @Transactional
    public Purchase save(Purchase purchase) {

        if (purchase.getVendor() == null ||
                purchase.getVendor().getVendorId() == null) {
            throw new IllegalArgumentException("Vendor is required");
        }

        Vendor vendor = vendorRepository.findById(
                purchase.getVendor().getVendorId()
        ).orElseThrow(() -> new RuntimeException("Vendor not found"));

        purchase.setVendor(vendor);

        if (purchase.getPurchaseDate() == null) {
            purchase.setPurchaseDate(LocalDate.now());
        }

        purchase.setTotalAmount(BigDecimal.ZERO);

        return repository.save(purchase);
    }

    // Update existing purchase
    @Transactional
    public Purchase update(Integer id, Purchase purchase) {

        Purchase existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Purchase not found"));

        if (purchase.getVendor() == null ||
                purchase.getVendor().getVendorId() == null) {
            throw new IllegalArgumentException("Vendor is required");
        }

        Vendor vendor = vendorRepository.findById(
                purchase.getVendor().getVendorId()
        ).orElseThrow(() -> new RuntimeException("Vendor not found"));

        existing.setVendor(vendor);

        if (purchase.getPurchaseDate() != null) {
            existing.setPurchaseDate(purchase.getPurchaseDate());
        }

        // Total amount is maintained through PurchaseItemService.
        return repository.save(existing);
    }

    // Delete purchase (reverses stock for any items first)
    @Transactional
    public void delete(Integer id) {

        Purchase purchase = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Purchase not found"));

        List<PurchaseItem> items = purchaseItemRepository.findByPurchase_PurchaseId(id);
        for (PurchaseItem item : items) {
            purchaseItemService.delete(item.getPurchaseItemId());
        }

        repository.delete(purchase);
    }
}
