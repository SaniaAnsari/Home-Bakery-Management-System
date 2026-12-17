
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

import com.bakery.entity.Ingredient;
import com.bakery.service.IngredientService;

@RestController
@RequestMapping("/api/ingredients")
public class IngredientController {

    private final IngredientService service;

    public IngredientController(IngredientService service) {
        this.service = service;
    }

    @GetMapping
    public List<Ingredient> getAll() {
        return service.getAll();
    }

    @GetMapping("/{id}")
    public Optional<Ingredient> getById(@PathVariable Integer id) {
        return service.getById(id);
    }

    @PostMapping
    public Ingredient add(@RequestBody Ingredient ingredient) {
        return service.save(ingredient);
    }

    @PutMapping("/{id}")
    public Ingredient update(@PathVariable Integer id, @RequestBody Ingredient ingredient) {
        ingredient.setIngredientId(id);
        return service.save(ingredient);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Integer id) {
        service.delete(id);
    }
}
