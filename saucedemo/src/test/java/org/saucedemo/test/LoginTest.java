package org.saucedemo.test;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.saucedemo.core.ProductsActions;
import org.saucedemo.core.LoginActions;

import java.util.stream.Stream;


public class LoginTest extends BaseTest {

    LoginActions loginActions = new LoginActions(driver);
    ProductsActions homeActions = new ProductsActions(driver);

    @DisplayName("As a user, I validate logins")
    @ParameterizedTest(name = "{index} Login validation for user ''{0}''")
    @MethodSource("loginData")
    public void login(String context) {
        loginActions.login();
        loginActions.validateLogin();
        homeActions.logout();
    }

    @DisplayName("As a user, I validate whether the logged in username matches the cookie user-name")
    @ParameterizedTest(name = "{index} Validate username of ''{0}'' against cookie user-name")
    @MethodSource("loginData")
    public void validateloginUser(String context) {
        loginActions.login();
        loginActions.validateUser();
        homeActions.logout();
    }


    static Stream<Arguments> loginData() {
        return readCsv("data/login.csv");
    }

}
