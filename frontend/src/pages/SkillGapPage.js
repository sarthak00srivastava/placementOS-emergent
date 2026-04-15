import { useState, useEffect, useCallback } from "react";
import API from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Target, Loader2, CheckCircle, AlertTriangle, ArrowRight, Zap, BookOpen, Clock } from "lucide-react";

const MODELS = [
  { id: "gpt-5.2", label: "GPT-5.2", provider: "OpenAI" },
  { id: "claude-sonnet-4.5", label: "Claude Sonnet 4.5", provider: "Anthropic" },
  { id: "gemini-3-flash", label: "Gemini 3 Flash", provider: "Google" },
];

const PRIORITY_STYLE = {
  high: "bg-red-50 text-red-700 border-red-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  low: "bg-blue-50 text-blue-700 border-blue-200",
};

export default function SkillGapPage() {
  const [resumes, setResumes] = useState([]);
  const [selectedResume, setSelectedResume] = useState("");
  const [targetCompany, setTargetCompany] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [selectedModel, setSelectedModel] = useState("gpt-5.2");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [resumeRes, histRes] = await Promise.all([API.get("/resume"), API.get("/skills")]);
      setResumes(resumeRes.data);
      setHistory(histRes.data);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleAnalyze = async () => {
    if (!selectedResume) return toast.error("Select a resume first");
    setAnalyzing(true);
    try {
      const { data } = await API.post("/skills/analyze", {
        resume_id: selectedResume, target_company: targetCompany, target_role: targetRole, model: selectedModel,
      });
      setResult(data);
      toast.success("Skill gap analysis complete!");
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Analysis failed");
    } finally { setAnalyzing(false); }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;

  const a = result?.analysis;

  return (
    <div className="space-y-6 animate-fade-in" data-testid="skill-gap-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 font-heading">Skill Gap Analyzer</h1>
        <p className="text-slate-500 mt-1 text-sm">Identify missing skills for your target role and get actionable recommendations</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 font-heading">Configure Analysis</h3>
            <div>
              <Label className="text-sm text-slate-700">Select Resume</Label>
              <Select value={selectedResume} onValueChange={setSelectedResume}>
                <SelectTrigger className="mt-1.5" data-testid="skill-resume-select"><SelectValue placeholder="Choose a resume..." /></SelectTrigger>
                <SelectContent>
                  {resumes.map((r) => (<SelectItem key={r.id} value={r.id}>{r.title || "Untitled"} {r.score != null ? `(${r.score}/100)` : ""}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm text-slate-700">Target Company</Label>
                <Input value={targetCompany} onChange={(e) => setTargetCompany(e.target.value)} placeholder="e.g. Google" className="mt-1.5" data-testid="skill-company-input" />
              </div>
              <div>
                <Label className="text-sm text-slate-700">Target Role</Label>
                <Input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="e.g. SDE" className="mt-1.5" data-testid="skill-role-input" />
              </div>
            </div>
            <div>
              <Label className="text-sm text-slate-700 mb-2 block">AI Model</Label>
              <RadioGroup value={selectedModel} onValueChange={setSelectedModel} className="grid grid-cols-3 gap-3" data-testid="skill-model-selector">
                {MODELS.map((m) => (
                  <label key={m.id} className={`flex items-center gap-2 p-2.5 border rounded-lg cursor-pointer text-sm transition-all duration-200 ${selectedModel === m.id ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500" : "border-slate-200 hover:border-slate-300"}`}>
                    <RadioGroupItem value={m.id} />
                    <div>
                      <div className="font-medium text-slate-900 text-xs">{m.label}</div>
                      <div className="text-xs text-slate-500">{m.provider}</div>
                    </div>
                  </label>
                ))}
              </RadioGroup>
            </div>
            <Button onClick={handleAnalyze} disabled={analyzing || !selectedResume} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="analyze-skills-btn">
              {analyzing ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Analyzing Skills...</> : <><Target className="w-4 h-4 mr-1.5" />Analyze Skill Gaps</>}
            </Button>
          </div>

          {a && (
            <div className="space-y-4 animate-slide-up">
              <div className="bg-white border border-slate-200 rounded-lg p-5" data-testid="skill-match-card">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-900 font-heading">Match Score</h3>
                  <span className="text-2xl font-bold text-blue-600 font-heading">{a.match_percentage || 0}%</span>
                </div>
                <Progress value={a.match_percentage || 0} className="h-2.5 mb-3" />
                {a.summary && <p className="text-sm text-slate-600 bg-slate-50 rounded-md p-3">{a.summary}</p>}
                {result.target_company && <p className="text-xs text-slate-400 mt-2">Target: {result.target_role} at {result.target_company}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-lg p-5" data-testid="current-skills">
                  <h3 className="text-sm font-semibold text-emerald-700 flex items-center gap-1.5 mb-3"><CheckCircle className="w-4 h-4" />Skills You Have ({(a.current_skills || []).length})</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(a.current_skills || []).map((s, i) => <Badge key={i} variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">{s}</Badge>)}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-5" data-testid="required-skills">
                  <h3 className="text-sm font-semibold text-blue-700 flex items-center gap-1.5 mb-3"><Zap className="w-4 h-4" />Required Skills ({(a.required_skills || []).length})</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(a.required_skills || []).map((s, i) => {
                      const isGap = (a.skill_gaps || []).includes(s);
                      return <Badge key={i} variant="outline" className={`text-xs ${isGap ? "bg-red-50 text-red-700 border-red-200" : "bg-blue-50 text-blue-700 border-blue-200"}`}>{s}{isGap && " *"}</Badge>;
                    })}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5" data-testid="skill-gaps">
                <h3 className="text-sm font-semibold text-red-700 flex items-center gap-1.5 mb-3"><AlertTriangle className="w-4 h-4" />Skill Gaps ({(a.skill_gaps || []).length})</h3>
                {(a.skill_gaps || []).length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">{(a.skill_gaps || []).map((s, i) => <Badge key={i} variant="outline" className="text-xs bg-red-50 text-red-700 border-red-200">{s}</Badge>)}</div>
                ) : (<p className="text-sm text-slate-500">No significant skill gaps found!</p>)}
              </div>

              {(a.recommendations || []).length > 0 && (
                <div className="bg-white border border-slate-200 rounded-lg p-5" data-testid="skill-recommendations">
                  <h3 className="text-sm font-semibold text-slate-900 font-heading flex items-center gap-1.5 mb-3"><BookOpen className="w-4 h-4 text-blue-600" />Recommendations</h3>
                  <div className="space-y-3">
                    {a.recommendations.map((rec, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 border border-slate-100 rounded-lg">
                        <ArrowRight className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-medium text-slate-900">{rec.skill}</span>
                            <Badge variant="outline" className={`text-xs ${PRIORITY_STYLE[rec.priority] || PRIORITY_STYLE.medium}`}>{rec.priority}</Badge>
                          </div>
                          <p className="text-sm text-slate-600">{rec.action || rec.resources || ""}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200 rounded-lg p-5 sticky top-20">
            <h3 className="text-sm font-semibold text-slate-900 font-heading flex items-center gap-1.5 mb-3"><Clock className="w-4 h-4 text-slate-500" />Analysis History</h3>
            {history.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">No analyses yet</p>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                {history.map((h) => (
                  <button key={h.id} onClick={() => setResult(h)} className={`w-full text-left p-3 border rounded-lg transition-all duration-200 hover:border-slate-300 ${result?.id === h.id ? "border-blue-300 bg-blue-50/50" : "border-slate-200"}`} data-testid={`history-item-${h.id}`}>
                    <div className="text-sm font-medium text-slate-900 truncate">{h.target_company || "General"} {h.target_role ? `- ${h.target_role}` : ""}</div>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="text-xs">{h.analysis?.match_percentage || 0}% match</Badge>
                      <span className="text-xs text-slate-400">{h.model_used}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
