
package com.bakery.controller;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bakery.entity.Order;
import com.bakery.service.OrderService;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService service;

    public OrderController(OrderService service) {
        this.service = service;
    }

    @GetMapping
    public List<Order> getAll() {
        return service.getAll();
    }

    @GetMapping("/{id}")
    public Optional<Order> getById(@PathVariable Integer id) {
        return service.getById(id);
    }

    @PostMapping
    public Order add(@RequestBody Order order) {
        return service.save(order);
    }

    @PutMapping("/{id}")
    public Order update(
            @PathVariable Integer id,
            @RequestBody Order order) {
        return service.update(id, order);
    }

    @PostMapping("/{id}/confirm")
    public Map<String, Object> confirm(@PathVariable Integer id) {
        return service.confirmOrder(id);
    }

    @PostMapping("/{id}/cancel")
    public Order cancel(@PathVariable Integer id) {
        return service.cancelOrder(id);
    }

    @PutMapping("/{id}/status")
    public Order updateStatus(
            @PathVariable Integer id,
            @RequestBody Map<String, String> request) {

        String status = request.get("status");

        if (status == null || status.isBlank()) {
            throw new RuntimeException("Status is required.");
        }

        return service.updateProgressStatus(id, status);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Integer id) {
        service.delete(id);
    }
}
