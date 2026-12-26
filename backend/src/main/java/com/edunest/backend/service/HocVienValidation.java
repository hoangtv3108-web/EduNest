package com.edunest.backend.service;

import com.edunest.backend.util.ThoiGianVN;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

final class HocVienValidation {
    private HocVienValidation() {}

    static String chuanHoa(String value) {
        return value == null ? "" : value.strip();
    }

    static List<String> kiemTra(String hoTen, LocalDate ngaySinh) {
        List<String> loi = new ArrayList<>();
        if (hoTen.isBlank()) loi.add("Tên học viên trống");
        if (hoTen.length() > 200) loi.add("Tên học viên tối đa 200 ký tự");
        if (ngaySinh != null && ngaySinh.isAfter(ThoiGianVN.homNay())) {
            loi.add("Ngày sinh không được ở tương lai");
        }
        return loi;
    }
}
