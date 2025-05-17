package org.saucedemo.pages;

import lombok.extern.java.Log;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.FindBy;
import org.openqa.selenium.support.PageFactory;
import org.openqa.selenium.support.ui.Select;
import org.saucedemo.custom.CustomWebElement;
import org.saucedemo.util.TestData;

import java.util.List;
import java.util.stream.Collectors;

import static org.saucedemo.constants.Timeouts.PageTimeouts.DEFAULT_TIMEOUT;

@Log
public class ProductsPage extends BasePage {

    @FindBy(id = "react-burger-menu-btn")
    private WebElement menu;

    @FindBy(id = "logout_sidebar_link")
    private WebElement logout;

    @FindBy(className = "inventory_item")
    private List<WebElement> items;

    @FindBy(className = "shopping_cart_link")
    private WebElement cart;

    @FindBy(className = "product_sort_container")
    private WebElement sort;

    private String productDetails;
    private String buttonTxt;
    private String productChange;


    public ProductsPage(WebDriver driver) {
        super(driver);
        PageFactory.initElements(driver, this);
    }

    public void logout() {
        clickMenu();
        pageHelper.waitForElementPresent(logout, DEFAULT_TIMEOUT).click();
    }

    public int itemsCount() {
        pageHelper.waitForElementsPresent(items, DEFAULT_TIMEOUT);
        return items.size();
    }

    public String cartCount() {
        String cartCount = pageHelper.waitForElementPresent(cart, DEFAULT_TIMEOUT).getText();
        if (cartCount.isEmpty()) {
            return "0";
        } else {
            return cartCount;
        }
    }

    public String getButtonTxt() {
        return buttonTxt;
    }

    public String getProductChange() {
        return productChange;
    }

    public ProductsPage addItem(String item) {
        pageHelper.waitForElementsPresent(items, DEFAULT_TIMEOUT);
        TestData.setProperty("cartCountBefore", cartCount());
        for (int i = 0; i < items.size(); i++) {
            WebElement element = items.get(i);
            int index = i + 1;
            String itemName = locate(element, getItemNameXpath(index)).getText();
            if (itemName.equals(item)) {
                productDetails = new CustomWebElement(element).getText();
                TestData.setProperty("productDetails", productDetails);
                addOrRemoveItem(element, item, index);
                break;
            }
        }
        return this;
    }

    private void addOrRemoveItem(WebElement element, String item, int index) {
        WebElement addOrRemoveBtn = locate(element, getButtonXpath(index));
        String type = TestData.getProperty("addOrRemove");
        addOrRemove(element, addOrRemoveBtn, item, index, type);
        TestData.setProperty("cartCountAfter", cartCount());
    }

    private void addOrRemove(WebElement element, WebElement addOrRemoveBtn, String item, int index, String type) {
        String buttonType = addOrRemoveBtn.getText().equals("Remove") ? "remove" : "add";
        if (!buttonType.equals(type) && buttonType.equals("remove")) {
            log.info(String.format("Product is already added, so '%s' is not required", type));
            productChange = "None";
        } else if (!buttonType.equals(type) && buttonType.equals("add")) {
            log.info(String.format("Product is not added, so '%s' is not required", type));
            productChange = "None";
        } else {
            log.info(String.format("Product is eligible to '%s', so proceed to '%s'", buttonType, type));
            productChange = type.equals("add") ? "Increment" : "Decrement";
            addOrRemoveBtn.click();
            checkItemStatus(locate(element, getButtonXpath(index)), item);
        }
        buttonTxt = locate(element, getButtonXpath(index)).getText();
    }

    private void checkItemStatus(WebElement addOrRemoveButton, String item) {
        if (addOrRemoveButton.getText().equals("Remove")) {
            log.info(String.format("Product '%s' added successfully!", item));
        } else {
            log.info(String.format("Product '%s' removed successfully!", item));
        }
    }

    public List<String> sortBy(String type) {
        pageHelper.waitForElementPresent(sort, DEFAULT_TIMEOUT);
        Select sortOptions = new Select(sort);
        sortOptions.selectByValue(type);
        List<String> productSort;
        if (type.equals("az") || type.equals("za")) {
            productSort = getAllProductDetails("//div[@class='inventory_item_name ']");
        } else {
            productSort = getAllProductDetails("//div[@class='inventory_item_price']");
        }
        return productSort;
    }

    public WebElement locate(WebElement element, String xpath) {
        return element.findElement(By.xpath(xpath));
    }

    private String getButtonXpath(int index) {
        return "(//div[@class='pricebar']/button)[" + index + "]";
    }

    private String getItemNameXpath(int index) {
        return "(//div[@data-test='inventory-item-name'])[" + index + "]";
    }

    public List<String> getAllProductDetails(String xpath) {
        return driver.findElements(By.xpath(xpath))
                .stream()
                .map(WebElement::getText)
                .collect(Collectors.toList());
    }

    public void clickMenu() {
        pageHelper.waitForElementPresent(menu, DEFAULT_TIMEOUT).click();
    }

}
