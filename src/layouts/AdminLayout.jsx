import { useLocation, useNavigate } from "react-router-dom";
import { useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useCohorts } from "../hooks";
import { useLiveCollection } from "../realtime/useLive";
import { allBatchesQuery, batchApprovalStatus } from "../services/batchService";
import {
  COHORT_APPROVAL_STATUS,
  getCohortApprovalStatus,
} from "../constants/cohortApproval";
import { Menu, X } from "lucide-react";
import annLogo from "../assets/ann-logo.png";
import { ADMIN_MENU_ITEMS } from "../constants/menuItems";
import { BRAND } from "../constants/brand";
import ImpersonationBanner from "../components/common/ImpersonationBanner";

// Count of cohorts waiting for the Programme Head, shown beside the
// "Approvals" menu entry. A tiny component of its own so the live cohorts
// subscription is only opened for users who actually see that entry (the
// hook is shared with the cohorts pages, so it does not add a second read).
function PendingApprovalsBadge() {
  const { data: cohorts } = useCohorts();
  const { data: batches } = useLiveCollection(
    "batches:all",
    allBatchesQuery,
    (doc) => ({ ...doc.data(), id: doc.id }),
    []
  );

  const count =
    cohorts.filter(
      (cohort) =>
        getCohortApprovalStatus(cohort) === COHORT_APPROVAL_STATUS.PENDING
    ).length +
    batches.filter(
      (batch) =>
        batch.is_deleted !== true &&
        batch.in_cohort_package !== true &&
        batchApprovalStatus(batch) === COHORT_APPROVAL_STATUS.PENDING
    ).length;

  if (count === 0) return null;

  return (
    <span className="ml-1 min-w-5 rounded-full bg-white px-1.5 py-0.5 text-center text-[11px] font-bold leading-none text-[var(--ann-pink)]">
      {count}
    </span>
  );
}

export default function AdminLayout({ children, title, subtitle }) {
  const { appUser, logout, isSuperAdmin, hasPermission } = useAuth();
  const permissions = appUser?.permissions || {};
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const canShowItem = (item) => {
    if (isSuperAdmin) return true;
    if (!item.permission) return true;
    // hasPermission (not the raw stored map) so a permission added after a
    // user's doc was last saved still resolves from their role's defaults.
    return hasPermission(item.permission);
  };

  const filterMenuItems = (items = []) => {
    return items
      .filter(canShowItem)
      .map((item) => ({
        ...item,
        children: item.children ? filterMenuItems(item.children) : undefined,
      }));
  };

  const visibleMenuItems = useMemo(() => {
    return filterMenuItems(ADMIN_MENU_ITEMS);
  }, [permissions, isSuperAdmin, appUser?.role]);

  const isActive = (item) => {
    if (!item.path) return false;

    if (item.path === "/admin") {
      return location.pathname === "/admin";
    }

    const matches = item.path.includes("?")
      ? location.pathname + location.search === item.path
      : location.pathname === item.path;

    if (matches) return true;

    return item.children?.some(isActive);
  };

  const handleNavigate = (item) => {
    if (item.disabled || !item.path) return;

    navigate(item.path);
    setMobileSidebarOpen(false);
  };

  const renderMenuItems = (items, level = 0) => {
    return items.map((item) => {
      const active = !item.disabled && isActive(item);
      const Icon = item.icon;
      const hasChildren = item.children && item.children.length > 0;

      return (
        <div key={`${item.label}-${item.path || level}`}>
          <button
            type="button"
            disabled={item.disabled}
            onClick={() => handleNavigate(item)}
            className={`w-full flex items-center gap-3 text-left rounded-xl font-medium transition ${
              level === 0 ? "px-4 py-3 text-sm" : "px-3 py-2 text-xs"
            } ${
              item.disabled
                ? "text-purple-200/50 cursor-not-allowed"
                : active
                ? level === 0
                  ? "bg-[var(--ann-pink)] text-white shadow-lg cursor-pointer"
                  : "bg-white text-[var(--ann-purple)] cursor-pointer"
                : "text-purple-100 hover:bg-white/10 cursor-pointer"
            }`}
            style={{
              paddingLeft: level === 0 ? undefined : `${12 + level * 10}px`,
            }}
          >
            {Icon && <Icon size={level === 0 ? 18 : 14} />}
            {sidebarOpen && (
              <span className="flex items-center gap-2">
                {item.label}
                {item.badge === "pendingCohortApprovals" && <PendingApprovalsBadge />}
                {item.disabled && (
                  <span className="text-[10px] uppercase tracking-wide bg-white/10 px-2 py-0.5 rounded-full">
                    Soon
                  </span>
                )}
              </span>
            )}
          </button>

          {sidebarOpen && hasChildren && active && (
            <div className="ml-4 mt-2 space-y-1 border-l border-white/20 pl-3">
              {renderMenuItems(item.children, level + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const SidebarContent = () => (
    <>
      <div className="flex items-center gap-3 mb-8">
        <img
          src={annLogo}
          alt={BRAND.fullName}
          className="w-14 h-14 object-contain rounded-2xl"
        />

        {sidebarOpen && (
          <div>
            <h1 className="text-lg xl:text-xl text-[var(--ann-pink)] font-extrabold leading-tight">
              {BRAND.appName} <span className="text-white">{BRAND.mis}</span>
            </h1>
            <p className="text-xs text-pink-200">{BRAND.tagline}</p>
          </div>
        )}
      </div>

      <nav className="space-y-2">{renderMenuItems(visibleMenuItems)}</nav>

      {sidebarOpen && (
        <div className="mt-auto rounded-2xl bg-white/10 p-4">
          <p className="text-sm font-semibold">System Status</p>
          <p className="text-xs text-purple-100 mt-1">
            All services are under-development
          </p>
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen bg-[var(--ann-bg)] flex flex-col">
      <ImpersonationBanner />
      <div className="flex flex-1 min-h-0">
      <aside
        className={`hidden lg:flex bg-[var(--ann-purple)] text-white px-5 py-6 flex-col transition-all duration-300 ${
          sidebarOpen ? "lg:w-56 xl:w-60" : "lg:w-20"
        }`}
      >
        <SidebarContent />
      </aside>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileSidebarOpen(false)}
          />

          <aside className="relative w-72 h-full bg-[var(--ann-purple)] text-white px-5 py-6 flex flex-col">
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute top-4 right-4 text-white"
            >
              <X size={22} />
            </button>

            <SidebarContent />
          </aside>
        </div>
      )}

      <main className="flex-1 min-w-0">
        <header className="h-auto lg:h-20 bg-white border-b border-gray-200 px-4 sm:px-6 xl:px-8 py-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden border border-gray-300 rounded-xl p-2 text-gray-700"
            >
              <Menu size={20} />
            </button>

            <button
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="hidden lg:block border border-gray-300 rounded-xl p-2 text-gray-700 hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)]"
            >
              <Menu size={20} />
            </button>

            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--ann-text-dark)]">
                {title}
              </h2>
              <p className="text-sm text-gray-500">{subtitle}</p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="border border-gray-300 text-gray-700 px-4 py-2 rounded-xl text-sm font-semibold hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)]"
          >
            Logout
          </button>
        </header>

        {children}
      </main>
      </div>
    </div>
  );
}