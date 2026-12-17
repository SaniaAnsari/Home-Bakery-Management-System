package com.bakery.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;

import com.bakery.entity.Expense;
import com.bakery.entity.Inventory;
import com.bakery.entity.Order;
import com.bakery.entity.Payment;
import com.bakery.entity.Purchase;
import com.bakery.repository.ExpenseRepository;
import com.bakery.repository.OrderRepository;
import com.bakery.repository.PaymentRepository;
import com.bakery.repository.PurchaseRepository;

/**
 * Aggregates sales, expenses, purchases, order statuses, and low-stock alerts for the owner dashboard.
 */
@Service
public class DashboardService {

    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final PurchaseRepository purchaseRepository;
    private final ExpenseRepository expenseRepository;
    private final InventoryService inventoryService;

    public DashboardService(
            OrderRepository orderRepository,
            PaymentRepository paymentRepository,
            PurchaseRepository purchaseRepository,
            ExpenseRepository expenseRepository,
            InventoryService inventoryService) {
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.purchaseRepository = purchaseRepository;
        this.expenseRepository = expenseRepository;
        this.inventoryService = inventoryService;
    }

    public Map<String, Object> getSummary(LocalDate startDate, LocalDate endDate) {
        if (startDate != null && endDate != null && startDate.isAfter(endDate)) {
            throw new IllegalArgumentException("startDate cannot be after endDate.");
        }

        List<Order> orders = orderRepository.findAll().stream()
                .filter(o -> o.getOrderDate() != null
                        && isWithinRange(o.getOrderDate().toLocalDate(), startDate, endDate))
                .toList();

        Map<String, Long> ordersByStatus = new LinkedHashMap<>();
        ordersByStatus.put("Pending", 0L);
        ordersByStatus.put("Confirmed", 0L);
        ordersByStatus.put("Preparing", 0L);
        ordersByStatus.put("Ready", 0L);
        ordersByStatus.put("Delivered", 0L);
        ordersByStatus.put("Cancelled", 0L);

        for (Order order : orders) {
            String status = order.getOrderStatus() == null ? "Pending" : order.getOrderStatus();
            ordersByStatus.merge(status, 1L, Long::sum);
        }

        BigDecimal totalRevenue = paymentRepository.findAll().stream()
                .filter(p -> "Paid".equalsIgnoreCase(p.getPaymentStatus())
                        && p.getPaymentDate() != null
                        && isWithinRange(p.getPaymentDate().toLocalDate(), startDate, endDate))
                .map(Payment::getAmount)
                .filter(amount -> amount != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalPurchaseCost = purchaseRepository.findAll().stream()
                .filter(p -> isWithinRange(p.getPurchaseDate(), startDate, endDate))
                .map(Purchase::getTotalAmount)
                .filter(amount -> amount != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalExpenses = expenseRepository.findAll().stream()
                .filter(e -> isWithinRange(e.getExpenseDate(), startDate, endDate))
                .map(Expense::getAmount)
                .filter(amount -> amount != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal netProfitEstimate = totalRevenue
                .subtract(totalPurchaseCost)
                .subtract(totalExpenses);

        List<Inventory> lowStockItems = inventoryService.getLowStock();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("startDate", startDate);
        summary.put("endDate", endDate);
        summary.put("totalOrders", orders.size());
        summary.put("ordersByStatus", ordersByStatus);
        summary.put("totalRevenue", totalRevenue);
        summary.put("totalPurchaseCost", totalPurchaseCost);
        summary.put("totalExpenses", totalExpenses);
        summary.put("netProfitEstimate", netProfitEstimate);
        summary.put("lowStockCount", lowStockItems.size());
        summary.put("lowStockItems", lowStockItems);

        return summary;
    }

    private boolean isWithinRange(LocalDate date, LocalDate startDate, LocalDate endDate) {
        if (startDate == null && endDate == null) {
            return true;
        }
        if (date == null) {
            return false;
        }
        if (startDate != null && date.isBefore(startDate)) {
            return false;
        }
        if (endDate != null && date.isAfter(endDate)) {
            return false;
        }
        return true;
    }
}
