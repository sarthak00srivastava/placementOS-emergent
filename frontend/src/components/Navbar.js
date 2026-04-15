import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { LayoutDashboard, FileText, Briefcase, Building2, User, LogOut, Menu, Target, Search, UserCheck } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useState } from "react";

const navItems = [
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/resume", label: "Resume", icon: FileText },
  { path: "/applications", label: "Applications", icon: Briefcase },
  { path: "/companies", label: "Companies", icon: Building2 },
  { path: "/skills", label: "Skills", icon: Target },
  { path: "/jd-match", label: "JD Match", icon: Search },
  { path: "/recruiter-sim", label: "Recruiter", icon: UserCheck },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-slate-200" data-testid="navbar">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          <Link to="/dashboard" className="flex items-center gap-2" data-testid="navbar-logo">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Briefcase className="w-4 h-4 text-white" strokeWidth={1.5} />
            </div>
            <span className="font-semibold text-slate-900 text-lg tracking-tight font-heading">PlaceOS</span>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                data-testid={`nav-${item.label.toLowerCase()}`}
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                  location.pathname === item.path
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <item.icon className="w-4 h-4" strokeWidth={1.5} />
                {item.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button className="md:hidden p-2 rounded-md hover:bg-slate-50" onClick={() => setMobileOpen(!mobileOpen)}>
              <Menu className="w-5 h-5 text-slate-600" strokeWidth={1.5} />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-50 transition-all duration-200" data-testid="user-menu-trigger">
                {user?.picture ? (
                  <img src={user.picture} alt="" className="w-7 h-7 rounded-full" />
                ) : (
                  <div className="w-7 h-7 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="text-xs font-medium text-blue-700">{user?.name?.charAt(0)?.toUpperCase() || "U"}</span>
                  </div>
                )}
                <span className="text-sm font-medium text-slate-700 hidden sm:block max-w-[120px] truncate">{user?.name || "User"}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => navigate("/profile")} data-testid="menu-profile">
                  <User className="w-4 h-4 mr-2" strokeWidth={1.5} /> Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={async () => { await logout(); navigate("/", { replace: true }); }} data-testid="menu-logout">
                  <LogOut className="w-4 h-4 mr-2" strokeWidth={1.5} /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-100 py-2 animate-fade-in">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-md text-sm font-medium ${
                  location.pathname === item.path ? "bg-blue-50 text-blue-700" : "text-slate-600"
                }`}
              >
                <item.icon className="w-4 h-4" strokeWidth={1.5} />
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
