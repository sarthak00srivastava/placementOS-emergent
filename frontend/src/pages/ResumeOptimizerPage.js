import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import API from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Loader2, Zap, Lock, Unlock, FileText, SplitSquareHorizontal, Minus, Plus, AlertTriangle, Save, History, Download, Tag } from "lucide-react";

const MODELS = [
  { id: "gpt-5.2", label: "GPT-5.2", provider: "OpenAI" },
  { id: "claude-sonnet-4.5", label: "Claude Sonnet 4.5", provider: "Anthropic" },
  { id: "gemini-3-flash", label: "Gemini 3 Flash", provider: "Google" },
];

const SECTION_COLORS = {
  Experience: "border-l-blue-500", Projects: "border-l-violet-500", Skills: "border-l-emerald-500",
  Education: "border-l-amber-500", Contact: "border-l-slate-400", Header: "border-l-slate-400",
  Summary: "border-l-cyan-500", default: "border-l-slate-300",
};
function getColor(section) { for (const [k, v] of Object.entries(SECTION_COLORS)) { if (section.toLowerCase().includes(k.toLowerCase())) return v; } return SECTION_COLORS.default; }

/* Shared resume formatting style - matches original document look */
const RESUME_FONT_STYLE = {
  fontFamily: "'Segoe UI', 'Calibri', 'Arial', sans-serif",
  fontSize: "10.5pt",
  lineHeight: "1.45",
  color: "#222",
  whiteSpace: "pre-wrap",
  wordBreak: "break-word",
};

function EditableDiffView({ original, optimized, editedSections, onEditSection }) {
  if (!optimized?.sections?.length) return <p className="text-sm text-slate-400 text-center py-8">Run optimization to see the diff</p>;
  return (
    <div className="space-y-4" data-testid="diff-view">
      {optimized.sections.map((opt, i) => {
        const orig = original.find((o) => o.section === opt.section);
        const edited = editedSections[opt.section];
        const linesChanged = (orig?.allocated_lines || 0) - (opt.optimized_lines || 0);
        return (
          <div key={i} className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2 border-b border-slate-200">
              <span className="text-sm font-medium text-slate-900">{opt.section}</span>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">{orig?.allocated_lines || 0} → {opt.optimized_lines} lines</Badge>
                {linesChanged > 0 && <Badge className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">-{linesChanged}</Badge>}
              </div>
            </div>
            <div className="grid grid-cols-2 divide-x divide-slate-200">
              <div className="p-4 bg-slate-50/50">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Original (read-only)</div>
                <div style={RESUME_FONT_STYLE}>{orig?.content || "—"}</div>
              </div>
              <div className="p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-blue-500 mb-2">Optimized (editable)</div>
                <div
                  contentEditable
                  suppressContentEditableWarning
                  className="outline-none rounded p-1 -m-1 focus:ring-1 focus:ring-blue-300 focus:bg-blue-50/30 min-h-[40px]"
                  style={RESUME_FONT_STYLE}
                  onBlur={(e) => onEditSection(opt.section, e.currentTarget.innerText)}
                  data-testid={`edit-section-${i}`}
                  dangerouslySetInnerHTML={{ __html: (edited !== undefined ? edited : (opt.content || "")).replace(/\n/g, "<br>") }}
                />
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
  const [roleTag, setRoleTag] = useState("");
  const [jdText, setJdText] = useState("");
  const [selectedModel, setSelectedModel] = useState("gpt-5.2");
  const [parsing, setParsing] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [optimized, setOptimized] = useState(null);
  const [optimizeResult, setOptimizeResult] = useState(null);
  const [editedSections, setEditedSections] = useState({});
  const [loading, setLoading] = useState(true);
  const [versions, setVersions] = useState([]);
  const [savingVersion, setSavingVersion] = useState(false);

  useEffect(() => {
    let mounted = true;
    API.get(`/resume/${resumeId}`)
      .then(({ data }) => { if (mounted) { setResume(data); setRoleTag(data.role_tag || ""); setLoading(false); } })
      .catch(() => { if (mounted) { setLoading(false); toast.error("Resume not found"); navigate("/resume"); } });
    API.get(`/resume/${resumeId}/versions`).then(({ data }) => { if (mounted) setVersions(data); }).catch(() => {});
    return () => { mounted = false; };
  }, [resumeId, navigate]);

  const handleParse = async () => {
    setParsing(true);
    try {
      const { data } = await API.post(`/resume/${resumeId}/parse-sections`, { model: selectedModel });
      setSections(data.sections.map((s) => ({ ...s, locked: s.locked || false })));
      setTotalLines(data.total_lines || 45);
      toast.success("Resume parsed!");
    } catch (err) { toast.error(err.response?.data?.detail || "Parsing failed"); } finally { setParsing(false); }
  };

  const handleOptimize = async () => {
    if (sections.length === 0) return toast.error("Parse the resume first");
    setOptimizing(true);
    try {
      const { data } = await API.post(`/resume/${resumeId}/optimize`, {
        sections, total_lines: totalLines, target_role: targetRole, role_tag: roleTag, jd_text: jdText, model: selectedModel,
      });
      setOptimized(data.optimized);
      setOptimizeResult(data);
      setEditedSections({});
      toast.success(`Optimization complete!${data.new_resume_id ? " New resume created." : ""}`);
    } catch (err) { toast.error(err.response?.data?.detail || "Optimization failed"); } finally { setOptimizing(false); }
  };

  const onEditSection = (sectionName, value) => { setEditedSections((prev) => ({ ...prev, [sectionName]: value })); };
  const toggleLock = (idx) => setSections((prev) => prev.map((s, i) => i === idx ? { ...s, locked: !s.locked } : s));
  const updatePriority = (idx, val) => setSections((prev) => prev.map((s, i) => i === idx ? { ...s, priority: val[0] } : s));

  const handleSaveVersion = async (type) => {
    if (!optimized?.sections?.length) return toast.error("Optimize first");
    setSavingVersion(true);
    try {
      const content = optimized.sections.map((s) => {
        const edited = editedSections[s.section];
        return `## ${s.section}\n${edited !== undefined ? edited : s.content}`;
      }).join("\n\n");
      await API.post(`/resume/${resumeId}/versions`, {
        name: `${type === "user_edited" ? "Edited" : "System"} v${versions.length + 1}`,
        content, notes: optimized.compression_summary || "",
        role_tag: roleTag, version_type: type,
      });
      toast.success("Version saved!");
      const { data } = await API.get(`/resume/${resumeId}/versions`); setVersions(data);
    } catch { toast.error("Failed to save"); } finally { setSavingVersion(false); }
  };

  const handleExport = async () => {
    try {
      const resp = await API.get(`/resume/${resumeId}/export-pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([resp.data])); const a = document.createElement("a"); a.href = url; a.download = `${resume?.title || "resume"}.html`; a.click(); URL.revokeObjectURL(url);
    } catch { toast.error("Export failed"); }
  };

  const currentTotal = sections.reduce((sum, s) => sum + s.allocated_lines, 0);
  const overflow = currentTotal > totalLines;

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6 animate-fade-in" data-testid="resume-optimizer-page">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate("/resume")} className="text-slate-500" data-testid="back-to-resume"><ArrowLeft className="w-4 h-4" /></Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-slate-900 font-heading">Resume Optimizer</h1>
          <p className="text-slate-500 text-sm">{resume?.title || "Untitled"}</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport} className="text-xs" data-testid="export-pdf-btn"><Download className="w-3.5 h-3.5 mr-1" />Export</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 font-heading">Controls</h3>
            <div><Label className="text-xs text-slate-700">Role Tag</Label><Input value={roleTag} onChange={(e) => setRoleTag(e.target.value)} placeholder="e.g. SDE, PM" className="mt-1 text-sm" data-testid="optimizer-role-tag" /></div>
            <div><Label className="text-xs text-slate-700">Target Role</Label><Input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="e.g. SDE at Google" className="mt-1 text-sm" data-testid="optimizer-target-role" /></div>
            <div><Label className="text-xs text-slate-700">JD (optional)</Label><Textarea value={jdText} onChange={(e) => setJdText(e.target.value)} placeholder="Paste job description..." rows={3} className="mt-1 text-xs resize-none" data-testid="optimizer-jd-input" /></div>
            <div><Label className="text-xs text-slate-700">Line Limit</Label>
              <div className="flex items-center gap-2 mt-1">
                <Button size="sm" variant="outline" className="h-7 w-7 p-0" onClick={() => setTotalLines((v) => Math.max(20, v - 5))}><Minus className="w-3 h-3" /></Button>
                <span className="text-sm font-medium text-slate-900 w-8 text-center">{totalLines}</span>
                <Button size="sm" variant="outline" className="h-7 w-7 p-0" onClick={() => setTotalLines((v) => v + 5)}><Plus className="w-3 h-3" /></Button>
              </div>
            </div>
            <div><Label className="text-xs text-slate-700 mb-1.5 block">AI Model</Label>
              <RadioGroup value={selectedModel} onValueChange={setSelectedModel} className="space-y-1" data-testid="optimizer-model-selector">
                {MODELS.map((m) => (<label key={m.id} className={`flex items-center gap-2 p-2 border rounded-md cursor-pointer text-xs transition-all ${selectedModel === m.id ? "border-blue-500 bg-blue-50" : "border-slate-200"}`}><RadioGroupItem value={m.id} /><span className="font-medium text-slate-900">{m.label}</span></label>))}
              </RadioGroup>
            </div>
            <Button onClick={handleParse} disabled={parsing} className="w-full bg-slate-900 hover:bg-slate-800 text-white text-sm" data-testid="parse-sections-btn">
              {parsing ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Parsing...</> : <><FileText className="w-4 h-4 mr-1.5" />Parse Sections</>}</Button>
            <Button onClick={handleOptimize} disabled={optimizing || sections.length === 0} className="w-full bg-blue-600 hover:bg-blue-700 text-white text-sm" data-testid="fit-to-page-btn">
              {optimizing ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Optimizing...</> : <><Zap className="w-4 h-4 mr-1.5" />Fit to One Page</>}</Button>
            {optimized && (
              <div className="space-y-1.5">
                <Button onClick={() => handleSaveVersion("user_edited")} disabled={savingVersion} variant="outline" className="w-full text-xs border-slate-300" data-testid="save-user-version-btn"><Save className="w-3.5 h-3.5 mr-1" />Save Edited Version</Button>
                <Button onClick={() => handleSaveVersion("system_generated")} disabled={savingVersion} variant="outline" className="w-full text-xs border-slate-300" data-testid="save-system-version-btn"><Save className="w-3.5 h-3.5 mr-1" />Save System Version</Button>
              </div>
            )}
          </div>

          {sections.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-4" data-testid="line-budget">
              <h3 className="text-sm font-semibold text-slate-900 font-heading mb-2">Line Budget</h3>
              <div className="flex items-center justify-between mb-1"><span className="text-xs text-slate-500">{currentTotal} / {totalLines}</span>
                {overflow && <Badge className="text-xs bg-red-50 text-red-700 border-red-200"><AlertTriangle className="w-3 h-3 mr-1" />Overflow</Badge>}</div>
              <Progress value={Math.min(100, (currentTotal / totalLines) * 100)} className={`h-2 ${overflow ? "[&>div]:bg-red-500" : ""}`} />
              {optimized && <div className="mt-2 text-xs text-emerald-600 font-medium">After: {optimized.total_lines_used || "?"} lines</div>}
              {optimizeResult?.new_resume_id && <div className="mt-1 text-xs text-blue-600 font-medium">New resume created in dashboard</div>}
            </div>
          )}

          {versions.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-4" data-testid="version-history">
              <h3 className="text-sm font-semibold text-slate-900 font-heading flex items-center gap-1.5 mb-2"><History className="w-4 h-4 text-slate-500" />Versions ({versions.length})</h3>
              <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                {versions.map((v) => (
                  <div key={v.id} className="flex items-center justify-between p-2 border border-slate-100 rounded-md text-xs">
                    <div><div className="font-medium text-slate-900">{v.name}</div>
                      <div className="flex items-center gap-1 mt-0.5">
                        {v.role_tag && <Badge variant="outline" className="text-xs py-0 px-1">{v.role_tag}</Badge>}
                        <span className="text-slate-400">{v.version_type}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge variant="outline" className="text-xs">v{v.version}</Badge>
                      {v.is_default && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-3">
          {sections.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-slate-500 font-medium">Click "Parse Sections" to get started</p></div>
          ) : (
            <Tabs defaultValue="sections">
              <TabsList className="mb-4">
                <TabsTrigger value="sections" data-testid="tab-sections"><FileText className="w-4 h-4 mr-1.5" />Sections ({sections.length})</TabsTrigger>
                <TabsTrigger value="diff" data-testid="tab-diff"><SplitSquareHorizontal className="w-4 h-4 mr-1.5" />Side-by-Side Editor</TabsTrigger>
              </TabsList>
              <TabsContent value="sections" className="space-y-3">
                {sections.map((s, i) => (
                  <div key={i} className={`bg-white border border-slate-200 rounded-lg border-l-4 ${getColor(s.section)} overflow-hidden`} data-testid={`section-${i}`}>
                    <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                      <div className="flex items-center gap-3"><span className="text-sm font-semibold text-slate-900">{s.section}</span><Badge variant="outline" className="text-xs">{s.allocated_lines} lines</Badge></div>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 w-32"><span className="text-xs text-slate-500">Priority</span><Slider value={[s.priority]} min={0} max={1} step={0.1} onValueChange={(v) => updatePriority(i, v)} className="flex-1" disabled={s.locked} /><span className="text-xs font-medium text-slate-700 w-6 text-right">{s.priority.toFixed(1)}</span></div>
                        <button onClick={() => toggleLock(i)} className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded transition-all ${s.locked ? "bg-amber-50 text-amber-700" : "text-slate-500 hover:bg-slate-100"}`} data-testid={`lock-section-${i}`}>
                          {s.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}{s.locked ? "Locked" : "Lock"}</button>
                      </div>
                    </div>
                    <div className="p-4"><div style={RESUME_FONT_STYLE}>{s.content}</div></div>
                  </div>
                ))}
              </TabsContent>
              <TabsContent value="diff">
                {optimized ? (
                  <div className="space-y-4">
                    {optimized.compression_summary && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4" data-testid="compression-summary"><div className="text-sm font-medium text-blue-800 mb-1">Summary</div><p className="text-sm text-blue-700">{optimized.compression_summary}</p></div>
                    )}
                    <EditableDiffView original={sections} optimized={optimized} editedSections={editedSections} onEditSection={onEditSection} />
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-lg p-12 text-center"><SplitSquareHorizontal className="w-12 h-12 text-slate-300 mx-auto mb-3" strokeWidth={1.5} /><p className="text-slate-500 font-medium">Run "Fit to One Page" to see the diff</p></div>
                )}
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}
