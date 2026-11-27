"use client";

import { useState, useRef } from "react";
import {
  Eye,
  EyeOff,
  Trash2,
  Plus,
  X,
  Upload,
  Image as ImageIcon,
  Pencil,
  Globe,
} from "lucide-react";
import type { CustomizationGroupDTO } from "@/types/platform";

interface Category {
  _id: string;
  name: string;
  displayOrder: number;
  isActive: boolean;
}

interface MenuItem {
  _id: string;
  name: string;
  description: string;
  basePrice: number;
  categoryId: string;
  isAvailable: boolean;
  isVegetarian: boolean;
  isVegan: boolean;
  imageUrl?: string;
  dietaryTags: string[];
  prepTimeMins?: number;
  station?: "hot" | "cold" | "pasta" | "grill" | "bar" | "pastry";
  customizations?: CustomizationGroupDTO[];
}

interface MenuManagerProps {
  categories: Category[];
  items: MenuItem[];
  cloudinaryConfigured?: boolean;
  currencySymbol?: string;
  initialIsPublished?: boolean;
  canPublish?: boolean;
}

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export default function MenuManager({
  categories: initialCategories,
  items: initialItems,
  cloudinaryConfigured = false,
  currencySymbol = "₹",
  initialIsPublished = false,
  canPublish = true,
}: MenuManagerProps) {
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [items, setItems] = useState<MenuItem[]>(initialItems);
  const [selectedCat, setSelectedCat] = useState<string>(
    categories[0]?._id ?? "all"
  );
  const [isPublished, setIsPublished] = useState(initialIsPublished);
  const [togglingPublish, setTogglingPublish] = useState(false);

  // Modals
  const [showAddCat, setShowAddCat] = useState(false);
  const [showDishModal, setShowDishModal] = useState(false);
  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Add Category form
  const [catName, setCatName] = useState("");
  const [catSubtitle, setCatSubtitle] = useState("");

  // Add / Edit Dish form
  const [dishName, setDishName] = useState("");
  const [dishDesc, setDishDesc] = useState("");
  const [dishPrice, setDishPrice] = useState("");
  const [dishCatId, setDishCatId] = useState(categories[0]?._id ?? "");
  const [dishIsVeg, setDishIsVeg] = useState(true);
  const [dishIsVegan, setDishIsVegan] = useState(false);
  const [dishPrepTime, setDishPrepTime] = useState("15");
  const [dishStation, setDishStation] = useState<
    "hot" | "cold" | "pasta" | "grill" | "bar" | "pastry"
  >("hot");
  const [dishImageUrl, setDishImageUrl] = useState("");
  const [dishCustomizations, setDishCustomizations] = useState<
    CustomizationGroupDTO[]
  >([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleTogglePublish() {
    setTogglingPublish(true);
    setError("");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !isPublished }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update menu publish status");
        return;
      }
      setIsPublished(!isPublished);
    } catch {
      setError("Network error updating publish status");
    } finally {
      setTogglingPublish(false);
    }
  }

  function openAddDishModal() {
    if (categories.length === 0) {
      setError("Please create a category first before adding dishes");
      return;
    }
    setError("");
    setEditingDishId(null);
    setDishName("");
    setDishDesc("");
    setDishPrice("");
    setDishCatId(
      selectedCat !== "all" ? selectedCat : categories[0]?._id ?? ""
    );
    setDishIsVeg(true);
    setDishIsVegan(false);
    setDishPrepTime("15");
    setDishStation("hot");
    setDishImageUrl("");
    setDishCustomizations([]);
    setShowDishModal(true);
  }

  function openEditDishModal(item: MenuItem) {
    setError("");
    setEditingDishId(item._id);
    setDishName(item.name);
    setDishDesc(item.description);
    setDishPrice(String(item.basePrice));
    setDishCatId(item.categoryId);
    setDishIsVeg(item.isVegetarian);
    setDishIsVegan(item.isVegan);
    setDishPrepTime(String(item.prepTimeMins ?? 15));
    setDishStation(item.station ?? "hot");
    setDishImageUrl(item.imageUrl ?? "");
    setDishCustomizations(
      (item.customizations ?? []).map((g) => ({
        ...g,
        options: g.options.map((o) => ({ ...o })),
      }))
    );
    setShowDishModal(true);
  }

  function addPresetGroup(preset: "portion" | "spice" | "addons") {
    if (preset === "portion") {
      setDishCustomizations((prev) => [
        ...prev,
        {
          id: makeLocalId("grp"),
          name: "Portion Size",
          required: true,
          multiSelect: false,
          options: [
            { id: makeLocalId("opt"), label: "Half", priceDelta: 0 },
            { id: makeLocalId("opt"), label: "Full", priceDelta: 80 },
          ],
        },
      ]);
    } else if (preset === "spice") {
      setDishCustomizations((prev) => [
        ...prev,
        {
          id: makeLocalId("grp"),
          name: "Spice Level",
          required: true,
          multiSelect: false,
          options: [
            { id: makeLocalId("opt"), label: "Mild", priceDelta: 0 },
            { id: makeLocalId("opt"), label: "Medium", priceDelta: 0 },
            { id: makeLocalId("opt"), label: "Spicy", priceDelta: 0 },
          ],
        },
      ]);
    } else {
      setDishCustomizations((prev) => [
        ...prev,
        {
          id: makeLocalId("grp"),
          name: "Add-ons",
          required: false,
          multiSelect: true,
          options: [
            { id: makeLocalId("opt"), label: "Extra Cheese", priceDelta: 40 },
            { id: makeLocalId("opt"), label: "Extra Sauce", priceDelta: 25 },
          ],
        },
      ]);
    }
  }

  function addCustomGroup() {
    setDishCustomizations((prev) => [
      ...prev,
      {
        id: makeLocalId("grp"),
        name: "Custom Option",
        required: false,
        multiSelect: false,
        options: [{ id: makeLocalId("opt"), label: "Standard", priceDelta: 0 }],
      },
    ]);
  }

  async function toggleAvailability(itemId: string, current: boolean) {
    await fetch(`/api/menu/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !current }),
    });
    setItems((prev) =>
      prev.map((m) => (m._id === itemId ? { ...m, isAvailable: !current } : m))
    );
  }

  async function deleteItem(itemId: string) {
    if (!confirm("Delete this menu item?")) return;
    await fetch(`/api/menu/${itemId}`, { method: "DELETE" });
    setItems((prev) => prev.filter((m) => m._id !== itemId));
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName.trim(),
          subtitle: catSubtitle.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create category");
        return;
      }
      const newCat: Category = {
        _id: data.category._id,
        name: data.category.name,
        displayOrder: data.category.sortOrder ?? categories.length + 1,
        isActive: data.category.isActive ?? true,
      };
      setCategories((prev) => [...prev, newCat]);
      setSelectedCat(newCat._id);
      setCatName("");
      setCatSubtitle("");
      setShowAddCat(false);
    } catch {
      setError("Network error creating category");
    } finally {
      setSaving(false);
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5MB");
      return;
    }

    setUploading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload/image", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to upload image");
        return;
      }

      setDishImageUrl(data.url);
    } catch {
      setError("Network error uploading image");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleSaveDish(e: React.FormEvent) {
    e.preventDefault();
    if (!dishName.trim() || !dishPrice) return;
    setSaving(true);
    setError("");
    try {
      const dietaryTags: string[] = [];
      if (dishIsVeg) dietaryTags.push("Vegetarian");
      if (dishIsVegan) dietaryTags.push("Vegan");

      const cleanedCustomizations = dishCustomizations
        .filter((g) => g.name.trim() && g.options.some((o) => o.label.trim()))
        .map((g) => ({
          id: g.id,
          name: g.name.trim(),
          required: Boolean(g.required),
          multiSelect: Boolean(g.multiSelect),
          options: g.options
            .filter((o) => o.label.trim())
            .map((o) => ({
              id: o.id,
              label: o.label.trim(),
              priceDelta: Number.isFinite(o.priceDelta)
                ? Math.max(0, o.priceDelta)
                : 0,
            })),
        }));

      const payload = {
        name: dishName.trim(),
        description: dishDesc.trim() || "Freshly curated specialty dish.",
        price: parseFloat(dishPrice),
        categoryId: dishCatId || categories[0]?._id,
        isVeg: dishIsVeg,
        dietaryTags,
        prepTimeMins: parseInt(dishPrepTime, 10) || 15,
        station: dishStation,
        imageUrl:
          dishImageUrl.trim() || "/images/stitch/autumn-degustation-hero.jpg",
        customizations: cleanedCustomizations,
      };

      const isEdit = Boolean(editingDishId);
      const res = await fetch(
        isEdit ? `/api/menu/${editingDishId}` : "/api/menu",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isEdit ? payload : { ...payload, isAvailable: true }
          ),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save menu item");
        return;
      }

      const savedItem: MenuItem = {
        _id: data.item._id,
        name: data.item.name,
        description: data.item.description,
        basePrice: data.item.price,
        categoryId: data.item.categoryId,
        isAvailable: data.item.isAvailable,
        isVegetarian: data.item.isVeg,
        isVegan: dishIsVegan,
        imageUrl: data.item.imageUrl,
        dietaryTags: data.item.dietaryTags || [],
        prepTimeMins: data.item.prepTimeMins ?? 15,
        station: data.item.station ?? "hot",
        customizations: data.item.customizations ?? [],
      };

      if (isEdit) {
        setItems((prev) =>
          prev.map((m) => (m._id === savedItem._id ? savedItem : m))
        );
      } else {
        setItems((prev) => [...prev, savedItem]);
      }

      setShowDishModal(false);
      setEditingDishId(null);
    } catch {
      setError("Network error saving dish");
    } finally {
      setSaving(false);
    }
  }

  const displayedItems =
    selectedCat === "all"
      ? items
      : items.filter((m) => m.categoryId === selectedCat);

  return (
    <div
      className="p-6 max-w-5xl mx-auto space-y-6"
      style={{ background: "var(--stitch-surface)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{
              fontFamily: "var(--font-playfair)",
              color: "var(--stitch-on-surface)",
            }}
          >
            Menu &amp; Categories
          </h1>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--stitch-on-surface-variant)" }}
          >
            {items.length} dishes across {categories.length} categories
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canPublish && (
            <button
              type="button"
              onClick={handleTogglePublish}
              disabled={togglingPublish}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60"
              style={{
                background: isPublished ? "#bceecb" : "#fff5e8",
                borderColor: isPublished ? "#346247" : "#e6a23c",
                color: isPublished ? "#1d442d" : "#7a4400",
              }}
            >
              <Globe className="w-3.5 h-3.5" />
              {togglingPublish
                ? "Updating…"
                : isPublished
                ? "Menu Published (Live)"
                : "Draft Menu — Publish"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setError("");
              setShowAddCat(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer hover:bg-surface-container transition-colors"
            style={{
              borderColor: "var(--stitch-outline-variant)",
              color: "var(--stitch-on-surface)",
              background: "var(--stitch-surface-container-low)",
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Category
          </button>
          <button
            type="button"
            onClick={openAddDishModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white cursor-pointer shadow-sm hover:brightness-105 transition-all"
            style={{ background: "var(--stitch-primary)" }}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Dish
          </button>
        </div>
      </div>

      {error && !showAddCat && !showDishModal && (
        <p className="text-xs p-2.5 rounded-xl bg-error-container text-error">
          {error}
        </p>
      )}

      {/* Category tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          onClick={() => setSelectedCat("all")}
          className="px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            background:
              selectedCat === "all"
                ? "var(--stitch-primary)"
                : "var(--stitch-surface-container)",
            color:
              selectedCat === "all"
                ? "var(--stitch-on-primary)"
                : "var(--stitch-on-surface-variant)",
          }}
        >
          All ({items.length})
        </button>
        {categories.map((cat) => {
          const count = items.filter((m) => m.categoryId === cat._id).length;
          return (
            <button
              key={cat._id}
              onClick={() => setSelectedCat(cat._id)}
              className="px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                background:
                  selectedCat === cat._id
                    ? "var(--stitch-primary)"
                    : "var(--stitch-surface-container)",
                color:
                  selectedCat === cat._id
                    ? "var(--stitch-on-primary)"
                    : "var(--stitch-on-surface-variant)",
              }}
            >
              {cat.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Items list */}
      <div className="space-y-3">
        {displayedItems.length === 0 ? (
          <div
            className="rounded-2xl border p-10 text-center"
            style={{
              background: "var(--stitch-surface-container)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <p
              className="text-sm"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              No dishes in this category yet. Click &quot;Add Dish&quot; above
              to create one.
            </p>
          </div>
        ) : (
          displayedItems.map((item) => (
            <div
              key={item._id}
              className="rounded-2xl border p-4 flex items-center gap-4"
              style={{
                background: "var(--stitch-surface-container-low)",
                borderColor: "var(--stitch-outline-variant)",
                opacity: item.isAvailable ? 1 : 0.6,
              }}
            >
              <div
                className="w-14 h-14 rounded-xl shrink-0 overflow-hidden flex items-center justify-center"
                style={{ background: "var(--stitch-surface-container-high)" }}
              >
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xl">🍽️</span>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                  <p
                    className="text-sm font-semibold"
                    style={{ color: "var(--stitch-on-surface)" }}
                  >
                    {item.name}
                  </p>
                  {item.isVegetarian && (
                    <span
                      className="px-1.5 py-0.5 rounded text-xs"
                      style={{ background: "#bceecb", color: "#346247" }}
                    >
                      VEG
                    </span>
                  )}
                  {item.isVegan && (
                    <span
                      className="px-1.5 py-0.5 rounded text-xs"
                      style={{ background: "#bceecb", color: "#002110" }}
                    >
                      VEGAN
                    </span>
                  )}
                  {item.customizations && item.customizations.length > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded text-[11px]"
                      style={{
                        background: "var(--stitch-surface-container-high)",
                        color: "var(--stitch-on-surface-variant)",
                      }}
                    >
                      {item.customizations.length} customization
                      {item.customizations.length > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <p
                  className="text-xs truncate"
                  style={{ color: "var(--stitch-on-surface-variant)" }}
                >
                  {item.description}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="text-sm font-bold mr-1"
                  style={{ color: "var(--stitch-primary)" }}
                >
                  {currencySymbol}
                  {item.basePrice.toFixed(2)}
                </span>
                <button
                  type="button"
                  onClick={() => openEditDishModal(item)}
                  className="p-1.5 rounded-lg transition-opacity hover:opacity-70 cursor-pointer"
                  title="Edit dish & customizations"
                >
                  <Pencil
                    className="w-4 h-4"
                    style={{ color: "var(--stitch-on-surface-variant)" }}
                  />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    toggleAvailability(item._id, item.isAvailable)
                  }
                  className="p-1.5 rounded-lg transition-opacity hover:opacity-70 cursor-pointer"
                  title={
                    item.isAvailable ? "Mark out of stock" : "Mark in stock"
                  }
                >
                  {item.isAvailable ? (
                    <Eye
                      className="w-4 h-4"
                      style={{ color: "var(--stitch-tertiary)" }}
                    />
                  ) : (
                    <EyeOff
                      className="w-4 h-4"
                      style={{ color: "var(--stitch-on-surface-variant)" }}
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => deleteItem(item._id)}
                  className="p-1.5 rounded-lg transition-opacity hover:opacity-70 cursor-pointer"
                  title="Delete dish"
                >
                  <Trash2
                    className="w-4 h-4"
                    style={{ color: "var(--stitch-error)" }}
                  />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Category Modal */}
      {showAddCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div
            className="w-full max-w-md rounded-2xl border p-6 shadow-xl space-y-4"
            style={{
              background: "var(--stitch-surface-container-lowest)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <div
              className="flex items-center justify-between border-b pb-3"
              style={{ borderColor: "var(--stitch-outline-variant)" }}
            >
              <h2
                className="text-base font-bold"
                style={{ color: "var(--stitch-on-surface)" }}
              >
                Add Menu Category
              </h2>
              <button
                onClick={() => setShowAddCat(false)}
                className="p-1 rounded-lg hover:bg-surface-container cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && (
              <p className="text-xs p-2 rounded-lg bg-error-container text-error">
                {error}
              </p>
            )}
            <form onSubmit={handleCreateCategory} className="space-y-3">
              <div>
                <label
                  className="block text-xs font-semibold uppercase mb-1"
                  style={{ color: "var(--stitch-on-surface-variant)" }}
                >
                  Category Name *
                </label>
                <input
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Clay Oven Starters, Woodfire Pizzas"
                  className="w-full px-3 py-2 rounded-xl border text-sm"
                  style={{
                    background: "var(--stitch-surface-container)",
                    borderColor: "var(--stitch-outline-variant)",
                  }}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold uppercase mb-1"
                  style={{ color: "var(--stitch-on-surface-variant)" }}
                >
                  Subtitle (Optional)
                </label>
                <input
                  value={catSubtitle}
                  onChange={(e) => setCatSubtitle(e.target.value)}
                  placeholder="e.g. Slow-cooked overnight in traditional tandoor"
                  className="w-full px-3 py-2 rounded-xl border text-sm"
                  style={{
                    background: "var(--stitch-surface-container)",
                    borderColor: "var(--stitch-outline-variant)",
                  }}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCat(false)}
                  className="px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer"
                  style={{ borderColor: "var(--stitch-outline-variant)" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !catName.trim()}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  style={{ background: "var(--stitch-primary)" }}
                >
                  {saving ? "Creating…" : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Dish Modal */}
      {showDishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border p-6 shadow-xl space-y-4"
            style={{
              background: "var(--stitch-surface-container-lowest)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <div
              className="flex items-center justify-between border-b pb-3"
              style={{ borderColor: "var(--stitch-outline-variant)" }}
            >
              <h2
                className="text-base font-bold"
                style={{ color: "var(--stitch-on-surface)" }}
              >
                {editingDishId ? "Edit Dish" : "Add New Dish"}
              </h2>
              <button
                type="button"
                onClick={() => setShowDishModal(false)}
                className="p-1 rounded-lg hover:bg-surface-container cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && (
              <p className="text-xs p-2 rounded-lg bg-error-container text-error">
                {error}
              </p>
            )}
            <form onSubmit={handleSaveDish} className="space-y-3">
              <div>
                <label
                  className="block text-xs font-semibold uppercase mb-1"
                  style={{ color: "var(--stitch-on-surface-variant)" }}
                >
                  Dish Name *
                </label>
                <input
                  required
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  placeholder="e.g. Truffle Butter Naan, Smoked Paneer Tikka"
                  className="w-full px-3 py-2 rounded-xl border text-sm"
                  style={{
                    background: "var(--stitch-surface-container)",
                    borderColor: "var(--stitch-outline-variant)",
                  }}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="block text-xs font-semibold uppercase mb-1"
                    style={{ color: "var(--stitch-on-surface-variant)" }}
                  >
                    Base Price ({currencySymbol}) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={dishPrice}
                    onChange={(e) => setDishPrice(e.target.value)}
                    placeholder="280.00"
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                    style={{
                      background: "var(--stitch-surface-container)",
                      borderColor: "var(--stitch-outline-variant)",
                    }}
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold uppercase mb-1"
                    style={{ color: "var(--stitch-on-surface-variant)" }}
                  >
                    Category *
                  </label>
                  <select
                    value={dishCatId}
                    onChange={(e) => setDishCatId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                    style={{
                      background: "var(--stitch-surface-container)",
                      borderColor: "var(--stitch-outline-variant)",
                    }}
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label
                  className="block text-xs font-semibold uppercase mb-1"
                  style={{ color: "var(--stitch-on-surface-variant)" }}
                >
                  Description *
                </label>
                <textarea
                  required
                  rows={2}
                  value={dishDesc}
                  onChange={(e) => setDishDesc(e.target.value)}
                  placeholder="Ingredients, preparation technique, taste profile..."
                  className="w-full px-3 py-2 rounded-xl border text-sm"
                  style={{
                    background: "var(--stitch-surface-container)",
                    borderColor: "var(--stitch-outline-variant)",
                  }}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="block text-xs font-semibold uppercase mb-1"
                    style={{ color: "var(--stitch-on-surface-variant)" }}
                  >
                    Kitchen Prep Time (mins)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={dishPrepTime}
                    onChange={(e) => setDishPrepTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                    style={{
                      background: "var(--stitch-surface-container)",
                      borderColor: "var(--stitch-outline-variant)",
                    }}
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold uppercase mb-1"
                    style={{ color: "var(--stitch-on-surface-variant)" }}
                  >
                    Kitchen Station
                  </label>
                  <select
                    value={dishStation}
                    onChange={(e) =>
                      setDishStation(e.target.value as typeof dishStation)
                    }
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                    style={{
                      background: "var(--stitch-surface-container)",
                      borderColor: "var(--stitch-outline-variant)",
                    }}
                  >
                    <option value="hot">Hot Kitchen</option>
                    <option value="cold">Cold Larder / Salad</option>
                    <option value="pasta">Pasta / Wok</option>
                    <option value="grill">Clay Tandoor &amp; Grill</option>
                    <option value="bar">Bar &amp; Mocktails</option>
                    <option value="pastry">Bakery &amp; Pastry</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dishIsVeg}
                    onChange={(e) => setDishIsVeg(e.target.checked)}
                    className="accent-primary"
                  />
                  <span>Vegetarian (Green mark)</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dishIsVegan}
                    onChange={(e) => setDishIsVegan(e.target.checked)}
                    className="accent-primary"
                  />
                  <span>Vegan</span>
                </label>
              </div>

              {/* Customizations Builder */}
              <div
                className="rounded-xl border p-3 space-y-2.5"
                style={{
                  background: "var(--stitch-surface-container-low)",
                  borderColor: "var(--stitch-outline-variant)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="text-xs font-semibold uppercase"
                    style={{ color: "var(--stitch-on-surface-variant)" }}
                  >
                    Item Customizations
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => addPresetGroup("portion")}
                      className="px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                      style={{ borderColor: "var(--stitch-outline-variant)" }}
                    >
                      + Half/Full
                    </button>
                    <button
                      type="button"
                      onClick={() => addPresetGroup("spice")}
                      className="px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                      style={{ borderColor: "var(--stitch-outline-variant)" }}
                    >
                      + Spice Level
                    </button>
                    <button
                      type="button"
                      onClick={() => addPresetGroup("addons")}
                      className="px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                      style={{ borderColor: "var(--stitch-outline-variant)" }}
                    >
                      + Add-ons
                    </button>
                    <button
                      type="button"
                      onClick={addCustomGroup}
                      className="px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                      style={{ borderColor: "var(--stitch-outline-variant)" }}
                    >
                      + Custom
                    </button>
                  </div>
                </div>

                {dishCustomizations.map((grp, gIdx) => (
                  <div
                    key={grp.id}
                    className="rounded-lg border p-2.5 space-y-2"
                    style={{
                      background: "var(--stitch-surface-container-lowest)",
                      borderColor: "var(--stitch-outline-variant)",
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        value={grp.name}
                        onChange={(e) =>
                          setDishCustomizations((prev) =>
                            prev.map((g, idx) =>
                              idx === gIdx ? { ...g, name: e.target.value } : g
                            )
                          )
                        }
                        placeholder="Group name (e.g. Portion Size)"
                        className="flex-1 px-2.5 py-1 rounded-lg border text-xs font-semibold"
                        style={{
                          background: "var(--stitch-surface-container)",
                          borderColor: "var(--stitch-outline-variant)",
                        }}
                      />
                      <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={grp.required}
                          onChange={(e) =>
                            setDishCustomizations((prev) =>
                              prev.map((g, idx) =>
                                idx === gIdx
                                  ? { ...g, required: e.target.checked }
                                  : g
                              )
                            )
                          }
                        />
                        Req
                      </label>
                      <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={grp.multiSelect}
                          onChange={(e) =>
                            setDishCustomizations((prev) =>
                              prev.map((g, idx) =>
                                idx === gIdx
                                  ? { ...g, multiSelect: e.target.checked }
                                  : g
                              )
                            )
                          }
                        />
                        Multi
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setDishCustomizations((prev) =>
                            prev.filter((_, idx) => idx !== gIdx)
                          )
                        }
                        className="p-1 text-red-600 cursor-pointer"
                        title="Remove group"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {grp.options.map((opt, oIdx) => (
                        <div key={opt.id} className="flex items-center gap-2">
                          <input
                            value={opt.label}
                            onChange={(e) =>
                              setDishCustomizations((prev) =>
                                prev.map((g, idx) =>
                                  idx === gIdx
                                    ? {
                                        ...g,
                                        options: g.options.map((o, j) =>
                                          j === oIdx
                                            ? { ...o, label: e.target.value }
                                            : o
                                        ),
                                      }
                                    : g
                                )
                              )
                            }
                            placeholder="Option label"
                            className="flex-1 px-2.5 py-1 rounded-lg border text-xs"
                            style={{
                              background: "var(--stitch-surface-container)",
                              borderColor: "var(--stitch-outline-variant)",
                            }}
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={opt.priceDelta}
                            onChange={(e) =>
                              setDishCustomizations((prev) =>
                                prev.map((g, idx) =>
                                  idx === gIdx
                                    ? {
                                        ...g,
                                        options: g.options.map((o, j) =>
                                          j === oIdx
                                            ? {
                                                ...o,
                                                priceDelta:
                                                  parseFloat(e.target.value) ||
                                                  0,
                                              }
                                            : o
                                        ),
                                      }
                                    : g
                                )
                              )
                            }
                            placeholder="+Price"
                            className="w-20 px-2 py-1 rounded-lg border text-xs"
                            style={{
                              background: "var(--stitch-surface-container)",
                              borderColor: "var(--stitch-outline-variant)",
                            }}
                          />
                          {grp.options.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDishCustomizations((prev) =>
                                  prev.map((g, idx) =>
                                    idx === gIdx
                                      ? {
                                          ...g,
                                          options: g.options.filter(
                                            (_, j) => j !== oIdx
                                          ),
                                        }
                                      : g
                                  )
                                )
                              }
                              className="p-1 text-neutral-500 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setDishCustomizations((prev) =>
                            prev.map((g, idx) =>
                              idx === gIdx
                                ? {
                                    ...g,
                                    options: [
                                      ...g.options,
                                      {
                                        id: makeLocalId("opt"),
                                        label: "New Option",
                                        priceDelta: 0,
                                      },
                                    ],
                                  }
                                : g
                            )
                          )
                        }
                        className="text-[11px] font-semibold cursor-pointer"
                        style={{ color: "var(--stitch-primary)" }}
                      >
                        + Add Option
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label
                  className="block text-xs font-semibold uppercase mb-1"
                  style={{ color: "var(--stitch-on-surface-variant)" }}
                >
                  Dish Image
                </label>
                <div className="space-y-2">
                  {dishImageUrl && (
                    <div
                      className="relative w-full h-32 rounded-xl overflow-hidden border"
                      style={{ borderColor: "var(--stitch-outline-variant)" }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={dishImageUrl}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setDishImageUrl("")}
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      onChange={handleImageUpload}
                      className="hidden"
                      disabled={uploading || !cloudinaryConfigured}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading || !cloudinaryConfigured}
                      title={
                        !cloudinaryConfigured
                          ? "Configure Cloudinary in .env.local to upload files"
                          : undefined
                      }
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors disabled:opacity-50"
                      style={{
                        borderColor: "var(--stitch-outline-variant)",
                        background: "var(--stitch-surface-container)",
                        color: "var(--stitch-on-surface)",
                      }}
                    >
                      {uploading ? (
                        <>
                          <span className="animate-spin">⏳</span>
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4" />
                          Upload Image
                        </>
                      )}
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      value={dishImageUrl}
                      onChange={(e) => setDishImageUrl(e.target.value)}
                      placeholder="Or paste image URL here"
                      className="w-full px-3 py-2 rounded-xl border text-sm pl-8"
                      style={{
                        background: "var(--stitch-surface-container)",
                        borderColor: "var(--stitch-outline-variant)",
                      }}
                    />
                    <ImageIcon
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4"
                      style={{ color: "var(--stitch-on-surface-variant)" }}
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDishModal(false)}
                  className="px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer"
                  style={{ borderColor: "var(--stitch-outline-variant)" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !dishName.trim() || !dishPrice}
                  className="px-5 py-2 rounded-full text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  style={{ background: "var(--stitch-primary)" }}
                >
                  {saving
                    ? "Saving…"
                    : editingDishId
                    ? "Save Changes"
                    : "Add Dish to Menu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
