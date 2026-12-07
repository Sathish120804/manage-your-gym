# Manage Your Gym — Multi-Tenant Gym CRM SaaS

**Tagline:** *Your Gym. Your Members. Your Business. All Managed.*

A production-oriented, multi-tenant MERN + TypeScript Gym Management CRM SaaS platform built for gym owners, receptionists, trainers, and accountants.

## Tech Stack

- **Frontend (`client/`)**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, React Router DOM, TanStack Query, Recharts, `html5-qrcode`.
- **Backend (`server/`)**: Node.js, Express, TypeScript, Mongoose ODM, JWT + HTTP-only secure cookies, Zod validation, RBAC, Helmet, CORS, Rate Limiting, `node-cron`, `pdfkit`, `exceljs`, `qrcode`, Swagger UI (`/api/docs`).
- **Database**: MongoDB (Atlas or local MongoDB). Automated integration tests use `mongodb-memory-server`.

## Quick Start

1. **Configure Environment**
   Copy `.env.example` to `.env` (and optionally `server/.env`):
   ```bash
   cp .env.example .env
   ```
   Update `MONGODB_URI`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`.

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Seed Demo Data (Optional)**
   ```bash
   npm run seed
   ```
   Demo accounts created:
   - Owner: `owner@ironforge.demo` / `Password@123`
   - Receptionist: `reception@ironforge.demo` / `Password@123`
   - Trainer: `trainer@ironforge.demo` / `Password@123`

4. **Run Development Servers**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000/api`
   - Swagger Docs: `http://localhost:5000/api/docs`

5. **Run Typechecks, Tests & Production Build**
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
