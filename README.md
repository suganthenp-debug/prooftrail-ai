# ProofTrail AI

> **Every problem has proof. Every proof deserves a solution.**

<p align="center">
  <a href="https://prooftrail-ai.vercel.app"><strong>🌐 LIVE APPLICATION</strong></a>
  &nbsp; | &nbsp;
  <a href="https://github.com/suganthenp-debug/prooftrail-ai">GitHub Repository</a>
</p>

**ProofTrail AI** is an AI-powered consumer dispute management platform designed to simplify the process of organizing purchase evidence, understanding consumer problems, and preparing professional complaints.

It transforms scattered invoices, receipts, delivery details, screenshots, photographs, and seller conversations into an organized digital case file.

Using AI-powered analysis, evidence tracking, chronological timelines, and automated complaint generation, ProofTrail AI helps users take informed next steps when dealing with consumer disputes.

Whether it is a delayed refund, damaged product, warranty issue, defective item, or unresolved service complaint, ProofTrail AI makes the complaint preparation process easier and more organized.

---

## 🌐 Live Project

**Try it here:** https://prooftrail-ai.vercel.app

- Interactive demo case
- Live AI case analysis
- Evidence organization
- AI-powered complaint generation
- Consumer dispute assistance

---

## 🎯 Problem Statement

Consumers often face difficulties when trying to resolve disputes with sellers, online shopping platforms, and service providers.

Common challenges include:

- Losing track of purchase invoices and supporting documents.
- Difficulty organizing screenshots, photographs, and conversations.
- Not knowing which evidence is missing.
- Difficulty preparing professional complaint emails.
- Uncertainty about the next appropriate escalation step.
- Spending too much time manually preparing complaint documentation.

**ProofTrail AI addresses these challenges through a unified AI-assisted consumer dispute management workspace.**

## 💡 Our Solution

ProofTrail AI combines artificial intelligence, evidence management, and automated documentation to help users organize and prepare their consumer complaints.

The platform allows users to:

1. Create and manage consumer dispute cases.
2. Upload and organize supporting evidence.
3. Analyze case details using Google Gemini AI.
4. Identify missing information and supporting evidence.
5. Generate chronological case timelines.
6. Prepare professional complaint emails and follow-up messages.
7. Download organized case reports as PDF documents.

---

## ✨ Key Features

### 1. AI-Powered Case Analysis
- Analyzes consumer dispute information.
- Understands the problem description and seller response.
- Identifies potentially missing evidence.
- Provides recommended next steps.
- Suggests an appropriate escalation channel.

### 2. Smart Evidence Vault
- Organizes supporting evidence.
- Stores evidence metadata.
- Calculates SHA-256 file fingerprints.
- Helps identify changes to files through hash comparison.
- Connects evidence records with relevant case milestones.

### 3. Chronological Case Timeline
- Purchase milestone.
- Product delivery milestone.
- Damage or issue reporting.
- Complaint preparation.
- Evidence-linked case history.

### 4. AI Complaint Generator
Generate editable communication drafts, including:
- Professional complaint emails.
- Refund requests.
- Replacement requests.
- Seller follow-up messages.
- Escalation communication.

### 5. AI Consumer Assistant
- Case-related question answering.
- Context-aware assistance.
- English, Tamil, and Tanglish support.
- Custom instructions and language preferences.

### 6. Follow-up Management
- Record follow-up activities.
- Track communication channels.
- Maintain follow-up notes.
- Monitor case progress.

### 7. PDF Report Generation
- Download complaint drafts.
- Generate detailed evidence reports.
- Include case information and timelines.
- Include recorded SHA-256 fingerprints.
- Export organized documentation.

### 8. Secure User Management
- Supabase authentication.
- User-specific case management.
- Database Row Level Security.
- Private evidence storage.

---

## 🏗️ System Architecture

ProofTrail AI follows a full-stack architecture consisting of a Next.js frontend, Python FastAPI backend, Google Gemini AI integration, and Supabase infrastructure.

### Architecture Diagram

```mermaid
flowchart TB
    USER["User / Browser"]

    subgraph FRONTEND["Frontend - Vercel"]
        NEXT["Next.js 14"]
        REACT["React + TypeScript"]
        UI["Tailwind CSS + UI Components"]
        PDF["PDF Generation"]
        HASH["SHA-256 Fingerprinting"]
    end

    subgraph BACKEND["Backend - Render"]
        API["FastAPI REST API"]
        VALIDATION["Pydantic Validation"]
        SERVICES["Backend Services"]
    end

    subgraph AI["Artificial Intelligence"]
        GEMINI["Google Gemini API"]
    end

    subgraph DATABASE["Supabase Infrastructure"]
        AUTH["Supabase Authentication"]
        DB[("PostgreSQL Database")]
        STORAGE[("Private File Storage")]
    end

    USER --> NEXT
    NEXT --> REACT
    REACT --> UI
    REACT --> API
    REACT --> AUTH
    REACT --> STORAGE
    REACT --> HASH
    REACT --> PDF

    API --> VALIDATION
    VALIDATION --> SERVICES
    SERVICES <--> GEMINI
    SERVICES --> DB
    SERVICES --> AUTH
```

### Architecture Explanation

| Component | Responsibility |
|---|---|
| Next.js Frontend | Application interface and routing |
| React | Interactive UI components |
| TypeScript | Type-safe frontend development |
| FastAPI | Backend REST API |
| Pydantic | Request and response validation |
| Google Gemini | AI analysis, chat, and complaint generation |
| Supabase PostgreSQL | Persistent application data |
| Supabase Auth | User authentication |
| Supabase Storage | Evidence file storage |
| SHA-256 | Evidence file fingerprinting |
| jsPDF | PDF document generation |
| Vercel | Frontend deployment |
| Render | Backend deployment |

### Main Application Workflow

```mermaid
flowchart TD
    A["User Creates a Case"]
    B["Enters Purchase and Problem Details"]
    C["Uploads Supporting Evidence"]
    D["Evidence Metadata and Hash Generated"]
    E["AI Analysis Request"]
    F["FastAPI Validates Request"]
    G["Gemini AI Analyzes Case"]
    H["Analysis and Missing Evidence Returned"]
    I["User Reviews Findings"]
    J["Generate Complaint Draft"]
    K["Download PDF Report"]
    L["Track Follow-ups"]

    A --> B --> C --> D --> E
    E --> F --> G --> H
    H --> I --> J
    I --> K
    I --> L
```

---

## 🧰 Technology Stack

### Frontend Technologies

| Technology | Purpose |
|---|---|
| Next.js 14 | React application framework |
| React 18 | UI development |
| TypeScript | Type-safe programming |
| Tailwind CSS | Responsive styling |
| Radix UI | Accessible UI primitives |
| Lucide React | Icons |
| Supabase JS | Supabase integration |
| Supabase SSR | Authentication and server-side session handling |
| jsPDF | PDF generation |
| jspdf-autotable | PDF tables |
| Web Crypto API | SHA-256 fingerprint generation |

### Backend Technologies

| Technology | Purpose |
|---|---|
| Python | Backend programming |
| FastAPI | REST API development |
| Pydantic v2 | Data validation |
| Uvicorn | ASGI server |
| Google Gen AI SDK | Gemini AI integration |
| Supabase Python Client | Database and authentication operations |
| python-dotenv | Environment configuration |

### Database and Deployment

| Technology | Purpose |
|---|---|
| Supabase PostgreSQL | Relational database |
| Supabase Auth | User authentication |
| Supabase Storage | Evidence file storage |
| Vercel | Frontend hosting |
| Render | Backend hosting |
| GitHub | Source code management |

---

## 🗄️ Database Architecture

The database is powered by **Supabase PostgreSQL**.

The database schema is available at:

`supabase/schema.sql`

### Main Database Tables

| Table | Description |
|---|---|
| `users` | User profiles and preferences |
| `cases` | Consumer dispute case information |
| `evidences` | Evidence metadata and file information |
| `messages` | AI assistant conversation history |
| `followups` | Follow-up records and activities |
| `complaint_drafts` | Generated complaint documents |
| `audit_logs` | Case activity and audit records |

### Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ CASES : owns
    CASES ||--o{ EVIDENCES : contains
    CASES ||--o{ MESSAGES : has
    CASES ||--o{ FOLLOWUPS : tracks
    CASES ||--o{ COMPLAINT_DRAFTS : generates
    CASES ||--o{ AUDIT_LOGS : records
    USERS ||--o{ AUDIT_LOGS : performs
```

### Database Highlights

- UUID-based identifiers.
- Relational foreign-key relationships.
- Database indexes.
- Timestamp management.
- Row Level Security policies.
- Private evidence storage bucket.
- User-specific access policies.

**Database initialization:** Execute `supabase/schema.sql` in your Supabase SQL Editor. Optional sample data is available in `supabase/seed.sql`.

---

## 🔌 Backend API Documentation

The backend is developed using FastAPI.

Main application file:

`backend/main.py`

### API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API service information |
| GET | `/health` | Backend health status |
| POST | `/api/analyze-case` | AI consumer case analysis |
| POST | `/api/chat` | AI assistant conversation |
| POST | `/api/generate-complaint` | Generate complaint drafts |
| GET | `/api/cases` | Retrieve user cases |
| POST | `/api/cases` | Create a new case |
| GET | `/api/cases/{case_id}` | Retrieve individual case details |

### API Documentation

When running the backend locally, access:

`http://localhost:8000/docs`

FastAPI automatically provides interactive Swagger API documentation.

---

## 💻 Code Implementation Highlights

The following examples demonstrate important implementation concepts used in ProofTrail AI.

### 1. SHA-256 Evidence Fingerprinting

File: `frontend/src/lib/hash.ts`

```typescript
export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();

  const hashBuffer = await crypto.subtle.digest(
    "SHA-256",
    buffer
  );

  const hashArray = Array.from(new Uint8Array(hashBuffer));

  return hashArray
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
```

**Purpose:** Generates a SHA-256 fingerprint for an uploaded file to help detect changes to its contents.

### 2. Frontend API Integration

File: `frontend/src/lib/api.ts`

```typescript
async function postJson<T>(
  path: string,
  payload: unknown
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("API request failed");
  }

  return response.json();
}
```

**Purpose:** Provides a reusable typed API communication pattern between the frontend and backend.

### 3. FastAPI AI Analysis Endpoint

File: `backend/main.py`

```python
@app.post(
    "/api/analyze-case",
    response_model=AnalyzeCaseResponse
)
def analyze_case(
    payload: AnalyzeCaseRequest
) -> AnalyzeCaseResponse:
    return analyze_case_with_gemini(payload)
```

**Purpose:** Receives a validated case-analysis request and passes it to the Gemini service.

### 4. Google Gemini Integration

File: `backend/services/gemini_service.py`

Simplified example of structured AI generation:

```python
response = client.models.generate_content(
    model=model_name,
    contents=prompt,
    config=types.GenerateContentConfig(
        temperature=0.2,
        max_output_tokens=900,
        response_mime_type="application/json",
    ),
)
```

**Purpose:** Uses Gemini to generate structured AI responses for consumer case analysis and assistance.

### 5. PDF Report Generation

File: `frontend/src/lib/pdf.ts`

```typescript
const doc = new jsPDF({
  unit: "mm",
  format: "a4",
});

autoTable(doc, {
  head: [["Case Attribute", "Verified Value"]],
  body: [
    ["Product Name", caseRecord.product_name],
    ["Seller", caseRecord.seller],
    ["Purchase Date", caseRecord.purchase_date],
  ],
});

doc.save("prooftrail-evidence-report.pdf");
```

**Purpose:** Creates downloadable PDF documents containing structured consumer dispute information.

---

## 📂 Project Folder Structure

```text
prooftrail-ai/
│
├── README.md
├── .env.example
│
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── schemas.py
│   ├── requirements.txt
│   ├── render.yaml
│   ├── .env.example
│   │
│   └── services/
│       ├── gemini_service.py
│       └── supabase_service.py
│
├── frontend/
│   ├── package.json
│   ├── next.config.mjs
│   ├── tailwind.config.ts
│   ├── .env.example
│   │
│   └── src/
│       ├── middleware.ts
│       │
│       ├── app/
│       │   ├── auth/
│       │   ├── demo/
│       │   └── (app)/
│       │       ├── dashboard/
│       │       ├── cases/
│       │       ├── evidence/
│       │       ├── analysis/
│       │       ├── timeline/
│       │       ├── assistant/
│       │       ├── complaints/
│       │       ├── followups/
│       │       ├── reports/
│       │       └── settings/
│       │
│       ├── components/
│       │
│       └── lib/
│           ├── api.ts
│           ├── demo-data.ts
│           ├── hash.ts
│           ├── pdf.ts
│           ├── types.ts
│           └── supabase/
│
├── supabase/
│   ├── schema.sql
│   └── seed.sql
│
└── package-lock.json
```

---

## ⚙️ Installation and Local Setup

### Prerequisites

Install the following before running the project:

- Node.js 18 or later
- npm
- Python 3.10 or later
- Supabase account
- Google Gemini API key
- Git

### Step 1: Clone the Repository

```bash
git clone https://github.com/suganthenp-debug/prooftrail-ai.git

cd prooftrail-ai
```

### Step 2: Configure Supabase

1. Create a project in Supabase.
2. Open the Supabase SQL Editor.
3. Execute `supabase/schema.sql`.
4. Copy your Supabase Project URL and anon key.
5. Configure your authentication site URL and callback URL.

Local authentication URLs:

```text
http://localhost:3000
http://localhost:3000/auth/callback
```

### Step 3: Set Up the Backend

```bash
cd backend

python -m venv .venv
```

Activate the virtual environment.

**Windows:**

```bash
.venv\Scripts\activate
```

**macOS / Linux:**

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create `backend/.env` using `backend/.env.example` as a template.

Example configuration:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_configured_gemini_model

SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

ALLOWED_ORIGINS=http://localhost:3000
USD_TO_INR_RATE=85.5
```

Start the backend:

```bash
uvicorn main:app --reload --port 8000
```

Backend URL:

`http://localhost:8000`

### Step 4: Set Up the Frontend

Open another terminal:

```bash
cd frontend

npm install
```

Create `frontend/.env.local` using `frontend/.env.example` as a template.

Example configuration:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Start the frontend:

```bash
npm run dev
```

Open:

`http://localhost:3000`

---

## 🔐 Environment Variables

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Configured Gemini model |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend-only elevated Supabase key |
| `ALLOWED_ORIGINS` | Allowed frontend origins |
| `USD_TO_INR_RATE` | AI cost conversion setting |
| `NEXT_PUBLIC_SUPABASE_URL` | Frontend Supabase URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Frontend Supabase anon key |
| `NEXT_PUBLIC_API_URL` | Backend API URL |
| `NEXT_PUBLIC_APP_URL` | Frontend application URL |

**Security precautions:**

- Never commit real API keys or passwords.
- Never expose the Supabase service-role key in frontend code.
- Keep production secrets in Vercel and Render environment settings.
- Use appropriate database and storage access policies.
- Do not upload unnecessary sensitive personal information.

---

## 🚀 Deployment Architecture

ProofTrail AI is deployed using separate frontend and backend hosting services.

### Frontend Deployment — Vercel

- Framework: Next.js
- Root directory: `frontend`
- Configure frontend environment variables.
- Deploy the application through Vercel.

### Backend Deployment — Render

- Runtime: Python
- Root directory: `backend`
- Build command:

```bash
pip install -r requirements.txt
```

- Start command:

```bash
uvicorn main:app --host 0.0.0.0 --port $PORT
```

- Configure Gemini, Supabase, and CORS environment variables.

### Database and Storage — Supabase

- PostgreSQL database.
- User authentication.
- Private evidence storage.
- Row Level Security policies.

### Production Links

| Service | URL |
|---|---|
| Live Frontend | https://prooftrail-ai.vercel.app |
| GitHub Repository | https://github.com/suganthenp-debug/prooftrail-ai |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Database | Supabase |

---

## 🔮 Future Enhancements

Potential improvements planned for future versions:

- OCR for scanned invoices and screenshots.
- Automatic evidence classification.
- Advanced document metadata extraction.
- Smart evidence recommendations.
- Email and notification integrations.
- More regional language support.
- Advanced case analytics and reporting.
- Improved document provenance workflows.

---

## ⚠️ Responsible Use

ProofTrail AI provides AI-assisted organization and informational guidance. It does not replace a lawyer, official consumer authority, or legal advice.

AI-generated recommendations and complaint drafts should be reviewed before use. SHA-256 fingerprints help identify file changes but do not independently establish authenticity, authorship, or legal chain of custody.

Users should verify case details and consult appropriate official sources for case-specific requirements.

---

## 👨‍💻 Author

**SUGANTHEN**

Full-Stack Developer | AI Project Developer

- **GitHub:** https://github.com/suganthenp-debug
- **LinkedIn:** https://www.linkedin.com/in/suganthen-p-031728437

---

## 🏆 Project Information

**Project Name:** ProofTrail AI  
**Program:** Codomax  
**Module:** Module 03  
**Project Type:** Full-Stack AI-Powered Web Application  
**Frontend Hosting:** Vercel  
**Backend Hosting:** Render  
**Database:** Supabase  

Developed as a practical AI-powered solution combining modern web technologies, backend engineering, artificial intelligence, database management, and cloud deployment.

---

<p align="center">

### ProofTrail AI

**Every problem has proof. Every proof deserves a solution.**

[🌐 Explore the Live Application](https://prooftrail-ai.vercel.app)

</p>