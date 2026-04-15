import { useState, useEffect, useCallback } from "react";
import API from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserCheck, Loader2, ThumbsUp, ThumbsDown, HelpCircle, Clock, MessageSquare, AlertTriangle, CheckCircle, Star } from "lucide-react";

const MODELS = [
  { id: "gpt-5.2", label: "GPT-5.2", provider: "OpenAI" },
  { id: "claude-sonnet-4.5", label: "Claude Sonnet 4.5", provider: "Anthropic" },
  { id: "gemini-3-flash", label: "Gemini 3 Flash", provider: "Google" },
];

const DECISION_STYLE = {
  shortlist: { bg: "bg-emerald-50 border-emerald-200 text-emerald-800", icon: ThumbsUp, label: "Shortlisted" },
  maybe: { bg: "bg-amber-50 border-amber-200 text-amber-800", icon: HelpCircle, label: "Maybe" },
  reject: { bg: "bg-red-50 border-red-200 text-red-800", icon: ThumbsDown, label: "Rejected" },
};

const IMPACT_STYLE = { high: "bg-emerald-50 text-emerald-700 border-emerald-200", medium: "bg-blue-50 text-blue-700 border-blue-200", low: "bg-slate-50 text-slate-600 border-slate-200" };
const SEVERITY_STYLE = { critical: "bg-red-50 text-red-700 border-red-200", moderate: "bg-amber-50 text-amber-700 border-amber-200", minor: "bg-slate-50 text-slate-600 border-slate-200" };

export default function RecruiterSimPage() {
  const [resumes, setResumes] = useState([]);
  const [selectedResume, setSelectedResume] = useState("");
  const [targetCompany, setTargetCompany] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [selectedModel, setSelectedModel] = useState("gpt-5.2");
  const [reviewing, setReviewing] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [rRes, hRes] = await Promise.all([API.get("/resume"), API.get("/recruiter-reviews")]);
      setResumes(rRes.data);
      setHistory(hRes.data);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleReview = async () => {
    if (!selectedResume) return toast.error("Select a resume");
    setReviewing(true);
    try {
      const { data } = await API.post(`/resume/${selectedResume}/recruiter-review`, {
        target_company: targetCompany, target_role: targetRole, model: selectedModel,
      });
      setResult(data);
      toast.success("Recruiter review complete!");
      loadData();
    } catch (err) { toast.error(err.response?.data?.detail || "Review failed"); } finally { setReviewing(false); }
  };

  const r = result?.review;
  const dec = r ? DECISION_STYLE[r.decision] || DECISION_STYLE.maybe : null;
  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6 animate-fade-in" data-testid="recruiter-sim-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 font-heading">Recruiter Feedback Simulator</h1>
        <p className="text-slate-500 mt-1 text-sm">See how a senior recruiter would evaluate your resume — with honest, detailed feedback</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm text-slate-700">Select Resume</Label>
                <Select value={selectedResume} onValueChange={setSelectedResume}>
                  <SelectTrigger className="mt-1.5" data-testid="recruiter-resume-select"><SelectValue placeholder="Choose..." /></SelectTrigger>
                  <SelectContent>{resumes.map((r) => <SelectItem key={r.id} value={r.id}>{r.title || "Untitled"} {r.score != null ? `(${r.score}/100)` : ""}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm text-slate-700">AI Model</Label>
                <Select value={selectedModel} onValueChange={setSelectedModel}>
                  <SelectTrigger className="mt-1.5" data-testid="recruiter-model-select"><SelectValue /></SelectTrigger>
                  <SelectContent>{MODELS.map((m) => <SelectItem key={m.id} value={m.id}>{m.label} ({m.provider})</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm text-slate-700">Target Company (optional)</Label>
                <Input value={targetCompany} onChange={(e) => setTargetCompany(e.target.value)} placeholder="e.g. Google" className="mt-1.5" data-testid="recruiter-company-input" />
              </div>
              <div>
                <Label className="text-sm text-slate-700">Target Role (optional)</Label>
                <Input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="e.g. SDE" className="mt-1.5" data-testid="recruiter-role-input" />
              </div>
            </div>
            <Button onClick={handleReview} disabled={reviewing} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="run-recruiter-review-btn">
              {reviewing ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Reviewing...</> : <><UserCheck className="w-4 h-4 mr-1.5" />Simulate Recruiter Review</>}
            </Button>
          </div>

          {r && (
            <div className="space-y-4 animate-slide-up">
              {/* Decision Card */}
              <div className={`border rounded-lg p-5 ${dec.bg}`} data-testid="recruiter-decision-card">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <dec.icon className="w-8 h-8" />
                    <div>
                      <div className="text-xl font-bold font-heading">{dec.label}</div>
                      <div className="text-sm opacity-80">Confidence: {r.confidence}%</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs opacity-70">Screening time</div>
                    <div className="text-lg font-bold">{r.screening_time_seconds}s</div>
                  </div>
                </div>
                <p className="mt-3 text-sm">{r.first_impression}</p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">{r.compared_to_pool}</Badge>
                  <Badge variant="outline" className={`text-xs ${r.would_recommend_to_hiring_manager ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                    {r.would_recommend_to_hiring_manager ? "Would recommend to HM" : "Would not recommend"}
                  </Badge>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <p className="text-sm text-slate-600 leading-relaxed">{r.summary}</p>
              </div>

              <Tabs defaultValue="strengths" className="bg-white border border-slate-200 rounded-lg p-5">
                <TabsList className="mb-4">
                  <TabsTrigger value="strengths">Strengths</TabsTrigger>
                  <TabsTrigger value="concerns">Concerns</TabsTrigger>
                  <TabsTrigger value="feedback">Section Feedback</TabsTrigger>
                  <TabsTrigger value="questions">Interview Qs</TabsTrigger>
                </TabsList>
                <TabsContent value="strengths" className="space-y-2">
                  {(r.strengths || []).map((s, i) => (
                    <div key={i} className="flex items-start gap-2 p-2.5 border border-slate-100 rounded-lg">
                      <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                      <div className="flex-1"><span className="text-sm text-slate-800">{s.point}</span></div>
                      <Badge variant="outline" className={`text-xs ${IMPACT_STYLE[s.impact] || IMPACT_STYLE.medium}`}>{s.impact}</Badge>
                    </div>
                  ))}
                </TabsContent>
                <TabsContent value="concerns" className="space-y-2">
                  {(r.concerns || []).map((c, i) => (
                    <div key={i} className="flex items-start gap-2 p-2.5 border border-slate-100 rounded-lg">
                      <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                      <div className="flex-1"><span className="text-sm text-slate-800">{c.point}</span></div>
                      <Badge variant="outline" className={`text-xs ${SEVERITY_STYLE[c.severity] || SEVERITY_STYLE.moderate}`}>{c.severity}</Badge>
                    </div>
                  ))}
                </TabsContent>
                <TabsContent value="feedback" className="space-y-3">
                  {(r.specific_feedback || []).map((f, i) => (
                    <div key={i} className="border border-slate-200 rounded-lg p-3">
                      <div className="text-sm font-medium text-slate-900 mb-1">{f.section}</div>
                      <p className="text-sm text-slate-600 mb-2">{f.feedback}</p>
                      <div className="flex items-start gap-1.5 bg-blue-50 rounded-md p-2">
                        <Star className="w-3.5 h-3.5 text-blue-500 mt-0.5 flex-shrink-0" />
                        <span className="text-xs text-blue-700">{f.suggestion}</span>
                      </div>
                    </div>
                  ))}
                </TabsContent>
                <TabsContent value="questions" className="space-y-2">
                  {(r.questions_for_candidate || []).map((q, i) => (
                    <div key={i} className="flex items-start gap-2 p-2.5 bg-slate-50 rounded-lg">
                      <MessageSquare className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-slate-700">{q}</span>
                    </div>
                  ))}
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200 rounded-lg p-5 sticky top-20">
            <h3 className="text-sm font-semibold text-slate-900 font-heading flex items-center gap-1.5 mb-3"><Clock className="w-4 h-4 text-slate-500" />Review History</h3>
            {history.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">No reviews yet</p>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                {history.map((h) => {
                  const hd = DECISION_STYLE[h.review?.decision] || DECISION_STYLE.maybe;
                  return (
                    <button key={h.id} onClick={() => setResult(h)} className={`w-full text-left p-3 border rounded-lg transition-all duration-200 hover:border-slate-300 ${result?.id === h.id ? "border-blue-300 bg-blue-50/50" : "border-slate-200"}`} data-testid={`review-history-${h.id}`}>
                      <div className="flex items-center justify-between">
                        <Badge variant="outline" className={`text-xs ${hd.bg}`}>{hd.label}</Badge>
                        <span className="text-xs text-slate-400">{h.model_used}</span>
                      </div>
                      <div className="text-xs text-slate-600 mt-1">{h.target_company || "General"} {h.target_role ? `- ${h.target_role}` : ""}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
