package org.saucedemo.util;

import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;
import java.util.List;

public class PageHelper {

    private WebDriver driver;
    public PageHelper(WebDriver driver) {
        this.driver = driver;
    }

    public WebElement waitForElementPresent(final WebElement element, final int timeout) {
        return getWebDriverWait(driver, timeout).until(ExpectedConditions.visibilityOf(element));
    }

    public List<WebElement> waitForElementsPresent(final List<WebElement> element, final int timeout) {
        return getWebDriverWait(driver, timeout).until(ExpectedConditions.visibilityOfAllElements(element));
    }

    public void clearAndSend(final WebElement element, String value) {
        element.clear();
        element.sendKeys(value);
    }

    private WebDriverWait getWebDriverWait(WebDriver driver, long timeout) {
        return new WebDriverWait(driver, Duration.ofSeconds(timeout));
    }
}
