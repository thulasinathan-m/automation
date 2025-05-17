package org.saucedemo.browser;

import org.openqa.selenium.WebDriver;
import org.openqa.selenium.edge.EdgeDriver;

public class EdgeBrowser implements WebBrowser {

    WebDriver driver;
    public EdgeBrowser() {
        getDriver();
    }

    private void initDriver() {
        driver = new EdgeDriver();
    }

    @Override
    public WebDriver getDriver() {
        if (driver == null) {
            initDriver();
        }
        return driver;
    }
}
