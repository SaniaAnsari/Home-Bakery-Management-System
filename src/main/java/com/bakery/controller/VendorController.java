
package com.bakery.controller;

import java.util.List;
import java.util.Optional;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bakery.entity.Vendor;
import com.bakery.service.VendorService;

@RestController
@RequestMapping("/api/vendors")
public class VendorController {

    private final VendorService service;

    public VendorController(VendorService service) {
        this.service = service;
    }

    @GetMapping
    public List<Vendor> getAll() {
        return service.getAll();
    }

    @GetMapping("/{id}")
    public Optional<Vendor> getById(@PathVariable Integer id) {
        return service.getById(id);
    }

    @PostMapping
    public Vendor add(@RequestBody Vendor vendor) {
        return service.save(vendor);
    }

    @PutMapping("/{id}")
    public Vendor update(@PathVariable Integer id, @RequestBody Vendor vendor) {
        vendor.setVendorId(id);
        return service.save(vendor);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Integer id) {
        service.delete(id);
    }
}
