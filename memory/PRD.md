# PlaceOS - AI-Powered Placement OS

## Original Problem Statement
Build a placement preparation platform from product.md with design ideas from replit.com, theme from LinkedIn, and LLM model choice for users.

## Architecture
- **Backend**: FastAPI + MongoDB (motor) + emergentintegrations for LLM
- **Frontend**: React + Tailwind CSS + Shadcn UI
- **Auth**: Email/Password JWT + Emergent Google OAuth
- **Storage**: Emergent Object Storage for resume files
- **AI**: OpenAI GPT-5.2, Claude Sonnet 4.5, Gemini 3 Flash via Emergent LLM Key

## User Personas
- Final/pre-final year students at Tier 2/3 colleges
- Placement coordinators

## What's Been Implemented (2026-04-15)

### Phase 1 - MVP
- Full auth system (JWT + Google OAuth)
- Resume upload (text + file with object storage) and AI analysis
- Application tracker CRUD with status management
- Dashboard with pie chart, stats cards, recent activity
- Company prep module with 8 seeded companies + user notes
- Profile page with academic details
- Landing page with bento grid features
- LLM model selector (GPT-5.2, Claude 4.5, Gemini 3 Flash)

### Phase 2 - Feature Additions
- **Skill Gap Analyzer**: AI-powered skill gap analysis targeting specific companies/roles. Shows match%, current skills, required skills, gaps, and actionable recommendations with priority levels. Analysis history sidebar.
- **Resume Version Comparison**: Side-by-side comparison of two analyzed resumes. Shows score delta, new strengths, resolved weaknesses, and new weaknesses.
- **Application Timeline View**: Visual timeline of all application status changes with color-coded status dots, dates, and notes. Toggle between Table/Timeline views.
- Application status_history tracking (auto-records status changes)

## Testing Results
- Backend: 100% pass (compare endpoint route conflict fixed)
- Frontend: 90%+ (all features accessible and functional)

## Prioritized Backlog
### P1 (Important)
- AI mentor chat for interview prep
- Mock interview practice with AI scoring

### P2 (Nice to have)
- Email notifications for status changes
- Export applications to CSV
- Resume PDF generation with AI suggestions applied
