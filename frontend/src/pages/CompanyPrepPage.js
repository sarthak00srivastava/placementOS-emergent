import { useState, useEffect, useCallback } from "react";
import API from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Building2, Trash2, Lock } from "lucide-react";

const DIFF_BG = {
  Easy: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  Hard: "bg-red-50 text-red-700 border-red-200",
};

export default function CompanyPrepPage() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: "", role_types: "", prep_material: "", difficulty: "Medium" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    API.get("/companies").then(({ data }) => setCompanies(data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const adminCompanies = companies.filter((c) => c.is_admin_seeded);
  const userCompanies = companies.filter((c) => !c.is_admin_seeded);

  const handleAdd = async () => {
    if (!form.name) return toast.error("Company name is required");
    setSaving(true);
    try {
      await API.post("/companies", { ...form, role_types: form.role_types.split(",").map((r) => r.trim()).filter(Boolean) });
      toast.success("Company added");
      setDialogOpen(false);
      setForm({ name: "", role_types: "", prep_material: "", difficulty: "Medium" });
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try { await API.delete(`/companies/${id}`); toast.success("Deleted"); load(); } catch (err) { toast.error(err.response?.data?.detail || "Delete failed"); }
  };

  const CompanyList = ({ items, showDelete }) => (
    items.length === 0 ? (
      <p className="text-sm text-slate-400 text-center py-8">No companies in this section</p>
    ) : (
      <Accordion type="multiple" className="space-y-2">
        {items.map((c) => (
          <AccordionItem key={c.id} value={c.id} className="border border-slate-200 rounded-lg px-4 data-[state=open]:bg-white">
            <AccordionTrigger className="hover:no-underline py-3">
              <div className="flex items-center gap-3 text-left">
                <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-4 h-4 text-blue-600" strokeWidth={1.5} />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-900">{c.name}</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge variant="outline" className={`text-xs ${DIFF_BG[c.difficulty] || ""}`}>{c.difficulty}</Badge>
                    {c.is_admin_seeded && <Lock className="w-3 h-3 text-slate-400" />}
                  </div>
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pb-4">
              {c.role_types?.length > 0 && (
                <div className="mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Roles:</span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">{c.role_types.map((r, i) => <Badge key={i} variant="outline" className="text-xs">{r}</Badge>)}</div>
                </div>
              )}
              {c.prep_material && (
                <div className="mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Prep Material:</span>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed whitespace-pre-wrap">{c.prep_material}</p>
                </div>
              )}
              {showDelete && (
                <Button size="sm" variant="ghost" onClick={() => handleDelete(c.id)} className="text-red-500 hover:text-red-700 hover:bg-red-50 mt-2" data-testid={`delete-company-${c.id}`}>
                  <Trash2 className="w-3 h-3 mr-1" /> Delete
                </Button>
              )}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    )
  );

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6 animate-fade-in" data-testid="company-prep-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-heading">Company Prep</h1>
          <p className="text-slate-500 mt-1 text-sm">Prepare for target companies with curated materials</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="add-company-btn"><Plus className="w-4 h-4 mr-1.5" /> Add Company</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle className="font-heading">Add Company Notes</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-2">
              <div><Label className="text-sm text-slate-700">Company Name</Label><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Accenture" className="mt-1.5" data-testid="company-name-input" /></div>
              <div><Label className="text-sm text-slate-700">Role Types (comma-separated)</Label><Input value={form.role_types} onChange={(e) => setForm((f) => ({ ...f, role_types: e.target.value }))} placeholder="e.g. SDE, Analyst" className="mt-1.5" data-testid="company-roles-input" /></div>
              <div><Label className="text-sm text-slate-700">Difficulty</Label>
                <Select value={form.difficulty} onValueChange={(v) => setForm((f) => ({ ...f, difficulty: v }))}>
                  <SelectTrigger className="mt-1.5" data-testid="company-difficulty-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Easy">Easy</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="Hard">Hard</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label className="text-sm text-slate-700">Prep Material</Label><Textarea value={form.prep_material} onChange={(e) => setForm((f) => ({ ...f, prep_material: e.target.value }))} placeholder="Interview tips, topics to study..." rows={4} className="mt-1.5 resize-none" data-testid="company-prep-input" /></div>
              <Button onClick={handleAdd} disabled={saving} className="w-full bg-blue-600 hover:bg-blue-700 text-white" data-testid="save-company-btn">{saving ? "Saving..." : "Add Company"}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="all" className="bg-white border border-slate-200 rounded-lg p-5">
        <TabsList className="mb-4">
          <TabsTrigger value="all" data-testid="tab-all-companies">All Companies ({companies.length})</TabsTrigger>
          <TabsTrigger value="curated" data-testid="tab-curated">Curated ({adminCompanies.length})</TabsTrigger>
          <TabsTrigger value="mine" data-testid="tab-my-notes">My Notes ({userCompanies.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="all"><CompanyList items={companies} showDelete={false} /></TabsContent>
        <TabsContent value="curated"><CompanyList items={adminCompanies} showDelete={false} /></TabsContent>
        <TabsContent value="mine"><CompanyList items={userCompanies} showDelete /></TabsContent>
      </Tabs>
    </div>
  );
}
