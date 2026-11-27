"use client";

import { useEffect, useState } from "react";

export interface PlanOption {
  id: string;
  key: string;
  name: string;
  pricePaise: number;
  isActive: boolean;
}

export interface InviteResult {
  restaurantName: string;
  ownerEmail: string;
  inviteUrl: string;
  inviteExpiresAt: string;
  emailSent: boolean;
}

const CATEGORIES = ["Restaurant", "Cafe", "Fast Food", "Fine Dining", "Bar & Lounge", "Bakery", "Cloud Kitchen", "Food Court"];

const inputClass =
  "mt-1.5 w-full px-4 py-2.5 rounded-lg bg-surface-container-low border border-surface-container focus:outline-none focus:border-primary";

export default function ProvisionRestaurantDialog({
  plans,
  onClose,
  onCreated,
}: {
  plans: PlanOption[];
  onClose: () => void;
  onCreated: (result: InviteResult) => void;
}) {
  const activePlans = plans.filter((p) => p.isActive);
  const [form, setForm] = useState({
    name: "",
    ownerName: "",
    ownerEmail: "",
    ownerPhone: "",
    address: "",
    category: CATEGORIES[0],
    planId: activePlans[0]?.id ?? "",
    status: "trial" as "trial" | "active",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !submitting && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, submitting]);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/super-admin/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        // Better error formatting
        let errorMessage = data.error ?? "Could not create the restaurant.";
        if (data.details && Array.isArray(data.details)) {
          errorMessage = data.details.map((d: { path: string; message: string }) => `${d.path}: ${d.message}`).join(" · ");
        }
        // If it's a duplicate error, provide helpful guidance
        if (res.status === 409) {
          errorMessage = errorMessage + "\n\nSuggestions:\n- Try a different restaurant name\n- Use a different owner email\n- Check if this email is already registered";
        }
        setError(errorMessage);
        return;
      }
      onCreated({
        restaurantName: form.name,
        ownerEmail: form.ownerEmail,
        inviteUrl: data.inviteUrl,
        inviteExpiresAt: data.inviteExpiresAt,
        emailSent: data.emailSent,
      });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="provision-title">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-xl bg-surface-container-lowest shadow-overlay border border-surface-container">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-container">
          <div>
            <h2 id="provision-title" className="text-headline-sm">Add restaurant</h2>
            <p className="text-body-sm text-on-surface-variant">Creates the workspace, settings, subscription and an owner invitation.</p>
          </div>
          <button onClick={onClose} disabled={submitting} aria-label="Close" className="p-2 rounded-full hover:bg-surface-container">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <form onSubmit={submit} className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {error && (
            <div role="alert" className="sm:col-span-2 p-3 rounded-lg bg-error-container text-on-error-container text-body-md">
              {error}
            </div>
          )}

          <label className="sm:col-span-2 text-label-md uppercase text-on-surface-variant">
            Restaurant name
            <input required minLength={2} maxLength={80} value={form.name} onChange={set("name")} className={inputClass} />
          </label>
          <label className="text-label-md uppercase text-on-surface-variant">
            Owner name
            <input required minLength={2} maxLength={80} value={form.ownerName} onChange={set("ownerName")} className={inputClass} />
          </label>
          <label className="text-label-md uppercase text-on-surface-variant">
            Owner email
            <input required type="email" value={form.ownerEmail} onChange={set("ownerEmail")} className={inputClass} />
          </label>
          <label className="text-label-md uppercase text-on-surface-variant">
            Phone
            <input required type="tel" value={form.ownerPhone} onChange={set("ownerPhone")} placeholder="+91 98765 43210" className={inputClass} />
          </label>
          <label className="text-label-md uppercase text-on-surface-variant">
            Category
            <select value={form.category} onChange={set("category")} className={inputClass}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2 text-label-md uppercase text-on-surface-variant">
            Address
            <input required minLength={3} maxLength={200} value={form.address} onChange={set("address")} className={inputClass} />
          </label>
          <label className="text-label-md uppercase text-on-surface-variant">
            Plan
            <select required value={form.planId} onChange={set("planId")} className={inputClass}>
              {activePlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-label-md uppercase text-on-surface-variant">
            Start as
            <select value={form.status} onChange={set("status")} className={inputClass}>
              <option value="trial">Free trial</option>
              <option value="active">Active (paid)</option>
            </select>
          </label>

          <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} disabled={submitting} className="px-5 py-2.5 rounded-full border border-surface-container text-label-lg hover:bg-surface-container">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !form.planId}
              className="px-6 py-2.5 rounded-full bg-primary-container text-on-primary-container text-label-lg font-bold hover:bg-primary hover:text-on-primary disabled:opacity-50"
            >
              {submitting ? "Creating…" : "Create restaurant"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
