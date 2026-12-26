# Đối chứng hiệu năng RLS

Hai CSDL tổng hợp dùng bản sao cùng dữ liệu C, cùng indexes và cùng PostgreSQL loopback. Sau khi sao chép, chỉ hai bảng được truy vấn của bản đối chứng được tắt RLS cho phép đo. Bản tham chiếu giữ `ENABLE` và `FORCE ROW LEVEL SECURITY`. Cả hai chạy role `edunest_app`, đặt ngữ cảnh transaction và luôn lọc tường minh tenant đúng trên truy vấn phân trang. Đối chứng này dành riêng cho benchmark SQL. [Mã thí nghiệm](../infra/performance/compare-rls.py)

Mỗi lượt có 120 giao dịch warm-up rồi đo 800 giao dịch với 4 client, 2 thread và prepared statements. Một giao dịch gồm đặt context, đếm và lấy trang đầu 10 dòng kèm phép nối phụ huynh. Thứ tự control–RLS–RLS–control hạn chế hiệu ứng thứ tự.

| Lượt | Trung bình giao dịch | p95 | Giao dịch/s |
|---|---:|---:|---:|
| Control 1 | 1,84 ms | 2,57 ms | 2.104,49 |
| RLS 1 | 1,97 ms | 2,59 ms | 1.961,35 |
| RLS 2 | 1,88 ms | 2,31 ms | 2.090,21 |
| Control 2 | 1,82 ms | 2,45 ms | 2.130,72 |

Trung bình hai lượt của cấu hình RLS cao hơn khoảng 5% về thời gian giao dịch và thấp hơn khoảng 4% về throughput. p95 các lượt đan xen nhau. Hai cặp đo chưa đủ để kết luận chênh lệch p95 ổn định. Một lần chạy EXPLAIN của phép nối ghi nhận 1,731 ms với RLS và 1,288 ms với control, còn truy vấn count ghi nhận 0,269 và 0,291 ms. So sánh buffer trong plans, dữ liệu CPU quy riêng cho mỗi cấu hình chưa được đo. Kết quả là độ trễ SQL trên loopback, tách biệt p95 HTTP.

[Mẫu pgbench](../evidence/phase6-performance/rls-bench.json) · [Plan RLS](../evidence/phase6-performance/query-plan-rls-on.txt) · [Plan đối chứng](../evidence/phase6-performance/query-plan-rls-control.txt)
