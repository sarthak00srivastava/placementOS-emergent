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

## Core Requirements
- Auth (email+password JWT, Google social login)
- Resume Analyzer with multi-model AI (3 LLM choices)
- Application Tracker (Applied, OA, Interview, Offer, Rejected)
- Dashboard with stats and charts
- Company Prep Module (admin-seeded + user notes)
- Resume file upload (PDF/DOCX/TXT) + text paste
- User profile management

## What's Been Implemented (2026-04-15)
- Full auth system (JWT + Google OAuth)
- Resume upload (text + file with object storage) and AI analysis
- Application tracker CRUD with status management
- Dashboard with pie chart, stats cards, recent activity
- Company prep module with 8 seeded companies + user notes
- Profile page with academic details
- Landing page with bento grid features
- All protected routes with auth guards
- LLM model selector (GPT-5.2, Claude 4.5, Gemini 3 Flash)

## Testing Results
- Backend: 100% (19/19 tests passed)
- Frontend: 95% (minor logout redirect fixed)

## Prioritized Backlog
### P0 (Critical)
- All core features implemented ✅

### P1 (Important)
- Skill gap analyzer
- AI mentor chat
- Mock interview prep

### P2 (Nice to have)
- Resume version comparison
- Application timeline view
- Email notifications for status changes
- Export applications to CSV
