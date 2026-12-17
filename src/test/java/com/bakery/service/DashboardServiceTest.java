package com.bakery.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.bakery.entity.Expense;
import com.bakery.entity.Inventory;
import com.bakery.entity.Order;
import com.bakery.entity.Payment;
import com.bakery.entity.Purchase;
import com.bakery.repository.ExpenseRepository;
import com.bakery.repository.OrderRepository;
import com.bakery.repository.PaymentRepository;
import com.bakery.repository.PurchaseRepository;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    @Mock private OrderRepository orderRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private PurchaseRepository purchaseRepository;
    @Mock private ExpenseRepository expenseRepository;
    @Mock private InventoryService inventoryService;

    @InjectMocks private DashboardService dashboardService;

    @Test
    void summaryComputesTotalsAndLowStock() {
        Order o1 = new Order();
        o1.setOrderStatus("Delivered");
        o1.setOrderDate(LocalDateTime.of(2026, 12, 10, 10, 0));

        Order o2 = new Order();
        o2.setOrderStatus("Pending");
        o2.setOrderDate(LocalDateTime.of(2026, 12, 11, 12, 0));

        Payment p1 = new Payment();
        p1.setPaymentStatus("Paid");
        p1.setAmount(new BigDecimal("1500.00"));
        p1.setPaymentDate(LocalDateTime.of(2026, 12, 10, 11, 0));

        Purchase pur = new Purchase();
        pur.setTotalAmount(new BigDecimal("400.00"));
        pur.setPurchaseDate(LocalDate.of(2026, 12, 10));

        Expense exp = new Expense();
        exp.setAmount(new BigDecimal("100.00"));
        exp.setExpenseDate(LocalDate.of(2026, 12, 10));

        Inventory lowItem = new Inventory();
        lowItem.setIngredientId(1);

        when(orderRepository.findAll()).thenReturn(List.of(o1, o2));
        when(paymentRepository.findAll()).thenReturn(List.of(p1));
        when(purchaseRepository.findAll()).thenReturn(List.of(pur));
        when(expenseRepository.findAll()).thenReturn(List.of(exp));
        when(inventoryService.getLowStock()).thenReturn(List.of(lowItem));

        Map<String, Object> summary = dashboardService.getSummary(
                LocalDate.of(2026, 12, 1),
                LocalDate.of(2026, 12, 31));

        assertEquals(2, summary.get("totalOrders"));
        assertEquals(new BigDecimal("1500.00"), summary.get("totalRevenue"));
        assertEquals(new BigDecimal("400.00"), summary.get("totalPurchaseCost"));
        assertEquals(new BigDecimal("100.00"), summary.get("totalExpenses"));
        assertEquals(new BigDecimal("1000.00"), summary.get("netProfitEstimate"));
        assertEquals(1, summary.get("lowStockCount"));
    }

    @Test
    void summaryRejectsInvalidDateRange() {
        assertThrows(IllegalArgumentException.class, () ->
                dashboardService.getSummary(LocalDate.of(2026, 12, 15), LocalDate.of(2026, 12, 1)));
    }
}
