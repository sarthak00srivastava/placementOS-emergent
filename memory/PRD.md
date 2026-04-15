# PlaceOS - AI-Powered Placement OS

## Architecture
- **Backend**: FastAPI + MongoDB + emergentintegrations for LLM
- **Frontend**: React + Tailwind + Shadcn UI
- **Auth**: JWT + Google OAuth | **Storage**: Emergent Object Storage
- **AI**: GPT-5.2, Claude Sonnet 4.5, Gemini 3 Flash

## All Implemented Features

### Core
- Auth (JWT + Google OAuth), Dashboard, Application Tracker, Company Prep (8 seeded)
- Profile, Landing page, LLM model selector (3 models)

### Resume System (10-Point Refactor Complete)
1. Optimized resume creates NEW object (parent_resume_id, role_tag, version_number)
2. Side-by-side editor: LEFT=read-only original, RIGHT=fully editable per-section
3. Save user_edited + system_generated version types independently
4. HTML/PDF export with fixed-format layout
5. Role-based storage: every resume has role_tag, grouped by role
6. Default version per role (star toggle, auto-unsets others)
7. JD text linked to optimization (stored with version)
8. Dashboard groups resumes by role with filters
9. Cached optimization results, diff-based updates
10. Full UX flow: Upload→Role/JD→Optimize→Edit→Save→Default→Export

### AI Features
- Resume Analysis, Skill Gap Analyzer, Resume Comparison
- CROE Optimizer (parse sections, line budget, priorities, locks)
- JD Match & ATS Optimizer, Recruiter Feedback Simulator
- Multi-version tracking, Application Timeline View

## Testing: Backend 100% (43/43) | Frontend 95%

## Backlog
- AI mentor chat, Mock interview simulation, Rich text resume editor
