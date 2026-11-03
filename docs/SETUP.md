# Hướng dẫn setup từng bước (cho người mới dùng Git/GitHub)

Tài liệu này có 2 phần:
- **Phần A — Huy làm 1 lần:** đưa bộ khung này lên GitHub (repo private) và mời cả đội.
- **Phần B — Mọi thành viên:** clone repo về máy, chạy được database + API.
- **Phần C — Quy trình làm việc hằng ngày** (branch → commit → push → Pull Request).

Mỗi lệnh gõ trong **Terminal**. Cách mở: VS Code → `File > Open Folder…` chọn thư mục repo → `Terminal > New Terminal`. Trên Windows, terminal mặc định là PowerShell, dùng được hết các lệnh dưới đây.

---

## Bước 0 — Cài công cụ (mỗi người, 1 lần)

| Công cụ | Tải ở đâu | Kiểm tra (gõ trong terminal) |
|---|---|---|
| Git | git-scm.com | `git --version` |
| Node.js **22 LTS** | nodejs.org (chọn bản LTS) | `node -v` → phải là `v22.x` (hoặc ≥ `v20.19`) |
| Docker Desktop | docker.com/products/docker-desktop | `docker --version`, và mở app Docker Desktop thấy chữ *Engine running* |
| VS Code | code.visualstudio.com | — |

Docker Desktop trên Windows cần **WSL 2**; trình cài sẽ hỏi, cứ đồng ý rồi khởi động lại máy. Sau khi cài xong, **mở Docker Desktop và để nó chạy** mỗi lần làm project.

Khai báo tên cho Git (dùng đúng email tài khoản GitHub):

```bash
git config --global user.name "Nguyen Huy"
git config --global user.email "email-github-cua-ban@example.com"
```

---

## Phần A — Huy đưa repo lên GitHub (1 lần)

### A1. Đặt thư mục ở chỗ an toàn
Giải nén bộ khung vào một đường dẫn **ngắn, không dấu, không nằm trong OneDrive**, ví dụ `C:\dev\ag-md-mvp`. Mở thư mục này bằng VS Code.

### A2. Chạy thử trên máy mình TRƯỚC khi push
Mục tiêu: chắc chắn `main` chạy được ngay từ commit đầu tiên.

```bash
npm install
copy apps\api\.env.example apps\api\.env
npm run db:up
npm run db:migrate -w @agmd/api -- --name init
npm run check:mocks -w @agmd/shared
npm run dev:api
```

Giải thích từng lệnh:
1. `npm install` — tải thư viện cho cả 4 phần (api, web, shared, ai) một lần. Tạo thư mục `node_modules/` (không bao giờ commit).
2. `copy … .env` — tạo file cấu hình bí mật từ file mẫu. `.env` đã nằm trong `.gitignore` nên Git sẽ bỏ qua.
3. `npm run db:up` — Docker tải và chạy PostgreSQL (lần đầu mất 1–2 phút). Kiểm tra: Docker Desktop có container `agmd-postgres` màu xanh.
4. `db:migrate … --name init` — Prisma đọc `schema.prisma`, tạo bảng trong Postgres, và sinh thư mục `apps/api/prisma/migrations/…_init/`. **Thư mục này phải commit** để 2 bạn kia có đúng cấu trúc bảng.
5. `check:mocks` — phải in 5 dòng `OK`.
6. `dev:api` — mở trình duyệt vào `http://localhost:4000/health`, thấy `{"ok":true,"db":"up","apiVersion":"v0"}` là đạt T01. Bấm `Ctrl + C` trong terminal để tắt.

Nếu bước nào báo lỗi, xem mục **Sửa lỗi thường gặp** cuối file.

### A3. Tạo commit đầu tiên

```bash
git init -b main
git add .
git status
```

Đọc kỹ output của `git status` (danh sách file sắp commit). **Không được thấy:** `node_modules`, `.env` (chỉ được thấy `.env.example`), bất kỳ file `.pdf` nào. Nếu thấy, dừng lại và hỏi.

```bash
git commit -m "chore: scaffold monorepo, docker postgres, prisma schema v0, api contract (T01, T02)"
```

### A4. Tạo repo private trên GitHub
1. Vào **github.com/new**.
2. *Repository name*: `ag-md-mvp`.
3. Chọn **Private**.
4. **KHÔNG** tick *Add a README*, *.gitignore*, *license* (mình đã có sẵn; tick vào sẽ gây xung đột khi push).
5. Bấm **Create repository**. GitHub hiện trang có đường link dạng `https://github.com/<username>/ag-md-mvp.git` — copy link này.

### A5. Đẩy code lên

```bash
git remote add origin https://github.com/<username>/ag-md-mvp.git
git push -u origin main
```

Lần đầu push, Windows sẽ bật cửa sổ đăng nhập GitHub (Git Credential Manager) → chọn *Sign in with your browser* → đồng ý. Tải lại trang repo trên GitHub, thấy đủ thư mục là xong.

### A6. Mời 2 thành viên
Repo → **Settings** → **Collaborators** → **Add people** → nhập username GitHub của IkenUyh và Quang → chọn quyền **Write**. Hai bạn vào email (hoặc github.com/notifications) bấm **Accept invitation**. Repo private nên chưa accept thì không clone được.

> Tuỳ chọn: chặn push thẳng lên `main` (Settings → Branches/Rules). Với repo private, tính năng này cần GitHub Pro — sinh viên lấy miễn phí qua GitHub Student Developer Pack. Không có thì cả đội tự giữ luật ở Phần C.

---

## Phần B — Thành viên clone và chạy (IkenUyh, Quang)

```bash
cd C:\dev
git clone https://github.com/<username-cua-Huy>/ag-md-mvp.git
cd ag-md-mvp
npm install
copy apps\api\.env.example apps\api\.env
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev:api
```

`db:seed` nạp danh mục 126 sản phẩm Thụy Điển (`packages/shared/src/catalog-se.ts`) vào database; chạy lại nhiều lần không sao.

Ở đây `db:migrate` không cần `--name` vì chỉ áp dụng migration đã có. Mở `http://localhost:4000/health` thấy `"db":"up"` là xong (tiêu chí chấp nhận T01: chạy được trên máy cả 3 người).

Quang thêm `GEMINI_API_KEY` vào `apps/api/.env` của mình — key chỉ nằm trong `.env`, không dán vào code, chat nhóm hay ảnh chụp màn hình.

---

## Phần C — Làm việc hằng ngày

Luật (chi tiết: mục *Branches* và *Team rules* trong `README.md`):

- **`main`** = bản ổn định để demo/nộp bài, luôn chạy được. Chỉ nhận code từ `develop` khi đến mốc.
- **`develop`** = nhánh chung của cả nhóm. Mọi tính năng xong thì vào đây trước.
- **Mỗi task = 1 nhánh riêng**, tạo từ `develop` mới nhất. Không ai commit/push thẳng vào `main` hay `develop`.

```bash
# 1. Đầu buổi: lấy code mới nhất của nhóm
git switch develop
git pull

# 2. Tạo nhánh cho task từ develop (tên: <người>/t<số task>-<mô-tả>)
git switch -c huy/t08-orders-api

# 3. Code… rồi lưu lại thường xuyên
git add .
git status                       # luôn kiểm tra trước khi commit
git commit -m "feat(orders): add state machine (T08)"

# 4. Đẩy nhánh lên GitHub
git push -u origin huy/t08-orders-api
```

5. Trước khi mở PR, cập nhật nhánh với `develop` và chạy kiểm tra:

```bash
git pull origin develop          # có conflict thì sửa, rồi git add + git commit
npm run typecheck
npm test
npm run check:mocks -w @agmd/shared
```

6. Trên GitHub bấm **Compare & pull request** → **base: `develop`** (không phải `main`!) → điền mẫu PR → nhờ ít nhất 1 người review.
7. Được duyệt thì bấm **Squash and merge** → **Delete branch**.
8. Sau khi merge: `git switch develop`, `git pull`, rồi tạo nhánh mới cho task tiếp theo (không dùng lại nhánh cũ).

Đến mốc (feature freeze 6/11, trước mỗi lần demo): Huy mở PR `develop` → `main`, cả nhóm cùng chạy thử rồi mới merge.

Nếu ai đó đổi `schema.prisma` và đã merge: những người khác sau khi `git pull` chạy lại `npm install`, `npm run db:migrate` và `npm run db:seed`.
Nếu ai đó đổi `packages/shared`: báo trong standup tối.

Mẫu tin nhắn commit: `feat(...)` thêm tính năng, `fix(...)` sửa lỗi, `docs(...)` tài liệu, `chore(...)` việc vặt/cấu hình. Ghi kèm mã task (T08…).

---

## Sửa lỗi thường gặp

| Lỗi | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| `docker: command not found` / `cannot connect to the Docker daemon` | Docker Desktop chưa mở | Mở Docker Desktop, đợi *Engine running*, chạy lại `npm run db:up` |
| `port is already allocated` (5434) | Máy đã có thứ khác dùng cổng 5434 | Đổi `"5434:5432"` trong `docker-compose.yml` và số `5434` trong `.env` thành cổng khác, vd `5435` (chỉ trên máy mình, đừng commit) |
| Prisma `P1000: Authentication failed` (user `agmd`) | Có Postgres cài sẵn trên Windows cũng nghe cùng cổng, Prisma vào nhầm nó | `netstat -ano \| findstr :5434` — nếu có 2 tiến trình, đổi cổng như dòng trên; nếu `.env` cũ còn `5433` thì copy lại từ `.env.example` |
| Prisma `P1001: Can't reach database server` | Postgres chưa chạy, hoặc thiếu `.env` | `npm run db:up`; kiểm tra file `apps/api/.env` tồn tại |
| `Environment variable not found: DATABASE_URL` | Chưa copy `.env` | Làm lại bước `copy apps\api\.env.example apps\api\.env` |
| `git push` bị `rejected (fetch first)` | Trên GitHub có code mới hơn | `git pull` rồi push lại |
| `warning: LF will be replaced by CRLF` | Khác hệ điều hành | Bình thường, bỏ qua (đã có `.gitattributes`) |
| Lỡ commit `.env` | — | Báo Huy ngay: phải đổi API key, không chỉ xoá file |
| Muốn xoá sạch database làm lại | — | `npm run db:wipe` → `npm run db:up` → `npm run db:migrate` → `npm run db:seed` |
