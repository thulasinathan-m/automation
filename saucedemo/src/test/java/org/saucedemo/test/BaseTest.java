package org.saucedemo.test;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.params.provider.Arguments;
import org.openqa.selenium.WebDriver;
import org.saucedemo.browser.ChromeBrowser;
import org.saucedemo.browser.EdgeBrowser;
import org.saucedemo.util.TestData;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.util.Arrays;
import java.util.stream.Stream;

import static org.saucedemo.util.TestData.properties;


public class BaseTest {
    static WebDriver driver;

    @BeforeAll
    public static void launchApp() {
        TestData.readProp();
        driver = init();
        driver.get(properties.getProperty("baseUrl"));
    }

    /*
        Default browser is Chrome, if browser not mentioned
     */
    private static WebDriver init() {
        String browser = properties.getProperty("browser", "");
        if (!browser.isEmpty() && browser.equals("Edge")) {
            driver = new EdgeBrowser().getDriver();
        } else {
            driver = new ChromeBrowser().getDriver();
        }
        driver.manage().window().maximize();
        return driver;
    }

    @AfterAll
    public static void shutdown() {
        if (!(driver == null)) {
            driver.quit();
        }
    }

    /*
        Read inputs from csv files and store data as key-value pair in test data properties,
        Which will be handy to retrieve from anywhere during test execution
     */
    public static Stream<Arguments> readCsv(String relativePath) {
        try {
            InputStream inputStream = BaseTest.class.getClassLoader().getResourceAsStream(relativePath);
            if (inputStream == null) {
                throw new RuntimeException("File not found: " + relativePath);
            }

            BufferedReader reader = new BufferedReader(new InputStreamReader(inputStream));
            String headerLine = reader.readLine();
            if (headerLine == null) {
                throw new RuntimeException("CSV file is empty: " + relativePath);
            }
            String[] headers = trimLine(headerLine);

            return reader.lines()
                    .filter(line -> !line.trim().isEmpty())
                    .map(line -> trimLine(line))
                    .map(values -> {
                        for (int i = 1; i < headers.length && i < values.length; i++) {
                            TestData.properties.setProperty(headers[i].trim(), values[i].trim());
                        }
                        return Arguments.of(values[0]);
                    });

        } catch (Exception e) {
            throw new RuntimeException("Failed to read CSV data from: " + relativePath, e);
        }
    }

    /*
        Trim unwanted spaces around delimiter
     */
    private static String[] trimLine(String line) {
        return Arrays.stream(line.split("\\|"))
                .map(String::trim)
                .toArray(String[]::new);
    }

}
