
package com.bakery.service;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.Customer;
import com.bakery.repository.CustomerRepository;
import com.bakery.repository.OrderRepository;

@Service
public class CustomerService {

    private final CustomerRepository repository;
    private final OrderRepository orderRepository;

    public CustomerService(CustomerRepository repository,
                           OrderRepository orderRepository) {
        this.repository = repository;
        this.orderRepository = orderRepository;
    }

    public List<Customer> getAll() {
        return repository.findAll();
    }

    public Optional<Customer> getById(Integer id) {
        return repository.findById(id);
    }

    @Transactional
    public Customer save(Customer customer) {
        if (customer.getCustomerName() == null
                || customer.getCustomerName().trim().isEmpty()) {
            throw new IllegalArgumentException("Customer name is required.");
        }

        if (customer.getPhone() == null
                || customer.getPhone().trim().isEmpty()) {
            throw new IllegalArgumentException("Customer phone is required.");
        }

        String phone = customer.getPhone().trim();
        String email = customer.getEmail();

        if (!phone.matches("[0-9+()\\- ]{7,20}")) {
            throw new IllegalArgumentException("Invalid customer phone number.");
        }

        if (email != null && !email.trim().isEmpty()
                && !email.trim().matches("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+$")) {
            throw new IllegalArgumentException("Invalid customer email.");
        }

        if (repository.existsByPhone(phone)) {
            boolean sameRecord = customer.getCustomerId() != null
                    && repository.findById(customer.getCustomerId())
                            .map(existing -> existing.getPhone().equals(phone))
                            .orElse(false);

            if (!sameRecord) {
                throw new IllegalArgumentException("Phone number already exists.");
            }
        }

        customer.setCustomerName(customer.getCustomerName().trim());
        customer.setPhone(phone);

        if (email != null) {
            customer.setEmail(email.trim());
        }

        return repository.save(customer);
    }

    @Transactional
    public void delete(Integer id) {
        Customer customer = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Customer not found."));

        if (orderRepository.existsByCustomer_CustomerId(id)) {
            throw new IllegalStateException(
                    "Cannot delete customer because orders are linked to this customer.");
        }

        repository.delete(customer);
    }
}
