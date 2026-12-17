
package com.bakery.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bakery.entity.User;

public interface UserRepository extends JpaRepository<User, Integer> {

    boolean existsByUsername(String username);

    Optional<User> findByUsername(String username);

    Optional<User> findByEmailIgnoreCase(String email);
}
