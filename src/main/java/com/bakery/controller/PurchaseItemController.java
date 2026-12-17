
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

import com.bakery.entity.PurchaseItem;
import com.bakery.service.PurchaseItemService;

@RestController
@RequestMapping("/api/purchase-items")
public class PurchaseItemController {

    private final PurchaseItemService service;

    public PurchaseItemController(PurchaseItemService service) {
        this.service = service;
    }

    @GetMapping
    public List<PurchaseItem> getAll() {
        return service.getAll();
    }

    @GetMapping("/{id}")
    public Optional<PurchaseItem> getById(@PathVariable Integer id) {
        return service.getById(id);
    }

    @PostMapping
    public PurchaseItem add(@RequestBody PurchaseItem item) {
        return service.save(item);
    }

    @PutMapping("/{id}")
    public PurchaseItem update(@PathVariable Integer id, @RequestBody PurchaseItem item) {
        item.setPurchaseItemId(id);
        return service.save(item);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Integer id) {
        service.delete(id);
    }
}
