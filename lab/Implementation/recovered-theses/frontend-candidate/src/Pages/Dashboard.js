import React from "react";
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import "./Dashboard.css";

const icons = {
  overview: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  ),
  npb: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h6l3 4 3-4h4" />
      <path d="M4 17h6l3-4 3 4h4" />
      <circle cx="19" cy="7" r="1.5" />
      <circle cx="19" cy="17" r="1.5" />
    </svg>
  ),
  ps: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" />
      <path d="M9.5 12l1.8 1.8 3.4-3.6" />
    </svg>
  ),
  blocklist: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M6.5 6.5l11 11" />
    </svg>
  ),
  imports: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 16V4" />
      <path d="M7.5 8.5L12 4l4.5 4.5" />
      <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
    </svg>
  ),
  enforcement: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15a3 3 0 100-6 3 3 0 000 6z" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  ),
  signout: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
};

const workspace = [
  ["Overview", "/dashboard", icons.overview, "/dashboard/devices", "Devices"],
  ["Packet Broker", "/dashboard/npb", icons.npb, "/dashboard/npbView", "Packet Broker"],
  ["Policy Server", "/dashboard/ps", icons.ps, "/dashboard/psView", "Policy Server"],
];
const management = [
  ["Blocklist", "/dashboard/blocklist", icons.blocklist, null, "Blocklist"],
  ["CSV imports", "/dashboard/imports", icons.imports, null, "CSV imports"],
  ["Enforcement", "/dashboard/enforcement", icons.enforcement, null, "Enforcement"],
];

export const NetProLogo = ({ className = "netpro-mark" }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true" viewBox="0 0 22 22" fill="none">
    <path d="M20.8795 0H1.1219C0.502293 0 0 0.502293 0 1.1219V10.5297C0 11.1493 0.502293 11.6516 1.1219 11.6516H5.17558V20.8795C5.17522 21.1769 5.29311 21.4623 5.50329 21.6727C5.71347 21.8831 5.99869 22.0014 6.29611 22.0014H15.7039C16.3235 22.0014 16.8258 21.4991 16.8258 20.8795V11.6557H20.8795C21.1769 11.6557 21.4621 11.5375 21.6723 11.327C21.8825 11.1166 22.0004 10.8312 22 10.5338V1.1219C22.0004 0.824482 21.8825 0.539118 21.6723 0.328681C21.4621 0.118244 21.1769 0 20.8795 0ZM1.30042 1.30179H10.3498V10.3512H1.30042V1.30179ZM15.5254 20.701H6.476V11.6557H15.5254V20.701ZM20.6996 10.3512H11.6502V1.30179H20.6996V10.3512Z" fill="white" />
    <path d="M7.44825 7.32455C7.70451 7.56505 8.10542 7.55869 8.35392 7.31018C8.60243 7.06167 8.60879 6.66077 8.36829 6.40451L6.29064 4.32686C6.03588 4.07448 5.62536 4.07448 5.3706 4.32686L3.28746 6.40451C3.1143 6.56701 3.04339 6.81092 3.10242 7.04093C3.16145 7.27094 3.34106 7.45055 3.57108 7.50959C3.80109 7.56862 4.045 7.4977 4.2075 7.32455L5.82513 5.70692L7.44825 7.32455Z" fill="white" />
    <path d="M14.5573 7.32455L16.1749 5.70692L17.7926 7.32455C18.0488 7.56505 18.4497 7.55869 18.6982 7.31018C18.9468 7.06167 18.9531 6.66077 18.7126 6.40451L16.635 4.32686C16.3802 4.07448 15.9697 4.07448 15.7149 4.32686L13.6373 6.40451C13.3968 6.66077 13.4031 7.06167 13.6516 7.31018C13.9001 7.55869 14.3011 7.56505 14.5573 7.32455Z" fill="white" />
    <path d="M9.38158 14.6767C9.12496 14.4366 8.72405 14.4435 8.47591 14.6924C8.22776 14.9413 8.22201 15.3422 8.46291 15.5981L10.5406 17.6744C10.6624 17.7966 10.828 17.8654 11.0006 17.8654C11.1732 17.8654 11.3387 17.7966 11.4606 17.6744L13.5382 15.5981C13.7028 15.4338 13.7673 15.1941 13.7072 14.9694C13.6472 14.7446 13.4718 14.569 13.2472 14.5087C13.0226 14.4483 12.7828 14.5123 12.6182 14.6767L11.0006 16.2957L9.38158 14.6767Z" fill="white" />
  </svg>
);

function Navigation({ title, entries, pathname }) {
  return (
    <nav className="netpro-nav" aria-label={title}>
      <span className="netpro-nav-heading">{title}</span>
      {entries.map(([label, path, icon, details]) => (
        <NavLink
          end
          key={path}
          to={path}
          className={({ isActive }) =>
            isActive || (details && pathname === details) ? "active" : undefined
          }
          aria-current={details && pathname === details ? "page" : undefined}
        >
          <span className="netpro-nav-icon">{icon}</span>
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

const Dashboard = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!localStorage.getItem("token")) return <Navigate to="/" replace />;

  const workspaceMatch = workspace.find(([, path, , details]) => pathname === path || pathname === details);
  const managementMatch = management.find(([, path]) => pathname === path);
  const sectionLabel = managementMatch ? "Management" : "Workspace";
  const currentMatch = workspaceMatch || managementMatch;
  const pageLabel = currentMatch
    ? pathname === currentMatch[3] && currentMatch[4]
      ? currentMatch[4]
      : currentMatch[0]
    : "Dashboard";

  function signOut() {
    localStorage.removeItem("token");
    navigate("/", { replace: true });
  }

  return (
    <div className="netpro-shell">
      <aside className="netpro-sidebar">
        <NavLink to="/dashboard" className="netpro-brand">
          <span className="netpro-brand-badge">
            <NetProLogo />
          </span>
          <span className="netpro-brand-text">
            <strong>NetPro</strong>
            <small>Operations</small>
          </span>
        </NavLink>
        <Navigation title="Workspace" entries={workspace} pathname={pathname} />
        <Navigation title="Management" entries={management} pathname={pathname} />
        <div className="netpro-sidebar-footer">
          <span className="netpro-status-dot" aria-hidden="true" />
          <span>NetPro Lab · Online</span>
        </div>
      </aside>
      <div className="netpro-body">
        <header className="netpro-topbar">
          <div className="netpro-breadcrumb">
            <span>{sectionLabel}</span>
            <span className="netpro-crumb-sep" aria-hidden="true">/</span>
            <strong>{pageLabel}</strong>
          </div>
          <button type="button" className="netpro-signout" onClick={signOut}>
            {icons.signout}
            <span>Sign out</span>
          </button>
        </header>
        <main className="netpro-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
