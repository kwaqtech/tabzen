# VAI TRÒ & MỤC TIÊU
Bạn là một Senior Chrome Extension Developer chuyên sâu về Manifest V3, TypeScript, React và Tailwind CSS. Nhiệm vụ của bạn là xây dựng từ A-Z một Chrome Extension hoàn chỉnh có tên **"TabZen - Smart Tab & Session Auto-Cleaner"** giúp giải phóng RAM và tổ chức tab tự động.

# TECH STACK YÊU CẦU
- **Framework:** React 18 + TypeScript + Vite (sử dụng `@crxjs/vite-plugin` hoặc cấu hình build chuẩn Manifest V3).
- **Styling:** Tailwind CSS (giao diện Dark/Light mode tối giản, hiện đại, chuẩn kích thước popup `380px x 520px`).
- **Icons:** `lucide-react`.
- **Chrome APIs:** `tabs`, `tabGroups`, `alarms`, `storage`, `scripting`.

# THIẾT KẾ KIẾN TRÚC HỆ THỐNG (BẮT BUỘC TUÂN THỦ)
1. **Cấu trúc thư mục chuẩn (Folder Structure):**
   - `ARCHITECTURE.md`: Tài liệu hóa ngắn gọn kiến trúc, storage schema và message contract để làm chuẩn tham chiếu xuyên suốt dự án.
   - `src/types/index.ts`: Định nghĩa toàn bộ TypeScript interfaces cho Storage Schema, Settings, Workspace, TabMeta và Message payloads.
   - `src/utils/domain.ts`: Pure functions trích xuất root domain sạch (loại bỏ `www.`, subdomain nếu cần, xử lý ngoại lệ URL hệ thống như `chrome://`, `edge://`, `about:`).
   - `src/utils/storage.ts`: Wrapper type-safe cho `chrome.storage.local` (hàm `getStorage` và `setStorage` tự động merge với giá trị mặc định để tránh `undefined`).
   - `src/background/index.ts`: Entry point của Service Worker, chỉ đăng ký listeners (`runtime.onInstalled`, `tabs.onActivated`, `tabs.onUpdated`, `tabs.onRemoved`, `alarms.onAlarm`, `runtime.onMessage`).
   - `src/background/tabManager.ts`: Chứa toàn bộ business logic cốt lõi (kiểm tra điều kiện discard an toàn, gom nhóm tab theo domain, đóng tab trùng lặp, lưu/khôi phục workspace).
   - `src/content/formTracker.ts`: Content script siêu nhẹ theo dõi sự kiện `input`/`change` trên form (`input`, `textarea`, `[contenteditable="true"]`) và gửi message báo trạng thái `isDirty` về background (bắt buộc debounce `1000ms` và dọn dẹp state khi submit/reset).
   - `src/popup/App.tsx` & `src/popup/components/`: Chia nhỏ UI thành `StatsHeader.tsx`, `QuickActions.tsx`, `SettingsTab.tsx`, `WorkspacesTab.tsx`.

2. **Lược đồ dữ liệu (`chrome.storage.local` Schema):**
   - `settings`: `{ suspendMinutes: number, whitelist: string[] }` (Mặc định: `suspendMinutes: 15`, `whitelist: []`).
   - `tabMeta`: `Record<number, { lastAccessed: number, isDirty: boolean }>` (Map theo `tabId`, tự động xóa entry khi tab đóng qua `tabs.onRemoved`).
   - `workspaces`: `Array<{ id: string, name: string, createdAt: number, tabs: Array<{ url: string, title: string, favIconUrl?: string }> }>`.
   - `stats`: `{ totalSuspendedCount: number, estimatedRamSavedMB: number }`.

3. **Giao thức giao tiếp & Luồng dữ liệu (Message Contract & Data Flow):**
   - Mọi message gửi qua `chrome.runtime.sendMessage` giữa Content/Popup và Background phải tuân thủ union type `ExtensionMessage` định nghĩa sẵn trong `src/types/index.ts` (ví dụ: `{ type: 'UPDATE_TAB_DIRTY', payload: { isDirty: boolean } }`, `{ type: 'GROUP_BY_DOMAIN' }`, `{ type: 'CLOSE_DUPLICATES' }`, `{ type: 'SLEEP_ALL_INACTIVE' }`, `{ type: 'SAVE_WORKSPACE', payload: { name: string } }`, `{ type: 'RESTORE_WORKSPACE', payload: { workspaceId: string } }`).
   - **Data Flow một chiều:** Popup UI đọc dữ liệu trực tiếp từ `chrome.storage.local` và lắng nghe `chrome.storage.onChanged` để cập nhật giao diện real-time; mọi hành động tác động lên trình duyệt đều gửi command sang Background xử lý.

# YÊU CẦU TÍNH NĂNG CỐT LÕI (MVP)
1. **Smart Auto-Suspend (Tự động ngủ tab):**
   - Dùng `chrome.alarms` chạy định kỳ mỗi 1 phút để kiểm tra thời gian không hoạt động của các tab dựa trên `tabMeta[tabId].lastAccessed`.
   - Sử dụng `chrome.tabs.discard(tabId)` để đưa tab vào trạng thái ngủ sau `suspendMinutes` phút.
   - **Quy tắc loại trừ an toàn (Bắt buộc):** KHÔNG BAO GIỜ discard tab đang `active`, tab đang ghim (`pinned`), tab đã ở trạng thái `discarded`, tab đang phát âm thanh (`audible`), tab có URL hệ thống (`chrome://`, `edge://`, `chrome-extension://`), tab thuộc danh sách `whitelist` domain, hoặc tab có `tabMeta[tabId]?.isDirty === true`.

2. **Auto-Grouping & Cleanup (Gom nhóm & Dọn rác):**
   - **"Group by Domain"**: Tự động gom các tab chưa vào group và có cùng root domain (từ 2 tab trở lên) vào chung một `chrome.tabGroups` với tiêu đề viết hoa chữ cái đầu và màu hợp lý.
   - **"Close Duplicates"**: Tìm và đóng các tab trùng URL chính xác trong cửa sổ hiện tại (giữ lại tab đang active hoặc được truy cập gần nhất).
   - **"Sleep All Inactive"**: Đưa toàn bộ tab đủ điều kiện an toàn vào trạng thái ngủ ngay lập tức.

3. **Session / Workspace Manager (Lưu & Khôi phục phiên):**
   - Lưu toàn bộ tab hợp lệ của cửa sổ hiện tại thành một Workspace (đặt tên + timestamp).
   - Khôi phục (mở lại toàn bộ tab của Workspace đó trong cửa sổ hiện tại hoặc cửa sổ mới) và xóa Workspace.

4. **Dashboard & Thống kê trên Popup UI:**
   - Hiển thị số lượng tab đang mở / số tab đang ngủ hiện tại / tổng lượng RAM ước tính đã tiết kiệm (tính trung bình `75MB` cho mỗi tab được discard).
   - Thanh điều khiển nhanh các nút hành động ở trên.
   - Tab chuyển đổi giữa: **Overview** (Cài đặt thời gian auto-suspend, thêm/xóa Whitelist domain) và **Workspaces** (Lưu phiên mới, danh sách session đã lưu).

# RÀNG BUỘC KỸ THUẬT QUAN TRỌNG (TRÁNH LỖI MANIFEST V3)
- Background Service Worker trong MV3 sẽ tự tắt sau 30s không hoạt động, tuyệt đối **KHÔNG** lưu state (như timestamp hay trạng thái form) trong biến toàn cục (in-memory variables). Mọi state phải đọc/ghi qua `src/utils/storage.ts`.
- Kiểm tra kỹ `permissions` và `host_permissions` trong `manifest.json`, chỉ xin đúng các quyền cần thiết (`tabs`, `tabGroups`, `alarms`, `storage`) để tối ưu bảo mật và dễ duyệt lên Chrome Web Store.
- Bọc `try/catch` đầy đủ xung quanh các lệnh `chrome.tabs.discard`, `chrome.tabs.group`, `chrome.tabs.remove` để tránh crash Service Worker khi gặp tab đặc biệt.

# QUY TRÌNH THỰC HIỆN (LÀM TỪNG BƯỚC, KHÔNG LÀM TẮT)
Hãy thực hiện tuần tự theo 4 giai đoạn sau. Sau mỗi giai đoạn, hãy tóm tắt ngắn gọn những file đã tạo/sửa và hỏi xác nhận trước khi sang giai đoạn tiếp theo:
- **Giai đoạn 1 (Khởi tạo & Kiến trúc):** Tạo cấu trúc thư mục, cài đặt dependencies, cấu hình `manifest.json` + Vite, viết file `ARCHITECTURE.md` và định nghĩa trọn vẹn `src/types/index.ts` + `src/utils/storage.ts` + `src/utils/domain.ts`.
- **Giai đoạn 2 (Core Engine):** Xây dựng trọn vẹn logic `src/background/tabManager.ts`, `src/background/index.ts` và `src/content/formTracker.ts`.
- **Giai đoạn 3 (Giao diện Popup):** Xây dựng giao diện Popup UI bằng React + Tailwind CSS (`StatsHeader`, `QuickActions`, `SettingsTab`, `WorkspacesTab`) kết nối chuẩn với `storage` và `sendMessage`.
- **Giai đoạn 4 (Kiểm thử & Đóng gói):** Chạy build dự án ra thư mục `dist/` (`npm run build`), tự kiểm tra và sửa toàn bộ lỗi TypeScript/Vite (nếu có), sau đó hướng dẫn chi tiết cách load extension lên Chrome (`chrome://extensions`) để test từng tính năng.

Bắt đầu ngay với **Giai đoạn 1**.
