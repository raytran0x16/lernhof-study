#!/usr/bin/env bash
# Cài Lernhof Study lên điện thoại Android qua cáp USB, từng bước.
# Dùng: ./install-phone.sh            (APK mới nhất trong thư mục này)
#       ./install-phone.sh file.apk
set -euo pipefail
cd "$(dirname "$0")"
ADB="${ANDROID_HOME:-$HOME/Android/Sdk}/platform-tools/adb"
[ -x "$ADB" ] || ADB=$(command -v adb || true)
[ -n "$ADB" ] || { echo "Không tìm thấy adb (Android SDK platform-tools)."; exit 1; }

apk="${1:-$(ls -t lernhof-study-*.apk 2>/dev/null | head -1)}"
[ -f "$apk" ] || { echo "Chưa có file APK. Chạy ./build-apk.sh trước."; exit 1; }

say() { printf '\n\033[1m%s\033[0m\n' "$1"; }
wait_enter() { read -r -p "   Xong thì bấm Enter… " _; }

say "Lernhof Study · cài qua cáp USB · $apk"

say "Bước 1/4 · Bật Tùy chọn nhà phát triển trên điện thoại (làm một lần)"
cat <<'TXT'
   Cài đặt → Giới thiệu về điện thoại (About phone) → Thông tin phần mềm
   → chạm 7 lần vào "Số hiệu bản tạo" (Build number) → nhập mã khóa màn hình.
   (Samsung: Cài đặt → Thông tin điện thoại → Thông tin phần mềm → Số hiệu bản tạo.)
TXT
wait_enter

say "Bước 2/4 · Bật Gỡ lỗi USB (USB debugging)"
cat <<'TXT'
   Cài đặt → Hệ thống → Tùy chọn nhà phát triển → bật "Gỡ lỗi USB".
   (Samsung: Cài đặt → Tùy chọn nhà phát triển, ở cuối danh sách.)
TXT
wait_enter

say "Bước 3/4 · Cắm cáp USB vào laptop"
cat <<'TXT'
   Dùng cáp có truyền dữ liệu (cáp chỉ sạc sẽ không thấy máy).
   Trên điện thoại hiện "Cho phép gỡ lỗi USB?" → tích "Luôn cho phép từ máy tính này" → Cho phép.
TXT
"$ADB" start-server >/dev/null 2>&1
for i in $(seq 1 120); do
  state=$("$ADB" devices | awk 'NR>1 && $2!="" {print $2; exit}')
  case "$state" in
    device) break ;;
    unauthorized) [ $((i % 5)) -eq 1 ] && echo "   Đang chờ bạn bấm \"Cho phép\" trên điện thoại…" ;;
    *) [ $((i % 5)) -eq 1 ] && echo "   Đang chờ thấy điện thoại… (đổi cáp/cổng, hoặc kéo thanh thông báo chọn chế độ USB \"Truyền tệp\")" ;;
  esac
  sleep 1
done
[ "$("$ADB" devices | awk 'NR>1 && $2=="device"' | wc -l)" -ge 1 ] || { echo "   Không thấy điện thoại sau 2 phút. Chạy lại script."; exit 1; }
model=$("$ADB" shell getprop ro.product.model | tr -d '\r')
android=$("$ADB" shell getprop ro.build.version.release | tr -d '\r')
echo "   Đã thấy: $model (Android $android)"

say "Bước 4/4 · Cài app"
if ! "$ADB" install -r "$apk"; then
  cat <<'TXT'
   Cài không được. Nếu báo INSTALL_FAILED_UPDATE_INCOMPATIBLE: trên máy đang có một bản Lernhof
   ký bằng khóa khác. Xuất sao lưu trong app cũ (Cài đặt → Xuất bản sao lưu), gỡ app cũ, rồi chạy lại.
   Một số máy (Xiaomi) cần bật thêm "Cài đặt qua USB" trong Tùy chọn nhà phát triển.
TXT
  exit 1
fi
"$ADB" shell monkey -p com.lernhof.study -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 || true

say "Xong! App Lernhof đã mở trên điện thoại."
cat <<'TXT'
   Ghép nối với web (một lần):
   1. Trên laptop mở https://lernhof-study.vercel.app → đăng nhập → Cài đặt → Tạo mã ghép nối.
   2. Trên điện thoại: Lernhof → Cài đặt (bánh răng) → Đồng bộ với web → nhập mã → Kết nối.
   Từ đó bộ đề nhập trên web tự về điện thoại; học không cần mạng, có mạng là tự đồng bộ.
   Có thể tắt Gỡ lỗi USB sau khi cài xong.
TXT
