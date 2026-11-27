import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { assertSameOrigin, handleApiError, parseBody } from "@/lib/api-utils";
import { setStaffSessionCookie, verifyPassword } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { normalizeRole } from "@/lib/permissions";
import { enforceRateLimit } from "@/lib/rate-limit";
import { homePathForRole } from "@/lib/routes";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { loginSchema } from "@/lib/validation";
import { Restaurant } from "@/models/Restaurant";
import { User } from "@/models/User";
import { writeAudit } from "@/server/services/audit";

// Valid hash so a missing account costs the same time as a wrong password.
const DUMMY_HASH = bcrypt.hashSync("dineplus-timing-equaliser", 12);

const BAD_CREDENTIALS = { error: "Invalid email or password" };

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    await enforceRateLimit(req, "loginIp");
    const { email, password } = await parseBody(req, loginSchema);
    await enforceRateLimit(req, "login", email.toLowerCase());

    await connectDB();

    // Non-blocking database seeding with timeout protection
    // Don't let seeding block login - if it takes too long, proceed anyway
    Promise.race([
      ensureDatabaseSeeded(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Database seeding timeout")), 15000)
      ),
    ]).catch((err) => {
      // Log seeding errors but don't block login
      console.error("[login] Database seeding warning:", err instanceof Error ? err.message : err);
    });

    const user = await User.findOne({ email: email.toLowerCase(), isActive: true });
    const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordOk) {
      await writeAudit({
        action: "auth.login_failed",
        entityType: "user",
        entityId: user?._id.toString(),
        restaurantId: user?.restaurantId?.toString(),
        req,
        metadata: { reason: user ? "bad_password" : "unknown_user" },
      });
      return NextResponse.json(BAD_CREDENTIALS, { status: 401 });
    }

    if (!user.isActivated) {
      return NextResponse.json(
        { error: "Your account is not activated yet. Use the invitation link sent to your email." },
        { status: 403 }
      );
    }

    const role = normalizeRole(user.role);
    if (!role) return NextResponse.json(BAD_CREDENTIALS, { status: 401 });

    let restaurantId = "super_admin";
    let restaurantSlug = "super_admin";
    let restaurantInfo: { id: string; name: string; slug: string } | undefined;

    if (role !== "super_admin") {
      const restaurant = user.restaurantId ? await Restaurant.findById(user.restaurantId).lean() : null;
      if (!restaurant) return NextResponse.json(BAD_CREDENTIALS, { status: 401 });
      if (restaurant.status === "suspended" || restaurant.status === "inactive") {
        return NextResponse.json(
          { error: "This restaurant account is currently unavailable. Please contact DinePlus support." },
          { status: 403 }
        );
      }
      restaurantId = restaurant._id.toString();
      restaurantSlug = restaurant.slug;
      restaurantInfo = { id: restaurantId, name: restaurant.name, slug: restaurantSlug };
    }

    user.lastLoginAt = new Date();
    await user.save();

    await setStaffSessionCookie({
      userId: user._id.toString(),
      restaurantId,
      restaurantSlug,
      role: user.role,
      name: user.name,
      title: user.title,
      email: user.email,
      avatarUrl: user.avatarUrl ?? "",
      sv: user.sessionVersion ?? 0,
    });

    return NextResponse.json({
      redirectTo: homePathForRole(role),
      isSuperAdmin: role === "super_admin",
      restaurant: restaurantInfo,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
