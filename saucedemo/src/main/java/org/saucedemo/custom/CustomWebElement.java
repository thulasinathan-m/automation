package org.saucedemo.custom;

import org.jspecify.annotations.Nullable;
import org.openqa.selenium.*;

import java.util.List;

public class CustomWebElement implements WebElement {

    private final WebElement customWebElement;

    public CustomWebElement(WebElement customWebElement) {
        this.customWebElement = customWebElement;
    }

    @Override
    public void click() {

    }

    @Override
    public void submit() {

    }

    @Override
    public void sendKeys(CharSequence... keysToSend) {

    }

    @Override
    public void clear() {

    }

    @Override
    public String getTagName() {
        return null;
    }

    @Override
    public @Nullable String getAttribute(String name) {
        return null;
    }

    @Override
    public boolean isSelected() {
        return false;
    }

    @Override
    public boolean isEnabled() {
        return false;
    }

    /*
        Overridden getText method to return all details about the product
     */
    @Override
    public String getText() {
        try {
            String name = customWebElement.findElement(By.className("inventory_item_name")).getText();
            String desc = customWebElement.findElement(By.className("inventory_item_desc")).getText();
            String price = customWebElement.findElement(By.className("inventory_item_price")).getText();

            return String.format("Item Name: %s" + System.lineSeparator() + "Description: %s"
                    + System.lineSeparator() + "Item Price: %s", name, desc, price);
        } catch (NoSuchElementException e) {
            return "[Invalid inventory item structure]";
        }
    }

    @Override
    public List<WebElement> findElements(By by) {
        return null;
    }

    @Override
    public WebElement findElement(By by) {
        return null;
    }

    @Override
    public boolean isDisplayed() {
        return false;
    }

    @Override
    public Point getLocation() {
        return null;
    }

    @Override
    public Dimension getSize() {
        return null;
    }

    @Override
    public Rectangle getRect() {
        return null;
    }

    @Override
    public String getCssValue(String propertyName) {
        return null;
    }

    @Override
    public <X> X getScreenshotAs(OutputType<X> target) throws WebDriverException {
        return null;
    }
}
