import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { config } from "dotenv";
import { resolve } from "path";

config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

const MONGODB_URI = process.env.MONGODB_URI;
const phone = process.env.SUPER_ADMIN_PHONE;
const password = process.env.SUPER_ADMIN_PASSWORD;
const name = process.env.SUPER_ADMIN_NAME || "Super Admin";

if (!MONGODB_URI || !phone || !password) {
  console.error(
    "Missing MONGODB_URI, SUPER_ADMIN_PHONE, or SUPER_ADMIN_PASSWORD"
  );
  process.exit(1);
}

const userSchema = new mongoose.Schema(
  {
    name: String,
    phone: { type: String, unique: true },
    email: String,
    passwordHash: String,
    role: String,
    status: String,
    shopId: mongoose.Schema.Types.ObjectId,
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

async function seed() {
  await mongoose.connect(MONGODB_URI);
  const existing = await User.findOne({ phone });
  if (existing) {
    console.log(`Super Admin already exists for phone ${phone}`);
    await mongoose.disconnect();
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({
    name,
    phone,
    passwordHash,
    role: "SUPER_ADMIN",
    status: "ACTIVE",
  });
  console.log(`Super Admin created: ${phone}`);
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
