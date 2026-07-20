# Project Overview: Raffle & Giveaway Platform (Web App)

## Objective
Build a full-stack web application for a raffle ("Rifa") business. The application has two main sides: 
1. **Client-Side (Mobile-First Frontend):** Where users can view active raffles, check progress, select their desired numbers, and submit payment proofs via SINPE Movil.
2. **Admin-Side (Dashboard):** Where the business owner creates raffles, manages tickets, verifies SINPE Movil screenshots, approves/rejects purchases, and dynamically edits the site's theme and content.

## 🛠 Tech Stack Assumptions
* **Frontend:** React with TypeScript, using pnpm as the package manager, TailwindCSS for styling (optimized for mobile).
* **Backend:** Node.js / Python / Supabase / Firebase (Handling REST API and state).
* **Database:** PostgreSQL or MongoDB.
* **Storage:** AWS S3 / Cloudinary / Supabase Storage (For hosting raffle images, site logos, and user payment screenshots).

---

## 🗄️ Database Architecture (Core Entities)

### 1. Global Site Settings (Theme & Info)
* `id`: String/UUID (Single row/document intended)
* `site_name`: String
* `logo_url`: String
* `primary_color`: String (Hex code for buttons/accents)
* `secondary_color`: String (Hex code for secondary UI elements)
* `contact_whatsapp`: String
* `contact_instagram`: String
* `contact_facebook`: String
* `hero_banner_text`: String
* `updated_at`: DateTime

### 2. Raffle (Sorteo)
* `id`: UUID
* `title`: String
* `description`: Text
* `prizes`: Array of Objects (e.g., `[{ "place": 1, "name": "Toyota Fortuner 2023", "details": ["35,000 km", "Nacional"] }, { "place": 2, "name": "Honda CRF 2025", "details": ["Con extras"] }]`)
* `ticket_price`: Decimal (e.g., ₡5,000)
* `total_tickets`: Integer (e.g., 10,000)
* `tickets_sold`: Integer (For the progress bar)
* `draw_date`: DateTime
* `minimum_sold_percentage`: Integer (e.g., 85%)
* `images`: Array of Strings (URLs for the carousel)
* `status`: Enum (Draft, Active, Paused, Completed)
* `created_at` / `updated_at`

### 3. Ticket (Número)
* `id`: UUID
* `raffle_id`: Foreign Key
* `ticket_number`: String (e.g., "0001", "9999")
* `status`: Enum (Available, Pending_Verification, Sold)
* `user_id`: Foreign Key (Nullable)
* `order_id`: Foreign Key (Nullable)

### 4. Order (Transaction / Compra)
* `id`: UUID
* `raffle_id`: Foreign Key
* `user_info`: JSON (Name, Phone number, ID/Cedula)
* `total_amount`: Decimal
* `payment_screenshot_url`: String (URL of the uploaded SINPE Movil proof)
* `status`: Enum (Pending, Approved, Rejected)
* `created_at`

---

## 📱 Client-Side Requirements (User Facing)
**Design Note:** Must strictly follow a mobile-first UI and consume the `Global Site Settings` to populate colors, logos, and contact links dynamically.

### 1. Landing & Detail Page
* **Header:** Progress bar showing percentage of tickets sold (e.g., 6%). Icons for quick navigation.
* **Hero Section:** Image carousel showing the main prizes (e.g., Cars, Motorcycles).
* **Countdown Timer:** Showing Days, Hours, Minutes, Seconds until the draw or deadline.
* **Prize Details:** Rendered dynamically from the `prizes` array. List format with checkmarks (✅) detailing main prize, secondary prizes, agency records, etc.
* **Terms & Conditions:** Explicit mention of the rules (e.g., "El sorteo se efectuará únicamente al alcanzar un mínimo del 85%...").
* **Sticky Footer:** Must remain at the bottom of the screen with: Total available tickets, Price per ticket, and Draw Date.
* **Contact Integration:** Buttons to directly contact the organizer via WhatsApp, Instagram, or Facebook (pulled from DB settings).

### 2. Number Selection Flow
* **Grid Interface:** A grid of buttons representing ticket numbers (e.g., 0000 to 9999).
* **Pagination/Tabs:** Because there are thousands of numbers, group them in tabs (e.g., `0-1000`, `1000-2000`, `2000-3000`).
* **Visual States:**
    * *Available:* Light gray background.
    * *Selected (by active user):* Uses the dynamic `primary_color` from settings.
    * *Sold/Pending (unavailable):* Disabled state (e.g., Red or Strikethrough).
* **Randomizer:** A floating "Seleccionar al azar" (Select randomly) button that automatically picks a specified amount of available numbers for the user.

### 3. Checkout & Payment Upload (SINPE Movil)
* Once numbers are selected, user proceeds to checkout.
* **Summary:** Show selected numbers and calculate total (e.g., 5 numbers x ₡5,000 = ₡25,000).
* **User Details Form:** Ask for Name, Phone (WhatsApp), and ID.
* **Payment Instructions:** Display the official SINPE Movil number of the business.
* **File Upload:** A clear drag-and-drop or file selection area for the user to upload the screenshot of their SINPE transaction.
* Upon submission, the tickets are marked as `Pending_Verification` (reserving them so others can't buy them).

---

## 💻 Admin-Side Requirements (Dashboard)

### 1. Theme & Site Content Management (No-Code Edits)
* **Settings Page:** A form allowing the admin to update the `Global Site Settings` table.
* **Features:** Color pickers for primary/secondary colors, text inputs for WhatsApp/Social Media links, and an image uploader to replace the site logo. Changes here must instantly reflect on the Client-Side.

### 2. Raffle Management
* Form to create, edit, and delete raffles.
* **Prize Manager:** A dynamic input section to add, remove, and reorder multiple prizes (1st place, 2nd place, etc.) and attach bullet-point details to each.
* Ability to define ranges (e.g., generate numbers from 0000 to 9999 automatically).
* Upload multiple images for the raffle carousel.
* Update draw dates and track the % threshold dynamically.

### 3. Order Verification & Approval (Core Feature)
* **Orders Inbox:** A table showing all new ticket purchase requests.
* **Review Screen:** 
    * Show user details (Name, Phone).
    * Show requested ticket numbers.
    * Show calculated total.
    * **Crucial:** Display the uploaded SINPE Movil screenshot side-by-side with the order details.
* **Actions:**
    * **Approve:** Marks the order as `Approved` and changes ticket statuses to `Sold`. Updates the frontend progress bar.
    * **Reject:** Marks the order as `Rejected`, immediately frees up the tickets back to `Available` status on the frontend. Allows inputting a reason (optional) to notify the user.

---

## 🔄 Concurrency / Edge Cases to Handle
1. **Double Booking:** Prevent two users from checking out with the same number at the exact same time. Once a user clicks "checkout", temporarily lock those numbers for a short window (e.g., 10 minutes) while they upload their screenshot.
2. **Image Optimization:** Compress uploaded SINPE screenshots and settings logos to save storage space and ensure fast load times.

---

## 🚀 MVP Completion Requirements (Authentication & Operations)

### 1. Security & Authentication
* **Admin Login:** Implement secure authentication (e.g., Supabase Auth, Firebase Auth, or NextAuth) for the dashboard. 
* **Route Protection:** Ensure all `/admin` routes and backend mutation endpoints are strictly protected and only accessible by the authenticated admin user.

### 2. User Ticket Lookup (Post-Purchase)
* **"Mis Números" (My Numbers) Page:** A dedicated public route where users can enter the Identification Number (Cedula) or Phone Number they used during checkout.
* **Status Display:** Return a read-only view of their orders, displaying the requested numbers and their current status (`Pending_Verification`, `Approved`, or `Rejected`).

### 3. The Drawing Mechanism (Winner Selection)
* **Admin Sorteo Control:** A feature in the admin dashboard to officially "Run the Draw" when the raffle criteria (e.g., 85% sold) is met.
* **Randomizer:** A cryptographically secure randomizer that selects a winning ticket strictly from the pool of `Approved` (Sold) tickets.
* **Public Winner Display:** Once drawn, the app transitions the raffle status to `Completed` and prominently displays the winning number and partially obfuscated winner name (e.g., "Juan P***") on the landing page.

### 4. Admin Dashboard Analytics 
* **Overview Metrics:** The main dashboard page must show: Total Revenue, Total Tickets Sold, Total Available, and a counter of "Action Required" (Pending Verifications).

### 5. Manual Communication UI (Admin)
* **One-Click WhatsApp Messaging:** In the admin order review screen, include dynamically generated WhatsApp deep links (`https://wa.me/{user_phone}?text=...`). 
* **Pre-filled Templates:** Provide two buttons next to the user's phone number:
    * *Approve Template:* "Hola! Te confirmamos que tu pago ha sido verificado y tus números para la rifa están activos. ¡Mucha suerte!"
    * *Reject Template:* "Hola, hubo un problema verificando tu comprobante de SINPE para la rifa. Por favor contáctanos para resolverlo."
