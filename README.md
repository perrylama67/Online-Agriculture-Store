# AgricultureStore

AgricultureStore is a React/Vite frontend with an Express API and a MySQL database. The backend creates missing tables and applies safe, additive schema updates to the existing `online_agriculture_store` database.

## Requirements

- Node.js and npm
- XAMPP with MySQL (and Apache if you want to use phpMyAdmin)

## 1. Start XAMPP

Download the XAMPP installer for your operating system from [apachefriends.org](https://www.apachefriends.org/download.html) and run it. Open the XAMPP Control Panel and start **MySQL**. Start **Apache** as well to use phpMyAdmin. phpMyAdmin is usually available at <http://localhost/phpmyadmin>.

## 2. Create the database

In phpMyAdmin, select **Import**, choose `agriculture-backend/database/agriculture_store.sql`, and import it. The SQL file targets `online_agriculture_store`, creates any missing application tables, and includes idempotent migrations. It does not drop tables or delete existing records.

Alternatively, open a MySQL client and run:

```sql
SOURCE C:/path/to/AgricultureStore/agriculture-backend/database/agriculture_store.sql;
```

## 3. Configure the backend

From the project root, copy the example environment file if the backend does not already have a local `.env`:

```powershell
if (-not (Test-Path agriculture-backend\.env)) {
  Copy-Item agriculture-backend\.env.example agriculture-backend\.env
}
```

Edit `agriculture-backend/.env` for the local MySQL host, port, user, password, database name, and a private `JWT_SECRET`. For a default XAMPP install, MySQL is usually `127.0.0.1:3306` with user `root` and an empty password. The project defaults to `DB_NAME=online_agriculture_store`; use the same name when running the SQL export.

The local admin seed defaults are `admin@gmail.com` and `Admin@123`. The backend hashes this password before storing it. Replace the development credentials and JWT secret before deploying.

The frontend API defaults to `http://localhost:5000`. To use another backend host, create `agriculture-frontend/.env` from `agriculture-frontend/.env.example` and set `VITE_API_URL` to the backend base URL. Set the backend `FRONTEND_URL` to the URL serving the frontend.

## 4. Install dependencies and initialize the backend

In PowerShell:

```powershell
Set-Location agriculture-backend
npm install
npm run db:init
```

`npm run db:init` creates any missing tables, adds product approval metadata and `contact_messages` when needed, and preserves existing administrator credentials. It is safe to run more than once.

Start the backend:

```powershell
npm run dev
```

The API listens at <http://localhost:5000> by default.

## 5. Install and start the frontend

Open a second terminal at the project root:

```powershell
if (-not (Test-Path agriculture-frontend\.env)) {
  Copy-Item agriculture-frontend\.env.example agriculture-frontend\.env
}
Set-Location agriculture-frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally <http://localhost:5173>).

## Administrator login

- Email: `admin@gmail.com`
- Password: `Admin@123`
- Role: `admin` (assigned and verified by the backend)

The login response's role comes from MySQL. Admin frontend routes call the protected backend endpoint before rendering; `/api/admin/*` endpoints independently verify the signed bearer token and re-check the user's current database role. New registrations must select either `CUSTOMER` or `FARMER`; the backend does not allow admin self-registration.

## Database tables

The schema reuses the existing tables: `users`, `profile_update_requests`, `products`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `reviews`, `notifications`, and `deliveries`. The contact form adds `contact_messages`. Product rows now include approval state, review reason, reviewer, and review timestamp. Categories remain values in `products.category`; customer and farmer identities remain role-specific rows in `users`. Indexes and foreign keys preserve the existing table relationships.

Existing accounts keep their current role values and continue to authenticate. The `FARMER` and `CUSTOMER` values remain supported for accounts created before this change.

## Profile pictures and profile updates

Registration optionally accepts a JPG/JPEG, PNG, or WEBP profile picture up to 2 MB. The backend verifies and re-encodes valid images as WEBP, assigns a unique filename, and stores them in `agriculture-backend/uploads/profile-pictures/`. The `users.profile_picture` column stores only the public path (for example, `/uploads/profile-pictures/<generated-name>.webp`); existing accounts without an image use the frontend's default avatar.

Uploaded images are served by the backend at `/uploads/profile-pictures/`. If the frontend and backend use different hosts or ports, set `VITE_API_URL` to the backend base URL as described above; the frontend uses that URL when displaying saved pictures.

## Products, orders, and dashboard data

Farmers submit products with an image, category, price, quantity, unit, location, and optional description/brand. Product images are validated as actual JPG/PNG/WEBP image data, re-encoded as WEBP, and stored under `agriculture-backend/uploads/product-images/`. New and edited products start as `Pending`; only administrator-approved products with available stock are returned by the public catalog API. Editing an approved product returns it to `Pending` review.

The customer and farmer dashboards use the database-backed catalog, cart, order, notification, payment, product, and dashboard APIs. Carts are stored in the existing `carts` and `cart_items` tables. Checkout creates orders, order items, and pending payment rows in one transaction; stock is checked and reserved before the cart is cleared. Customers collect directly from the farmer; checkout does not arrange delivery or courier service. Cancelling an eligible pending order restores stock. Farmers can only read or modify their own products and see order items associated with their products. Customers can only access their own cart, orders, and payments. Administrator product review and order/payment updates are protected by backend role checks.

The admin Categories page reports categories and publication counts from existing product records; it does not create a duplicate categories table. The Reports page summarizes current customer/farmer counts, product approvals, orders, and payments from the database. The former Settings sidebar link had no corresponding page or settings model, so it was removed rather than pointing to a broken or fabricated screen.

Checkout supports **Cash at Pickup**. eSewa and Khalti gateway checkout are not currently available; legacy payment methods remain in the database for existing records, but no gateway redirects or verification are performed. For Cash at Pickup, the farmer explicitly confirms receipt of cash. Payment status stays separate from the farmer's order progression: `Pending → Accepted → Preparing → Ready for Pickup → Completed`; unpaid orders cannot be completed, and completed sales/income are reflected in the dashboards.

## Tests

Run the backend tests and frontend checks:

```powershell
Set-Location agriculture-backend
node --test
Set-Location ..\agriculture-frontend
npm run lint
npm run build
```

For order workflow testing, place a Cash at Pickup order and verify the farmer can accept/reject it, advance it through preparing and ready-for-pickup, and complete it only after confirming cash received. Check that the customer and farmer receive notifications and dashboard totals update.

Signed-in users and administrators can open the navbar profile menu to view their account details, request profile changes, see request status/rejection feedback, or log out. Profile changes remain pending until an administrator approves them. Only name, email, phone, address, and profile picture can be requested; account roles are never changed by this workflow. Administrators review requests at `/admin/profile-update-requests`. Request pictures are retained with their history so administrators and users can review them; submission and review messages use the existing `notifications` table.

Authenticated profile endpoints are `GET /api/profile`, `GET /api/profile/update-requests`, and `POST /api/profile/update-request`. Administrator endpoints are `GET /api/admin/profile-update-requests`, `PUT /api/admin/profile-update-requests/:id/approve`, and `PUT /api/admin/profile-update-requests/:id/reject` (JSON body: `{ "reason": "..." }`).
