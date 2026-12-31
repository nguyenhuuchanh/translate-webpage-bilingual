# Bilingual Study Translator

Tiện ích Chrome (Manifest V3) dịch song ngữ nhẹ nhàng, hỗ trợ bôi đen tra từ, bảo vệ đoạn mã nguồn và lưu sổ từ vựng cá nhân.

## Tính năng chính (v2.0.0)

- Dịch song ngữ cả trang hoặc chỉ hiện tiếng Việt (`Alt + T` để bật/tắt nhanh).
- Bôi đen để tra từ (hoặc giữ `Alt` + bôi đen để mở ngay thẻ dịch), nghe phát âm và lưu vào sổ từ.
- Gom lô đoạn dịch để giảm số lượng yêu cầu mạng, kèm cache 2 tầng (RAM + `chrome.storage.session`).
- Bảo vệ nội dung trong thẻ `<code>` không bị dịch sai và tự che email/mẫu khóa bí mật trước khi gửi yêu cầu dịch.
- Xuất sổ từ vựng ra CSV an toàn cho Excel.

## Cài đặt

1. Tải hoặc clone thư mục này về máy.
2. Mở `chrome://extensions/` và bật **Chế độ dành cho nhà phát triển**.
3. Chọn **Tải tiện ích đã giải nén** → chọn thư mục chứa `manifest.json`.
4. Tải lại (`F5`) các tab đang mở.

## Quyền truy cập & mạng

Tiện ích chỉ gọi dịch vụ dịch khi người dùng chủ động bật dịch hoặc bấm tra từ (`translate.googleapis.com`, dự phòng `api.mymemory.translated.net`). Dữ liệu sổ từ lưu cục bộ trong trình duyệt.

Xem thêm [HUONG_DAN_SU_DUNG.txt](./HUONG_DAN_SU_DUNG.txt).
