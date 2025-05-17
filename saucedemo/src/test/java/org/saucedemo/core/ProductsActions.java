package org.saucedemo.core;

import lombok.extern.java.Log;
import org.openqa.selenium.WebDriver;
import org.saucedemo.constants.SortType;
import org.saucedemo.pages.ProductsPage;
import org.saucedemo.util.SortCheck;
import org.saucedemo.util.TestData;

import java.util.List;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.*;

@Log
public class ProductsActions {

    WebDriver driver;

    ProductsPage productsPage;
    private List<String> products;
    private String type;

    public ProductsActions(WebDriver driver) {
        this.driver = driver;
        productsPage = new ProductsPage(driver);
    }

    public void addItemToCart() {
        String itemName = TestData.getProperty("itemName");
        productsPage.addItem(itemName);
        String propertyDetails = TestData.getProperty("productDetails");
        log.info(String.format("Product Details: " + System.lineSeparator() + "%s", propertyDetails));
    }

    public void sortProducts() {
        type = TestData.getProperty("sortBy");
        products = productsPage.sortBy(type);
        log.info(String.format("Products: %s", products));
    }

    public void getItemsCount() {
        int itemsAvailable = productsPage.itemsCount();
        log.info(String.format("Number of items available: %s", itemsAvailable));
    }

    public void logout() {
        LoginActions loginActions = new LoginActions(driver);
        if (loginActions.isLoggedIn()) {
            new ProductsPage(driver).logout();
        }
    }

    public int logCartCount(String cartCount) {
        int count = Integer.valueOf(TestData.getProperty(cartCount));
        if (cartCount.contains("Before")) {
            log.info(String.format("Cart count before adding item: %s", count));
        } else {
            log.info(String.format("Cart count after adding item: %s", count));
        }
        return count;
    }

    private boolean isSorted(SortType sortType, List<String> products) {
        switch (sortType) {
            case TEXT_ASC:
                return SortCheck.isTextAsc(products);
            case TEXT_DESC:
                return SortCheck.isTextDesc(products);
            case NUMBER_ASC:
                return SortCheck.isNumberAsc(products);
            case NUMBER_DESC:
                return SortCheck.isNumberDesc(products);
            default:
                throw new IllegalArgumentException("Unsupported Sort Type: " + sortType);
        }
    }

    public void validateProductSort() {
        boolean isSorted = isSorted(SortType.fromSortType(type), products);
        assertThat("Products sort failed: ", isSorted, is(equalTo(true)));
    }

    public void verifyProductStatus() {
        String type = TestData.getProperty("addOrRemove");
        String expected = type.equals("add") ? "Remove" : "Add to cart";
        String actual = productsPage.getButtonTxt();
        assertThat("Failed to add or remove product:", actual, is(equalTo(expected)));

    }

    public void verifyCartCount() {
        int beforeCount = logCartCount("cartCountBefore");
        int afterCount = logCartCount("cartCountAfter");
        String productChanged = productsPage.getProductChange();
        if (productChanged.equals("Increment")) {
            assertThat("Product added so count should be increased:", afterCount, is(equalTo(++beforeCount)));
        } else if (productChanged.equals("Decrement")) {
            assertThat("Product removed so count should be decreased:", afterCount, is(equalTo(--beforeCount)));
        } else if (productChanged.equals("None")) {
            assertThat("No changes in product, so count should be same:", afterCount, is(equalTo(beforeCount)));
        }
    }
}
