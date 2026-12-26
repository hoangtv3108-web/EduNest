package com.edunest.backend.nhacno;

import com.google.i18n.phonenumbers.NumberParseException;
import com.google.i18n.phonenumbers.PhoneNumberUtil;
import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;

final class ReminderContact {
    private static final PhoneNumberUtil PHONES = PhoneNumberUtil.getInstance();

    private ReminderContact() {}

    static String mobile(String raw) {
        if (raw == null || raw.length() > 40 || !raw.strip().matches("\\+?[0-9 .()\\-]+")) return null;
        try {
            var phone = PHONES.parse(raw, "VN");
            return PHONES.isValidNumberForRegion(phone, "VN")
                    && PHONES.getNumberType(phone) == PhoneNumberUtil.PhoneNumberType.MOBILE
                    ? PHONES.format(phone, PhoneNumberUtil.PhoneNumberFormat.E164) : null;
        } catch (NumberParseException e) {
            return null;
        }
    }

    static String email(String raw) {
        if (raw == null || raw.isBlank() || raw.length() > 254 || raw.indexOf('\n') >= 0 || raw.indexOf('\r') >= 0) return null;
        try {
            var address = new InternetAddress(raw.strip(), true);
            address.validate();
            return raw.strip().equals(address.getAddress()) && address.getAddress().contains("@") ? address.getAddress() : null;
        } catch (AddressException e) {
            return null;
        }
    }
}
