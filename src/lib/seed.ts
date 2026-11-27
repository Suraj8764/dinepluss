import { connectDB } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { passwordSchema } from "@/lib/schemas";
import { ensureDefaultPlans } from "@/server/services/plans";
import { User } from "@/models";

let bootstrapped: Promise<void> | null = null;
let isSeeding = false;

/** Creates the first Super Admin from SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD; there are no built-in credentials. */
async function bootstrapSuperAdmin(): Promise<void> {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!email || !password) return;
  await connectDB();
  const existing = await User.findOne({ role: "super_admin" });
  if (existing) return;
  if (!passwordSchema.safeParse(password).success) {
    console.error("[seed] SUPER_ADMIN_PASSWORD does not meet the password policy; super admin not created");
    return;
  }
  await User.create({
    name: "Platform Owner",
    email,
    passwordHash: await hashPassword(password),
    role: "super_admin",
    title: "Platform Owner",
    isActive: true,
    isActivated: true,
  });
  console.log("[seed] Super admin created successfully");
}

/** Checks if the database already has any data to avoid expensive reseeding */
async function isDatabaseEmpty(): Promise<boolean> {
  try {
    await connectDB();
    const userCount = await User.countDocuments();
    return userCount === 0;
  } catch (err) {
    console.error("[seed] Error checking if database is empty:", err);
    return false; // Default to not reseeding if we can't check
  }
}

/** Idempotent platform bootstrap: default plans (editable later) and the first Super Admin. No demo data. */
export function ensureDatabaseSeeded(): Promise<void> {
  if (bootstrapped) {
    return bootstrapped;
  }

  // Prevent race conditions
  if (isSeeding) {
    // Wait for the ongoing seeding to complete
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        if (!isSeeding && bootstrapped) {
          clearInterval(checkInterval);
          bootstrapped!.then(resolve).catch(reject);
        }
      }, 100);
    });
  }

  isSeeding = true;
  bootstrapped = (async () => {
    try {
      // Only run full seed if database is empty
      const empty = await isDatabaseEmpty();
      if (empty) {
        console.log("[seed] Database is empty, running initial seed...");
        await ensureDefaultPlans();
        await bootstrapSuperAdmin();
        console.log("[seed] Initial seed completed");
      } else {
        console.log("[seed] Database already has data, skipping seed");
      }
    } catch (err) {
      console.error("[seed] Error during database seeding:", err);
      bootstrapped = null;
      throw err;
    } finally {
      isSeeding = false;
    }
  })();

  return bootstrapped;
}
