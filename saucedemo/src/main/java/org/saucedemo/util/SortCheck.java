package org.saucedemo.util;

import java.util.List;
import java.util.stream.IntStream;

public class SortCheck {
    public static boolean isTextAsc(List<String> list) {
        return IntStream.range(0, list.size() - 1)
                .allMatch(i -> list.get(i).compareToIgnoreCase(list.get(i + 1)) <= 0);
    }

    public static boolean isTextDesc(List<String> list) {
        return IntStream.range(0, list.size() - 1)
                .allMatch(i -> list.get(i).compareToIgnoreCase(list.get(i + 1)) >= 0);
    }

    public static boolean isNumberAsc(List<String> list) {
        return IntStream.range(0, list.size() - 1)
                .allMatch(i -> parsePrice(list.get(i)) <= parsePrice(list.get(i + 1)));
    }

    public static boolean isNumberDesc(List<String> list) {
        return IntStream.range(0, list.size() - 1)
                .allMatch(i -> parsePrice(list.get(i)) >= parsePrice(list.get(i + 1)));
    }

    private static Double parsePrice(String s) {
        // Remove currency symbols, commas, spaces etc. Customize as needed
        String clean = s.replaceAll("[^\\d.\\-]", "");
        return Double.parseDouble(clean);
    }
}
