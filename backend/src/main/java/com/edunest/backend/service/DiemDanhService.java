package com.edunest.backend.service;

import com.edunest.backend.audit.HanhDongKiemToan;
import com.edunest.backend.audit.NhatKyKiemToanService;
import com.edunest.backend.dto.CapNhatDiemDanhRequest;
import com.edunest.backend.dto.DiemDanhChiTietRequest;
import com.edunest.backend.dto.DiemDanhRowResponse;
import com.edunest.backend.entity.BuoiHoc;
import com.edunest.backend.entity.DiemDanh;
import com.edunest.backend.entity.GhiDanh;
import com.edunest.backend.entity.HocVien;
import com.edunest.backend.repository.BuoiHocRepository;
import com.edunest.backend.repository.DiemDanhRepository;
import com.edunest.backend.repository.GhiDanhRepository;
import com.edunest.backend.repository.HocVienRepository;
import com.edunest.backend.repository.LopRepository;
import com.edunest.backend.tenant.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

@Service
public class DiemDanhService {

    private final DiemDanhRepository diemDanhRepository;
    private final BuoiHocRepository buoiHocRepository;
    private final GhiDanhRepository ghiDanhRepository;
    private final HocVienRepository hocVienRepository;
    private final NhatKyKiemToanService nhatKy;
    private final PhamViGiaoVien phamVi;
    private final LopRepository lopRepository;
    private final KhoaLichHoc khoaLich;

    public DiemDanhService(DiemDanhRepository diemDanhRepository,
            BuoiHocRepository buoiHocRepository,
            GhiDanhRepository ghiDanhRepository,
            HocVienRepository hocVienRepository,
            NhatKyKiemToanService nhatKy, PhamViGiaoVien phamVi, LopRepository lopRepository, KhoaLichHoc khoaLich) {
        this.diemDanhRepository = diemDanhRepository;
        this.buoiHocRepository = buoiHocRepository;
        this.ghiDanhRepository = ghiDanhRepository;
        this.hocVienRepository = hocVienRepository;
        this.nhatKy = nhatKy;
        this.phamVi = phamVi;
        this.lopRepository = lopRepository;
        this.khoaLich = khoaLich;
    }

    /**
     * Lấy bảng điểm danh của một buổi học, bao gồm toàn bộ học viên đã ghi danh vào
     * lớp.
     */
    @Transactional(readOnly = true)
    public List<DiemDanhRowResponse> layBangDiemDanh(UUID buoiHocId) {
        BuoiHoc buoiHoc = buoiHocRepository.findById(buoiHocId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy buổi học với ID: " + buoiHocId));

        phamVi.kiemTraLop(buoiHoc.getLopId());
        if (!buoiHoc.coTheDiemDanh()) throw new IllegalStateException("Buổi học này không còn hiệu lực điểm danh.");
        // Lấy danh sách học viên ghi danh vào lớp của buổi học này
        List<GhiDanh> ghiDanhList = ghiDanhRepository.findByLopId(buoiHoc.getLopId());

        // Lấy các bản ghi điểm danh đã có của buổi học
        List<DiemDanh> diemDanhList = diemDanhRepository.findByBuoiHocId(buoiHocId);
        Map<UUID, DiemDanh> mapDiemDanh = new HashMap<>();
        for (DiemDanh dd : diemDanhList) {
            mapDiemDanh.put(dd.getHocVienId(), dd);
        }

        Set<UUID> roster = new LinkedHashSet<>();
        for (GhiDanh gd : ghiDanhList) {
            if (!gd.getNgayBatDau().isAfter(buoiHoc.getNgayHoc())) roster.add(gd.getHocVienId());
        }
        roster.addAll(mapDiemDanh.keySet());
        Map<UUID, HocVien> hocVien = new HashMap<>();
        hocVienRepository.findAllById(roster).forEach(hv -> hocVien.put(hv.getId(), hv));
        List<DiemDanhRowResponse> rows = new ArrayList<>();
        for (UUID id : roster) {
            HocVien hv = hocVien.get(id);
            if (hv == null) continue;
            DiemDanh dd = mapDiemDanh.get(id);
            rows.add(new DiemDanhRowResponse(id, hv.getHoTen(), dd == null ? null : dd.getTrangThai(),
                    dd == null ? null : dd.getGhiChu(), dd == null ? -1 : dd.getVersion()));
        }
        return rows;
    }

    /**
     * Cập nhật danh sách điểm danh cho buổi học (UPSERT).
     * Gán tenant_id hiện tại từ TenantContext khi thêm mới.
     */
    @Transactional
    public List<DiemDanhRowResponse> capNhatDiemDanh(CapNhatDiemDanhRequest req) {
        khoaLich.khoaTrungTam();
        UUID tenantId = TenantContext.get();
        if (tenantId == null) {
            throw new IllegalStateException("Không xác định được tenant_id của phiên làm việc");
        }

        BuoiHoc buoiHoc = buoiHocRepository.findById(req.getBuoiHocId())
                .orElseThrow(
                        () -> new IllegalArgumentException("Không tìm thấy buổi học với ID: " + req.getBuoiHocId()));

        lopRepository.findByIdForUpdate(buoiHoc.getLopId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học"));
        phamVi.kiemTraLop(buoiHoc.getLopId());
        if (!buoiHoc.coTheDiemDanh()) throw new IllegalStateException("Buổi học này không còn hiệu lực điểm danh.");
        Set<UUID> hocVienTrongLop = new HashSet<>();
        for (GhiDanh gd : ghiDanhRepository.findByLopId(buoiHoc.getLopId())) {
            if (!gd.getNgayBatDau().isAfter(buoiHoc.getNgayHoc())) hocVienTrongLop.add(gd.getHocVienId());
        }
        Set<UUID> daNhap = new HashSet<>();
        for (DiemDanhChiTietRequest item : req.getDanhSach()) {
            if (!hocVienTrongLop.contains(item.getHocVienId()) || !daNhap.add(item.getHocVienId())) {
                throw new IllegalArgumentException("Học viên chưa ghi danh vào ngày học hoặc bị nhập trùng");
            }
        }

        List<DiemDanh> toSave = new ArrayList<>();
        // Ghi nhật ký kiểm toán: sửa bản ghi cũ -> từng dòng (cũ/mới); điểm danh lần
        // đầu -> một dòng cho cả buổi
        List<Map<String, Object>> luotSua = new ArrayList<>();
        List<DiemDanh> daSua = new ArrayList<>();
        List<Map<String, Object>> diemDanhMoi = new ArrayList<>();

        for (DiemDanhChiTietRequest item : req.getDanhSach()) {
            DiemDanh dd = diemDanhRepository.findByBuoiHocIdAndHocVienId(buoiHoc.getId(), item.getHocVienId())
                    .orElse(null);

            String ghiChu = chuanHoaGhiChu(item.getGhiChu());
            if (dd != null && dd.getTrangThai().equals(item.getTrangThai())
                    && Objects.equals(chuanHoaGhiChu(dd.getGhiChu()), ghiChu)) continue;

            int version = dd == null ? -1 : dd.getVersion();
            if (item.getVersion() != null && item.getVersion() != version) {
                throw new IllegalStateException("Điểm danh đã được cập nhật. Hãy tải lại bảng trước khi lưu.");
            }
            if (dd != null) {
                luotSua.add(chupDiemDanh(dd));
                dd.setTrangThai(item.getTrangThai());
                dd.setGhiChu(ghiChu);
                dd.setThoiDiem(OffsetDateTime.now());
                daSua.add(dd);
                toSave.add(dd);
            } else {
                DiemDanh moi = new DiemDanh(tenantId, buoiHoc.getId(), item.getHocVienId(),
                        item.getTrangThai(), ghiChu);
                toSave.add(moi);
                diemDanhMoi.add(chupDiemDanh(moi));
            }
        }

        diemDanhRepository.saveAllAndFlush(toSave);

        for (int i = 0; i < daSua.size(); i++) {
            DiemDanh dd = daSua.get(i);
            nhatKy.ghi(HanhDongKiemToan.SUA_DIEM_DANH, HanhDongKiemToan.DOI_TUONG_DIEM_DANH,
                    dd.getId(), luotSua.get(i), chupDiemDanh(dd));
        }
        if (!diemDanhMoi.isEmpty()) {
            nhatKy.ghi(HanhDongKiemToan.GHI_DIEM_DANH, HanhDongKiemToan.DOI_TUONG_BUOI_HOC,
                    buoiHoc.getId(), null, diemDanhMoi);
        }
        return layBangDiemDanh(req.getBuoiHocId());
    }

    /**
     * Ảnh chụp một bản ghi điểm danh (ghi chú rỗng được coi như không có ghi chú để
     * tránh "sửa" giả).
     */
    private static Map<String, Object> chupDiemDanh(DiemDanh dd) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("buoiHocId", dd.getBuoiHocId() == null ? null : dd.getBuoiHocId().toString());
        m.put("hocVienId", dd.getHocVienId() == null ? null : dd.getHocVienId().toString());
        m.put("trangThai", dd.getTrangThai());
        m.put("ghiChu", chuanHoaGhiChu(dd.getGhiChu()));
        return m;
    }

    private static String chuanHoaGhiChu(String ghiChu) {
        return ghiChu == null || ghiChu.isBlank() ? null : ghiChu.strip();
    }
}
