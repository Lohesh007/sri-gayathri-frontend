# Staging Testing Guide — Sri Gayathri Religious

Use this guide to test the website safely in an isolated staging environment **before** pushing or merging anything into production. Never use production MongoDB URIs, `rzp_live_*` Razorpay keys, or live customer emails in staging.

---

## 1. Staging Service Setup (Use Placeholders Only)

### A. Separate MongoDB Test Database
1. Log into **MongoDB Atlas** (`https://cloud.mongodb.com`).
2. Create a separate database/cluster or database user specifically for staging (for example, database name `sri_gayathri_staging`).
3. Create a dedicated database username and strong password for staging only.
4. Restrict Network Access as appropriate and copy the staging connection string:
   ```text
   MONGO_URI=mongodb+srv://<STAGING_DB_USER>:<STAGING_DB_PASSWORD>@<STAGING_CLUSTER_HOST>/sri_gayathri_staging
   ```
5. Seed only non-sensitive sample products (do **not** copy real customer accounts or live order records).

### B. Razorpay Test Mode & Test Webhook
1. Log into **Razorpay Dashboard** (`https://dashboard.razorpay.com`).
2. Switch the top toggle from **Live Mode** to **Test Mode**.
3. Go to **Account & Settings -> API Keys** and generate/copy your **Test** Key ID (`rzp_test_...`) and Key Secret.
4. Go to **Account & Settings -> Webhooks -> + Add New Webhook**:
   - **Webhook URL:** `https://<YOUR-STAGING-BACKEND-URL>/api/payment/webhook`
   - **Secret:** Create a brand-new random string (different from `RAZORPAY_KEY_SECRET` and different from production).
   - **Active Events:** Check `payment.captured` and `order.paid`.

### C. Staging Backend (Localhost or Staging Web Service)
Create a local `.env` (never commit it) or staging service variables:
```text
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<STAGING_DB_USER>:<STAGING_DB_PASSWORD>@<STAGING_CLUSTER_HOST>/sri_gayathri_staging
JWT_SECRET=<STAGING_RANDOM_32_BYTE_SECRET>
FRONTEND_URL=http://localhost:3000
RAZORPAY_KEY_ID=rzp_test_<YOUR_TEST_KEY_ID>
RAZORPAY_KEY_SECRET=<YOUR_TEST_KEY_SECRET>
RAZORPAY_WEBHOOK_SECRET=<YOUR_TEST_WEBHOOK_SECRET>
EMAIL_FUNCTION_URL=https://<YOUR-STAGING-SITE>.netlify.app/.netlify/functions/send-email
EMAIL_API_SECRET=<STAGING_EMAIL_API_SECRET>
CLOUDINARY_CLOUD=<YOUR_TEST_CLOUDINARY_CLOUD>
CLOUDINARY_KEY=<YOUR_TEST_CLOUDINARY_KEY>
CLOUDINARY_SECRET=<YOUR_TEST_CLOUDINARY_SECRET>
```

### D. Staging Frontend (Localhost or Netlify Deploy Preview / Separate Test Site)
In local `.env` (untracked by Git) or staging Netlify site environment variables:
```text
REACT_APP_RAZORPAY_KEY_ID=rzp_test_<YOUR_TEST_KEY_ID>
```
And for the Netlify `send-email` function in staging Netlify environment variables:
```text
EMAIL_API_SECRET=<STAGING_EMAIL_API_SECRET>
EMAIL_USER=<YOUR_TEST_GMAIL_ADDRESS>
EMAIL_PASS=<YOUR_TEST_GMAIL_APP_PASSWORD>
```

### E. Test Email Destination
- Use a personal or test inbox when registering/placing test orders.
- Verify verification links, password reset links, and order receipts arrive without exposing real customer addresses.

### F. Test Cloudinary Configuration
1. Log into **Cloudinary Console** (`https://console.cloudinary.com`).
2. Ideally use a separate test cloud or test folder (`sri-gayathri-products`).
3. Ensure the backend staging `.env` has `CLOUDINARY_CLOUD`, `CLOUDINARY_KEY`, and `CLOUDINARY_SECRET`.
4. After verifying signed uploads work on staging, test disabling unsigned uploads on your test/staging preset before doing the cutover in production.

---

## 2. End-to-End Staging Test Checklist

Verify every single item below against your staging backend + staging frontend before approving a release:

- [ ] **1. Signup:** Submit signup form with valid details -> receives `"Verification email sent!"`; duplicate email/mobile rejected.
- [ ] **2. Email verification:** Click verification link in test inbox -> succeeds once (`"Email verified successfully"`), and clicking the same link a second time returns invalid/expired.
- [ ] **3. Login:** Log in with email (including uppercase letters) and with 10-digit mobile -> succeeds. Wrong password rejected; 6th wrong attempt returns `429`. Test both Remember Me checked (`localStorage`) and unchecked (`sessionStorage`).
- [ ] **4. Logout:** Click Logout -> clears tokens from both `localStorage` and `sessionStorage` and redirects to `/login`.
- [ ] **5. Password reset:** Use Forgot Password -> click reset link -> set new password -> old password fails, new password logs in, and reusing the same reset link fails.
- [ ] **6. Product browsing:** Home page loads category cards with photos (`Keychain`, `Rosaries`, `Photos`, `Cross`, `Statues`, `Others`); Products page paginates 20/page; ProductDetails displays price, stock, and reviews.
- [ ] **7. Cart:** Add item to cart, increase/decrease quantity, confirm cannot exceed stock or `99`, confirm DB price refresh works.
- [ ] **8. Checkout:** Open checkout confirmation modal -> edit delivery instructions -> click Confirm & Pay -> Razorpay Test Mode modal opens with backend-calculated amount.
- [ ] **9. Successful test payment:** Complete Razorpay Test Mode payment (test UPI/card) -> `/orders/place` succeeds, cart clears to `0`, order appears in Orders page as `Pending`.
- [ ] **10. Failed payment:** Fail or dismiss payment in Razorpay Test Mode -> no paid order appears in customer Orders or Admin Orders; stock remains unchanged.
- [ ] **11. Payment webhook:** Complete a Test Mode payment and inspect backend logs -> `/api/payment/webhook` verifies `x-razorpay-signature` and returns `200`.
- [ ] **12. Duplicate webhook:** Re-deliver the same webhook event from Razorpay Dashboard -> backend responds `"already processed"` and stock is NOT reduced a second time.
- [ ] **13. Order creation:** Confirm order snapshot price matches DB price at checkout even if product price is later edited.
- [ ] **14. Stock deduction:** Confirm product stock decreases by exact ordered quantity once per order.
- [ ] **15. Stock restoration:** Cancel a `Pending` order as customer -> stock increases back by exact ordered quantity once.
- [ ] **16. Order cancellation:** Confirm customer cannot cancel `Shipped`/`Delivered` orders or another user's order.
- [ ] **17. Admin order management:** Log in as Admin -> view `/admin/orders`, update `Pending -> Processing -> Shipped -> Delivered`, confirm status email arrives; check `StockIssue`/`PaymentMismatch` filter exists.
- [ ] **18. Customer order history:** Log in as customer -> check `/orders` timeline updates accurately.
- [ ] **19. Unauthorized access:** Log in as normal customer -> attempt to visit `/admin` or call `POST /api/products/add`, `POST /api/products/upload-signature`, `GET /api/orders/all` -> rejected with `403` / redirected.
- [ ] **20. Image upload:** On `/admin`, try uploading `.svg` or >5MB file -> rejected cleanly; upload valid `.jpg`/`.png`/`.webp` -> backend `/api/products/upload-signature` issues signature -> Cloudinary returns `secure_url` -> product saves cleanly.
