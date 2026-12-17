# ProofTrail AI

> **"Every problem has proof. Every proof deserves a solution."**

ProofTrail AI is a full-stack consumer protection SaaS platform that turns scattered invoices, delivery screenshots, and seller chats into SHA-256 verified evidence dossiers, chronological dispute timelines, AI missing-proof checks, multilingual consumer guidance (English, Tamil, Tanglish), and court/helpline-ready complaint PDFs.

---

## Tech Stack

- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Shadcn UI (Radix UI + Lucide Icons), jsPDF + jspdf-autotable
- **Backend:** Python FastAPI, Pydantic v2, Google Gemini API (`google-genai`), `python-dotenv`
- **Database, Auth & Storage:** Supabase PostgreSQL (with Row-Level Security), Supabase Auth, Supabase Storage (`evidences` private bucket)
- **Deployment:** Vercel (Frontend) + Render (Backend) + Supabase (Database/Auth/Storage)

---

## Complete Folder Structure

```text
prooftrail-ai/
├── .env.example
├── README.md
├── supabase/
│   ├── schema.sql                  # Full PostgreSQL schema, triggers, RLS policies & storage bucket
│   └── seed.sql                    # Optional sample SQL seed
├── backend/
│   ├── main.py                     # FastAPI app & all API routes
│   ├── config.py                   # Environment variable loader (python-dotenv)
│   ├── schemas.py                  # Pydantic request/response schemas
│   ├── services/
│   │   ├── __init__.py
│   │   ├── gemini_service.py       # Gemini API structured analysis, chat & complaint generation
│   │   └── supabase_service.py     # Supabase JWT auth verification & cases queries
│   ├── requirements.txt
│   ├── render.yaml                 # Render deployment blueprint
│   └── .env.example
└── frontend/
    ├── package.json
    ├── next.config.mjs
    ├── tailwind.config.ts
    ├── tsconfig.json
    ├── postcss.config.mjs
    ├── components.json
    ├── .env.example
    └── src/
        ├── middleware.ts
        ├── app/
        │   ├── globals.css
        │   ├── layout.tsx
        │   ├── page.tsx                 # 1. Landing Page
        │   ├── demo/page.tsx            # Interactive Headphones ₹2,499 Demo
        │   ├── auth/page.tsx            # 2. Sign Up, Login & Forgot Password
        │   ├── auth/callback/route.ts   # Supabase Auth callback
        │   └── (app)/
        │       ├── layout.tsx           # Sidebar & AppShell wrapper
        │       ├── dashboard/page.tsx   # 3. Dashboard
        │       ├── cases/new/page.tsx   # 4. Create New Case
        │       ├── cases/[id]/page.tsx  # Case Detail Hub & Audit Log
        │       ├── evidence/page.tsx    # 5. Evidence Vault (SHA-256 + Supabase Storage)
        │       ├── analysis/page.tsx    # 6. AI Analysis & Missing-Proof Detector
        │       ├── timeline/page.tsx    # 7. Case Timeline
        │       ├── assistant/page.tsx   # 8. AI Assistant Chat (English/Tamil/Tanglish + Token/Cost)
        │       ├── complaints/page.tsx  # 9. Complaint Studio (Copy + PDF)
        │       ├── followups/page.tsx   # 10. Follow-up Tracker
        │       ├── reports/page.tsx     # 11. Reports (Full Evidence Report PDF)
        │       └── settings/page.tsx    # 12. Settings (Language, Profile, Privacy, Instructions)
        ├── components/
        │   ├── ui/                      # Shadcn UI primitives
        │   ├── layout/
        │   │   ├── AppShell.tsx
        │   │   └── LandingNav.tsx
        │   ├── BrandLogo.tsx
        │   └── CaseSelector.tsx
        └── lib/
            ├── api.ts                   # FastAPI client & timeline builder
            ├── demo-data.ts             # Sample ₹2,499 Headphones dataset loader
            ├── hash.ts                  # Client-side WebCrypto SHA-256 hashing
            ├── pdf.ts                   # Complaint & Full Evidence Report PDF generators
            ├── types.ts
            ├── utils.ts
            └── supabase/
                ├── client.ts
                ├── server.ts
                └── middleware.ts
```

---

## Step 1: Supabase Setup (Database, Auth & Storage)

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard.
3. Paste and run the entire contents of [`supabase/schema.sql`](./supabase/schema.sql).
   - This creates: `users`, `cases`, `evidences`, `messages`, `followups`, `complaint_drafts`, `audit_logs`, triggers, RLS policies, and the private `evidences` Storage bucket.
4. Go to **Project Settings → API** and copy:
   - `Project URL` (`SUPABASE_URL`)
   - `anon public` key (`SUPABASE_ANON_KEY`)
   - `service_role` key (`SUPABASE_SERVICE_ROLE_KEY`) — **keep secret, backend only**.
5. Go to **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:3000` (or your Vercel URL in production).
   - Add Redirect URL: `http://localhost:3000/auth/callback` (and `https://your-app.vercel.app/auth/callback`).

---

## Step 2: Backend Setup (FastAPI + Gemini API)

1. Get a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Navigate to `backend/` and create a virtual environment:
   ```bash
   cd backend
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS/Linux:
   source .venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Create `backend/.env` from `backend/.env.example`:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-3.5-flash-lite
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_ANON_KEY=your_supabase_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
   ALLOWED_ORIGINS=http://localhost:3000
   USD_TO_INR_RATE=85.5
   ```
5. Start the FastAPI server from `backend/`:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
   > **Note on `.env` changes:** `uvicorn --reload` watches `.py` files, not `.env`. Although `config.py` refreshes automatically if `backend/.env` is modified, always **stop (`Ctrl+C`) and restart `uvicorn`** if you change system environment variables.
6. Verify at `http://localhost:8000/health` (check `"model": "gemini-3.5-flash-lite"`) and Swagger docs at `http://localhost:8000/docs`.

   To list models supported by your Gemini API key:
   ```bash
   python -c "import os; from dotenv import load_dotenv; from google import genai; load_dotenv('.env', override=True); c = genai.Client(api_key=os.getenv('GEMINI_API_KEY','').strip()); print('\n'.join(m.name for m in c.models.list()))"
   ```

---

## Step 3: Frontend Setup (Next.js 14 + Shadcn UI)

1. Navigate to `frontend/`:
   ```bash
   cd frontend
   npm install
   ```
2. Create `frontend/.env.local` from `frontend/.env.example`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   NEXT_PUBLIC_API_URL=http://localhost:8000
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`. Sign up on `/auth`, then click **Load Sample Cases (₹2,499 Headphones)** on the Dashboard or Settings, or create a brand-new case from `/cases/new`.

---

## API Endpoints Reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health & configuration check |
| `POST` | `/api/analyze-case` | Structured JSON extraction, missing-proof detection & escalation recommendation |
| `POST` | `/api/chat` | Multi-turn Tamil Nadu Consumer Expert chat with prompt/completion/total tokens & USD/INR cost |
| `POST` | `/api/generate-complaint` | Generates verified `complaint_email`, `refund_request`, or `followup_message` |
| `GET` | `/api/cases` | List authenticated user's cases from Supabase (requires `Authorization: Bearer <jwt>`) |
| `POST` | `/api/cases` | Create new case in Supabase (requires `Authorization: Bearer <jwt>`) |
| `GET` | `/api/cases/{id}` | Get single case with evidences, followups & drafts (requires `Authorization: Bearer <jwt>`) |

---

## Production Deployment

### 1. Deploy Backend to Render
1. Push your repository to GitHub.
2. In [Render](https://render.com), click **New → Web Service** and connect the repository.
3. Set **Root Directory** to `backend`.
4. **Build Command:** `pip install -r requirements.txt`
5. **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
6. Add Environment Variables:
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ALLOWED_ORIGINS=https://your-app.vercel.app`
   - `USD_TO_INR_RATE=85.5`
7. Deploy and copy your Render service URL (e.g. `https://prooftrail-ai-api.onrender.com`).

### 2. Deploy Frontend to Vercel
1. In [Vercel](https://vercel.com), click **Add New → Project** and import the repository.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_API_URL=https://prooftrail-ai-api.onrender.com`
   - `NEXT_PUBLIC_APP_URL=https://your-app.vercel.app`
4. Deploy.
5. Update **Supabase Authentication → URL Configuration** with your final Vercel domain (`https://your-app.vercel.app` and `https://your-app.vercel.app/auth/callback`) and update `ALLOWED_ORIGINS` on Render to match your Vercel URL.
