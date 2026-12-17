
package com.bakery.controller;

import java.util.List;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bakery.entity.Inventory;
import com.bakery.service.InventoryService;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {

    private final InventoryService service;

    public InventoryController(InventoryService service) {
        this.service = service;
    }

    @GetMapping
    public List<Inventory> getAll() {
        return service.getAll();
    }

    @GetMapping("/low-stock")
    public List<Inventory> getLowStock() {
        return service.getLowStock();
    }

    @GetMapping("/{id}")
    public Inventory getById(@PathVariable Integer id) {
        return service.getById(id).orElse(null);
    }

    @PostMapping
    public Inventory add(@RequestBody Inventory inventory) {
        return service.save(inventory);
    }

    @PutMapping("/{id}")
    public Inventory update(@PathVariable Integer id,
                            @RequestBody Inventory inventory) {
        inventory.setIngredientId(id);
        return service.save(inventory);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Integer id) {
        service.delete(id);
    }
}
