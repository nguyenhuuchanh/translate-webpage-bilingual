# Translate Webpages in Bilingual View (Bilingual Study Translator)

Tiện ích Chrome (Manifest V3) dịch song ngữ nhẹ nhàng, hỗ trợ bôi đen tra từ, bảo vệ đoạn mã nguồn/vùng nhập liệu và lưu sổ từ vựng cá nhân.

## Giao diện thực tế

![Bản dịch song ngữ trên trang bài học mẫu](docs/images/bilingual-demo.png)

<p align="center">
  <img src="docs/images/popup-translate.png" alt="Popup Bilingual Study Translator" width="320" />
</p>

*Ảnh chụp trực tiếp từ tiện ích chạy trong Chrome (phần dịch minh họa chạy bằng phản hồi cục bộ trên bài viết mẫu sạch, giữ nguyên `kbd`, `code` và ô nhập liệu).*

## What it does

- Displays a bilingual webpage view or translated-only view (`Alt + T`) with 5 block styles (including wavy underline and blur-to-reveal).
- Floating right-edge orb (one-click page toggle, draggable vertically), upgraded selection card (pin, drag, slow TTS, shimmer loading), and `Alt + I` in-input translation.
- 3D flip Flashcards with 3-button SRS recall, SVG Streak badge, and local vocabulary list (up to 300 entries, hardened CSV export).
- Hardened local PII masking (`password`/`token`/URL params up to 4096 chars, CCCD, VN phones, PEM, API keys, private IPv4, Luhn cards) and strict `Alt + I` guards on sensitive inputs/pages.

**Search terms:** translate webpage bilingual, bilingual translator Chrome extension, selection translator.

## Tính năng & bản vá chính (v4.0.1)

- **Viên bi nổi cạnh phải** (ẩn một nửa, rê chuột trượt ra, kéo thả dọc), **5 kiểu khung** (mặc định Viền xanh, thêm gạch lượn sóng & làm mờ để tự đoán nghĩa), thẻ tra từ có ghim/kéo thả/đọc chậm trong Shadow DOM đóng (`ui-widgets.js`).
- **Dịch trong ô nhập liệu (`Alt + I`) đã gia cố bảo mật:** tự chặn ô `autocomplete` nhạy cảm (mật khẩu, OTP, thẻ), `inputmode` số/email/SĐT, tên/nhãn nhạy cảm (`pass`, `otp`, `cvv`, `cccd`, `api key`...), `<form>` có ô mật khẩu và các trang đăng nhập/ngân hàng/mạng nội bộ; chống ghi đè mất chữ khi đang gõ dở.
- **Bộ che thông tin nhạy cảm (`maskSensitive`) nâng cấp:** nới giới hạn lên `4096` ký tự kèm tham số URL, bổ sung CCCD 12 số, số bàn VN, `+84 (0)...`, khóa `Basic`/`sk_live_`/`ghs_`/`glpat-`/`hf_`/`ASIA`, khóa PEM, IP nội bộ, thẻ Luhn có dấu `.`/`\u00A0` và mã giữ chỗ ngẫu nhiên chống trùng lắp.
- **Flashcard lật 3D** kèm 3 nút ôn tập lặp lại ngắt quãng (SRS), huy hiệu chuỗi ngày học SVG và xuất CSV an toàn (thoát cả công thức có khoảng trắng/`\n` đầu ô).
- Giữ nguyên không di chuyển DOM gốc, tôn trọng `translate="no"`/`<code>`/`<kbd>`, giãn cách tự động khi gặp `HTTP 429` và tắt mặc định MyMemory dự phòng.

## Cài đặt

1. Tải hoặc clone thư mục này về máy.
2. Mở `chrome://extensions/` và bật **Chế độ dành cho nhà phát triển**.
3. Chọn **Tải tiện ích đã giải nén** → chọn thư mục chứa `manifest.json`.
4. Tải lại (`F5`) các tab đang mở.

## Quyền truy cập & quyền riêng tư

- **Dữ liệu được gửi đi khi dịch:** Tiện ích chỉ gửi **đoạn văn bản cần dịch** ra ngoài khi người dùng chủ động bật dịch cả trang (`Alt + T` / popup) hoặc bấm tra từ đã bôi đen:
  - **Google Translate** (`https://translate.googleapis.com/*`) — dịch vụ chính.
  - **MyMemory** (`https://api.mymemory.translated.net/*`) — **tắt mặc định**; chỉ được gọi nếu người dùng chủ động bật công tắc dự phòng trong popup (từ chối đoạn `> 1.350` ký tự thay vì cắt cụt âm thầm).
- **Tự che thông tin nhạy cảm cục bộ:** Mặc định tiện ích bật chế độ che tự động (`maskPii: true`, có thể bật/tắt trong popup) để thay thế tạm email, một số mẫu khóa/API key phổ biến, chuỗi `Bearer`/JWT, số thẻ 13–19 chữ số viết liền (kiểm Luhn), số điện thoại và chuỗi `password=...` **ngay trên máy trước khi gửi dịch**. Vì việc nhận diện chỉ dựa trên mẫu phổ biến, không nên bật dịch trên trang ngân hàng, mật khẩu hay tài liệu mật.
- **Dữ liệu lưu trên máy:** Sổ từ vựng (tối đa 300 mục) và cài đặt lưu trong `chrome.storage.local`; bộ nhớ đệm bản dịch tạm thời lưu trong `chrome.storage.session` (tự xóa khi đóng trình duyệt). Tiện ích không có máy chủ riêng và không gửi sổ từ ra ngoài.
- **Phạm vi hoạt động (`http://*/*`, `https://*/*`):** Cần quyền chạy trên mọi trang để hiển thị bản dịch song ngữ và thẻ tra từ trên trang người dùng đang đọc; không tự gửi yêu cầu dịch nếu bạn chưa thao tác.

> Lưu ý khi đăng lên Chrome Web Store: do tiện ích có quyền chạy trên mọi trang và gửi văn bản cần dịch tới dịch vụ bên thứ ba, bạn sẽ cần giải trình rõ các quyền này và đính kèm chính sách riêng tư (privacy policy).

Xem thêm [HUONG_DAN_SU_DUNG.txt](./HUONG_DAN_SU_DUNG.txt).

## Giấy phép

Phát hành theo giấy phép [MIT](./LICENSE).
