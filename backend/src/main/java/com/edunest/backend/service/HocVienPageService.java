package com.edunest.backend.service;

import com.edunest.backend.dto.HocVienChiTietResponse;
import com.edunest.backend.tenant.TenantContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class HocVienPageService {

    private static final String STUDENTS = " FROM hoc_vien h";
    private static final String PARENTS = """
             LEFT JOIN phu_huynh p ON p.tenant_id = h.tenant_id AND p.id = h.phu_huynh_id
            """;
    private static final String TENANT = " WHERE h.tenant_id = :tenant";
    private static final String SEARCH = """
              AND (strpos(lower(h.ho_ten COLLATE "und-x-icu"), lower(:query COLLATE "und-x-icu")) > 0
                OR strpos(lower(p.ho_ten COLLATE "und-x-icu"), lower(:query COLLATE "und-x-icu")) > 0
                OR strpos(lower(p.sdt_zalo COLLATE "und-x-icu"), lower(:query COLLATE "und-x-icu")) > 0
                OR strpos(lower(p.email COLLATE "und-x-icu"), lower(:query COLLATE "und-x-icu")) > 0)
            """;

    private final JdbcClient jdbc;

    public HocVienPageService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public enum Sort {
        name("h.ho_ten COLLATE \"vi-x-icu\""), dob("h.ngay_sinh"), parent("p.ho_ten COLLATE \"vi-x-icu\"");

        private final String column;

        Sort(String column) {
            this.column = column;
        }
    }

    public enum Direction { asc, desc }

    public record StudentPage(List<HocVienChiTietResponse> rows, long total, int page, int size) {}

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public StudentPage list(int page, int size, String query, Sort sort, Direction direction, Boolean luuTru, UUID lopId) {
        UUID tenant = TenantContext.get();
        boolean searching = !query.isEmpty();
        String criteria = TENANT + (searching ? SEARCH : "")
                + (luuTru == null ? "" : " AND h.luu_tru = :luuTru")
                + (lopId == null ? "" : """
                      AND EXISTS (SELECT 1 FROM ghi_danh g WHERE g.tenant_id = h.tenant_id
                          AND g.hoc_vien_id = h.id AND g.lop_id = :lopId)
                    """);
        var count = jdbc.sql("SELECT count(*)" + STUDENTS + (searching ? PARENTS : "") + criteria)
                .param("tenant", tenant);
        if (searching) count.param("query", query);
        if (luuTru != null) count.param("luuTru", luuTru);
        if (lopId != null) count.param("lopId", lopId);
        long total = count.query(Long.class).single();
        long offset = (long) page * size;
        if (offset >= total) return new StudentPage(List.of(), total, page, size);

        String columns = """
                SELECT h.id, h.ho_ten, h.ngay_sinh, h.phu_huynh_id, h.luu_tru,
                       p.ho_ten AS ten_phu_huynh, p.sdt_zalo, p.email
                """;
        String order = " ORDER BY " + sort.column + " " + direction + " NULLS LAST, h.id";
        String limit = " LIMIT :size OFFSET :offset";
        // Parent sorting and search depend on the joined row. Other pages can limit first.
        String sql = !searching && sort != Sort.parent
                ? columns + " FROM (SELECT h.id, h.tenant_id, h.ho_ten, h.ngay_sinh, h.phu_huynh_id, h.luu_tru"
                    + STUDENTS + criteria + order + limit + ") h" + PARENTS + order
                : columns + STUDENTS + PARENTS + criteria + order + limit;
        var rows = jdbc.sql(sql)
                .param("tenant", tenant).param("size", size).param("offset", offset);
        if (searching) rows.param("query", query);
        if (luuTru != null) rows.param("luuTru", luuTru);
        if (lopId != null) rows.param("lopId", lopId);
        List<HocVienChiTietResponse> result = rows.query((rs, rowNum) -> {
            var student = new HocVienChiTietResponse(rs.getObject("id", UUID.class), rs.getString("ho_ten"),
                    rs.getObject("ngay_sinh", LocalDate.class), rs.getObject("phu_huynh_id", UUID.class),
                    rs.getString("ten_phu_huynh"), rs.getString("sdt_zalo"), rs.getString("email"));
            student.setLuuTru(rs.getBoolean("luu_tru"));
            return student;
        }).list();
        return new StudentPage(result, total, page, size);
    }
}
