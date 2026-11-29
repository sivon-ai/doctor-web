# DocQueue — Doctor-Patient Booking & Live Queue Management

A responsive, production-grade web portal built with **React (Vite)**, **TypeScript**, **Tailwind CSS**, and **`@supabase/supabase-js`**, sharing the same Supabase backend and real-time tables as the Flutter mobile application.

---

## Features

- **Public & Patient Web Portal (QR-First)**
  - `/` & `/doctors`: Search and filter verified clinics by specialty, clinic name, city/area, consultation fee, and live queue availability (`is_accepting_queue`).
  - `/clinic/:doctorId`: Direct QR-code landing page displaying doctor profile, address, consultation hours, live serving token, waiting count, estimated wait time, instant walk-in queue entry, scheduled slot booking, and Quick Guest Queue Join.
  - `/token/:appointmentId`: Live token tracker powered by Supabase Realtime (`postgres_changes`) showing queue position, serving token, and status updates (`waiting`, `in_progress`, `completed`, `cancelled`, `no_show`) without page reloads.
  - `/my-appointments`: Appointment history and structured, print-ready digital prescriptions.
- **Doctor & Receptionist Desktop Dashboard**
  - `/dashboard`: Live Queue Command Center with **Call Next**, **Mark Done**, **Skip / No-Show**, walk-in intake toggle (`is_accepting_queue`), and **Add Walk-In Patient** modal.
  - `/dashboard/qr`: High-resolution clinic QR code generator (`/clinic/:doctorId`) with **Print Clinic Poster** and SVG download.
  - `/dashboard/prescribe/:appointmentId`: Structured Digital Prescription Builder (diagnosis, medicines with Morning/Afternoon/Night schedule flags, duration in days, clinical notes) synced for Flutter medication alarms.
  - `/dashboard/settings`: Manage clinic details, specialty, fee, and weekly working hours.

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` from **Supabase Dashboard → Project Settings → API**.

3. **Verify database schema & Realtime:**
   Open **Supabase Dashboard → SQL Editor** and run `supabase/schema_check.sql`. It uses `CREATE TABLE IF NOT EXISTS` and `ADD COLUMN IF NOT EXISTS` so it is safe to run against your existing database.

4. **Start the development server:**
   ```bash
   npm run dev
   ```

---

## Supabase Auth & Redirect URL Configuration

In **Supabase Dashboard → Authentication**:

1. **URL Configuration (`Authentication → URL Configuration`):**
   - **Site URL:** `http://localhost:5173` (or your production domain, e.g., `https://app.yourdomain.com`)
   - **Redirect URLs:** Add both:
     - `http://localhost:5173/auth/callback`
     - `https://app.yourdomain.com/auth/callback`

2. **Providers (`Authentication → Providers`):**
   - **Phone:** Enable Phone provider and configure your SMS provider (e.g., Twilio/MessageBird) for `+91` E.164 OTP delivery.
   - **Google:** Enable Google OAuth with your Google Cloud OAuth Client ID and Secret.
   - **Anonymous Sign-Ins (`Authentication → Settings`):** Enable **Allow anonymous sign-ins** to support **Quick Guest Queue Join** on QR scans.

---

## Build for Production

```bash
npm run build
```
