import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { hashPassword, requireStaffSession } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { User } from "@/models";
import { passwordSchema } from "@/lib/schemas";
import { assertPlanLimit, assertRestaurantWritable } from "@/server/services/billing";

const createStaffSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: passwordSchema,
  role: z.enum(["manager", "kitchen", "waiter"]),
  title: z.string().min(2).max(60).optional(),
  station: z.string().max(60).optional(),
});

export async function GET() {
  try {
    const session = await requireStaffSession(["owner", "manager"]);
    await connectDB();

    const staff = await User.find({ restaurantId: session.restaurantId })
      .select("-passwordHash")
      .sort({ createdAt: 1 })
      .lean();

    return NextResponse.json({ staff });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireStaffSession(["owner", "manager"]);
    await connectDB();

    const body = await req.json();
    const parsed = createStaffSchema.parse(body);
    await assertRestaurantWritable(session.restaurantId);
    await assertPlanLimit(session.restaurantId, "staff");

    const existing = await User.findOne({
      email: parsed.email.toLowerCase(),
    });
    if (existing) {
      return NextResponse.json(
        { error: "Staff email already registered" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.password);
    const created = await User.create({
      restaurantId: session.restaurantId,
      name: parsed.name,
      email: parsed.email.toLowerCase(),
      passwordHash,
      role: parsed.role,
      title: parsed.title,
      station: parsed.station,
      avatarUrl: "/images/stitch/manager-avatar.jpg",
    });

    return NextResponse.json(
      {
        staffMember: {
          _id: created._id.toString(),
          name: created.name,
          email: created.email,
          role: created.role,
          title: created.title,
          station: created.station,
          avatarUrl: created.avatarUrl,
          isActive: created.isActive,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
