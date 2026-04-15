import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import API from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Loader2, Zap, Lock, Unlock, FileText, SplitSquareHorizontal, Minus, Plus, AlertTriangle, Save, History } from "lucide-react";

const MODELS = [
  { id: "gpt-5.2", label: "GPT-5.2", provider: "OpenAI" },
  { id: "claude-sonnet-4.5", label: "Claude Sonnet 4.5", provider: "Anthropic" },
  { id: "gemini-3-flash", label: "Gemini 3 Flash", provider: "Google" },
];

const SECTION_COLORS = {
  Experience: "border-l-blue-500", Projects: "border-l-violet-500", Skills: "border-l-emerald-500",
  Education: "border-l-amber-500", Contact: "border-l-slate-400", Header: "border-l-slate-400",
  Summary: "border-l-cyan-500", Objective: "border-l-cyan-500", Certifications: "border-l-orange-500",
  Achievements: "border-l-pink-500", default: "border-l-slate-300",
};

function getColor(section) {
  for (const [key, val] of Object.entries(SECTION_COLORS)) {
    if (section.toLowerCase().includes(key.toLowerCase())) return val;
  }
  return SECTION_COLORS.default;
}

function DiffView({ original, optimized }) {
  if (!optimized?.sections?.length) return <p className="text-sm text-slate-400 text-center py-8">Run optimization to see the diff</p>;
  return (
    <div className="space-y-4" data-testid="diff-view">
      {optimized.sections.map((opt, i) => {
        const orig = original.find((o) => o.section === opt.section);
        const linesChanged = (orig?.allocated_lines || 0) - (opt.optimized_lines || 0);
        return (
          <div key={i} className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2 border-b border-slate-200">
              <span className="text-sm font-medium text-slate-900">{opt.section}</span>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">{orig?.allocated_lines || 0} → {opt.optimized_lines} lines</Badge>
                {linesChanged > 0 && <Badge className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">-{linesChanged}</Badge>}
                {linesChanged < 0 && <Badge className="text-xs bg-red-50 text-red-700 border-red-200">+{Math.abs(linesChanged)}</Badge>}
              </div>
            </div>
            <div className="grid grid-cols-2 divide-x divide-slate-200">
              <div className="p-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Original</div>
                <pre className="text-xs text-slate-600 whitespace-pre-wrap font-sans leading-relaxed">{orig?.content || "—"}</pre>
              </div>
              <div className="p-3 bg-blue-50/30">
                <div className="text-xs font-semibold uppercase tracking-wider text-blue-500 mb-2">Optimized</div>
                <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">{opt.content || "—"}</pre>
              </div>
            </div>
            {opt.changes?.length > 0 && (
              <div className="px-4 py-2 bg-slate-50 border-t border-slate-200">
                <div className="text-xs text-slate-500">{opt.changes.map((c, j) => <span key={j} className="inline-block mr-2">• {c}</span>)}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function ResumeOptimizerPage() {
  const { resumeId } = useParams();
  const navigate = useNavigate();
  const [resume, setResume] = useState(null);
  const [sections, setSections] = useState([]);
  const [totalLines, setTotalLines] = useState(45);
  const [targetRole, setTargetRole] = useState("");
  const [selectedModel, setSelectedModel] = useState("gpt-5.2");
  const [parsing, setParsing] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [optimized, setOptimized] = useState(null);
  const [loading, setLoading] = useState(true);
  const [versions, setVersions] = useState([]);
  const [savingVersion, setSavingVersion] = useState(false);

  useEffect(() => {
    let mounted = true;
    API.get(`/resume/${resumeId}`)
      .then(({ data }) => { if (mounted) { setResume(data); setLoading(false); } })
      .catch(() => { if (mounted) { setLoading(false); toast.error("Resume not found"); navigate("/resume"); } });
    API.get(`/resume/${resumeId}/versions`)
      .then(({ data }) => { if (mounted) setVersions(data); })
      .catch(() => {});
    return () => { mounted = false; };
  }, [resumeId, navigate]);

  const handleParse = async () => {
    setParsing(true);
    try {
      const { data } = await API.post(`/resume/${resumeId}/parse-sections`, { model: selectedModel });
      setSections(data.sections.map((s) => ({ ...s, locked: s.locked || false })));
      setTotalLines(data.total_lines || 45);
      toast.success("Resume parsed into sections!");
    } catch (err) { toast.error(err.response?.data?.detail || "Parsing failed"); } finally { setParsing(false); }
  };

  const handleOptimize = async () => {
    if (sections.length === 0) return toast.error("Parse the resume first");
    setOptimizing(true);
    try {
      const { data } = await API.post(`/resume/${resumeId}/optimize`, {
        sections, total_lines: totalLines, target_role: targetRole, model: selectedModel,
      });
      setOptimized(data.optimized);
      toast.success("Optimization complete!");
    } catch (err) { toast.error(err.response?.data?.detail || "Optimization failed"); } finally { setOptimizing(false); }
  };

  const toggleLock = (idx) => setSections((prev) => prev.map((s, i) => i === idx ? { ...s, locked: !s.locked } : s));
  const updatePriority = (idx, val) => setSections((prev) => prev.map((s, i) => i === idx ? { ...s, priority: val[0] } : s));

  const handleSaveVersion = async () => {
    if (!optimized?.sections?.length) return toast.error("Optimize first to save a version");
    setSavingVersion(true);
    try {
      const content = optimized.sections.map((s) => `## ${s.section}\n${s.content}`).join("\n\n");
      await API.post(`/resume/${resumeId}/versions`, { name: `Optimized v${versions.length + 1}`, content, notes: optimized.compression_summary || "" });
      toast.success("Version saved!");
      const { data } = await API.get(`/resume/${resumeId}/versions`);
      setVersions(data);
    } catch (err) { toast.error("Failed to save version"); } finally { setSavingVersion(false); }
  };

  const currentTotal = sections.reduce((sum, s) => sum + s.allocated_lines, 0);
  const overflow = currentTotal > totalLines;

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6 animate-fade-in" data-testid="resume-optimizer-page">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate("/resume")} className="text-slate-500" data-testid="back-to-resume"><ArrowLeft className="w-4 h-4" /></Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-heading">Resume Optimizer</h1>
          <p className="text-slate-500 text-sm">{resume?.title || "Untitled"} — Constraint-based optimization engine</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Controls Panel */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 font-heading">Controls</h3>
            <div>
              <Label className="text-xs text-slate-700">Target Role (optional)</Label>
              <Input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="e.g. SDE at Google" className="mt-1 text-sm" data-testid="optimizer-target-role" />
            </div>
            <div>
              <Label className="text-xs text-slate-700">Page Line Limit</Label>
              <div className="flex items-center gap-2 mt-1">
                <Button size="sm" variant="outline" className="h-7 w-7 p-0" onClick={() => setTotalLines((v) => Math.max(20, v - 5))}><Minus className="w-3 h-3" /></Button>
                <span className="text-sm font-medium text-slate-900 w-8 text-center">{totalLines}</span>
                <Button size="sm" variant="outline" className="h-7 w-7 p-0" onClick={() => setTotalLines((v) => v + 5)}><Plus className="w-3 h-3" /></Button>
              </div>
            </div>
            <div>
              <Label className="text-xs text-slate-700 mb-2 block">AI Model</Label>
              <RadioGroup value={selectedModel} onValueChange={setSelectedModel} className="space-y-1.5" data-testid="optimizer-model-selector">
                {MODELS.map((m) => (
                  <label key={m.id} className={`flex items-center gap-2 p-2 border rounded-md cursor-pointer text-xs transition-all ${selectedModel === m.id ? "border-blue-500 bg-blue-50" : "border-slate-200"}`}>
                    <RadioGroupItem value={m.id} />
                    <span className="font-medium text-slate-900">{m.label}</span>
                  </label>
                ))}
              </RadioGroup>
            </div>
            <Button onClick={handleParse} disabled={parsing} className="w-full bg-slate-900 hover:bg-slate-800 text-white text-sm" data-testid="parse-sections-btn">
              {parsing ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Parsing...</> : <><FileText className="w-4 h-4 mr-1.5" />Parse Sections</>}
            </Button>
            <Button onClick={handleOptimize} disabled={optimizing || sections.length === 0} className="w-full bg-blue-600 hover:bg-blue-700 text-white text-sm" data-testid="fit-to-page-btn">
              {optimizing ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Optimizing...</> : <><Zap className="w-4 h-4 mr-1.5" />Fit to One Page</>}
            </Button>
            {optimized && (
              <Button onClick={handleSaveVersion} disabled={savingVersion} variant="outline" className="w-full text-sm border-slate-300" data-testid="save-version-btn">
                {savingVersion ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}Save as Version
              </Button>
            )}
          </div>

          {/* Versions */}
          {versions.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-4" data-testid="version-history">
              <h3 className="text-sm font-semibold text-slate-900 font-heading flex items-center gap-1.5 mb-2"><History className="w-4 h-4 text-slate-500" />Versions ({versions.length})</h3>
              <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                {versions.map((v) => (
                  <div key={v.id} className="flex items-center justify-between p-2 border border-slate-100 rounded-md text-xs">
                    <div>
                      <div className="font-medium text-slate-900">{v.name}</div>
                      {v.notes && <div className="text-slate-500 truncate max-w-[140px]">{v.notes}</div>}
                    </div>
                    <Badge variant="outline" className="text-xs">v{v.version}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Line Budget */}
          {sections.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-4" data-testid="line-budget">
              <h3 className="text-sm font-semibold text-slate-900 font-heading mb-2">Line Budget</h3>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-slate-500">{currentTotal} / {totalLines} lines</span>
                {overflow && <Badge className="text-xs bg-red-50 text-red-700 border-red-200"><AlertTriangle className="w-3 h-3 mr-1" />Overflow</Badge>}
              </div>
              <Progress value={Math.min(100, (currentTotal / totalLines) * 100)} className={`h-2 ${overflow ? "[&>div]:bg-red-500" : ""}`} />
              {optimized && (
                <div className="mt-2 text-xs text-emerald-600 font-medium">After optimization: {optimized.total_lines_used || "?"} lines</div>
              )}
            </div>
          )}
        </div>

        {/* Main Content */}
        <div className="lg:col-span-3">
          {sections.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-slate-500 font-medium">Click "Parse Sections" to get started</p>
              <p className="text-xs text-slate-400 mt-1">AI will break your resume into structured, editable sections</p>
            </div>
          ) : (
            <Tabs defaultValue="sections">
              <TabsList className="mb-4">
                <TabsTrigger value="sections" data-testid="tab-sections"><FileText className="w-4 h-4 mr-1.5" />Sections ({sections.length})</TabsTrigger>
                <TabsTrigger value="diff" data-testid="tab-diff"><SplitSquareHorizontal className="w-4 h-4 mr-1.5" />Side-by-Side Diff</TabsTrigger>
              </TabsList>

              <TabsContent value="sections" className="space-y-3">
                {sections.map((s, i) => (
                  <div key={i} className={`bg-white border border-slate-200 rounded-lg border-l-4 ${getColor(s.section)} overflow-hidden`} data-testid={`section-${i}`}>
                    <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-slate-900">{s.section}</span>
                        <Badge variant="outline" className="text-xs">{s.allocated_lines} lines</Badge>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 w-32">
                          <span className="text-xs text-slate-500">Priority</span>
                          <Slider value={[s.priority]} min={0} max={1} step={0.1} onValueChange={(v) => updatePriority(i, v)} className="flex-1" disabled={s.locked} />
                          <span className="text-xs font-medium text-slate-700 w-6 text-right">{s.priority.toFixed(1)}</span>
                        </div>
                        <button onClick={() => toggleLock(i)} className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded transition-all ${s.locked ? "bg-amber-50 text-amber-700" : "text-slate-500 hover:bg-slate-100"}`} data-testid={`lock-section-${i}`}>
                          {s.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                          {s.locked ? "Locked" : "Lock"}
                        </button>
                      </div>
                    </div>
                    <div className="p-4">
                      <pre className="text-sm text-slate-600 whitespace-pre-wrap font-sans leading-relaxed">{s.content}</pre>
                    </div>
                  </div>
                ))}
              </TabsContent>

              <TabsContent value="diff">
                {optimized ? (
                  <div className="space-y-4">
                    {optimized.compression_summary && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4" data-testid="compression-summary">
                        <div className="text-sm font-medium text-blue-800 mb-1">Optimization Summary</div>
                        <p className="text-sm text-blue-700">{optimized.compression_summary}</p>
                      </div>
                    )}
                    <DiffView original={sections} optimized={optimized} />
                    {optimized.bullet_scores?.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-lg p-4" data-testid="bullet-scores">
                        <h3 className="text-sm font-semibold text-slate-900 font-heading mb-3">Bullet Impact Scores</h3>
                        <div className="space-y-2">
                          {optimized.bullet_scores.slice(0, 10).map((b, i) => (
                            <div key={i} className="flex items-center gap-3">
                              <div className="w-12 text-right"><Badge variant="outline" className={`text-xs ${b.score >= 0.7 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : b.score >= 0.4 ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-red-50 text-red-700 border-red-200"}`}>{(b.score * 100).toFixed(0)}%</Badge></div>
                              <span className="text-xs text-slate-600 flex-1 truncate">{b.text}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
                    <SplitSquareHorizontal className="w-12 h-12 text-slate-300 mx-auto mb-3" strokeWidth={1.5} />
                    <p className="text-slate-500 font-medium">Run "Fit to One Page" to see the diff</p>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}
