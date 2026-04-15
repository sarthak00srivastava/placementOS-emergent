import { useState, useEffect, useCallback } from "react";
import API from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, Loader2, CheckCircle, XCircle, ArrowRight, Zap, Clock, Target, FileText } from "lucide-react";

const MODELS = [
  { id: "gpt-5.2", label: "GPT-5.2", provider: "OpenAI" },
  { id: "claude-sonnet-4.5", label: "Claude Sonnet 4.5", provider: "Anthropic" },
  { id: "gemini-3-flash", label: "Gemini 3 Flash", provider: "Google" },
];

const REC_STYLE = {
  strong_match: "bg-emerald-50 text-emerald-700 border-emerald-200",
  moderate_match: "bg-amber-50 text-amber-700 border-amber-200",
  weak_match: "bg-red-50 text-red-700 border-red-200",
};

export default function JDMatchPage() {
  const [resumes, setResumes] = useState([]);
  const [selectedResume, setSelectedResume] = useState("");
  const [jdText, setJdText] = useState("");
  const [selectedModel, setSelectedModel] = useState("gpt-5.2");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [rRes, hRes] = await Promise.all([API.get("/resume"), API.get("/jd/history")]);
      setResumes(rRes.data);
      setHistory(hRes.data);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleMatch = async () => {
    if (!selectedResume) return toast.error("Select a resume");
    if (!jdText.trim()) return toast.error("Paste a job description");
    setAnalyzing(true);
    try {
      const { data } = await API.post("/jd/match", { resume_id: selectedResume, job_description: jdText, model: selectedModel });
      setResult(data);
      toast.success("JD matching complete!");
      loadData();
    } catch (err) { toast.error(err.response?.data?.detail || "Matching failed"); } finally { setAnalyzing(false); }
  };

  const a = result?.analysis;
  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6 animate-fade-in" data-testid="jd-match-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 font-heading">JD Match & ATS Optimizer</h1>
        <p className="text-slate-500 mt-1 text-sm">Paste a job description to check ATS score and get optimized bullet points</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm text-slate-700">Select Resume</Label>
                <Select value={selectedResume} onValueChange={setSelectedResume}>
                  <SelectTrigger className="mt-1.5" data-testid="jd-resume-select"><SelectValue placeholder="Choose..." /></SelectTrigger>
                  <SelectContent>{resumes.map((r) => <SelectItem key={r.id} value={r.id}>{r.title || "Untitled"}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm text-slate-700">AI Model</Label>
                <Select value={selectedModel} onValueChange={setSelectedModel}>
                  <SelectTrigger className="mt-1.5" data-testid="jd-model-select"><SelectValue /></SelectTrigger>
                  <SelectContent>{MODELS.map((m) => <SelectItem key={m.id} value={m.id}>{m.label} ({m.provider})</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-sm text-slate-700">Job Description</Label>
              <Textarea value={jdText} onChange={(e) => setJdText(e.target.value)} placeholder="Paste the full job description here..." rows={8} className="mt-1.5 resize-none text-sm" data-testid="jd-text-input" />
            </div>
            <Button onClick={handleMatch} disabled={analyzing} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="match-jd-btn">
              {analyzing ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Analyzing Match...</> : <><Search className="w-4 h-4 mr-1.5" />Match & Optimize</>}
            </Button>
          </div>

          {a && (
            <div className="space-y-4 animate-slide-up">
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-lg p-5 text-center" data-testid="ats-score-card">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">ATS Score</div>
                  <div className="text-4xl font-bold text-blue-600 font-heading">{a.ats_score || 0}</div>
                  <Progress value={a.ats_score || 0} className="mt-2 h-2" />
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-5 text-center">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Keywords Matched</div>
                  <div className="text-4xl font-bold text-emerald-600 font-heading">{(a.keyword_matches || []).length}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-5 text-center">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Missing Keywords</div>
                  <div className="text-4xl font-bold text-red-600 font-heading">{(a.missing_keywords || []).length}</div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5" data-testid="match-summary">
                <div className="flex items-center gap-2 mb-3">
                  <h3 className="text-sm font-semibold text-slate-900 font-heading">Match Assessment</h3>
                  <Badge variant="outline" className={`text-xs ${REC_STYLE[a.recommendation] || REC_STYLE.moderate_match}`}>{(a.recommendation || "").replace("_", " ")}</Badge>
                </div>
                <p className="text-sm text-slate-600">{a.summary}</p>
              </div>

              <Tabs defaultValue="keywords" className="bg-white border border-slate-200 rounded-lg p-5">
                <TabsList className="mb-4">
                  <TabsTrigger value="keywords">Keywords</TabsTrigger>
                  <TabsTrigger value="optimized">Optimized Bullets</TabsTrigger>
                  <TabsTrigger value="weak">Weak Areas</TabsTrigger>
                </TabsList>
                <TabsContent value="keywords" className="space-y-3">
                  <div>
                    <Label className="text-xs font-semibold text-emerald-700 flex items-center gap-1 mb-2"><CheckCircle className="w-3.5 h-3.5" />Matched Keywords ({(a.keyword_matches || []).length})</Label>
                    <div className="flex flex-wrap gap-1.5">{(a.keyword_matches || []).map((k, i) => <Badge key={i} variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">{k}</Badge>)}</div>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-red-700 flex items-center gap-1 mb-2"><XCircle className="w-3.5 h-3.5" />Missing Keywords ({(a.missing_keywords || []).length})</Label>
                    <div className="flex flex-wrap gap-1.5">{(a.missing_keywords || []).map((k, i) => <Badge key={i} variant="outline" className="text-xs bg-red-50 text-red-700 border-red-200">{k}</Badge>)}</div>
                  </div>
                </TabsContent>
                <TabsContent value="optimized" className="space-y-3">
                  {(a.optimized_bullets || []).length > 0 ? a.optimized_bullets.map((b, i) => (
                    <div key={i} className="border border-slate-200 rounded-lg p-3 space-y-2">
                      <div><span className="text-xs font-semibold text-red-500">Original:</span><p className="text-sm text-slate-500 line-through">{b.original}</p></div>
                      <div className="flex items-start gap-2"><ArrowRight className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" /><div><span className="text-xs font-semibold text-emerald-600">Optimized:</span><p className="text-sm text-slate-800">{b.optimized}</p></div></div>
                      {b.keywords_added?.length > 0 && <div className="flex flex-wrap gap-1">{b.keywords_added.map((k, j) => <Badge key={j} variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">+{k}</Badge>)}</div>}
                    </div>
                  )) : <p className="text-sm text-slate-400">No bullet optimizations suggested</p>}
                </TabsContent>
                <TabsContent value="weak" className="space-y-2">
                  {(a.weak_areas || []).map((w, i) => (
                    <div key={i} className="flex items-start gap-2 p-2 bg-amber-50/50 rounded-md">
                      <Target className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-slate-700">{w}</span>
                    </div>
                  ))}
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200 rounded-lg p-5 sticky top-20">
            <h3 className="text-sm font-semibold text-slate-900 font-heading flex items-center gap-1.5 mb-3"><Clock className="w-4 h-4 text-slate-500" />Match History</h3>
            {history.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">No matches yet</p>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                {history.map((h) => (
                  <button key={h.id} onClick={() => setResult(h)} className={`w-full text-left p-3 border rounded-lg transition-all duration-200 hover:border-slate-300 ${result?.id === h.id ? "border-blue-300 bg-blue-50/50" : "border-slate-200"}`} data-testid={`jd-history-${h.id}`}>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className={`text-xs ${REC_STYLE[h.analysis?.recommendation] || ""}`}>{h.analysis?.ats_score || 0}%</Badge>
                      <span className="text-xs text-slate-400">{h.model_used}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{h.job_description?.substring(0, 80)}...</p>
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
