import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import API from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { User, Mail, GraduationCap, BookOpen, Calendar, Award, Save } from "lucide-react";

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || "",
    college: user?.college || "",
    branch: user?.branch || "",
    year: user?.year || "",
    cgpa: user?.cgpa ?? "",
  });
  const [saving, setSaving] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...form, cgpa: form.cgpa !== "" ? parseFloat(form.cgpa) : null };
      const { data } = await API.patch("/profile", payload);
      setUser(data);
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in" data-testid="profile-page">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 font-heading">Profile</h1>
        <p className="text-slate-500 mt-1 text-sm">Manage your account details</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-100">
          {user?.picture ? (
            <img src={user.picture} alt="" className="w-16 h-16 rounded-full" />
          ) : (
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
              <span className="text-2xl font-bold text-blue-700">{user?.name?.charAt(0)?.toUpperCase() || "U"}</span>
            </div>
          )}
          <div>
            <div className="text-lg font-semibold text-slate-900 font-heading">{user?.name || "User"}</div>
            <div className="text-sm text-slate-500 flex items-center gap-1"><Mail className="w-3.5 h-3.5" />{user?.email}</div>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline" className="text-xs">{user?.auth_type === "google" ? "Google Account" : "Email Account"}</Badge>
              <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">{user?.role}</Badge>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <Label className="text-sm text-slate-700 flex items-center gap-1.5"><User className="w-3.5 h-3.5" />Full Name</Label>
            <Input value={form.name} onChange={update("name")} className="mt-1.5" data-testid="profile-name-input" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm text-slate-700 flex items-center gap-1.5"><GraduationCap className="w-3.5 h-3.5" />College</Label>
              <Input value={form.college} onChange={update("college")} placeholder="Your college" className="mt-1.5" data-testid="profile-college-input" />
            </div>
            <div>
              <Label className="text-sm text-slate-700 flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5" />Branch</Label>
              <Input value={form.branch} onChange={update("branch")} placeholder="e.g. CSE" className="mt-1.5" data-testid="profile-branch-input" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm text-slate-700 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" />Year</Label>
              <Input value={form.year} onChange={update("year")} placeholder="e.g. 4th" className="mt-1.5" data-testid="profile-year-input" />
            </div>
            <div>
              <Label className="text-sm text-slate-700 flex items-center gap-1.5"><Award className="w-3.5 h-3.5" />CGPA</Label>
              <Input type="number" step="0.01" min="0" max="10" value={form.cgpa} onChange={update("cgpa")} placeholder="e.g. 8.5" className="mt-1.5" data-testid="profile-cgpa-input" />
            </div>
          </div>
          <Button onClick={handleSave} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="save-profile-btn">
            <Save className="w-4 h-4 mr-1.5" /> {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}
