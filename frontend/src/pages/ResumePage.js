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
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { FileText, Upload, Trash2, Brain, CheckCircle, XCircle, Lightbulb, Loader2, GitCompareArrows, ArrowUp, ArrowDown, Minus, Zap, Star, Download, Tag, Eye, FolderOpen, ChevronRight } from "lucide-react";

const MODELS = [
  { id: "gpt-5.2", label: "GPT-5.2", provider: "OpenAI" },
  { id: "claude-sonnet-4.5", label: "Claude Sonnet 4.5", provider: "Anthropic" },
  { id: "gemini-3-flash", label: "Gemini 3 Flash", provider: "Google" },
];

/* ---- Resume Preview Dialog ---- */
function ResumePreview({ resume, open, onClose }) {
  if (!resume) return null;
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="font-heading">{resume.title || "Resume"}</DialogTitle></DialogHeader>
        <div className="mt-2 border border-slate-200 rounded-lg bg-white p-6 shadow-inner" style={{ fontFamily: "'Segoe UI', 'Calibri', 'Arial', sans-serif", fontSize: "11pt", lineHeight: "1.45", color: "#222" }} data-testid="resume-preview-content">
          {resume.content?.split("\n").map((line, i) => {
            if (!line.trim()) return <div key={i} className="h-2" />;
            const isHeading = line === line.toUpperCase() && line.trim().length > 2 && line.trim().length < 40;
            if (isHeading) return <div key={i} style={{ fontWeight: 700, fontSize: "12pt", borderBottom: "1px solid #555", paddingBottom: "2px", marginTop: "10px", marginBottom: "4px" }}>{line}</div>;
            const isBullet = line.trim().startsWith("•") || line.trim().startsWith("-") || line.trim().startsWith("*");
            if (isBullet) return <div key={i} style={{ paddingLeft: "16px", textIndent: "-8px" }}>{line.trim()}</div>;
            return <div key={i}>{line}</div>;
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---- Compare Dialog ---- */
function ComparePanel({ resumes, open, onClose }) {
  const [id1, setId1] = useState("");
  const [id2, setId2] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const analyzed = resumes.filter((r) => r.score != null);
  const handleCompare = async () => {
    if (!id1 || !id2 || id1 === id2) return toast.error("Select two different analyzed resumes");
    setLoading(true);
    try { const { data } = await API.get(`/resume/compare?id1=${id1}&id2=${id2}`); setResult(data); } catch (err) { toast.error("Failed"); } finally { setLoading(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="font-heading flex items-center gap-2"><GitCompareArrows className="w-5 h-5 text-blue-600" />Compare Resumes</DialogTitle></DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-sm">Resume A</Label><Select value={id1} onValueChange={setId1}><SelectTrigger className="mt-1.5" data-testid="compare-resume-a"><SelectValue placeholder="Select..." /></SelectTrigger><SelectContent>{analyzed.map((r) => <SelectItem key={r.id} value={r.id}>{r.title} ({r.score})</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="text-sm">Resume B</Label><Select value={id2} onValueChange={setId2}><SelectTrigger className="mt-1.5" data-testid="compare-resume-b"><SelectValue placeholder="Select..." /></SelectTrigger><SelectContent>{analyzed.map((r) => <SelectItem key={r.id} value={r.id}>{r.title} ({r.score})</SelectItem>)}</SelectContent></Select></div>
          </div>
          <Button onClick={handleCompare} disabled={loading} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="compare-btn">{loading ? "Comparing..." : "Compare"}</Button>
          {result && (
            <div className="space-y-3 animate-slide-up">
              <div className="bg-white border rounded-lg p-4 text-center">
                <div className={`text-3xl font-bold font-heading ${result.score_delta > 0 ? "text-emerald-600" : result.score_delta < 0 ? "text-red-600" : "text-slate-500"}`}>
                  {result.score_delta > 0 ? <ArrowUp className="w-5 h-5 inline mr-1" /> : result.score_delta < 0 ? <ArrowDown className="w-5 h-5 inline mr-1" /> : <Minus className="w-5 h-5 inline mr-1" />}{result.score_delta > 0 ? "+" : ""}{result.score_delta} points
                </div>
              </div>
              {result.new_strengths?.length > 0 && <div className="flex flex-wrap gap-1.5">{result.new_strengths.map((s, i) => <Badge key={i} variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">{s}</Badge>)}</div>}
              {result.resolved_weaknesses?.length > 0 && <div className="flex flex-wrap gap-1.5">{result.resolved_weaknesses.map((w, i) => <Badge key={i} variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200 line-through">{w}</Badge>)}</div>}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---- Main Page ---- */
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
  const [previewResume, setPreviewResume] = useState(null);

  const loadResumes = useCallback(() => { API.get("/resume").then(({ data }) => setResumes(data)).catch(() => {}); }, []);
  useEffect(() => { loadResumes(); }, [loadResumes]);

  const handleTextUpload = async () => {
    if (!textContent.trim()) return toast.error("Enter resume content");
    setUploading(true);
    try {
      await API.post("/resume/upload-text", { content: textContent, title: textTitle || "Untitled Resume", role_tag: roleTag });
      toast.success("Uploaded!"); setTextContent(""); setTextTitle(""); setRoleTag(""); loadResumes();
    } catch (err) { toast.error(err.response?.data?.detail || "Failed"); } finally { setUploading(false); }
  };
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]; if (!file) return; setUploading(true);
    const fd = new FormData(); fd.append("file", file);
    try { await API.post("/resume/upload-file", fd, { headers: { "Content-Type": "multipart/form-data" } }); toast.success("Uploaded!"); loadResumes(); } catch (err) { toast.error(err.response?.data?.detail || "Failed"); } finally { setUploading(false); e.target.value = ""; }
  };
  const handleAnalyze = async (id) => { setAnalyzingId(id); try { const { data } = await API.post(`/resume/${id}/analyze`, { model: selectedModel }); setSelectedResume(data); toast.success("Done!"); loadResumes(); } catch (err) { toast.error("Failed"); } finally { setAnalyzingId(null); } };
  const handleDelete = async (id) => { try { await API.delete(`/resume/${id}`); toast.success("Deleted"); if (selectedResume?.id === id) setSelectedResume(null); loadResumes(); } catch { toast.error("Failed"); } };
  const handleSetDefault = async (id) => { try { await API.patch(`/resume/${id}/set-default`); toast.success("Default set"); loadResumes(); } catch { toast.error("Failed"); } };
  const handleExport = async (id, title) => { try { const r = await API.get(`/resume/${id}/export-pdf`, { responseType: "blob" }); const url = URL.createObjectURL(new Blob([r.data])); const a = document.createElement("a"); a.href = url; a.download = `${title || "resume"}.html`; a.click(); URL.revokeObjectURL(url); } catch { toast.error("Failed"); } };

  const analyzedCount = resumes.filter((r) => r.score != null).length;

  // Group by role
  const grouped = {};
  resumes.forEach((r) => { const tag = r.role_tag || "Untagged"; grouped[tag] = grouped[tag] || []; grouped[tag].push(r); });
  const roleKeys = Object.keys(grouped).sort((a, b) => a === "Untagged" ? 1 : b === "Untagged" ? -1 : a.localeCompare(b));

  return (
    <div className="space-y-6 animate-fade-in" data-testid="resume-page">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div><h1 className="text-2xl font-bold text-slate-900 font-heading">Resume Manager</h1><p className="text-slate-500 mt-1 text-sm">Upload, analyze, optimize, and manage all resume versions</p></div>
        <div className="flex items-center gap-2">
          {analyzedCount >= 2 && <Button variant="outline" onClick={() => setCompareOpen(true)} className="border-slate-300 text-sm" data-testid="open-compare-btn"><GitCompareArrows className="w-4 h-4 mr-1.5" />Compare</Button>}
        </div>
      </div>
      <ComparePanel resumes={resumes} open={compareOpen} onClose={() => setCompareOpen(false)} />
      <ResumePreview resume={previewResume} open={!!previewResume} onClose={() => setPreviewResume(null)} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {/* Upload */}
          <Tabs defaultValue="text" className="bg-white border border-slate-200 rounded-lg p-5">
            <TabsList className="mb-4">
              <TabsTrigger value="text" data-testid="tab-paste-text"><FileText className="w-4 h-4 mr-1.5" />Paste Text</TabsTrigger>
              <TabsTrigger value="file" data-testid="tab-upload-file"><Upload className="w-4 h-4 mr-1.5" />Upload File</TabsTrigger>
            </TabsList>
            <TabsContent value="text" className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Input value={textTitle} onChange={(e) => setTextTitle(e.target.value)} placeholder="Resume title" data-testid="resume-title-input" />
                <Input value={roleTag} onChange={(e) => setRoleTag(e.target.value)} placeholder="Role tag (e.g. SDE, PM, Consulting)" data-testid="resume-role-tag-input" />
              </div>
              <Textarea value={textContent} onChange={(e) => setTextContent(e.target.value)} placeholder="Paste your resume content here..." rows={8} className="resize-none font-mono text-sm" data-testid="resume-text-input" />
              <Button onClick={handleTextUpload} disabled={uploading} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="upload-text-btn">{uploading ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Uploading...</> : "Upload Resume"}</Button>
            </TabsContent>
            <TabsContent value="file">
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-lg p-8 cursor-pointer transition-colors" data-testid="file-dropzone">
                <Upload className="w-8 h-8 text-slate-400 mb-3" strokeWidth={1.5} /><span className="text-sm font-medium text-slate-600 mb-1">Click to upload</span><span className="text-xs text-slate-400">PDF, DOCX, or TXT — formatting preserved</span>
                <input type="file" accept=".pdf,.docx,.txt" onChange={handleFileUpload} className="hidden" data-testid="file-input" /></label>
            </TabsContent>
          </Tabs>

          {/* Model Selector */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900 font-heading mb-3">AI Model</h3>
            <RadioGroup value={selectedModel} onValueChange={setSelectedModel} className="grid grid-cols-3 gap-3" data-testid="model-selector">
              {MODELS.map((m) => (
                <label key={m.id} className={`flex items-center gap-2 p-2.5 border rounded-lg cursor-pointer transition-all ${selectedModel === m.id ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500" : "border-slate-200 hover:border-slate-300"}`} data-testid={`model-option-${m.id}`}>
                  <RadioGroupItem value={m.id} /><div><div className="text-sm font-medium text-slate-900">{m.label}</div><div className="text-xs text-slate-500">{m.provider}</div></div></label>))}
            </RadioGroup>
          </div>

          {/* ===== ROLE-GROUPED RESUME DASHBOARD ===== */}
          <div className="bg-white border border-slate-200 rounded-lg p-5" data-testid="resume-role-dashboard">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-900 font-heading">Your Resumes</h3>
              <Badge variant="outline" className="text-xs">{resumes.length} total across {roleKeys.length} {roleKeys.length === 1 ? "role" : "roles"}</Badge>
            </div>

            {resumes.length === 0 ? (
              <div className="text-center py-10"><FolderOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" strokeWidth={1.5} /><p className="text-slate-500 font-medium">No resumes yet</p><p className="text-sm text-slate-400 mt-1">Upload your first resume above</p></div>
            ) : (
              <Accordion type="multiple" defaultValue={roleKeys} className="space-y-3">
                {roleKeys.map((role) => {
                  const items = grouped[role];
                  const defaultResume = items.find((r) => r.is_default);
                  const originals = items.filter((r) => !r.parent_resume_id);
                  const optimized = items.filter((r) => r.parent_resume_id);
                  return (
                    <AccordionItem key={role} value={role} className="border border-slate-200 rounded-lg overflow-hidden data-[state=open]:bg-white">
                      <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-slate-50">
                        <div className="flex items-center gap-3 w-full">
                          <div className="w-9 h-9 rounded-lg bg-violet-50 flex items-center justify-center flex-shrink-0"><Tag className="w-4 h-4 text-violet-600" strokeWidth={1.5} /></div>
                          <div className="flex-1 text-left">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">{role}</span>
                              <Badge variant="outline" className="text-xs">{items.length} version{items.length !== 1 ? "s" : ""}</Badge>
                            </div>
                            {defaultResume && (
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                <span className="text-xs text-slate-500">Default: <span className="text-slate-700 font-medium">{defaultResume.title}</span></span>
                                {defaultResume.score != null && <span className="text-xs text-blue-600 font-medium ml-1">({defaultResume.score}/100)</span>}
                              </div>
                            )}
                            {!defaultResume && <span className="text-xs text-amber-600 mt-0.5 block">No default set</span>}
                          </div>
                          <div className="flex items-center gap-3 mr-2 text-xs text-slate-400">
                            <span>{originals.length} original{originals.length !== 1 ? "s" : ""}</span>
                            {optimized.length > 0 && <span className="text-emerald-600">{optimized.length} optimized</span>}
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        <div className="space-y-2 mt-1">
                          {items.map((r) => (
                            <div key={r.id} className={`flex items-center justify-between p-3 border rounded-lg transition-all duration-200 ${r.is_default ? "border-amber-300 bg-amber-50/30" : selectedResume?.id === r.id ? "border-blue-300 bg-blue-50/30" : "border-slate-200 hover:border-slate-300"}`} data-testid={`resume-item-${r.id}`}>
                              <div className="flex-1 min-w-0 mr-3 cursor-pointer" onClick={() => setSelectedResume(r)}>
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium text-slate-900 truncate">{r.title || "Untitled"}</span>
                                  {r.is_default && <Badge className="text-xs bg-amber-100 text-amber-800 border-amber-300 gap-0.5"><Star className="w-2.5 h-2.5 fill-amber-600" />Default</Badge>}
                                </div>
                                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                  {r.score != null && <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">{r.score}/100</Badge>}
                                  {r.version_type === "system_generated" && <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">AI Optimized</Badge>}
                                  {r.version_type === "user_edited" && <Badge variant="outline" className="text-xs bg-cyan-50 text-cyan-700 border-cyan-200">User Edited</Badge>}
                                  {r.parent_resume_id && <Badge variant="outline" className="text-xs bg-slate-50 text-slate-500">v{r.version_number}</Badge>}
                                  {!r.parent_resume_id && <Badge variant="outline" className="text-xs bg-slate-50 text-slate-500">Original</Badge>}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <Button size="sm" variant="ghost" onClick={() => setPreviewResume(r)} title="Preview" className="h-8 w-8 p-0" data-testid={`preview-btn-${r.id}`}><Eye className="w-3.5 h-3.5 text-slate-500" /></Button>
                                <Button size="sm" onClick={() => handleAnalyze(r.id)} disabled={analyzingId === r.id} className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-8" data-testid={`analyze-btn-${r.id}`}>
                                  {analyzingId === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Brain className="w-3 h-3 mr-1" />Analyze</>}</Button>
                                <Button size="sm" variant="outline" onClick={() => navigate(`/resume/optimizer/${r.id}`)} className="text-xs border-slate-300 h-8" data-testid={`optimize-btn-${r.id}`}><Zap className="w-3 h-3 mr-1" />Optimize</Button>
                                <Button size="sm" variant="ghost" onClick={() => handleSetDefault(r.id)} title="Set default" className="h-8 w-8 p-0" data-testid={`default-btn-${r.id}`}><Star className={`w-3.5 h-3.5 ${r.is_default ? "text-amber-500 fill-amber-500" : "text-slate-300 hover:text-amber-400"}`} /></Button>
                                <Button size="sm" variant="ghost" onClick={() => handleExport(r.id, r.title)} title="Export" className="h-8 w-8 p-0" data-testid={`export-btn-${r.id}`}><Download className="w-3.5 h-3.5 text-slate-400" /></Button>
                                <Button size="sm" variant="ghost" onClick={() => handleDelete(r.id)} className="h-8 w-8 p-0 text-red-400 hover:text-red-600 hover:bg-red-50" data-testid={`delete-resume-${r.id}`}><Trash2 className="w-3 h-3" /></Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            )}
          </div>
        </div>

        {/* Analysis Sidebar */}
        <div className="lg:col-span-1">
          {selectedResume?.feedback ? (
            <div className="bg-white border border-slate-200 rounded-lg p-5 sticky top-20 space-y-4 animate-slide-up" data-testid="analysis-results">
              <h3 className="text-sm font-semibold text-slate-900 font-heading">Analysis Results</h3>
              <div className="text-center"><div className="text-4xl font-bold text-blue-600 font-heading">{selectedResume.feedback.score}</div><div className="text-xs text-slate-500 mt-1">out of 100</div><Progress value={selectedResume.feedback.score} className="mt-2 h-2" /></div>
              {selectedResume.feedback.summary && <p className="text-sm text-slate-600 bg-slate-50 rounded-md p-3">{selectedResume.feedback.summary}</p>}
              <div><Label className="text-xs font-semibold text-emerald-700 flex items-center gap-1 mb-2"><CheckCircle className="w-3.5 h-3.5" />Strengths</Label><ul className="space-y-1">{selectedResume.feedback.strengths?.map((s, i) => <li key={i} className="text-sm text-slate-600 pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-emerald-400 before:rounded-full">{s}</li>)}</ul></div>
              <div><Label className="text-xs font-semibold text-red-700 flex items-center gap-1 mb-2"><XCircle className="w-3.5 h-3.5" />Weaknesses</Label><ul className="space-y-1">{selectedResume.feedback.weaknesses?.map((w, i) => <li key={i} className="text-sm text-slate-600 pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-red-400 before:rounded-full">{w}</li>)}</ul></div>
              <div><Label className="text-xs font-semibold text-blue-700 flex items-center gap-1 mb-2"><Lightbulb className="w-3.5 h-3.5" />Improvements</Label><ul className="space-y-1">{selectedResume.feedback.improvements?.map((im, i) => <li key={i} className="text-sm text-slate-600 pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-blue-400 before:rounded-full">{im}</li>)}</ul></div>
              <div className="text-xs text-slate-400">Model: {selectedResume.model_used}</div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg p-5 text-center" data-testid="analysis-placeholder">
              <Brain className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.5} /><p className="text-sm text-slate-500 font-medium">Select a resume and click Analyze</p><p className="text-xs text-slate-400 mt-1">Or click the eye icon to preview formatting</p></div>
          )}
        </div>
      </div>
    </div>
  );
}
