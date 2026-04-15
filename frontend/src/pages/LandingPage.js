import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { FileText, Briefcase, Building2, Brain, ArrowRight, ChevronRight, BarChart3, Zap } from "lucide-react";

const features = [
  { icon: Brain, title: "AI Resume Analysis", desc: "Get instant, detailed feedback from GPT-5.2, Claude Sonnet 4.5, or Gemini 3 Flash. You choose the AI model.", span: "md:col-span-2" },
  { icon: Briefcase, title: "Application Tracker", desc: "Track every application from Applied to Offer. Never lose sight of your progress.", span: "md:col-span-1" },
  { icon: Building2, title: "Company Prep", desc: "Curated prep materials for Google, Amazon, TCS, Infosys, and more. Add your own notes.", span: "md:col-span-1" },
  { icon: BarChart3, title: "Smart Dashboard", desc: "See your entire placement journey at a glance: stats, scores, and recent activity.", span: "md:col-span-1" },
  { icon: Zap, title: "Multiple AI Models", desc: "Switch between OpenAI, Anthropic, and Google models to get diverse perspectives on your resume.", span: "md:col-span-1" },
  { icon: FileText, title: "Resume Upload", desc: "Paste text or upload PDF/DOCX files. We extract content and store everything securely.", span: "md:col-span-1" },
];

export default function LandingPage() {
  const { user } = useAuth();
  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-14">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Briefcase className="w-4 h-4 text-white" strokeWidth={1.5} />
            </div>
            <span className="font-bold text-slate-900 text-lg tracking-tight font-heading">PlaceOS</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login">
              <Button variant="ghost" className="text-slate-600 text-sm" data-testid="landing-login-btn">Log in</Button>
            </Link>
            <Link to="/register">
              <Button className="bg-blue-600 hover:bg-blue-700 text-white text-sm" data-testid="landing-register-btn">
                Get Started <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      <section className="py-20 lg:py-28">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 border border-blue-100 mb-8">
            <Brain className="w-4 h-4 text-blue-600" strokeWidth={1.5} />
            <span className="text-sm font-medium text-blue-700">AI-Powered Placement Prep</span>
          </div>
          <h1 className="text-5xl md:text-6xl font-bold tracking-tight text-slate-900 mb-6 font-heading">
            Your Placement Journey, <span className="text-blue-600">Supercharged</span>
          </h1>
          <p className="text-base md:text-lg text-slate-600 max-w-2xl mx-auto mb-10 leading-relaxed">
            Track applications, analyze resumes with AI, and prepare company-wise. All in one intelligent platform built for campus placements.
          </p>
          <div className="flex items-center gap-4 justify-center flex-wrap">
            <Link to="/register">
              <Button size="lg" className="bg-blue-600 hover:bg-blue-700 text-white h-12 px-8 text-base" data-testid="hero-get-started-btn">
                Start for Free <ChevronRight className="w-5 h-5 ml-1" />
              </Button>
            </Link>
            <Link to="/login">
              <Button size="lg" variant="outline" className="h-12 px-8 text-base border-slate-300 text-slate-700 hover:bg-slate-50">
                I have an account
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="pb-20 lg:pb-28">
        <div className="max-w-5xl mx-auto px-4">
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-800 text-center mb-12 font-heading">
            Everything you need to land your dream placement
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <div key={i} className={`${f.span} bg-white border border-slate-200 rounded-lg p-6 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200`}>
                <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center mb-4">
                  <f.icon className="w-5 h-5 text-blue-600" strokeWidth={1.5} />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 mb-2 font-heading">{f.title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-slate-500">
          PlaceOS - AI-Powered Placement Preparation Platform
        </div>
      </footer>
    </div>
  );
}
