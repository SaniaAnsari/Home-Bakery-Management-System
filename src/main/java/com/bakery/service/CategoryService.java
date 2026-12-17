
package com.bakery.service;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Category;
import com.bakery.repository.CategoryRepository;
import com.bakery.repository.ProductRepository;

@Service
public class CategoryService {

    private final CategoryRepository repository;
    private final ProductRepository productRepository;

    public CategoryService(CategoryRepository repository,
                           ProductRepository productRepository) {
        this.repository = repository;
        this.productRepository = productRepository;
    }

    public List<Category> getAll() {
        return repository.findAll();
    }

    public Optional<Category> getById(Integer id) {
        return repository.findById(id);
    }

    @Transactional
    public Category save(Category category) {
        if (category.getCategoryName() == null
                || category.getCategoryName().trim().isEmpty()) {
            throw new IllegalArgumentException("Category name is required.");
        }

        String name = category.getCategoryName().trim();

        boolean duplicate = repository.existsByCategoryNameIgnoreCase(name);

        if (duplicate && (category.getCategoryId() == null
                || !repository.findById(category.getCategoryId())
                        .map(existing -> existing.getCategoryName()
                                .equalsIgnoreCase(name))
                        .orElse(false))) {
            throw new IllegalArgumentException("Category name already exists.");
        }

        category.setCategoryName(name);
        return repository.save(category);
    }

    @Transactional
    public void delete(Integer id) {
        Category category = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Category not found."));

        if (productRepository.existsByCategory_CategoryId(id)) {
            throw new IllegalStateException(
                    "Cannot delete category because products are linked to it.");
        }

        repository.delete(category);
    }
}
