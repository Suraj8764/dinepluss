"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getPusherClient, pusherChannels } from "@/lib/pusher-client";

const NAV = [
	{ href: "/super-admin", label: "Overview", icon: "analytics", exact: true },
	{ href: "/super-admin/restaurants", label: "Restaurants", icon: "store" },
	{ href: "/super-admin/plans", label: "Plans & Pricing", icon: "monetization_on" },
	{ href: "/super-admin/billing", label: "Billing & Payments", icon: "receipt_long" },
	{ href: "/super-admin/support", label: "Support Chat", icon: "support_agent" },
];

export default function SuperAdminShell({
	user,
	children,
}: {
	user: { name: string; email: string };
	children: React.ReactNode;
}) {
	const pathname = usePathname();
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [unreadSupport, setUnreadSupport] = useState(0);

	useEffect(() => {
		document.documentElement.classList.remove("dark");
	}, []);

	useEffect(() => {
		let active = true;
		const loadUnread = async () => {
			try {
				const res = await fetch("/api/support/messages", { cache: "no-store" });
				if (!res.ok) return;
				const data = (await res.json()) as { totalUnread?: number };
				if (active && typeof data.totalUnread === "number") {
					setUnreadSupport(data.totalUnread);
				}
			} catch {
				// ignore
			}
		};
		void loadUnread();

		const pusher = getPusherClient();
		const chName = pusherChannels.supportSuperAdmin();
		if (pusher) {
			const channel = pusher.subscribe(chName);
			channel.bind("support:inbox_updated", () => {
				void loadUnread();
			});
			return () => {
				active = false;
				channel.unbind_all();
				pusher.unsubscribe(chName);
			};
		}

		const timer = setInterval(() => void loadUnread(), 20000);
		return () => {
			active = false;
			clearInterval(timer);
		};
	}, [pathname]);

	useEffect(() => {
		if (!open) return;
		const previous = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		return () => { document.body.style.overflow = previous; };
	}, [open]);

	const logout = useCallback(async () => {
		await fetch("/api/auth/logout", { method: "POST" });
		router.push("/login");
		router.refresh();
	}, [router]);

	const sidebar = (
		<div className="flex flex-col h-full bg-inverse-surface text-inverse-on-surface">
			<div className="px-6 py-5 flex items-center gap-3">
				<div className="w-9 h-9 rounded-xl bg-primary-container flex items-center justify-center shadow-sm">
					<span className="material-symbols-outlined text-on-primary-container text-[20px]">restaurant_menu</span>
				</div>
				<div className="flex flex-col">
					<div className="flex items-center gap-2">
						<span className="text-title-md font-bold text-surface-container-lowest">DinePlus</span>
						<span className="px-1.5 py-0.5 rounded bg-primary text-on-primary text-label-sm uppercase">Super Admin</span>
					</div>
					<span className="text-label-sm uppercase text-surface-dim">Platform Command Center</span>
				</div>
			</div>

			<nav className="flex-1 px-3 py-2 space-y-1" aria-label="Platform navigation">
				{NAV.map((item) => {
					const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
					const showBadge = item.href === "/super-admin/support" && unreadSupport > 0;
					return (
						<Link
							key={item.href}
							href={item.href}
							onClick={() => setOpen(false)}
							aria-current={active ? "page" : undefined}
							className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-label-lg transition-colors ${
								active
									? "bg-primary-container text-on-primary-container shadow-sm"
									: "text-surface-dim hover:bg-surface-container-highest/20 hover:text-surface-container-lowest"
							}`}
						>
							<span className="flex items-center gap-3">
								<span className="material-symbols-outlined text-[20px]">{item.icon}</span>
								{item.label}
							</span>
							{showBadge && (
								<span className="min-w-5 h-5 px-1.5 rounded-full bg-primary text-on-primary text-[11px] font-bold flex items-center justify-center">
									{unreadSupport > 99 ? "99+" : unreadSupport}
								</span>
							)}
						</Link>
					);
				})}
			</nav>

			<div className="p-4 border-t border-surface-container-highest/20">
				<p className="text-label-lg text-surface-container-lowest truncate">{user.name}</p>
				<p className="text-body-sm text-surface-dim truncate">{user.email}</p>
				<button
					onClick={logout}
					className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-label-lg bg-surface-container-highest/10 hover:bg-surface-container-highest/20"
				>
					<span className="material-symbols-outlined text-[18px]">logout</span> Sign out
				</button>
			</div>
		</div>
	);

	return (
		<div className="min-h-screen bg-surface text-on-surface">
			<aside className="hidden lg:block fixed left-0 top-0 h-screen w-72 z-40">{sidebar}</aside>

			<header className="lg:hidden sticky top-0 z-30 h-14 flex items-center justify-between px-4 bg-inverse-surface text-inverse-on-surface">
				<span className="text-title-md font-bold">DinePlus Super Admin</span>
				<button onClick={() => setOpen(true)} aria-label="Open navigation" className="p-2">
					<span className="material-symbols-outlined">menu</span>
				</button>
			</header>

			<div
				className="lg:hidden fixed inset-0 z-50 flex print:hidden"
				style={{ pointerEvents: open ? "auto" : "none", visibility: open ? "visible" : "hidden" }}
				aria-hidden={!open}
			>
				<button
					className="absolute inset-0 border-0 bg-black/50"
					aria-label="Close navigation"
					onClick={() => setOpen(false)}
					style={{ opacity: open ? 1 : 0, transition: "opacity 220ms cubic-bezier(.2,.8,.2,1)" }}
				/>
				<div
					className="relative z-10 w-72 max-w-[85vw] h-full will-change-transform"
					style={{
						transform: open ? "translate3d(0,0,0)" : "translate3d(-100%,0,0)",
						transition: "transform 220ms cubic-bezier(.2,.8,.2,1)",
						paddingTop: "env(safe-area-inset-top)",
						paddingBottom: "env(safe-area-inset-bottom)",
					}}
				>
					{sidebar}
				</div>
			</div>

			<main className="lg:ml-72 px-4 lg:px-8 py-6 lg:py-8 max-w-[1400px]">{children}</main>
		</div>
	);
}
