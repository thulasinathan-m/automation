package org.saucedemo.util;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.util.Properties;

public class TestData {
    public static Properties properties = new Properties();
    public static void readProp() {

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                TestData.class.getClassLoader().getResourceAsStream("default.properties")))) {
            String line;
            while ((line = reader.readLine()) != null) {
                line = line.trim();

                // proceed only if not empty line and commented line
                if (!(line.isEmpty() || line.startsWith("#"))) {
                    int delimiterPos = line.indexOf('=');
                    if (delimiterPos > 0) {
                        String key = line.substring(0, delimiterPos).trim();
                        String value = line.substring(delimiterPos + 1).trim();
                        properties.setProperty(key, value);
                    }
                }
            }
        } catch (IOException e) {
            throw new RuntimeException(e);
        }
    }

    public static void setProperty(String key, String value) {
        properties.setProperty(key, value);
    }

    public static String getProperty(String key) {
        return properties.getProperty(key);
    }

}
