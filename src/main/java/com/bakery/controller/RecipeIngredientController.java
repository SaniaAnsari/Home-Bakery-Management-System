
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

import com.bakery.entity.RecipeIngredient;
import com.bakery.entity.RecipeIngredientId;
import com.bakery.service.RecipeIngredientService;

@RestController
@RequestMapping("/api/recipe-ingredients")
public class RecipeIngredientController {

    private final RecipeIngredientService service;

    public RecipeIngredientController(RecipeIngredientService service) {
        this.service = service;
    }

    @GetMapping
    public List<RecipeIngredient> getAll() {
        return service.getAll();
    }

    @GetMapping("/{recipeId}/{ingredientId}")
    public Optional<RecipeIngredient> getById(
            @PathVariable Integer recipeId,
            @PathVariable Integer ingredientId) {

        RecipeIngredientId id = new RecipeIngredientId();
        id.setRecipeId(recipeId);
        id.setIngredientId(ingredientId);

        return service.getById(id);
    }

    @PostMapping
    public RecipeIngredient add(@RequestBody RecipeIngredient item) {
        return service.save(item);
    }

    @PutMapping
    public RecipeIngredient update(@RequestBody RecipeIngredient item) {
        return service.save(item);
    }

    @DeleteMapping("/{recipeId}/{ingredientId}")
    public void delete(
            @PathVariable Integer recipeId,
            @PathVariable Integer ingredientId) {

        RecipeIngredientId id = new RecipeIngredientId();
        id.setRecipeId(recipeId);
        id.setIngredientId(ingredientId);

        service.delete(id);
    }
}
