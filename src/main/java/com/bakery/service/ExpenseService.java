
package com.bakery.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Expense;
import com.bakery.repository.ExpenseRepository;

@Service
public class ExpenseService {

    private final ExpenseRepository repository;

    public ExpenseService(ExpenseRepository repository) {
        this.repository = repository;
    }

    public List<Expense> getAll() {
        return repository.findAll();
    }

    public Optional<Expense> getById(Integer id) {
        return repository.findById(id);
    }

    private void validate(Expense expense) {

        if (expense.getExpenseTitle() == null
                || expense.getExpenseTitle().isBlank()) {
            throw new RuntimeException("Expense title is required.");
        }

        if (expense.getCategory() == null
                || expense.getCategory().isBlank()) {
            throw new RuntimeException("Expense category is required.");
        }

        if (expense.getAmount() == null
                || expense.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException(
                    "Expense amount must be greater than zero.");
        }

        if (expense.getExpenseDate() == null) {
            expense.setExpenseDate(LocalDate.now());
        }

        expense.setExpenseTitle(expense.getExpenseTitle().trim());
        expense.setCategory(expense.getCategory().trim());
    }

    @Transactional
    public Expense save(Expense expense) {
        validate(expense);
        return repository.save(expense);
    }

    @Transactional
    public Expense update(Integer id, Expense updatedExpense) {

        Expense existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Expense not found."));

        validate(updatedExpense);

        existing.setExpenseTitle(updatedExpense.getExpenseTitle());
        existing.setCategory(updatedExpense.getCategory());
        existing.setAmount(updatedExpense.getAmount());
        existing.setExpenseDate(updatedExpense.getExpenseDate());
        existing.setDescription(updatedExpense.getDescription());

        return repository.save(existing);
    }

    @Transactional
    public void delete(Integer id) {

        Expense expense = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Expense not found."));

        repository.delete(expense);
    }
}
