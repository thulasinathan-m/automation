package org.saucedemo.core;

import lombok.extern.java.Log;
import org.openqa.selenium.WebDriver;
import org.saucedemo.pages.LoginPage;
import org.saucedemo.util.TestData;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.*;

@Log
public class LoginActions {

    WebDriver driver;
    LoginPage loginPage;
    public LoginActions(WebDriver driver) {
        this.driver = driver;
        loginPage = new LoginPage(driver);
    }

    public void login() {
        loginPage.populate().login();
        if (isLoggedIn()) {
            loggedInUserDetails();
        }
    }

    private void loggedInUserDetails() {
        String cookieUser = getUserFromCookie();
        String testDataUser = TestData.getProperty("username");
        log.info(String.format("Logged in user from test data: %s", testDataUser));
        log.info(String.format("Logged in user from Cookie: %s", cookieUser));
    }

    public String getUserFromCookie() {
        String cookieUser = "";
        try {
            cookieUser = driver.manage().getCookieNamed("session-username").getValue();
        } catch (NullPointerException e) {
            log.info("Username is not found in cookie");
        }
        return cookieUser;
    }

    /*
        Login only if not logged-in already
     */
    public void loginIfNotLoggedIn() {
        if (!isLoggedIn()) {
            login();
        }
    }

    public boolean isLoggedIn() {
        return getLoginStatus().equals("Login Passed");
    }

    public String getLoginStatus() {
        return loginPage.loginStatus();
    }

    public String getLoginErrMsg() {
        return loginPage.getErrorMsg();
    }

    public void validateLogin() {
        String expectedStatus = TestData.properties.getProperty("validateStatus");
        String expectedErrorMsg = TestData.properties.getProperty("validateErrorMessage");
        assertThat("Login Status didn't match: ", expectedStatus, is(equalTo(getLoginStatus())));
        if (expectedStatus.equals("Login Failed") && !expectedErrorMsg.isEmpty()) {
            String errMsg = getLoginErrMsg();
            assertThat("Login Failed Error Message is not matching:", errMsg, containsString(expectedErrorMsg));
        }
    }

    public void validateUser() {
        String expectedUser = TestData.properties.getProperty("username");
        if (isLoggedIn()) {
            assertThat("Login user didn't match:", expectedUser, is(equalTo(getUserFromCookie())));
        }
    }

}
