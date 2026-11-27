"use client";

import { useState } from "react";
import Link from "next/link";
import { LogOut, QrCode } from "lucide-react";

type TableStatus =
  | "available"
  | "occupied"
  | "order_new"
  | "preparing"
  | "ready"
  | "call_waiter"
  | "bill_requested"
  | "dirty";

interface TableData {
  _id: string;
  tableNumber: string;
  label?: string;
  status: string;
  capacity: number;
  zone?: string;
  isActive: boolean;
  activeOrderStatus?: string;
}

interface TableManagerProps {
  tables: TableData[];
  canManageTables?: boolean;
}

const STATUS_STYLES: Record<string, { bg: string; color: string; label: string }> = {
  available: { bg: "#bceecb", color: "#346247", label: "Available" },
  occupied: { bg: "#ffdbcf", color: "#a03400", label: "Occupied" },
  order_new: { bg: "#ffdbcf", color: "#a03400", label: "New Order" },
  preparing: { bg: "#ffb59b", color: "#c24b18", label: "Preparing" },
  ready: { bg: "#a0d2b0", color: "#346247", label: "Ready to Serve" },
  call_waiter: { bg: "#ffdad6", color: "#ba1a1a", label: "Waiter Called" },
  bill_requested: { bg: "#ffdad6", color: "#ba1a1a", label: "Bill Requested" },
  dirty: { bg: "#ffdad6", color: "#ba1a1a", label: "Needs Cleaning" },
};

export default function TableManager({
  tables: initialTables,
  canManageTables = true,
}: TableManagerProps) {
  const [tables, setTables] = useState<TableData[]>(initialTables);
  const [creating, setCreating] = useState(false);
  const [newNumber, setNewNumber] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newCapacity, setNewCapacity] = useState("4");
  const [newZone, setNewZone] = useState("Indoor Salon");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function updateStatus(tableId: string, status: TableStatus) {
    const res = await fetch(`/api/tables/${tableId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setTables((prev) =>
        prev.map((t) => (t._id === tableId ? { ...t, status } : t))
      );
    }
  }

  async function toggleActive(tableId: string, currentActive: boolean) {
    const res = await fetch(`/api/tables/${tableId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !currentActive }),
    });
    if (res.ok) {
      setTables((prev) =>
        prev.map((t) =>
          t._id === tableId ? { ...t, isActive: !currentActive } : t
        )
      );
    }
  }

  async function closeTableSession(tableId: string) {
    setError("");
    const res = await fetch(`/api/tables/${tableId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ closeSession: true }),
    });
    if (res.ok) {
      setTables((prev) =>
        prev.map((t) =>
          t._id === tableId
            ? { ...t, status: "available", activeOrderStatus: undefined }
            : t
        )
      );
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to close table session");
    }
  }

  async function createTable() {
    setSaving(true);
    setError("");
    try {
      const num = newNumber.trim() || String(tables.length + 1).padStart(2, "0");
      const res = await fetch("/api/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableNumber: num,
          label: newLabel || `Table ${num}`,
          capacity: parseInt(newCapacity, 10) || 4,
          zone: newZone || "Indoor Salon",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create table");
        return;
      }
      const created = data.table;
      setTables((prev) =>
        [
          ...prev,
          {
            _id: created._id,
            tableNumber: created.tableNumber,
            label: created.label,
            status: created.status,
            capacity: created.capacity,
            zone: created.zone,
            isActive: Boolean(created.isActive ?? true),
          },
        ].sort((a, b) => a.tableNumber.localeCompare(b.tableNumber))
      );
      setNewNumber("");
      setNewLabel("");
      setCreating(false);
    } catch {
      setError("Network error creating table");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="p-6 max-w-5xl mx-auto space-y-6"
      style={{ background: "var(--stitch-surface)" }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{
              fontFamily: "var(--font-playfair)",
              color: "var(--stitch-on-surface)",
            }}
          >
            Table Management
          </h1>
          <p
            className="text-sm mt-0.5"
            style={{ color: "var(--stitch-on-surface-variant)" }}
          >
            {tables.length} tables ·{" "}
            {tables.filter((t) => t.isActive && t.status === "available").length}{" "}
            available
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/qr"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border"
            style={{
              background: "var(--stitch-surface-container-low)",
              borderColor: "var(--stitch-outline-variant)",
              color: "var(--stitch-on-surface)",
            }}
          >
            <QrCode className="w-4 h-4" /> QR Studio
          </Link>
          {canManageTables && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer"
              style={{
                background: "var(--stitch-primary)",
                color: "var(--stitch-on-primary)",
              }}
            >
              + Add Table
            </button>
          )}
        </div>
      </div>

      {error && (
        <p
          className="text-xs px-3 py-2 rounded-xl"
          style={{
            background: "var(--stitch-error-container)",
            color: "var(--stitch-error)",
          }}
        >
          {error}
        </p>
      )}

      {/* Create form */}
      {creating && (
        <div
          className="rounded-2xl border p-5 space-y-4"
          style={{
            background: "var(--stitch-surface-container-low)",
            borderColor: "var(--stitch-outline-variant)",
          }}
        >
          <h2
            className="text-base font-bold"
            style={{ color: "var(--stitch-on-surface)" }}
          >
            Add New Table
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label
                className="block text-xs font-semibold mb-1.5 uppercase tracking-wider"
                style={{ color: "var(--stitch-on-surface-variant)" }}
              >
                Table Number
              </label>
              <input
                value={newNumber}
                onChange={(e) => setNewNumber(e.target.value)}
                placeholder="e.g. 05"
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{
                  background: "var(--stitch-surface-container)",
                  borderColor: "var(--stitch-outline-variant)",
                  color: "var(--stitch-on-surface)",
                }}
              />
            </div>
            <div>
              <label
                className="block text-xs font-semibold mb-1.5 uppercase tracking-wider"
                style={{ color: "var(--stitch-on-surface-variant)" }}
              >
                Label
              </label>
              <input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="e.g. Courtyard Alcove"
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{
                  background: "var(--stitch-surface-container)",
                  borderColor: "var(--stitch-outline-variant)",
                  color: "var(--stitch-on-surface)",
                }}
              />
            </div>
            <div>
              <label
                className="block text-xs font-semibold mb-1.5 uppercase tracking-wider"
                style={{ color: "var(--stitch-on-surface-variant)" }}
              >
                Capacity
              </label>
              <input
                type="number"
                value={newCapacity}
                onChange={(e) => setNewCapacity(e.target.value)}
                min="1"
                max="24"
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{
                  background: "var(--stitch-surface-container)",
                  borderColor: "var(--stitch-outline-variant)",
                  color: "var(--stitch-on-surface)",
                }}
              />
            </div>
            <div>
              <label
                className="block text-xs font-semibold mb-1.5 uppercase tracking-wider"
                style={{ color: "var(--stitch-on-surface-variant)" }}
              >
                Zone
              </label>
              <input
                value={newZone}
                onChange={(e) => setNewZone(e.target.value)}
                placeholder="Indoor Salon"
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{
                  background: "var(--stitch-surface-container)",
                  borderColor: "var(--stitch-outline-variant)",
                  color: "var(--stitch-on-surface)",
                }}
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={createTable}
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-semibold disabled:opacity-60 cursor-pointer"
              style={{
                background: "var(--stitch-primary)",
                color: "var(--stitch-on-primary)",
              }}
            >
              {saving ? "Creating…" : "Save Table"}
            </button>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer"
              style={{
                background: "var(--stitch-surface-container-high)",
                color: "var(--stitch-on-surface)",
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Tables grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {tables.map((table) => {
          const style = STATUS_STYLES[table.status] ?? STATUS_STYLES.available;
          return (
            <div
              key={table._id}
              className={`rounded-2xl border p-4 flex flex-col gap-3 ${
                !table.isActive ? "opacity-65" : ""
              }`}
              style={{
                background: "var(--stitch-surface-container-low)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p
                    className="text-lg font-bold"
                    style={{
                      color: "var(--stitch-on-surface)",
                      fontFamily: "var(--font-playfair)",
                    }}
                  >
                    Table {table.tableNumber}
                  </p>
                  {table.label && (
                    <p
                      className="text-xs"
                      style={{ color: "var(--stitch-on-surface-variant)" }}
                    >
                      {table.label}
                    </p>
                  )}
                </div>
                <span
                  className="px-2 py-0.5 rounded-full text-xs font-semibold"
                  style={{ background: style.bg, color: style.color }}
                >
                  {style.label}
                </span>
              </div>
              <p
                className="text-xs"
                style={{ color: "var(--stitch-on-surface-variant)" }}
              >
                {table.capacity} seats · {table.zone || "Main Dining"}
                {table.activeOrderStatus && (
                  <>
                    {" "}
                    ·{" "}
                    <span style={{ color: "var(--stitch-primary)" }}>
                      Order: {table.activeOrderStatus}
                    </span>
                  </>
                )}
              </p>
              <select
                value={table.status}
                onChange={(e) =>
                  updateStatus(table._id, e.target.value as TableStatus)
                }
                className="w-full px-2 py-1.5 rounded-lg border text-xs"
                style={{
                  background: "var(--stitch-surface-container)",
                  borderColor: "var(--stitch-outline-variant)",
                  color: "var(--stitch-on-surface)",
                }}
              >
                {Object.entries(STATUS_STYLES).map(([val, { label }]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <Link
                  href={`/admin/qr?table=${table._id}`}
                  className="flex-1 py-1.5 px-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1"
                  style={{
                    background: "var(--stitch-surface-container-lowest)",
                    borderColor: "var(--stitch-outline-variant)",
                    color: "var(--stitch-on-surface)",
                  }}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  View QR
                </Link>
                {canManageTables && (
                  <button
                    type="button"
                    onClick={() => closeTableSession(table._id)}
                    className="flex-1 py-1.5 px-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    style={{
                      background: "var(--stitch-surface-container-lowest)",
                      borderColor: "var(--stitch-outline-variant)",
                      color: "var(--stitch-primary)",
                    }}
                    title="End active customer sessions and reset table to available"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Close Session
                  </button>
                )}
              </div>
              {canManageTables && (
                <button
                  type="button"
                  onClick={() => toggleActive(table._id, table.isActive)}
                  className="w-full py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{
                    background: table.isActive
                      ? "var(--stitch-surface-container-lowest)"
                      : "var(--stitch-error-container)",
                    borderColor: "var(--stitch-outline-variant)",
                    color: table.isActive
                      ? "var(--stitch-on-surface-variant)"
                      : "var(--stitch-error)",
                  }}
                >
                  {table.isActive
                    ? "QR Active (Click to Deactivate)"
                    : "QR Deactivated (Click to Activate)"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
