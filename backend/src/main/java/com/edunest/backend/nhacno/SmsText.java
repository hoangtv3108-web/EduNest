package com.edunest.backend.nhacno;

final class SmsText {
    private static final String BASIC = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡"
            + "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
    private static final String EXTENDED = "\f^{}\\[~]|€";

    private SmsText() {}

    record Size(String encoding, int units, int segments) {}

    static Size size(String text) {
        if (text.isEmpty()) return new Size("GSM-7", 0, 0);
        boolean gsm = text.chars().allMatch(c -> BASIC.indexOf(c) >= 0 || EXTENDED.indexOf(c) >= 0);
        int units = gsm ? text.chars().map(c -> EXTENDED.indexOf(c) >= 0 ? 2 : 1).sum() : text.length();
        int single = gsm ? 160 : 70;
        int part = gsm ? 153 : 67;
        if (units <= single) return new Size(gsm ? "GSM-7" : "UCS-2", units, 1);
        int segments = 1;
        int used = 0;
        for (int i = 0; i < text.length();) {
            int cp = text.codePointAt(i);
            int width = gsm ? (EXTENDED.indexOf(cp) >= 0 ? 2 : 1) : Character.charCount(cp);
            if (used + width > part) {
                segments++;
                used = 0;
            }
            used += width;
            i += Character.charCount(cp);
        }
        return new Size(gsm ? "GSM-7" : "UCS-2", units, segments);
    }

    static String render(String template, String brand) {
        return template.replace("{brand}", brand);
    }

    static boolean permitted(String template) {
        return template != null && template.length() <= 250
                && template.matches("\\{brand\\} [\\p{L}\\p{M} ,.!?()\\-]+")
                && !template.contains("..");
    }
}
