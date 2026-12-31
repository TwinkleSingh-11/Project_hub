# 🚀 Project Hub

### Plan Smarter. Collaborate Better. Build Together.

<p align="center">

**An AI-powered project management platform that combines task tracking, team collaboration, and intelligent knowledge discovery in one unified workspace.**

</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-TypeScript-blue?logo=react" />
  <img src="https://img.shields.io/badge/Backend-FastAPI-green?logo=fastapi" />
  <img src="https://img.shields.io/badge/Database-PostgreSQL-blue?logo=postgresql" />
  <img src="https://img.shields.io/badge/AI-Gemini%20%2B%20Groq-purple" />
  <img src="https://img.shields.io/badge/Vector%20Search-pgvector-orange" />
  <img src="https://img.shields.io/badge/Styling-Tailwind%20CSS-06B6D4?logo=tailwindcss" />
</p>

---

## 📌 Overview

Managing projects involves more than creating tasks. It requires organizing work, resolving problems, tracking progress, and keeping important information accessible.

**Project Hub brings all these capabilities together with the power of AI.**

Users can create workspaces, manage projects through interactive Kanban boards, discuss doubts, and leverage AI to generate tasks and retrieve relevant project knowledge.

---

## ✨ Key Features

### 📁 Workspace & Project Management
- Create and manage multiple workspaces and projects.
- Organize project-related activities in one place.
- Track project completion and overall health.

### 📋 Interactive Kanban Board
- Five workflow stages: To Do, In Progress, Blocked, In Review, and Done.
- Drag-and-drop task management.
- Task filtering and progress tracking.
- Automatic project completion calculations.

### 💬 Doubt Hub
- Create discussion threads and add replies.
- Mark helpful responses as accepted answers.
- Search and filter discussions.
- Convert unresolved doubts directly into actionable tasks.
- Generate AI-powered discussion summaries.

### 🤖 AI Studio
- Generate structured tasks from unorganized project notes.
- Summarize lengthy discussions.
- Index project knowledge using vector embeddings.
- Ask natural-language questions about project information.
- Retrieve relevant knowledge using semantic similarity.

### 🔀 Dual AI Integration
- Google Gemini for embeddings and text generation.
- Groq for fast text generation.
- Flexible AI provider selection for supported operations.

---

## 🧠 AI & Semantic Knowledge Retrieval

Project Hub integrates AI with Retrieval-Augmented Generation (RAG) to make project information easier to access.

**Knowledge retrieval workflow:**

```mermaid
flowchart TD
    A[Project Knowledge] --> B[Gemini Embeddings]
    B --> C[PostgreSQL + pgvector]
    D[User Question] --> E[Generate Query Embedding]
    E --> F[Semantic Similarity Search]
    C --> F
    F --> G[Retrieve Relevant Context]
    G --> H[Gemini / Groq]
    H --> I[Context-Aware Answer]
```

**AI Models & Services**

| Technology | Purpose |
|---|---|
| Gemini Embedding `gemini-embedding-001` | Text embeddings |
| Google Gemini | AI summaries, task generation, and Q&A |
| Groq + Llama 3.3 70B | Fast AI text generation |
| pgvector | Vector storage and semantic search |
| PostgreSQL | Structured application data |

---

## ⚙️ System Architecture

```mermaid
flowchart TD
    A[React + TypeScript Frontend] --> B[FastAPI Backend]
    B --> C[JWT Authentication]
    B --> D[Project & Task Management]
    B --> E[Doubt Hub]
    B --> F[AI Services]
    C --> G[PostgreSQL - Neon]
    D --> G
    E --> G
    F --> H[Gemini / Groq]
    H --> I[AI Responses & Embeddings]
    I --> J[pgvector Knowledge Base]
    J --> F
```

---

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS, Lucide React |
| Backend | Python, FastAPI |
| Database | PostgreSQL, Neon, pgvector |
| ORM | SQLAlchemy |
| Authentication | JWT, bcrypt |
| AI | Google Gemini, Groq |
| Semantic Search | Sentence Embeddings, Vector Similarity |

---

## 📂 Project Structure

```text
Project-Hub/
│
├── app/
│   ├── main.py
│   ├── config.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── auth_utils.py
│   ├── deps.py
│   │
│   ├── routers/
│   │   ├── auth.py
│   │   ├── projects.py
│   │   ├── tasks.py
│   │   ├── doubts.py
│   │   └── ai.py
│   │
│   └── services/
│       ├── gemini_ai.py
│       └── groq_ai.py
│
├── frontend/
│   └── src/
│       ├── App.tsx
│       ├── api.ts
│       ├── types.ts
│       └── index.css
│
├── requirements.txt
├── .env.example
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- Python
- Node.js and npm
- Neon PostgreSQL database
- Gemini API key
- Groq API key

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd Project-Hub
```

### 2. Set Up the Backend

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Create a `.env` file in the project root:

```env
DATABASE_URL=your_neon_database_url
SECRET_KEY=your_secret_key
ACCESS_TOKEN_EXPIRE_MINUTES=1440

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_configured_gemini_model
GEMINI_EMBEDDING_MODEL=gemini-embedding-001

GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=llama-3.3-70b-versatile
```

### 3. Start the Backend

```bash
uvicorn app.main:app --reload
```

Backend: `http://127.0.0.1:8000`

API Documentation: `http://127.0.0.1:8000/docs`

### 4. Set Up the Frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://127.0.0.1:8000
```

### 5. Run the Frontend

```bash
npm run dev
```

Open `http://localhost:5173` to access Project Hub.

---

## 🔐 Security

- JWT-based user authentication.
- Password hashing using bcrypt.
- Protected backend endpoints.
- Environment-based secret and API key management.
- Sensitive credentials excluded from version control.

---

## 🔮 Future Enhancements

- 👥 Role-based access control.
- 📚 Automatic indexing of project documents and resolved doubts.
- 🧠 Improved knowledge retrieval and document chunking.
- 🧩 Modular frontend component architecture.
- 🧪 Automated backend and frontend testing.
- 🌐 Production deployment and improved scalability.

---

## 👩‍💻 Author

**Twinkle Singh**

Developed as a full-stack project exploring:

`Full-Stack Development` · `Generative AI` · `RAG` · `Vector Databases` · `Semantic Search` · `REST APIs`

---

## ⭐ Support

If you find this project interesting, consider giving it a ⭐ on GitHub!

<p align="center">

**🚀 Project Hub**

*Plan Smarter. Collaborate Better. Build Together.*

</p>
