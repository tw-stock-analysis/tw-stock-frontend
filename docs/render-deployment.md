# Render 前端部署

Render 使用 `Dockerfile.render`，原有本機／Nginx Dockerfile 保持既有行為。整體 Blueprint 放在 backend 儲存庫的 `render.yaml`，來源均為 `feat/market-research-tools`。

前端為 Nginx Web Service，以 `PORT`（預設10000）監聽。`BACKEND_ORIGIN` 必須是後端實際公開 HTTPS origin，不含 credentials、路徑或查詢。啟動腳本從系統 resolver 產生 Nginx 設定，只替換三個允許的環境變數，保留 `$request_uri` 等 Nginx 原生變數。

瀏覽器持續走同源 `/api/v1`，Nginx 向後端 HTTPS 代理，啟用 TLS 憑證驗證與 SNI，正確送上游 Host 並保留前端 Origin、CSRF header、Cookie 與完整 URI/query。`__Host-session` Cookie 不改 Domain，保持 Secure／HttpOnly。行情代理 no-store、不使用 proxy cache。SPA route 回 index.html，未知 assets 保持404。

`deployment-pending.invalid` 是 Blueprint 初始接線占位，不能當成已部署成功。資源建立後，必須用實際後端 URL 更新 `BACKEND_ORIGIN`、用前端 URL 更新後端 `AUTH_ALLOWED_ORIGINS`，再部署並驗證。同步把實際非秘密網址寫回 Blueprint；不修改或輸出資料庫密碼與 Token。

測試命令（需 Docker 與 openssl）：

```bash
docker build -f Dockerfile.render -t twstock-frontend:render-check .
python .github/scripts/smoke_render.py twstock-frontend:render-check
```

測試使用隔離 Docker 網路與暫時測試憑證，驗證自訂PORT、TLS/SNI、上游Host、URI/query、Origin／CSRF、Secure host-only Cookie、SPA與assets。結束自動移除測試容器與網路，不連正式資料庫或真實行情。
