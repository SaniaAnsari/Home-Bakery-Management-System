
package com.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.Expense;

public interface ExpenseRepository extends JpaRepository<Expense, Integer> {

}
