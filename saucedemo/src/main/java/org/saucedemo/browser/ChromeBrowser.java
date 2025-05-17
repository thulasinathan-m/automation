package org.saucedemo.browser;

import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;

import java.util.HashMap;
import java.util.Map;

public class ChromeBrowser implements WebBrowser {

    WebDriver driver;
    public ChromeBrowser() {
        getDriver();
    }

    private void initDriver() {
        Map<String, Object> prefs = new HashMap<>();
        prefs.put("credentials_enable_service", false);
        prefs.put("profile.password_manager_enabled", false);

        ChromeOptions options = new ChromeOptions();
        options.setExperimentalOption("prefs", prefs);

        // Add arguments to disable breach check
        options.addArguments(
                "--disable-features=AutofillServerCommunication,PasswordCheck,PasswordManagerEnabled",
                "--disable-save-password-bubble",
                "--incognito"
        );

        driver = new ChromeDriver(options);
    }

    @Override
    public WebDriver getDriver() {
        if (driver == null) {
            initDriver();
        }
        return driver;
    }
}
