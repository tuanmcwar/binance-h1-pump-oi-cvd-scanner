# Binance H1 Pump + OI + CVD Scanner

Bot riêng, tự quét các hợp đồng Binance USDⓈ-M đang TRADING / PERPETUAL / quote USDT / margin USDT. Cảnh báo khi đạt ít nhất một trong hai trường hợp:
- TH1: Price > 10%, OI > 10%, CVD > 50%.
- TH2: Price > 10%, CVD > 100%, OI bất kỳ (kể cả âm hoặc N/A nếu API thiếu).
- Mọi ngưỡng đều là lớn hơn nghiêm ngặt. Nếu đạt cả TH1 và TH2 thì chỉ gửi một tin, ghi rõ cả hai.
- CVD_CASE1_PERCENT=50 và CVD_CASE2_PERCENT=100 thay cho CVD_CHANGE_PERCENT cũ.
- Báo cáo giữ Price/OI/CVD Change, giá Close, Volume Delta H1, Volume H1, Taker Buy/Sell, Delta / Volume; bỏ giá Open, OI Delta, CVD trước/sau.

## Chạy Windows / VS Code

1. Giải nén, mở thư mục dự án trong VS Code.
2. Node.js >= 22.13 (Node 24/26 dùng tốt), không cần npm install.
3. Điền TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID trong .env. Dùng bot riêng hoặc chat/channel mà bot có quyền gửi tin. Với chat riêng, phải nhắn /start cho bot trên Telegram ít nhất một lần. Scanner này chỉ gửi cảnh báo, không xử lý lệnh Telegram.
4. npm start

Quét ngay nến gần nhất đủ thời gian chờ khi khởi động (SCAN_ON_START=true), sau đó mỗi giờ +30 giây. Ví dụ nến 13:00–14:00 (giờ VN) được quét từ 14:00:30. Không dùng nến đang chạy. Thời gian căn theo Binance server, tất cả log hiển thị TIMEZONE trong .env. Không tự backfill các giờ bị bỏ lỡ khi tắt máy.

Kiểm tra một lần:
`npm run scan` (sẽ gửi Telegram nếu DRY_RUN=false).
Muốn kiểm thử mà không gửi Telegram, đặt DRY_RUN=true trong .env rồi chạy lệnh trên. Dry run chỉ log, không ghi lịch sử gửi.
`npm test` chạy test giả lập, không cần network hoặc token.

## Công thức

Giá% = (close - open)/open * 100.

OI% = (OI_close - OI_open)/OI_open * 100. Dùng sumOpenInterest (số lượng, không phải giá trị USDT) với timestamp chính xác ở hai biên nến. Không lấy OI hiện tại thay thế OI lịch sử.

Volume Delta H1 (USDT) = 2*taker buy quote asset volume - quote asset volume.
Taker Buy% = 100 * taker buy quote asset volume / quote asset volume; Taker Sell% = 100 - Taker Buy%; Delta / Volume% = 100 * Volume Delta / Volume H1.
CVD trước = tổng Delta của 100 nến H1 đóng liên tiếp trước nến tín hiệu. CVD sau = CVD trước + Delta H1 mới (cùng điểm bắt đầu).
CVD% = (CVD sau - CVD trước)/abs(CVD trước)*100.
Nếu CVD trước âm thì vẫn có thể tăng (ví dụ -100K → -80K là +20% theo quy ước này). Nếu CVD trước bằng 0/gần 0 do sai số máy tính, hoặc thiếu 100 nến, bỏ qua. CVD% phụ thuộc mốc tích lũy; không phải xác suất, không phải % thay đổi Taker Buy, và có thể rất lớn khi baseline nhỏ. CVD_BASELINE_CANDLES chỉnh được.

## Hoạt động

- Lấy kline cho toàn bộ symbol, lọc Giá rồi CVD; chỉ gọi API OI cho ứng viên để giảm số request.
- Giới hạn concurrency và requests/second; HTTP 429 chờ trước khi tiếp tục, HTTP 418 dừng gửi request Binance cho đến khi khởi động lại sau khi hết ban.
- Retry tối đa 3 lượt cho coin gặp lỗi API hoặc thiếu nến/OI; những coin thiếu lịch sử CVD không báo. TH2 vẫn cảnh báo với OI N/A nếu hết số lượt thử mà thiếu OI.
- Chống trùng theo chat + coin + thời gian mở nến. data/sent.json lưu các tin đã được Telegram xác nhận. Không xóa file này nếu muốn giữ chống trùng sau restart. Nếu Telegram đã nhận nhưng kết nối bị ngắt trước khi trả xác nhận, gửi lại sau restart có thể trùng.
- Một instance trên mỗi thư mục dự án; nếu bị treo lock sau sự cố, kiểm tra PID trước khi xóa data/scanner.lock.
- Scanner không đặt lệnh, không cần API key Binance.

## API

https://fapi.binance.com/fapi/v1/time
https://fapi.binance.com/fapi/v1/exchangeInfo
https://fapi.binance.com/fapi/v1/klines
https://fapi.binance.com/futures/data/openInterestHist

Tài liệu: https://developers.binance.com/en/docs/catalog/core-trading-derivatives-trading-usd-s-m-futures/api/rest-api/market-data
Telegram: https://core.telegram.org/bots/api

Ngưỡng lọc chưa backtest; chỉ là điều kiện định lượng, không phải dự báo giá hoặc tín hiệu vào lệnh chắc chắn. Kết nối thật phụ thuộc mạng/IP máy chạy.
