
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

import com.bakery.entity.Recipe;
import com.bakery.service.RecipeService;

@RestController
@RequestMapping("/api/recipes")
public class RecipeController {

    private final RecipeService service;

    public RecipeController(RecipeService service) {
        this.service = service;
    }

    @GetMapping
    public List<Recipe> getAll() {
        return service.getAllRecipes();
    }

    @GetMapping("/{id}")
    public Optional<Recipe> getById(@PathVariable Integer id) {
        return service.getRecipeById(id);
    }

    @PostMapping
    public Recipe add(@RequestBody Recipe recipe) {
        return service.saveRecipe(recipe);
    }

    @PutMapping("/{id}")
    public Recipe update(@PathVariable Integer id, @RequestBody Recipe recipe) {
        recipe.setRecipeId(id);
        return service.saveRecipe(recipe);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Integer id) {
        service.deleteRecipe(id);
    }
}

