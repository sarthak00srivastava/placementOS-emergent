import { useState, useEffect, useCallback } from "react";
import API from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { FileText, Upload, Trash2, Brain, CheckCircle, XCircle, Lightbulb, Loader2 } from "lucide-react";

const MODELS = [
  { id: "gpt-5.2", label: "GPT-5.2", provider: "OpenAI", color: "bg-green-50 border-green-200 text-green-700" },
  { id: "claude-sonnet-4.5", label: "Claude Sonnet 4.5", provider: "Anthropic", color: "bg-orange-50 border-orange-200 text-orange-700" },
  { id: "gemini-3-flash", label: "Gemini 3 Flash", provider: "Google", color: "bg-blue-50 border-blue-200 text-blue-700" },
];

export default function ResumePage() {
  const [resumes, setResumes] = useState([]);
  const [selectedModel, setSelectedModel] = useState("gpt-5.2");
  const [textContent, setTextContent] = useState("");
  const [textTitle, setTextTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [selectedResume, setSelectedResume] = useState(null);

  const loadResumes = useCallback(() => {
    API.get("/resume").then(({ data }) => setResumes(data)).catch(() => {});
  }, []);

  useEffect(() => { loadResumes(); }, [loadResumes]);

  const handleTextUpload = async () => {
    if (!textContent.trim()) return toast.error("Please enter resume content");
    setUploading(true);
    try {
      await API.post("/resume/upload-text", { content: textContent, title: textTitle || "Untitled Resume" });
      toast.success("Resume uploaded!");
      setTextContent("");
      setTextTitle("");
      loadResumes();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      await API.post("/resume/upload-file", formData, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("File uploaded and text extracted!");
      loadResumes();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleAnalyze = async (resumeId) => {
    setAnalyzingId(resumeId);
    try {
      const { data } = await API.post(`/resume/${resumeId}/analyze`, { model: selectedModel });
      setSelectedResume(data);
      toast.success("Analysis complete!");
      loadResumes();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Analysis failed");
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleDelete = async (id) => {
    try {
      await API.delete(`/resume/${id}`);
      toast.success("Deleted");
      if (selectedResume?.id === id) setSelectedResume(null);
      loadResumes();
    } catch (err) {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in" data-testid="resume-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 font-heading">Resume Analyzer</h1>
        <p className="text-slate-500 mt-1 text-sm">Upload your resume and get AI-powered feedback</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Tabs defaultValue="text" className="bg-white border border-slate-200 rounded-lg p-5">
            <TabsList className="mb-4">
              <TabsTrigger value="text" data-testid="tab-paste-text"><FileText className="w-4 h-4 mr-1.5" />Paste Text</TabsTrigger>
              <TabsTrigger value="file" data-testid="tab-upload-file"><Upload className="w-4 h-4 mr-1.5" />Upload File</TabsTrigger>
            </TabsList>
            <TabsContent value="text" className="space-y-3">
              <Input value={textTitle} onChange={(e) => setTextTitle(e.target.value)} placeholder="Resume title (optional)" data-testid="resume-title-input" />
              <Textarea value={textContent} onChange={(e) => setTextContent(e.target.value)} placeholder="Paste your resume content here..." rows={8} className="resize-none" data-testid="resume-text-input" />
              <Button onClick={handleTextUpload} disabled={uploading} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="upload-text-btn">
                {uploading ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Uploading...</> : "Upload Resume"}
              </Button>
            </TabsContent>
            <TabsContent value="file">
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-lg p-8 cursor-pointer transition-colors" data-testid="file-dropzone">
                <Upload className="w-8 h-8 text-slate-400 mb-3" strokeWidth={1.5} />
                <span className="text-sm font-medium text-slate-600 mb-1">Click to upload a file</span>
                <span className="text-xs text-slate-400">PDF, DOCX, or TXT</span>
                <input type="file" accept=".pdf,.docx,.txt" onChange={handleFileUpload} className="hidden" data-testid="file-input" />
              </label>
              {uploading && <div className="flex items-center gap-2 mt-3 text-sm text-blue-600"><Loader2 className="w-4 h-4 animate-spin" />Processing file...</div>}
            </TabsContent>
          </Tabs>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900 font-heading mb-3">Choose AI Model</h3>
            <RadioGroup value={selectedModel} onValueChange={setSelectedModel} className="grid grid-cols-1 sm:grid-cols-3 gap-3" data-testid="model-selector">
              {MODELS.map((m) => (
                <label key={m.id} className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-all duration-200 ${selectedModel === m.id ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500" : "border-slate-200 hover:border-slate-300"}`} data-testid={`model-option-${m.id}`}>
                  <RadioGroupItem value={m.id} />
                  <div>
                    <div className="text-sm font-medium text-slate-900">{m.label}</div>
                    <div className="text-xs text-slate-500">{m.provider}</div>
                  </div>
                </label>
              ))}
            </RadioGroup>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900 font-heading mb-3">Your Resumes</h3>
            {resumes.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">No resumes yet. Upload one above.</p>
            ) : (
              <div className="space-y-3">
                {resumes.map((r) => (
                  <div key={r.id} className={`flex items-center justify-between p-3 border rounded-lg transition-all duration-200 ${selectedResume?.id === r.id ? "border-blue-300 bg-blue-50/50" : "border-slate-200 hover:border-slate-300"}`} data-testid={`resume-item-${r.id}`}>
                    <div className="flex-1 min-w-0 mr-3 cursor-pointer" onClick={() => setSelectedResume(r)}>
                      <div className="text-sm font-medium text-slate-900 truncate">{r.title || "Untitled"}</div>
                      <div className="flex items-center gap-2 mt-1">
                        {r.score != null && <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">{r.score}/100</Badge>}
                        {r.model_used && <Badge variant="outline" className="text-xs">{r.model_used}</Badge>}
                        {r.filename && <Badge variant="outline" className="text-xs bg-slate-50">{r.filename}</Badge>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" onClick={() => handleAnalyze(r.id)} disabled={analyzingId === r.id} className="bg-blue-600 hover:bg-blue-700 text-white text-xs" data-testid={`analyze-btn-${r.id}`}>
                        {analyzingId === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Brain className="w-3 h-3 mr-1" />Analyze</>}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(r.id)} className="text-red-500 hover:text-red-700 hover:bg-red-50" data-testid={`delete-resume-${r.id}`}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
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
              <div className="text-center">
                <div className="text-4xl font-bold text-blue-600 font-heading">{selectedResume.feedback.score}</div>
                <div className="text-xs text-slate-500 mt-1">out of 100</div>
                <Progress value={selectedResume.feedback.score} className="mt-2 h-2" />
              </div>
              {selectedResume.feedback.summary && <p className="text-sm text-slate-600 bg-slate-50 rounded-md p-3">{selectedResume.feedback.summary}</p>}
              <div>
                <Label className="text-xs font-semibold text-emerald-700 flex items-center gap-1 mb-2"><CheckCircle className="w-3.5 h-3.5" />Strengths</Label>
                <ul className="space-y-1">{selectedResume.feedback.strengths?.map((s, i) => <li key={i} className="text-sm text-slate-600 pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-emerald-400 before:rounded-full">{s}</li>)}</ul>
              </div>
              <div>
                <Label className="text-xs font-semibold text-red-700 flex items-center gap-1 mb-2"><XCircle className="w-3.5 h-3.5" />Weaknesses</Label>
                <ul className="space-y-1">{selectedResume.feedback.weaknesses?.map((w, i) => <li key={i} className="text-sm text-slate-600 pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-red-400 before:rounded-full">{w}</li>)}</ul>
              </div>
              <div>
                <Label className="text-xs font-semibold text-blue-700 flex items-center gap-1 mb-2"><Lightbulb className="w-3.5 h-3.5" />Improvements</Label>
                <ul className="space-y-1">{selectedResume.feedback.improvements?.map((im, i) => <li key={i} className="text-sm text-slate-600 pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-blue-400 before:rounded-full">{im}</li>)}</ul>
              </div>
              <div className="text-xs text-slate-400">Analyzed with: {selectedResume.model_used}</div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg p-5 text-center" data-testid="analysis-placeholder">
              <Brain className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-slate-500 font-medium">Select a resume and click Analyze</p>
              <p className="text-xs text-slate-400 mt-1">AI will review structure, keywords, and suggest improvements</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
