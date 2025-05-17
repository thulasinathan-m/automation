package org.saucedemo.pages;

import org.openqa.selenium.WebDriver;
import org.saucedemo.util.PageHelper;

public class BasePage {

    protected WebDriver driver;
    protected PageHelper pageHelper;
    public BasePage(WebDriver driver) {
        this.driver = driver;
        pageHelper = new PageHelper(driver);

    }
}
