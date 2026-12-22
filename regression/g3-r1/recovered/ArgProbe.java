class ArgProbe {
    public static void main(String[] args) {
        if (args.length != 1) throw new IllegalArgumentException("Expected one synthetic path");
        args[0].codePoints().forEach(codePoint -> System.out.printf("U+%04X%n", codePoint));
    }
}
