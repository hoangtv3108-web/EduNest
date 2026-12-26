package com.edunest.backend.service;

import com.edunest.backend.audit.HanhDongKiemToan;
import com.edunest.backend.audit.NhatKyKiemToanService;
import com.edunest.backend.dto.*;
import com.edunest.backend.entity.BuoiHoc;
import com.edunest.backend.entity.Lop;
import com.edunest.backend.repository.BuoiHocRepository;
import com.edunest.backend.repository.GhiDanhRepository;
import com.edunest.backend.repository.LopRepository;
import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.util.ThoiGianVN;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;

@Service
public class LopService {

    private final LopRepository lopRepository;
    private final BuoiHocRepository buoiHocRepository;
    private final GhiDanhRepository ghiDanhRepository;
    private final PhamViGiaoVien phamVi;
    private final NhatKyKiemToanService nhatKy;
    private final KhoaLichHoc khoaLich;

    public LopService(LopRepository lopRepository,
                      BuoiHocRepository buoiHocRepository,
                      GhiDanhRepository ghiDanhRepository, PhamViGiaoVien phamVi, NhatKyKiemToanService nhatKy,
                      KhoaLichHoc khoaLich) {
        this.lopRepository = lopRepository;
        this.buoiHocRepository = buoiHocRepository;
        this.ghiDanhRepository = ghiDanhRepository;
        this.phamVi = phamVi;
        this.nhatKy = nhatKy;
        this.khoaLich = khoaLich;
    }

    @Transactional
    public LopResponse taoLop(TaoLopRequest req) {
        UUID tenantId = TenantContext.get();
        if (tenantId == null) throw new IllegalStateException("Thiếu tenant_id trong context");

        phamVi.kiemTraPhanCong(req.getGiaoVienId());
        Lop lop = new Lop(tenantId, req.getTenLop().trim(), req.getHocPhiMoiBuoi());
        lop.setGiaoVienId(req.getGiaoVienId());
        Lop saved = lopRepository.save(lop);

        return new LopResponse(saved.getId(), saved.getTenLop(), saved.getHocPhiMoiBuoi(),
                saved.getTrangThai(), saved.getGiaoVienId(), 0, 0);
    }

    @Transactional
    public LopResponse capNhatLop(UUID id, CapNhatLopRequest req) {
        khoaLich.khoaTrungTam();
        Lop lop = lopRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp ID: " + id));

        phamVi.kiemTraPhanCong(req.getGiaoVienId());
        if (req.getGiaoVienId() != null && !Objects.equals(lop.getGiaoVienId(), req.getGiaoVienId())
                && buoiHocRepository.coLichTrungKhiPhanCong(id, req.getGiaoVienId())) {
            throw new IllegalStateException("Giáo viên được chọn có lịch trùng với lịch học hiện có của lớp");
        }
        BigDecimal hocPhiCu = lop.getHocPhiMoiBuoi();
        lop.setTenLop(req.getTenLop().trim());
        lop.setHocPhiMoiBuoi(req.getHocPhiMoiBuoi());
        if (req.getTrangThai() != null) lop.setTrangThai(req.getTrangThai());
        lop.setGiaoVienId(req.getGiaoVienId());

        Lop saved = lopRepository.save(lop);
        if (hocPhiCu.compareTo(saved.getHocPhiMoiBuoi()) != 0) {
            nhatKy.ghi(HanhDongKiemToan.SUA_HOC_PHI_MOI_BUOI, HanhDongKiemToan.DOI_TUONG_LOP, id,
                    Map.of("hocPhiMoiBuoi", hocPhiCu), Map.of("hocPhiMoiBuoi", saved.getHocPhiMoiBuoi()));
        }
        long soBuoi = buoiHocRepository.countByLopId(id);
        long soHocVien = ghiDanhRepository.findByLopId(id).size();

        return new LopResponse(saved.getId(), saved.getTenLop(), saved.getHocPhiMoiBuoi(),
                saved.getTrangThai(), saved.getGiaoVienId(), soBuoi, soHocVien);
    }

    @Transactional
    public void xoaLop(UUID id) {
        khoaLich.khoaTrungTam();
        Lop lop = lopRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp ID: " + id));
        if (ghiDanhRepository.existsByLopId(id) || buoiHocRepository.countByLopId(id) > 0) {
            throw new IllegalStateException("Lớp đã có ghi danh hoặc buổi học. Hãy kết thúc lớp để giữ lịch sử.");
        }
        lopRepository.delete(lop);
    }

    @Transactional(readOnly = true)
    public List<LopResponse> layDanhSachLop() {
        List<Lop> lops = phamVi.chiLaGiaoVien()
                ? phamVi.taiKhoan().map(lopRepository::findByGiaoVienId).orElse(List.of())
                : lopRepository.findAll();
        var tenGiaoVien = phamVi.tenGiaoVien(lops.stream().map(Lop::getGiaoVienId)
                .filter(Objects::nonNull).distinct().toList());
        List<LopResponse> res = new ArrayList<>();
        for (Lop lop : lops) {
            long soBuoi = buoiHocRepository.countByLopId(lop.getId());
            long soHocVien = ghiDanhRepository.findByLopId(lop.getId()).size();
            var response = new LopResponse(lop.getId(), lop.getTenLop(), lop.getHocPhiMoiBuoi(),
                    lop.getTrangThai(), lop.getGiaoVienId(), soBuoi, soHocVien);
            if (lop.getGiaoVienId() != null) response.setTenGiaoVien(tenGiaoVien.get(lop.getGiaoVienId()));
            res.add(response);
        }
        return res;
    }

    @Transactional(readOnly = true)
    public LopResponse layChiTietLop(UUID id) {
        phamVi.kiemTraLop(id);
        Lop lop = lopRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp ID: " + id));
        long soBuoi = buoiHocRepository.countByLopId(id);
        long soHocVien = ghiDanhRepository.findByLopId(id).size();
        return new LopResponse(lop.getId(), lop.getTenLop(), lop.getHocPhiMoiBuoi(),
                lop.getTrangThai(), lop.getGiaoVienId(), soBuoi, soHocVien);
    }

    /**
     * CHẾ ĐỘ 1: Tạo buổi học thủ công (Manual)
     * Có kiểm tra:
     * - Ngày học không rơi vào quá khứ (trừ khi choPhepNgayQuaKhu = true)
     * - Giờ kết thúc phải sau giờ bắt đầu
     * - Chống trùng buổi học trong cùng 1 lớp
     * - Kiểm tra xung đột lịch dạy của giáo viên phụ trách
     */
    @Transactional
    public BuoiHocResponse taoBuoiHocThuCong(TaoBuoiHocThuCongRequest req) {
        khoaLich.khoaTrungTam();
        UUID tenantId = TenantContext.get();
        if (tenantId == null) throw new IllegalStateException("Thiếu tenant_id trong context");

        Lop lop = lopRepository.findByIdForUpdate(req.getLopId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học với ID: " + req.getLopId()));

        phamVi.kiemTraPhanCong(lop.getGiaoVienId());
        if ("KET_THUC".equalsIgnoreCase(lop.getTrangThai())) {
            throw new IllegalArgumentException("Lớp học đã kết thúc, không thể tạo thêm buổi học.");
        }

        // 1. Kiểm tra ngày quá khứ
        LocalDate homNay = ThoiGianVN.homNay();
        if (!req.isChoPhepNgayQuaKhu() && req.getNgayHoc().isBefore(homNay)) {
            throw new IllegalArgumentException("Ngày học (" + req.getNgayHoc() + ") không được ở quá khứ. Hãy bật cờ nhập bù dữ liệu nếu cần.");
        }

        // 2. Tính toán giờ kết thúc
        LocalTime gioKetThuc = req.getGioKetThuc();
        if (gioKetThuc == null) {
            int thoiLuong = req.getThoiLuongPhut() == null ? 90 : req.getThoiLuongPhut();
            gioKetThuc = req.getGioBatDau().plusMinutes(thoiLuong);
        }

        if (!gioKetThuc.isAfter(req.getGioBatDau())) {
            throw new IllegalArgumentException("Giờ kết thúc (" + gioKetThuc + ") phải sau giờ bắt đầu (" + req.getGioBatDau() + ").");
        }

        // 3. Kiểm tra trùng lịch trong cùng lớp
        List<BuoiHoc> trungTrongLop = buoiHocRepository.timBuoiHocTrungTrongLop(
                lop.getId(), req.getNgayHoc(), req.getGioBatDau(), gioKetThuc, null);
        if (!trungTrongLop.isEmpty()) {
            BuoiHoc b = trungTrongLop.get(0);
            throw new IllegalStateException("Lớp " + lop.getTenLop() + " đã có buổi học trùng giờ vào ngày " 
                    + req.getNgayHoc() + " (" + b.getGioBatDau() + " - " + b.getGioKetThuc() + ").");
        }

        // 4. Kiểm tra xung đột lịch dạy của giáo viên
        if (lop.getGiaoVienId() != null) {
            List<BuoiHoc> xungDotGv = buoiHocRepository.timBuoiHocXungDotGiaoVien(
                    lop.getGiaoVienId(), req.getNgayHoc(), req.getGioBatDau(), gioKetThuc, null);
            if (!xungDotGv.isEmpty()) {
                BuoiHoc b = xungDotGv.get(0);
                throw new IllegalStateException("Giáo viên phụ trách đã có lịch dạy trùng vào ngày " 
                        + req.getNgayHoc() + " (" + b.getGioBatDau() + " - " + b.getGioKetThuc() + ").");
            }
        }

        BuoiHoc buoiHoc = new BuoiHoc(tenantId, lop.getId(), req.getNgayHoc(), req.getGioBatDau(), gioKetThuc);
        BuoiHoc saved = buoiHocRepository.save(buoiHoc);

        return new BuoiHocResponse(saved.getId(), saved.getLopId(), saved.getNgayHoc(), saved.getGioBatDau(), saved.getGioKetThuc());
    }

    /**
     * CHẾ ĐỘ 2: Tự động sinh lịch các buổi học theo chu kỳ tuần (Schedule-based)
     * Hỗ trợ:
     * - Bỏ qua ngày quá khứ
     * - Phát hiện xung đột lịch trong lớp hoặc lịch giáo viên
     * - Cơ chế boQuaKhiTrungLich: nếu trùng thì bỏ qua ngày đó và sinh bù buổi kế tiếp
     * - Trả về đầy đủ danh sách sinh thành công và danh sách bị bỏ qua kèm lý do.
     */
    @Transactional
    public SinhBuoiHocKetQuaResponse sinhBuoiHoc(UUID lopId, SinhBuoiHocRequest req) {
        khoaLich.khoaTrungTam();
        UUID tenantId = TenantContext.get();
        if (tenantId == null) throw new IllegalStateException("Thiếu tenant_id trong context");

        Lop lop = lopRepository.findByIdForUpdate(lopId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học với ID: " + lopId));

        phamVi.kiemTraPhanCong(lop.getGiaoVienId());
        if ("KET_THUC".equalsIgnoreCase(lop.getTrangThai())) {
            throw new IllegalArgumentException("Lớp học đã kết thúc, không thể sinh thêm buổi học.");
        }

        LocalDate homNay = ThoiGianVN.homNay();
        if (!req.isChoPhepNgayQuaKhu() && req.getNgayBatDau().isBefore(homNay)) {
            throw new IllegalArgumentException("Ngày bắt đầu (" + req.getNgayBatDau() + ") không được ở quá khứ. Hãy chọn ngày từ hôm nay trở đi.");
        }

        LocalTime gioKetThuc = req.getGioKetThuc();
        if (gioKetThuc == null) {
            int thoiLuong = req.getThoiLuongPhut() == null ? 90 : req.getThoiLuongPhut();
            gioKetThuc = req.getGioBatDau().plusMinutes(thoiLuong);
        }

        if (!gioKetThuc.isAfter(req.getGioBatDau())) {
            throw new IllegalArgumentException("Giờ kết thúc phải sau giờ bắt đầu.");
        }

        Set<Integer> targetDays = new HashSet<>(req.getThuTrongTuan());
        List<BuoiHoc> danhSachLuu = new ArrayList<>();
        List<BuoiHocBoQuaItem> danhSachBoQua = new ArrayList<>();

        LocalDate current = req.getNgayBatDau();
        int daSinh = 0;
        int maxLoop = 365; // Chặn lặp vô tận
        int loopCount = 0;

        while (daSinh < req.getSoBuoi() && loopCount < maxLoop) {
            loopCount++;
            int dayOfWeek = current.getDayOfWeek().getValue();

            if (targetDays.contains(dayOfWeek)) {
                // Kiểm tra trùng giờ trong cùng lớp
                List<BuoiHoc> trungTrongLop = buoiHocRepository.timBuoiHocTrungTrongLop(
                        lopId, current, req.getGioBatDau(), gioKetThuc, null);
                
                // Kiểm tra trùng giờ giáo viên
                List<BuoiHoc> xungDotGv = lop.getGiaoVienId() != null
                        ? buoiHocRepository.timBuoiHocXungDotGiaoVien(lop.getGiaoVienId(), current, req.getGioBatDau(), gioKetThuc, null)
                        : List.of();

                if (!trungTrongLop.isEmpty()) {
                    if (req.isBoQuaKhiTrungLich()) {
                        danhSachBoQua.add(new BuoiHocBoQuaItem(current, req.getGioBatDau(), gioKetThuc, "Trùng giờ với buổi học khác của lớp"));
                    } else {
                        throw new IllegalStateException("Trùng lịch trong lớp vào ngày " + current);
                    }
                } else if (!xungDotGv.isEmpty()) {
                    if (req.isBoQuaKhiTrungLich()) {
                        danhSachBoQua.add(new BuoiHocBoQuaItem(current, req.getGioBatDau(), gioKetThuc, "Giáo viên bận dạy lớp khác vào khung giờ này"));
                    } else {
                        throw new IllegalStateException("Giáo viên bị trùng lịch dạy vào ngày " + current);
                    }
                } else {
                    // Hợp lệ -> Thêm vào danh sách tạo
                    danhSachLuu.add(new BuoiHoc(tenantId, lopId, current, req.getGioBatDau(), gioKetThuc));
                    daSinh++;
                }
            }
            current = current.plusDays(1);
        }

        if (daSinh < req.getSoBuoi()) {
            throw new IllegalStateException("Không đủ khung giờ để lập toàn bộ lịch trong 365 ngày. Hãy giảm số buổi hoặc đổi ngày bắt đầu.");
        }
        List<BuoiHoc> saved = buoiHocRepository.saveAll(danhSachLuu);
        List<BuoiHocResponse> resThanhCong = new ArrayList<>();
        for (BuoiHoc b : saved) {
            resThanhCong.add(new BuoiHocResponse(b.getId(), b.getLopId(), b.getNgayHoc(), b.getGioBatDau(), b.getGioKetThuc()));
        }

        return new SinhBuoiHocKetQuaResponse(req.getSoBuoi(), resThanhCong.size(), danhSachBoQua.size(), resThanhCong, danhSachBoQua);
    }

    @Transactional(readOnly = true)
    public List<BuoiHocResponse> layDanhSachBuoiHoc(UUID lopId) {
        phamVi.kiemTraLop(lopId);
        if (!lopRepository.existsById(lopId)) throw new IllegalArgumentException("Không tìm thấy lớp học");
        List<BuoiHoc> list = buoiHocRepository.findByLopIdOrderByNgayHocAscGioBatDauAsc(lopId);
        List<BuoiHocResponse> response = new ArrayList<>();
        for (BuoiHoc bh : list) {
            var item = new BuoiHocResponse(bh.getId(), bh.getLopId(), bh.getNgayHoc(), bh.getGioBatDau(), bh.getGioKetThuc());
            item.setTrangThai(bh.getTrangThai());
            item.setBuoiGocId(bh.getBuoiGocId());
            response.add(item);
        }
        return response;
    }
}
