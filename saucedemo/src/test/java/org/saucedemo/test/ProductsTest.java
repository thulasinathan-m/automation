package org.saucedemo.test;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.saucedemo.core.ProductsActions;
import org.saucedemo.core.LoginActions;

import java.util.stream.Stream;

public class ProductsTest extends BaseTest {

    LoginActions loginActions = new LoginActions(driver);
    ProductsActions productsActions = new ProductsActions(driver);

    @DisplayName("As a user, I verify whether items can be added to Cart")
    @ParameterizedTest(name = "{index} Adding item ''{0}''")
    @MethodSource("itemCartData")
    public void addItemToCart(String context) {
        loginActions.loginIfNotLoggedIn();
        productsActions.getItemsCount();
        productsActions.addItemToCart();
        productsActions.verifyProductStatus();
    }

    @DisplayName("As a user, I verify whether the Cart count after adding or removing products")
    @ParameterizedTest(name = "{index} Added item ''{0}''")
    @MethodSource("itemCartData")
    public void validateCartCount(String context) {
        addItemToCart(context);
        productsActions.verifyCartCount();
    }

    static Stream<Arguments> itemCartData() {
        return readCsv("data/productCart.csv");
    }
}
