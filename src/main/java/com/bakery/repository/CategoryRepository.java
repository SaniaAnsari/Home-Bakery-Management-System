
package com.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.Category;

public interface CategoryRepository extends JpaRepository<Category, Integer> {
    boolean existsByCategoryNameIgnoreCase(String categoryName);
}
