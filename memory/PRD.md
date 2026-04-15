# PlaceOS - AI-Powered Placement OS

## Original Problem Statement
Build a placement preparation platform from product.md with design ideas from replit.com, theme from LinkedIn, LLM model choice, plus CROE (Constraint-Based Resume Optimization Engine) from added.md PRD.

## Architecture
- **Backend**: FastAPI + MongoDB (motor) + emergentintegrations for LLM
- **Frontend**: React + Tailwind CSS + Shadcn UI
- **Auth**: Email/Password JWT + Emergent Google OAuth
- **Storage**: Emergent Object Storage for resume files
- **AI**: OpenAI GPT-5.2, Claude Sonnet 4.5, Gemini 3 Flash via Emergent LLM Key

## What's Been Implemented

### Phase 1 - MVP (2026-04-15)
- Full auth system (JWT + Google OAuth), Resume upload (text + file), AI analysis
- Application tracker CRUD, Dashboard with pie chart + stats, Company prep (8 seeded)
- Profile page, Landing page, LLM model selector

### Phase 2 - Feature Additions
- Skill Gap Analyzer, Resume Version Comparison, Application Timeline View

### Phase 3 - CROE (Constraint-Based Resume Optimization Engine)
- **Parse Sections**: AI breaks resume into structured sections (Experience, Projects, Skills, Education, etc.) with line counts and priority scores
- **Locked Layout Editor**: Section view with priority sliders (0.0-1.0), section lock toggles, line counters per section
- **Line Counting System**: Total line budget with overflow detection and visual progress bar
- **Basic Redistribution**: Priority-based line reallocation across unlocked sections
- **AI Compression**: "Fit to One Page" one-click optimization — AI rewrites, compresses, and redistributes within constraints
- **Side-by-Side Diff**: Original vs Optimized view with change highlights, compression summary, and bullet impact scores
- **Section Locking**: Lock sections to prevent AI modification during optimization

## Testing Results
- Backend: 96.8% (30/31 passed)
- Frontend: 95% (all features working)

## Prioritized Backlog
### P1
- AI mentor chat, Mock interview simulation
### P2
- JD matching integration, Multi-version resume tracking
- Recruiter feedback simulation, Role-specific optimization
- Email notifications, Export to CSV
