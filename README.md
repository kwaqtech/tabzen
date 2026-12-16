# TabZen

![Logo TabZen](public/icons/tabzen.svg)

TabZen là extension Chrome Manifest V3 giúp quản lý tab, giảm tab chạy nền và lưu lại các phiên duyệt web. Giao diện hỗ trợ tiếng Việt và tiếng Anh.

## Tính năng

- Tìm kiếm và chuyển nhanh đến tab đang mở trong cửa sổ hiện tại.
- Chọn và đóng nhiều tab cùng lúc; ghim/bỏ ghim và tắt/bật tiếng cho từng tab.
- Lưu, tìm kiếm, mở và xóa dấu trang.
- Tự động đưa tab mới vào nhóm cùng domain nếu trong cùng cửa sổ đã có nhóm phù hợp. Tính năng này không tự tạo nhóm mới.
- Nhóm các tab đang mở theo domain bằng thao tác thủ công.
- Đóng tab trùng lặp; có thể hoàn tác trong 5 giây sau khi đóng.
- Lưu workspace của cửa sổ hiện tại và khôi phục trong cửa sổ hiện tại hoặc cửa sổ mới.
- Ngủ các tab không hoạt động theo lịch hoặc bằng thao tác thủ công. Tab đang mở, tab ghim, tab phát âm thanh, trang hệ thống, tab có nội dung biểu mẫu chưa lưu và domain trong danh sách cho phép sẽ được giữ lại.
- Hiển thị số lượt ngủ tab thành công trong phiên Chrome. Đây là số sự kiện, không phải lượng RAM tiết kiệm; bộ đếm được đặt lại khi Chrome khởi động.

## Cài đặt từ mã nguồn

Yêu cầu Node.js 24 trở lên và npm. Các script kiểm tra dùng khả năng import TypeScript trực tiếp của Node.js.

```powershell
npm install
npm run build
```

Sau khi build:

1. Mở `chrome://extensions` trong Chrome.
2. Bật **Developer mode**.
3. Chọn **Load unpacked** và chọn thư mục `dist`.

Sau khi thay đổi mã nguồn, chạy lại `npm run build` rồi tải lại extension tại `chrome://extensions`.

## Phát triển và kiểm tra

```powershell
npm run dev
npm run typecheck
npm run build
npm run check:features
npm run check:domain
npm run check:tab-group
```

`npm run dev` chạy Vite để phát triển giao diện. Các API tab, bookmark và storage của Chrome chỉ hoạt động khi extension được tải trong trình duyệt.

## Quyền truy cập

| Quyền | Mục đích |
| --- | --- |
| `tabs` | Tìm, chuyển, ghim, tắt tiếng, đóng và ngủ tab; lưu/khôi phục workspace. |
| `tabGroups` | Nhóm tab theo domain. |
| `alarms` | Kiểm tra định kỳ các tab đủ điều kiện để ngủ. |
| `storage` | Lưu cài đặt, trạng thái tab, bộ đếm và workspace trên thiết bị. |
| `bookmarks` | Tìm, tạo, mở và xóa dấu trang. |
| `<all_urls>` host access | Chạy content script để nhận biết biểu mẫu đã chỉnh sửa và tránh ngủ tab có nội dung chưa lưu. |

Content script chỉ theo dõi trạng thái biểu mẫu đã thay đổi hay chưa; không đọc hoặc lưu giá trị người dùng nhập. Trạng thái cài đặt, tab và workspace được lưu bằng Chrome Storage. TabZen không gửi dữ liệu biểu mẫu đến dịch vụ bên ngoài.

Việc xác định domain gốc dùng heuristic, nên một số public suffix phức hợp có thể chưa được phân nhóm chính xác.

## Công nghệ

- React 18, TypeScript
- Vite 6
- Tailwind CSS 4
- Chrome Extension Manifest V3

Xem thêm [ARCHITECTURE.md](./ARCHITECTURE.md) để biết chi tiết về cấu trúc và luồng xử lý.
