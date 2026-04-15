import { useState, useEffect, useCallback } from "react";
import API from "@/lib/api";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileText, Upload, Trash2, Brain, CheckCircle, XCircle, Lightbulb, Loader2, GitCompareArrows, ArrowUp, ArrowDown, Minus, Zap, Star, Download, Tag } from "lucide-react";

const MODELS = [
  { id: "gpt-5.2", label: "GPT-5.2", provider: "OpenAI" },
  { id: "claude-sonnet-4.5", label: "Claude Sonnet 4.5", provider: "Anthropic" },
  { id: "gemini-3-flash", label: "Gemini 3 Flash", provider: "Google" },
];

function ComparePanel({ resumes, open, onClose }) {
  const [id1, setId1] = useState("");
  const [id2, setId2] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const analyzedResumes = resumes.filter((r) => r.score != null);
  const handleCompare = async () => {
    if (!id1 || !id2) return toast.error("Select two resumes");
    if (id1 === id2) return toast.error("Select two different resumes");
    setLoading(true);
    try { const { data } = await API.get(`/resume/compare?id1=${id1}&id2=${id2}`); setResult(data); } catch (err) { toast.error(err.response?.data?.detail || "Failed"); } finally { setLoading(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="font-heading flex items-center gap-2"><GitCompareArrows className="w-5 h-5 text-blue-600" />Compare Resumes</DialogTitle></DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-sm text-slate-700">Resume A (Older)</Label>
              <Select value={id1} onValueChange={setId1}><SelectTrigger className="mt-1.5" data-testid="compare-resume-a"><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>{analyzedResumes.map((r) => <SelectItem key={r.id} value={r.id}>{r.title} ({r.score}/100)</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="text-sm text-slate-700">Resume B (Newer)</Label>
              <Select value={id2} onValueChange={setId2}><SelectTrigger className="mt-1.5" data-testid="compare-resume-b"><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>{analyzedResumes.map((r) => <SelectItem key={r.id} value={r.id}>{r.title} ({r.score}/100)</SelectItem>)}</SelectContent></Select></div>
          </div>
          <Button onClick={handleCompare} disabled={loading} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="compare-btn">
            {loading ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Comparing...</> : "Compare"}</Button>
          {result && (
            <div className="space-y-4 animate-slide-up">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 rounded-lg p-4 text-center"><div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Resume A</div><div className="text-2xl font-bold text-slate-700 font-heading">{result.resume1?.score ?? "—"}</div><div className="text-xs text-slate-500">{result.resume1?.title}</div></div>
                <div className="bg-slate-50 rounded-lg p-4 text-center"><div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Resume B</div><div className="text-2xl font-bold text-slate-700 font-heading">{result.resume2?.score ?? "—"}</div><div className="text-xs text-slate-500">{result.resume2?.title}</div></div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4 text-center"><div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Score Change</div>
                <div className={`text-3xl font-bold font-heading flex items-center justify-center gap-1 ${result.score_delta > 0 ? "text-emerald-600" : result.score_delta < 0 ? "text-red-600" : "text-slate-500"}`}>
                  {result.score_delta > 0 ? <ArrowUp className="w-6 h-6" /> : result.score_delta < 0 ? <ArrowDown className="w-6 h-6" /> : <Minus className="w-6 h-6" />}{result.score_delta > 0 ? "+" : ""}{result.score_delta}</div></div>
              {result.new_strengths?.length > 0 && <div><Label className="text-xs font-semibold text-emerald-700 flex items-center gap-1 mb-2"><CheckCircle className="w-3.5 h-3.5" />New Strengths</Label><div className="flex flex-wrap gap-1.5">{result.new_strengths.map((s, i) => <Badge key={i} variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">{s}</Badge>)}</div></div>}
              {result.resolved_weaknesses?.length > 0 && <div><Label className="text-xs font-semibold text-blue-700 flex items-center gap-1 mb-2"><Lightbulb className="w-3.5 h-3.5" />Resolved</Label><div className="flex flex-wrap gap-1.5">{result.resolved_weaknesses.map((w, i) => <Badge key={i} variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200 line-through">{w}</Badge>)}</div></div>}
              {result.new_weaknesses?.length > 0 && <div><Label className="text-xs font-semibold text-red-700 flex items-center gap-1 mb-2"><XCircle className="w-3.5 h-3.5" />New Weaknesses</Label><div className="flex flex-wrap gap-1.5">{result.new_weaknesses.map((w, i) => <Badge key={i} variant="outline" className="text-xs bg-red-50 text-red-700 border-red-200">{w}</Badge>)}</div></div>}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function ResumePage() {
  const navigate = useNavigate();
  const [resumes, setResumes] = useState([]);
  const [selectedModel, setSelectedModel] = useState("gpt-5.2");
  const [textContent, setTextContent] = useState("");
  const [textTitle, setTextTitle] = useState("");
  const [roleTag, setRoleTag] = useState("");
  const [uploading, setUploading] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [selectedResume, setSelectedResume] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [roleFilter, setRoleFilter] = useState("all");

  const loadResumes = useCallback(() => { API.get("/resume").then(({ data }) => setResumes(data)).catch(() => {}); }, []);
  useEffect(() => { loadResumes(); }, [loadResumes]);

  const handleTextUpload = async () => {
    if (!textContent.trim()) return toast.error("Please enter resume content");
    setUploading(true);
    try {
      await API.post("/resume/upload-text", { content: textContent, title: textTitle || "Untitled Resume", role_tag: roleTag });
      toast.success("Resume uploaded!"); setTextContent(""); setTextTitle(""); setRoleTag(""); loadResumes();
    } catch (err) { toast.error(err.response?.data?.detail || "Upload failed"); } finally { setUploading(false); }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    setUploading(true);
    const formData = new FormData(); formData.append("file", file);
    try { await API.post("/resume/upload-file", formData, { headers: { "Content-Type": "multipart/form-data" } }); toast.success("File uploaded!"); loadResumes(); } catch (err) { toast.error(err.response?.data?.detail || "Upload failed"); } finally { setUploading(false); e.target.value = ""; }
  };

  const handleAnalyze = async (resumeId) => {
    setAnalyzingId(resumeId);
    try { const { data } = await API.post(`/resume/${resumeId}/analyze`, { model: selectedModel }); setSelectedResume(data); toast.success("Analysis complete!"); loadResumes(); } catch (err) { toast.error(err.response?.data?.detail || "Failed"); } finally { setAnalyzingId(null); }
  };

  const handleDelete = async (id) => {
    try { await API.delete(`/resume/${id}`); toast.success("Deleted"); if (selectedResume?.id === id) setSelectedResume(null); loadResumes(); } catch { toast.error("Delete failed"); }
  };

  const handleSetDefault = async (id) => {
    try { await API.patch(`/resume/${id}/set-default`); toast.success("Set as default"); loadResumes(); } catch { toast.error("Failed"); }
  };

  const handleExportPdf = async (id, title) => {
    try {
      const resp = await API.get(`/resume/${id}/export-pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([resp.data])); const a = document.createElement("a"); a.href = url; a.download = `${title || "resume"}.html`; a.click(); URL.revokeObjectURL(url);
    } catch { toast.error("Export failed"); }
  };

  const analyzedCount = resumes.filter((r) => r.score != null).length;
  const roleTags = [...new Set(resumes.map((r) => r.role_tag || "Untagged"))];
  const filtered = roleFilter === "all" ? resumes : resumes.filter((r) => (r.role_tag || "Untagged") === roleFilter);

  return (
    <div className="space-y-6 animate-fade-in" data-testid="resume-page">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-heading">Resume Analyzer</h1>
          <p className="text-slate-500 mt-1 text-sm">Upload, analyze, optimize, and manage resume versions</p>
        </div>
        <div className="flex items-center gap-2">
          {analyzedCount >= 2 && (
            <Button variant="outline" onClick={() => setCompareOpen(true)} className="border-slate-300 text-slate-700" data-testid="open-compare-btn"><GitCompareArrows className="w-4 h-4 mr-1.5" /> Compare</Button>
          )}
        </div>
      </div>
      <ComparePanel resumes={resumes} open={compareOpen} onClose={() => setCompareOpen(false)} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Tabs defaultValue="text" className="bg-white border border-slate-200 rounded-lg p-5">
            <TabsList className="mb-4">
              <TabsTrigger value="text" data-testid="tab-paste-text"><FileText className="w-4 h-4 mr-1.5" />Paste Text</TabsTrigger>
              <TabsTrigger value="file" data-testid="tab-upload-file"><Upload className="w-4 h-4 mr-1.5" />Upload File</TabsTrigger>
            </TabsList>
            <TabsContent value="text" className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Input value={textTitle} onChange={(e) => setTextTitle(e.target.value)} placeholder="Resume title (optional)" data-testid="resume-title-input" />
                <Input value={roleTag} onChange={(e) => setRoleTag(e.target.value)} placeholder="Role tag (e.g. SDE, PM)" data-testid="resume-role-tag-input" />
              </div>
              <Textarea value={textContent} onChange={(e) => setTextContent(e.target.value)} placeholder="Paste your resume content here..." rows={8} className="resize-none" data-testid="resume-text-input" />
              <Button onClick={handleTextUpload} disabled={uploading} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="upload-text-btn">
                {uploading ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Uploading...</> : "Upload Resume"}</Button>
            </TabsContent>
            <TabsContent value="file">
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-lg p-8 cursor-pointer transition-colors" data-testid="file-dropzone">
                <Upload className="w-8 h-8 text-slate-400 mb-3" strokeWidth={1.5} /><span className="text-sm font-medium text-slate-600 mb-1">Click to upload</span><span className="text-xs text-slate-400">PDF, DOCX, or TXT</span>
                <input type="file" accept=".pdf,.docx,.txt" onChange={handleFileUpload} className="hidden" data-testid="file-input" /></label>
              {uploading && <div className="flex items-center gap-2 mt-3 text-sm text-blue-600"><Loader2 className="w-4 h-4 animate-spin" />Processing...</div>}
            </TabsContent>
          </Tabs>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900 font-heading mb-3">Choose AI Model</h3>
            <RadioGroup value={selectedModel} onValueChange={setSelectedModel} className="grid grid-cols-1 sm:grid-cols-3 gap-3" data-testid="model-selector">
              {MODELS.map((m) => (
                <label key={m.id} className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-all duration-200 ${selectedModel === m.id ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500" : "border-slate-200 hover:border-slate-300"}`} data-testid={`model-option-${m.id}`}>
                  <RadioGroupItem value={m.id} /><div><div className="text-sm font-medium text-slate-900">{m.label}</div><div className="text-xs text-slate-500">{m.provider}</div></div></label>
              ))}
            </RadioGroup>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 font-heading">Your Resumes</h3>
              {roleTags.length > 1 && (
                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger className="w-40 h-8 text-xs" data-testid="role-filter"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    {roleTags.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </div>
            {filtered.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">No resumes yet. Upload one above.</p>
            ) : (
              <div className="space-y-3">
                {filtered.map((r) => (
                  <div key={r.id} className={`flex items-center justify-between p-3 border rounded-lg transition-all duration-200 ${selectedResume?.id === r.id ? "border-blue-300 bg-blue-50/50" : "border-slate-200 hover:border-slate-300"}`} data-testid={`resume-item-${r.id}`}>
                    <div className="flex-1 min-w-0 mr-3 cursor-pointer" onClick={() => setSelectedResume(r)}>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-900 truncate">{r.title || "Untitled"}</span>
                        {r.is_default && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        {r.role_tag && <Badge variant="outline" className="text-xs bg-violet-50 text-violet-700 border-violet-200"><Tag className="w-2.5 h-2.5 mr-0.5" />{r.role_tag}</Badge>}
                        {r.score != null && <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">{r.score}/100</Badge>}
                        {r.version_type && r.version_type !== "original" && <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">{r.version_type}</Badge>}
                        {r.parent_resume_id && <Badge variant="outline" className="text-xs bg-slate-50 text-slate-600">v{r.version_number || "?"}</Badge>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <Button size="sm" onClick={() => handleAnalyze(r.id)} disabled={analyzingId === r.id} className="bg-blue-600 hover:bg-blue-700 text-white text-xs" data-testid={`analyze-btn-${r.id}`}>
                        {analyzingId === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Brain className="w-3 h-3 mr-1" />Analyze</>}</Button>
                      <Button size="sm" variant="outline" onClick={() => navigate(`/resume/optimizer/${r.id}`)} className="text-xs border-slate-300" data-testid={`optimize-btn-${r.id}`}><Zap className="w-3 h-3 mr-1" />Optimize</Button>
                      <Button size="sm" variant="ghost" onClick={() => handleSetDefault(r.id)} title="Set as default" className="h-8 w-8 p-0" data-testid={`default-btn-${r.id}`}><Star className={`w-3.5 h-3.5 ${r.is_default ? "text-amber-500 fill-amber-500" : "text-slate-400"}`} /></Button>
                      <Button size="sm" variant="ghost" onClick={() => handleExportPdf(r.id, r.title)} title="Export" className="h-8 w-8 p-0" data-testid={`export-btn-${r.id}`}><Download className="w-3.5 h-3.5 text-slate-500" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(r.id)} className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50" data-testid={`delete-resume-${r.id}`}><Trash2 className="w-3 h-3" /></Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-1">
          {selectedResume?.feedback ? (
            <div className="bg-white border border-slate-200 rounded-lg p-5 sticky top-20 space-y-4 animate-slide-up" data-testid="analysis-results">
              <h3 className="text-sm font-semibold text-slate-900 font-heading">Analysis Results</h3>
              <div className="text-center"><div className="text-4xl font-bold text-blue-600 font-heading">{selectedResume.feedback.score}</div><div className="text-xs text-slate-500 mt-1">out of 100</div><Progress value={selectedResume.feedback.score} className="mt-2 h-2" /></div>
              {selectedResume.feedback.summary && <p className="text-sm text-slate-600 bg-slate-50 rounded-md p-3">{selectedResume.feedback.summary}</p>}
              <div><Label className="text-xs font-semibold text-emerald-700 flex items-center gap-1 mb-2"><CheckCircle className="w-3.5 h-3.5" />Strengths</Label><ul className="space-y-1">{selectedResume.feedback.strengths?.map((s, i) => <li key={i} className="text-sm text-slate-600 pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-emerald-400 before:rounded-full">{s}</li>)}</ul></div>
              <div><Label className="text-xs font-semibold text-red-700 flex items-center gap-1 mb-2"><XCircle className="w-3.5 h-3.5" />Weaknesses</Label><ul className="space-y-1">{selectedResume.feedback.weaknesses?.map((w, i) => <li key={i} className="text-sm text-slate-600 pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-red-400 before:rounded-full">{w}</li>)}</ul></div>
              <div><Label className="text-xs font-semibold text-blue-700 flex items-center gap-1 mb-2"><Lightbulb className="w-3.5 h-3.5" />Improvements</Label><ul className="space-y-1">{selectedResume.feedback.improvements?.map((im, i) => <li key={i} className="text-sm text-slate-600 pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-blue-400 before:rounded-full">{im}</li>)}</ul></div>
              <div className="text-xs text-slate-400">Analyzed with: {selectedResume.model_used}</div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg p-5 text-center" data-testid="analysis-placeholder">
              <Brain className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.5} /><p className="text-sm text-slate-500 font-medium">Select a resume and click Analyze</p></div>
          )}
        </div>
      </div>
    </div>
  );
}
