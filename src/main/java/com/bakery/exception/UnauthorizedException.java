package com.bakery.exception;

/**
 * Thrown when authentication is missing, invalid, or expired.
 */
public class UnauthorizedException extends RuntimeException {

    public UnauthorizedException(String message) {
        super(message);
    }
}
