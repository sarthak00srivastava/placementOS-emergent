import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import API from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Briefcase, FileText, Building2, TrendingUp, ArrowRight, Clock, Tag, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const STATUS_COLORS = { Applied: "#3B82F6", OA: "#F59E0B", Interview: "#8B5CF6", Offer: "#10B981", Rejected: "#EF4444" };
const STATUS_BG = {
  Applied: "bg-blue-50 text-blue-700 border-blue-200", OA: "bg-amber-50 text-amber-700 border-amber-200",
  Interview: "bg-violet-50 text-violet-700 border-violet-200", Offer: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => { API.get("/dashboard").then(({ data }) => setData(data)).catch(() => {}).finally(() => setLoading(false)); }, []);

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;

  const pieData = data?.status_breakdown ? Object.entries(data.status_breakdown).map(([name, value]) => ({ name, value })) : [];
  const roleGroups = data?.resumes_by_role || {};
  const roleKeys = Object.keys(roleGroups);
  const filteredRoles = roleFilter === "all" ? roleKeys : roleKeys.filter((k) => k === roleFilter);

  return (
    <div className="space-y-6 animate-fade-in" data-testid="dashboard-page">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 font-heading" data-testid="dashboard-welcome">Welcome back, {user?.name?.split(" ")[0] || "there"}</h1>
        <p className="text-slate-500 mt-1 text-sm">Your placement journey overview</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" data-testid="stat-total-apps">
          <div className="flex items-center justify-between mb-3"><span className="text-xs font-semibold tracking-wider uppercase text-slate-500">Applications</span><Briefcase className="w-4 h-4 text-blue-500" strokeWidth={1.5} /></div>
          <div className="text-3xl font-bold text-slate-900 font-heading">{data?.total_applications || 0}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" data-testid="stat-resumes">
          <div className="flex items-center justify-between mb-3"><span className="text-xs font-semibold tracking-wider uppercase text-slate-500">Resumes</span><FileText className="w-4 h-4 text-blue-500" strokeWidth={1.5} /></div>
          <div className="text-3xl font-bold text-slate-900 font-heading">{data?.total_resumes || 0}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" data-testid="stat-resume-score">
          <div className="flex items-center justify-between mb-3"><span className="text-xs font-semibold tracking-wider uppercase text-slate-500">Resume Score</span><TrendingUp className="w-4 h-4 text-blue-500" strokeWidth={1.5} /></div>
          <div className="text-3xl font-bold text-slate-900 font-heading">{data?.latest_resume_score ?? "—"}<span className="text-lg text-slate-400">{data?.latest_resume_score != null ? "/100" : ""}</span></div>
          {data?.latest_resume_score != null && <Progress value={data.latest_resume_score} className="mt-2 h-1.5" />}
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" data-testid="stat-offers">
          <div className="flex items-center justify-between mb-3"><span className="text-xs font-semibold tracking-wider uppercase text-slate-500">Offers</span><Building2 className="w-4 h-4 text-emerald-500" strokeWidth={1.5} /></div>
          <div className="text-3xl font-bold text-emerald-600 font-heading">{data?.status_breakdown?.Offer || 0}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1 bg-white border border-slate-200 rounded-lg p-5" data-testid="status-breakdown-chart">
          <h3 className="text-sm font-semibold text-slate-900 font-heading mb-4">Status Breakdown</h3>
          {pieData.length > 0 ? (
            <div>
              <div className="h-48"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value" paddingAngle={2}>
                {pieData.map((entry) => <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || "#94A3B8"} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div>
              <div className="flex flex-wrap gap-2 mt-2 justify-center">{pieData.map((e) => <div key={e.name} className="flex items-center gap-1.5 text-xs text-slate-600"><div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[e.name] || "#94A3B8" }} />{e.name} ({e.value})</div>)}</div>
            </div>
          ) : <p className="text-sm text-slate-400 text-center py-8">No applications yet</p>}
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5" data-testid="recent-applications">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 font-heading">Recent Applications</h3>
            <Link to="/applications"><Button variant="ghost" size="sm" className="text-blue-600 text-xs">View all <ArrowRight className="w-3 h-3 ml-1" /></Button></Link>
          </div>
          {data?.recent_applications?.length > 0 ? (
            <div className="space-y-3">{data.recent_applications.map((app) => (
              <div key={app.id} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                <div><div className="text-sm font-medium text-slate-900">{app.company}</div><div className="text-xs text-slate-500">{app.role}</div></div>
                <div className="flex items-center gap-3"><Badge variant="outline" className={`text-xs ${STATUS_BG[app.status] || ""}`}>{app.status}</Badge><span className="text-xs text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" />{app.date_applied}</span></div>
              </div>
            ))}</div>
          ) : <p className="text-sm text-slate-400 text-center py-8">No applications yet. <Link to="/applications" className="text-blue-600 hover:underline">Add one</Link></p>}
        </div>
      </div>

      {/* Resumes grouped by role */}
      {roleKeys.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-5" data-testid="resumes-by-role">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 font-heading">Resumes by Role</h3>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">{Object.values(roleGroups).flat().length} total</Badge>
              {roleKeys.length > 1 && (
                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger className="w-36 h-8 text-xs" data-testid="dashboard-role-filter"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="all">All Roles</SelectItem>{roleKeys.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                </Select>
              )}
            </div>
          </div>
          <div className="space-y-4">
            {filteredRoles.map((role) => {
              const items = roleGroups[role];
              const def = items.find((r) => r.is_default);
              const origCount = items.filter((r) => r.version_type === "original" || !r.version_type).length;
              const optCount = items.filter((r) => r.version_type === "system_generated").length;
              const editCount = items.filter((r) => r.version_type === "user_edited").length;
              return (
                <div key={role} className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-violet-50 flex items-center justify-center"><Tag className="w-4 h-4 text-violet-600" /></div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{role}</div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span>{items.length} version{items.length !== 1 ? "s" : ""}</span>
                          {origCount > 0 && <span>• {origCount} original</span>}
                          {optCount > 0 && <span className="text-emerald-600">• {optCount} AI optimized</span>}
                          {editCount > 0 && <span className="text-cyan-600">• {editCount} user edited</span>}
                        </div>
                      </div>
                    </div>
                    {def && <Badge className="text-xs bg-amber-50 text-amber-700 border-amber-200 gap-1"><Star className="w-2.5 h-2.5 fill-amber-500" />{def.title} {def.score != null && `(${def.score}/100)`}</Badge>}
                    {!def && <Badge variant="outline" className="text-xs text-amber-600 border-amber-200">No default</Badge>}
                  </div>
                  <div className="px-4 py-2.5 flex flex-wrap gap-2">
                    {items.map((r) => (
                      <Link key={r.id} to="/resume" className={`flex items-center gap-2 px-3 py-2 border rounded-lg text-xs transition-all hover:border-blue-300 ${r.is_default ? "border-amber-300 bg-amber-50/40" : "border-slate-200"}`}>
                        {r.is_default && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
                        <span className="font-medium text-slate-800">{r.title || "Untitled"}</span>
                        {r.score != null && <Badge variant="outline" className="text-xs py-0 px-1">{r.score}</Badge>}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link to="/resume" className="bg-white border border-slate-200 rounded-lg p-5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 group" data-testid="quick-action-resume"><FileText className="w-5 h-5 text-blue-600 mb-2" strokeWidth={1.5} /><div className="text-sm font-medium text-slate-900 group-hover:text-blue-600 transition-colors">Analyze Resume</div><div className="text-xs text-slate-500 mt-1">Upload and get AI feedback</div></Link>
        <Link to="/applications" className="bg-white border border-slate-200 rounded-lg p-5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 group" data-testid="quick-action-apps"><Briefcase className="w-5 h-5 text-blue-600 mb-2" strokeWidth={1.5} /><div className="text-sm font-medium text-slate-900 group-hover:text-blue-600 transition-colors">Track Application</div><div className="text-xs text-slate-500 mt-1">Add a new job application</div></Link>
        <Link to="/companies" className="bg-white border border-slate-200 rounded-lg p-5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 group" data-testid="quick-action-companies"><Building2 className="w-5 h-5 text-blue-600 mb-2" strokeWidth={1.5} /><div className="text-sm font-medium text-slate-900 group-hover:text-blue-600 transition-colors">Company Prep</div><div className="text-xs text-slate-500 mt-1">Prepare for target companies</div></Link>
      </div>
    </div>
  );
}
