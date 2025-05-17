package org.saucedemo.constants;

public enum SortType {
    TEXT_ASC("az"),
    TEXT_DESC("za"),
    NUMBER_ASC("lohi"),
    NUMBER_DESC("hilo");

    private final String type;

    SortType(String type) {
        this.type = type;
    }

    public String getType() {
        return type;
    }

    public static SortType fromSortType(String sortType) {
        for (SortType sortTyper : values()) {
            if (sortTyper.type.equalsIgnoreCase(sortType)) {
                return sortTyper;
            }
        }
        throw new IllegalArgumentException("Unknown sort type: " + sortType);
    }
}
