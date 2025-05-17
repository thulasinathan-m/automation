package org.saucedemo.pages;

import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.FindBy;
import org.openqa.selenium.support.PageFactory;
import org.saucedemo.util.TestData;

import static org.saucedemo.constants.Timeouts.PageTimeouts.DEFAULT_TIMEOUT;
import static org.saucedemo.constants.Timeouts.PageTimeouts.MIN_TIMEOUT;

public class LoginPage extends BasePage {
    @FindBy(id = "user-name")
    private WebElement userName;

    @FindBy(id = "password")
    private WebElement password;
    
    @FindBy(id = "login-button")
    private WebElement login;

    @FindBy(xpath = "//h3[@data-test='error']")
    private WebElement errorMessage;

    public LoginPage(WebDriver driver) {
        super(driver);
        PageFactory.initElements(driver, this);
    }

    public LoginPage populate() {
        setData(userName, "username");
        setData(password, "password");
        return this;
    }

    public void login() {
        login.click();
    }

    public String loginStatus() {
        if (driver.getCurrentUrl().contains("inventory.html")) {
            return "Login Passed";
        } else {
            return "Login Failed";
        }
    }

    public String getErrorMsg() {
        return pageHelper.waitForElementPresent(errorMessage, MIN_TIMEOUT).getText();
    }

    private void setData(WebElement element, String key) {
        pageHelper.waitForElementPresent(element, DEFAULT_TIMEOUT);
        pageHelper.clearAndSend(element, getValue(key));
    }

    private String getValue(String key) {
        return TestData.getProperty(key);
    }

}
