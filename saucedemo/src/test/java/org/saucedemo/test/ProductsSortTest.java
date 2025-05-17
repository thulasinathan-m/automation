package org.saucedemo.test;

import lombok.extern.java.Log;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.saucedemo.core.LoginActions;
import org.saucedemo.core.ProductsActions;

import java.util.stream.Stream;

@Log
public class ProductsSortTest extends BaseTest {
    LoginActions loginActions = new LoginActions(driver);
    ProductsActions productsActions = new ProductsActions(driver);

    @DisplayName("As a user, I verify products sort type")
    @ParameterizedTest(name = "{index} Sorting By ''{0}''")
    @MethodSource("sortByData")
    public void sortProductsBy(String context) {
        loginActions.loginIfNotLoggedIn();
        productsActions.sortProducts();
        productsActions.validateProductSort();
    }

    static Stream<Arguments> sortByData() {
        return readCsv("data/productSort.csv");
    }
}
