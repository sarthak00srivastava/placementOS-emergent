# PlaceOS - AI-Powered Placement OS

## Architecture
- **Backend**: FastAPI + MongoDB + emergentintegrations for LLM
- **Frontend**: React + Tailwind + Shadcn UI
- **Auth**: JWT + Emergent Google OAuth | **Storage**: Emergent Object Storage
- **AI**: GPT-5.2, Claude Sonnet 4.5, Gemini 3 Flash via Emergent LLM Key

## Implemented Features

### Phase 1 - MVP
- Auth (JWT + Google OAuth), Resume upload (text + PDF/DOCX), AI analysis
- Application tracker, Dashboard, Company prep (8 seeded), Profile, Landing page

### Phase 2 - Enhancements
- Skill Gap Analyzer, Resume Comparison, Application Timeline View

### Phase 3 - CROE (Resume Optimization Engine)
- Section parsing, locked layout editor, line budget, AI compression, side-by-side diff

### Phase 4 - JD Matching + Recruiter Simulation (Latest)
- **JD Match & ATS Optimizer**: Paste JD → ATS score, matched/missing keywords, optimized bullet rewrites with added keywords, strong_match/moderate_match/weak_match recommendation
- **Multi-Version Resume Tracking**: Save named versions from optimizer, version history panel with version numbers
- **Recruiter Feedback Simulation**: AI simulates senior recruiter screening — shortlist/maybe/reject decision, confidence score, screening time, strengths with impact levels, concerns with severity, interview questions, section-specific feedback with suggestions, hiring manager recommendation, applicant pool comparison

## Testing: Backend 97.4% | Frontend 95%

## Backlog
- AI mentor chat for interview prep
- Mock interview simulation with scoring
- Role-specific optimization profiles
