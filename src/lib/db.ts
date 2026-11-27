import mongoose from "mongoose";
import { getEnv } from "@/lib/env";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.__mongooseCache ?? {
  conn: null,
  promise: null,
};
globalThis.__mongooseCache = cached;

export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn) {
    // Health check: verify connection is still alive
    if (mongoose.connection.readyState === 1) {
      return cached.conn;
    }
    // Connection is stale, reset
    cached.conn = null;
    cached.promise = null;
  }

  if (!cached.promise) {
    const uri = getEnv().MONGODB_URI;
    if (!uri) {
      throw new Error("MONGODB_URI is required to connect to MongoDB (DB_PROVIDER=mongo)");
    }
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        // Connection pooling for serverless
        maxPoolSize: 10,
        minPoolSize: 2,
        // Timeouts
        serverSelectionTimeoutMS: 10000, // 10 seconds
        socketTimeoutMS: 45000, // 45 seconds
        // Retry settings
        retryWrites: true,
        retryReads: true,
      })
      .then((m) => {
        console.log("[db] MongoDB connected successfully");
        return m;
      })
      .catch((err) => {
        console.error("[db] MongoDB connection error:", err);
        cached.promise = null;
        throw err;
      });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}
