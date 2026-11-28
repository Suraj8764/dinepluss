import { NextRequest, NextResponse } from "next/server";
import { getStore, DuplicateKeyError } from "@/data";
import type { OrderItem, SelectedCustomization } from "@/data/schema";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, roundCurrency } from "@/lib/api-utils";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { emitOrderPlaced, emitTableUpdated } from "@/lib/realtime";
import {
  getLatestTableSessionResetAt,
  tableSessionCookieName,
  validateOrEnsureCustomerSession,
} from "@/lib/table-session";
import { placeOrderSchema } from "@/lib/validation";
import { canRestaurantAcceptOrders } from "@/server/services/billing";

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, "publicRead");

    const { searchParams } = new URL(req.url);
    const restaurantSlug = searchParams.get("restaurantSlug");
    const tableNumber = searchParams.get("tableNumber");
    const tableToken = searchParams.get("tableToken");
    const guestSessionId = searchParams.get("guestSessionId");

    if (!restaurantSlug || !tableToken) {
      return NextResponse.json(
        { error: "restaurantSlug and tableToken are required" },
        { status: 400 }
      );
    }

    const validated = await resolveValidatedTableContext({
      restaurantSlug,
      tableNumber,
      token: tableToken,
    });

    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.message, reason: validated.reason },
        { status: validated.status }
      );
    }

    const { table, db } = validated;

    let sessionClosed = false;
    if (guestSessionId && guestSessionId.trim() !== "") {
      const guestSession = await db.customerSessions.findOne({
        sessionId: guestSessionId.trim(),
      });
      if (guestSession && (guestSession.revokedAt || new Date(guestSession.expiresAt) <= new Date())) {
        sessionClosed = true;
      }
    }

    const lastResetAt = await getLatestTableSessionResetAt(db, table._id);
    const orderFilter = lastResetAt
      ? { tableId: table._id, createdAt: { $gt: lastResetAt } }
      : { tableId: table._id };
    const reqFilter = lastResetAt
      ? { tableId: table._id, createdAt: { $gt: lastResetAt } }
      : { tableId: table._id };

    const [orders, serviceRequests] = await Promise.all([
      db.orders.find(orderFilter, { sort: { createdAt: -1 }, limit: 30 }),
      db.serviceRequests.find(reqFilter, { sort: { createdAt: -1 }, limit: 30 }),
    ]);

    return NextResponse.json({
      orders,
      serviceRequests,
      tableStatus: table.status,
      sessionClosed,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = placeOrderSchema.parse(body);

    await enforceRateLimit(req, "orderPlace", parsed.tableToken);

    const validated = await resolveValidatedTableContext({
      restaurantSlug: parsed.restaurantSlug,
      tableNumber: parsed.tableNumber,
      token: parsed.tableToken,
    });

    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.message, reason: validated.reason },
        { status: validated.status }
      );
    }

    const { restaurant, table, db } = validated;

    if (!restaurant.isOpen) {
      return NextResponse.json(
        { error: "Restaurant is currently paused for new orders" },
        { status: 400 }
      );
    }

    // Check if restaurant can accept new orders (not suspended)
    const canAccept = await canRestaurantAcceptOrders(restaurant._id);
    if (!canAccept) {
      return NextResponse.json(
        { error: "Ordering is temporarily unavailable. Please contact the restaurant staff." },
        { status: 503 }
      );
    }

    const cookieToken = req.cookies.get(tableSessionCookieName(table._id))?.value ?? null;
    const customerSession = await validateOrEnsureCustomerSession(db, {
      table,
      guestSessionId: parsed.guestSessionId,
      cookieToken,
    });

    // Prevent duplicate submissions using client idempotencyKey
    if (parsed.idempotencyKey) {
      const existingOrder = await db.orders.findOne({
        idempotencyKey: parsed.idempotencyKey,
      });
      if (existingOrder) {
        return NextResponse.json(
          { order: existingOrder, deduplicated: true },
          { status: 200 }
        );
      }
    }

    const menuItemIds = Array.from(
      new Set(parsed.items.map((item) => item.menuItemId))
    );
    const dbMenuItems = await db.menuItems.find({
      _id: { $in: menuItemIds },
    });

    const itemMap = new Map(dbMenuItems.map((m) => [m._id, m]));

    const builtItems: OrderItem[] = [];
    let subtotal = 0;
    let maxPrepTime = 10;

    for (const reqItem of parsed.items) {
      const dbItem = itemMap.get(reqItem.menuItemId);
      if (!dbItem) {
        return NextResponse.json(
          { error: `Menu item ${reqItem.menuItemId} does not belong to this restaurant` },
          { status: 400 }
        );
      }
      if (!dbItem.isAvailable) {
        return NextResponse.json(
          { error: `"${dbItem.name}" is currently sold out` },
          { status: 400 }
        );
      }

      const verifiedCustomizations: SelectedCustomization[] = [];
      let customizationDelta = 0;

      for (const sel of reqItem.selectedCustomizations) {
        const group = dbItem.customizations.find((g) => g.id === sel.groupId);
        if (!group) continue;
        const opt = group.options.find((o) => o.id === sel.optionId);
        if (!opt) continue;
        if (!group.multiSelect && verifiedCustomizations.some((v) => v.groupId === group.id)) {
          continue;
        }
        if (verifiedCustomizations.some((v) => v.groupId === group.id && v.optionId === opt.id)) {
          continue;
        }
        verifiedCustomizations.push({
          groupId: group.id,
          groupName: group.name,
          optionId: opt.id,
          optionLabel: opt.label,
          priceDelta: opt.priceDelta,
        });
        customizationDelta += opt.priceDelta;
      }

      // Check required customization groups
      for (const group of dbItem.customizations) {
        if (group.required) {
          const hasSelection = verifiedCustomizations.some(
            (s) => s.groupId === group.id
          );
          if (!hasSelection && group.options.length > 0) {
            const fallbackOpt = group.options[0];
            verifiedCustomizations.push({
              groupId: group.id,
              groupName: group.name,
              optionId: fallbackOpt.id,
              optionLabel: fallbackOpt.label,
              priceDelta: fallbackOpt.priceDelta,
            });
            customizationDelta += fallbackOpt.priceDelta;
          }
        }
      }

      const pairingPrice =
        reqItem.addPairing && dbItem.pairingPrice ? dbItem.pairingPrice : 0;
      const effectiveUnitPrice = roundCurrency(
        dbItem.price + customizationDelta + pairingPrice
      );

      subtotal = roundCurrency(subtotal + effectiveUnitPrice * reqItem.quantity);
      if (dbItem.prepTimeMins > maxPrepTime) {
        maxPrepTime = dbItem.prepTimeMins;
      }

      builtItems.push({
        menuItemId: dbItem._id,
        name: dbItem.name,
        imageUrl: dbItem.imageUrl,
        unitPrice: effectiveUnitPrice,
        quantity: reqItem.quantity,
        selectedCustomizations: verifiedCustomizations,
        addPairing: Boolean(reqItem.addPairing && dbItem.pairingPrice),
        pairingNote:
          reqItem.addPairing && dbItem.pairingNote
            ? dbItem.pairingNote
            : undefined,
        pairingPrice,
        specialInstructions: reqItem.specialInstructions?.trim() || undefined,
        station: dbItem.station,
        itemStatus: "queued",
      });
    }

    const taxAmount = roundCurrency(subtotal * restaurant.taxRate);
    const serviceCharge = roundCurrency(subtotal * restaurant.serviceChargeRate);
    const tipAmount = parsed.tipPercent
      ? roundCurrency(subtotal * (parsed.tipPercent / 100))
      : 0;
    const totalAmount = roundCurrency(
      subtotal + taxAmount + serviceCharge + tipAmount
    );

    const store = await getStore();
    const seq = await store.nextSequence(restaurant._id, "order_number");
    const orderNumber = `#ORD-${1000 + seq}`;

    let order;
    try {
      order = await db.orders.create({
        tableId: table._id,
        tableNumber: table.tableNumber,
        tableZone: table.zone,
        orderNumber,
        idempotencyKey: parsed.idempotencyKey,
        guestSessionId: customerSession.sessionId,
        guestLabel: parsed.guestLabel?.trim() || "Verified Seated",
        courseBadge:
          builtItems.some((i) => i.station === "grill")
            ? "Cellar & Grill Course"
            : "Chef's Curated Course",
        items: builtItems,
        subtotal,
        taxAmount,
        serviceCharge,
        tipAmount,
        totalAmount,
        status: "pending",
        paymentStatus: "unpaid",
        estimatedPrepMins: maxPrepTime,
      });
    } catch (err) {
      if (err instanceof DuplicateKeyError && parsed.idempotencyKey) {
        const existingOrder = await db.orders.findOne({
          idempotencyKey: parsed.idempotencyKey,
        });
        if (existingOrder) {
          return NextResponse.json(
            { order: existingOrder, deduplicated: true },
            { status: 200 }
          );
        }
      }
      throw err;
    }

    const updatedTable =
      (await db.tables.updateOne(
        { _id: table._id },
        {
          $set: {
            status: "order_new",
            lastActiveAt: new Date(),
            ...(table.currentGuestCount === 0
              ? { currentGuestCount: Math.min(2, table.capacity) }
              : {}),
          },
        }
      )) ?? table;

    await emitOrderPlaced(restaurant._id, table._id, order);
    await emitTableUpdated(restaurant._id, updatedTable);

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
