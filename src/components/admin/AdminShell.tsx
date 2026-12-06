"use client";

import { memo, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ChefHat,
  TableProperties,
  UtensilsCrossed,
  QrCode,
  BarChart3,
  Users,
  Settings,
  LogOut,
  Menu,
  Wallet,
  MessageSquareHeart,
  CreditCard,
} from "lucide-react";
import type { UserRole } from "@/data/schema";
import { AdminSessionProvider } from "./AdminSessionContext";
import SupportChatWidget from "./SupportChatWidget";
import PwaAdmin from "@/components/PwaAdmin";

interface StaffSession {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  restaurantId: string;
  restaurantSlug: string;
  restaurantName: string;
  title: string;
  avatarUrl: string;
  impersonatedBy?: string;
}

interface AdminShellProps {
  session: StaffSession;
  children: React.ReactNode;
  billingOnly?: boolean;
}

const NAV_ITEMS = [
  {
    section: "Floor & Kitchen",
    items: [
      { href: "/admin", label: "Live Orders", icon: LayoutDashboard, exact: true },
      { href: "/admin/kitchen", label: "Kitchen Display", icon: ChefHat },
      { href: "/admin/tables", label: "Table Management", icon: TableProperties },
      { href: "/admin/payments", label: "Payments & Bills", icon: Wallet },
    ],
  },
  {
    section: "Catalogue & Growth",
    items: [
      { href: "/admin/menu", label: "Menu & Categories", icon: UtensilsCrossed },
      { href: "/admin/qr", label: "QR Code Studio", icon: QrCode },
      { href: "/admin/analytics", label: "Analytics & Sales", icon: BarChart3 },
      { href: "/admin/feedback", label: "Feedback & Reviews", icon: MessageSquareHeart },
    ],
  },
  {
    section: "Team",
    items: [
      { href: "/admin/staff", label: "Staff & Settings", icon: Users },
      { href: "/admin/settings", label: "Settings & UPI", icon: Settings },
      { href: "/admin/billing", label: "Billing", icon: CreditCard },
    ],
  },
];

interface SidebarContentProps {
  session: StaffSession;
  pathname: string;
  setSidebarOpen: (open: boolean) => void;
  handleLogout: () => void;
  loggingOut: boolean;
  billingOnly: boolean;
}

const SidebarContent = memo(function SidebarContent({ session, pathname, setSidebarOpen, handleLogout, loggingOut, billingOnly }: SidebarContentProps) {
  function isActive(href: string, exact = false) {
    if (exact) return pathname === href;
    return pathname.startsWith(href) && href !== "/admin";
  }

  return (
    <aside
      className="flex flex-col h-full w-72 border-r shrink-0"
      style={{
        background: "var(--stitch-surface-container-low)",
        borderColor: "var(--stitch-outline-variant)",
      }}
    >
      {/* Brand */}
      <div
        className="px-6 py-5 border-b flex items-center gap-3"
        style={{ borderColor: "var(--stitch-outline-variant)" }}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
          style={{ background: "var(--stitch-primary)", color: "var(--stitch-on-primary)" }}
        >
          {session.restaurantName?.charAt(0)?.toUpperCase() || "R"}
        </div>
        <div className="min-w-0">
          <p
            className="text-xs font-bold tracking-widest uppercase truncate"
            style={{ color: "var(--stitch-primary)", fontFamily: "var(--font-cinzel)" }}
          >
            {session.restaurantName || "Restaurant"}
          </p>
          <p className="text-xs truncate" style={{ color: "var(--stitch-on-surface-variant)" }}>
            DinePlus OS
          </p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
        {NAV_ITEMS.map((group) => {
          const visibleItems = group.items.filter((item) => {
            if (billingOnly) return ["/admin", "/admin/kitchen", "/admin/payments", "/admin/billing"].includes(item.href);
            if (session.role === "kitchen") {
              return item.href === "/admin" || item.href === "/admin/kitchen";
            }
            if (session.role === "waiter") {
              return (
                item.href === "/admin" ||
                item.href === "/admin/tables" ||
                item.href === "/admin/payments"
              );
            }
            if (session.role === "cashier") {
              return (
                item.href === "/admin" ||
                item.href === "/admin/tables" ||
                item.href === "/admin/payments"
              );
            }
            return true;
          });
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.section}>
              <p
                className="text-[10px] font-bold tracking-widest uppercase px-3 mb-2"
                style={{ color: "var(--stitch-on-surface-variant)" }}
              >
                {group.section}
              </p>
              <ul className="space-y-0.5">
                {visibleItems.map((item) => {
                  const active = isActive(item.href, item.exact);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors"
                        style={{
                          background: active ? "var(--stitch-primary-container)" : "transparent",
                          color: active
                            ? "var(--stitch-on-primary-container)"
                            : "var(--stitch-on-surface-variant)",
                        }}
                      >
                        <item.icon className="w-4 h-4 shrink-0" />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Profile */}
      <div
        className="px-4 py-4 border-t"
        style={{ borderColor: "var(--stitch-outline-variant)" }}
      >
        <div className="flex items-center gap-3 px-2">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
            style={{ background: "var(--stitch-primary)", color: "var(--stitch-on-primary)" }}
          >
            {session.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate" style={{ color: "var(--stitch-on-surface)" }}>
              {session.name}
            </p>
            <p className="text-xs capitalize truncate" style={{ color: "var(--stitch-on-surface-variant)" }}>
              {session.role}
            </p>
          </div>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="p-1.5 rounded-lg transition-opacity hover:opacity-70"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" style={{ color: "var(--stitch-on-surface-variant)" }} />
          </button>
        </div>
      </div>
    </aside>
  );
});

export default function AdminShell({ session, children, billingOnly = false }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [sidebarOpen]);

  useEffect(() => {
    if (billingOnly && !["/admin", "/admin/kitchen", "/admin/payments", "/admin/billing"].includes(pathname)) {
      router.replace("/admin/billing");
    }
  }, [billingOnly, pathname, router]);

  const handleLogout = useCallback(async () => {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
  }, [router]);

  const handleExitImpersonation = useCallback(async () => {
    await fetch("/api/super-admin/impersonate", { method: "DELETE" });
    router.push("/super-admin/restaurants");
    router.refresh();
  }, [router]);

  return (
    <AdminSessionProvider
      value={{
        userId: session.userId,
        restaurantId: session.restaurantId,
        role: session.role,
        name: session.name,
        restaurantName: session.restaurantName,
      }}
    >
    <div className="flex h-screen overflow-hidden print:h-auto print:overflow-visible" style={{ background: "var(--stitch-surface)" }}>
      {/* Desktop sidebar */}
      <div className="hidden lg:flex print:hidden">
        <SidebarContent
          session={session}
          pathname={pathname}
          setSidebarOpen={setSidebarOpen}
          handleLogout={handleLogout}
          loggingOut={loggingOut}
          billingOnly={billingOnly}
        />
      </div>

      {/* Mobile sidebar overlay */}
      <div
        className="lg:hidden fixed inset-0 z-40 print:hidden"
        style={{
          pointerEvents: sidebarOpen ? "auto" : "none",
          visibility: sidebarOpen ? "visible" : "hidden",
          transition: sidebarOpen ? "visibility 0s" : "visibility 0s linear 220ms",
        }}
        aria-hidden={!sidebarOpen}
      >
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="absolute inset-0 border-0 bg-black/40"
          style={{
            opacity: sidebarOpen ? 1 : 0,
            transition: "opacity 220ms cubic-bezier(.2,.8,.2,1)",
            touchAction: "none",
          }}
        />
        <div
          className="mobile-admin-drawer-panel relative z-50 h-full w-[18rem] max-w-[85vw] will-change-transform"
          style={{
            transform: sidebarOpen ? "translate3d(0,0,0)" : "translate3d(-100%,0,0)",
            transition: "transform 220ms cubic-bezier(.2,.8,.2,1)",
            paddingTop: "env(safe-area-inset-top)",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
        >
          <SidebarContent
            session={session}
            pathname={pathname}
            setSidebarOpen={setSidebarOpen}
            handleLogout={handleLogout}
            loggingOut={loggingOut}
            billingOnly={billingOnly}
          />
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden print:overflow-visible">
        {session.impersonatedBy && (
          <div
            className="px-4 py-2 flex items-center justify-between text-xs font-semibold shrink-0 z-30 print:hidden"
            style={{
              background: "var(--stitch-primary)",
              color: "var(--stitch-on-primary)",
            }}
          >
            <span>Support Access Active — Viewing workspace for {session.restaurantName}</span>
            <button
              onClick={handleExitImpersonation}
              className="px-3 py-1 rounded-full text-xs font-bold hover:brightness-110 transition-all cursor-pointer"
              style={{
                background: "var(--stitch-surface-container-lowest)",
                color: "var(--stitch-primary)",
              }}
            >
              Exit to Super Admin
            </button>
          </div>
        )}

        {/* Mobile top bar */}
        <header
          className="lg:hidden flex items-center gap-3 px-4 py-3 border-b shrink-0 print:hidden"
          style={{
            background: "var(--stitch-surface-container-low)",
            borderColor: "var(--stitch-outline-variant)",
          }}
        >
          <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-lg">
            <Menu className="w-5 h-5" style={{ color: "var(--stitch-on-surface)" }} />
          </button>
          <span
            className="font-semibold text-sm"
            style={{ color: "var(--stitch-on-surface)", fontFamily: "var(--font-playfair)" }}
          >
            {session.restaurantName}
          </span>
          <PwaAdmin />
        </header>

        <main className="flex-1 overflow-y-auto print:overflow-visible">
          {billingOnly && (
            <div className="mx-4 mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 lg:mx-8" role="status">
              <strong>Subscription access is suspended.</strong> Workspace changes are disabled. Visit Billing to restore access; in-progress orders and bills can still be completed.
            </div>
          )}
          {children}
        </main>
      </div>
      <div className="print:hidden">
        <SupportChatWidget
          restaurantId={session.restaurantId}
          restaurantName={session.restaurantName}
          userRole={session.role}
          userName={session.name}
        />
      </div>
    </div>
    </AdminSessionProvider>
  );
}
