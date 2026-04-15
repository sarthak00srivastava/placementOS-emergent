import { useState, useEffect, useCallback } from "react";
import API from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, Briefcase } from "lucide-react";

const STATUSES = ["Applied", "OA", "Interview", "Offer", "Rejected"];
const STATUS_BG = {
  Applied: "bg-blue-50 text-blue-700 border-blue-200",
  OA: "bg-amber-50 text-amber-700 border-amber-200",
  Interview: "bg-violet-50 text-violet-700 border-violet-200",
  Offer: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
};

const emptyForm = { company: "", role: "", status: "Applied", date_applied: "", notes: "" };

export default function ApplicationsPage() {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    API.get("/applications").then(({ data }) => setApps(data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setForm(emptyForm); setEditId(null); setDialogOpen(true); };
  const openEdit = (app) => {
    setForm({ company: app.company, role: app.role, status: app.status, date_applied: app.date_applied || "", notes: app.notes || "" });
    setEditId(app.id);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.company || !form.role) return toast.error("Company and Role are required");
    setSaving(true);
    try {
      if (editId) {
        await API.patch(`/applications/${editId}`, form);
        toast.success("Updated");
      } else {
        await API.post("/applications", form);
        toast.success("Application added");
      }
      setDialogOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try { await API.delete(`/applications/${id}`); toast.success("Deleted"); load(); } catch { toast.error("Delete failed"); }
  };

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: typeof e === "string" ? e : e.target.value }));

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6 animate-fade-in" data-testid="applications-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-heading">Application Tracker</h1>
          <p className="text-slate-500 mt-1 text-sm">Track all your job applications in one place</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openAdd} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="add-application-btn">
              <Plus className="w-4 h-4 mr-1.5" /> Add Application
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="font-heading">{editId ? "Edit Application" : "New Application"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div><Label className="text-sm text-slate-700">Company</Label><Input value={form.company} onChange={update("company")} placeholder="e.g. Google" className="mt-1.5" data-testid="app-company-input" /></div>
              <div><Label className="text-sm text-slate-700">Role</Label><Input value={form.role} onChange={update("role")} placeholder="e.g. SDE Intern" className="mt-1.5" data-testid="app-role-input" /></div>
              <div><Label className="text-sm text-slate-700">Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                  <SelectTrigger className="mt-1.5" data-testid="app-status-select"><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label className="text-sm text-slate-700">Date Applied</Label><Input type="date" value={form.date_applied} onChange={update("date_applied")} className="mt-1.5" data-testid="app-date-input" /></div>
              <div><Label className="text-sm text-slate-700">Notes</Label><Textarea value={form.notes} onChange={update("notes")} placeholder="Optional notes..." rows={3} className="mt-1.5 resize-none" data-testid="app-notes-input" /></div>
              <Button onClick={handleSave} disabled={saving} className="w-full bg-blue-600 hover:bg-blue-700 text-white" data-testid="save-application-btn">
                {saving ? "Saving..." : editId ? "Update" : "Add Application"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {apps.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
          <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-slate-500 font-medium">No applications yet</p>
          <p className="text-sm text-slate-400 mt-1">Click "Add Application" to get started</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden" data-testid="applications-table">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500">Company</TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500">Role</TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500">Status</TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500">Date</TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {apps.map((app) => (
                <TableRow key={app.id} className="hover:bg-slate-50" data-testid={`app-row-${app.id}`}>
                  <TableCell className="font-medium text-slate-900 text-sm">{app.company}</TableCell>
                  <TableCell className="text-slate-600 text-sm">{app.role}</TableCell>
                  <TableCell><Badge variant="outline" className={`text-xs ${STATUS_BG[app.status] || ""}`}>{app.status}</Badge></TableCell>
                  <TableCell className="text-slate-500 text-sm">{app.date_applied}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(app)} className="h-8 w-8 p-0" data-testid={`edit-app-${app.id}`}><Pencil className="w-3.5 h-3.5 text-slate-500" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(app.id)} className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50" data-testid={`delete-app-${app.id}`}><Trash2 className="w-3.5 h-3.5" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
