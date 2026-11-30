import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Shop from "@/models/Shop";

/** How often JWT re-checks user/shop in DB (ms). Cuts most auth latency. */
const ACCESS_REFRESH_MS = 60_000;

export const authOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        phone: { label: "Phone", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.phone || !credentials?.password) {
          throw new Error("Phone and password are required");
        }

        await connectDB();
        const user = await User.findOne({ phone: credentials.phone.trim() })
          .select("name phone passwordHash role status shopId")
          .lean();
        if (!user) throw new Error("Invalid phone or password");

        const valid = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );
        if (!valid) throw new Error("Invalid phone or password");

        if (user.status === "BLOCKED") {
          throw new Error("Your account is blocked. Contact admin.");
        }

        return {
          id: String(user._id),
          name: user.name,
          phone: user.phone,
          role: user.role,
          status: user.status,
          shopId: user.shopId ? String(user.shopId) : null,
        };
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login" },
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.userId = user.id;
        token.role = user.role;
        token.status = user.status;
        token.shopId = user.shopId;
        token.phone = user.phone;
        token.name = user.name;
        token.accessCheckedAt = 0; // force refresh below
      }

      const stale =
        !token.accessCheckedAt ||
        Date.now() - Number(token.accessCheckedAt) > ACCESS_REFRESH_MS ||
        trigger === "update";

      if (token.userId && stale) {
        await connectDB();
        const [dbUser, shop] = await Promise.all([
          User.findById(token.userId)
            .select("status role shopId name phone")
            .lean(),
          token.shopId || user?.shopId
            ? Shop.findById(token.shopId || user?.shopId)
                .select("accessStatus accessEndDate shopName")
                .lean()
            : Promise.resolve(null),
        ]);

        if (!dbUser || dbUser.status === "BLOCKED") {
          token.status = "BLOCKED";
          token.shopAccessOk = false;
          token.accessCheckedAt = Date.now();
          return token;
        }

        token.status = dbUser.status;
        token.role = dbUser.role;
        token.shopId = dbUser.shopId ? String(dbUser.shopId) : null;
        token.name = dbUser.name;
        token.phone = dbUser.phone;

        if (dbUser.role === "SHOP_OWNER" && dbUser.shopId) {
          const shopDoc =
            shop && String(shop._id) === String(dbUser.shopId)
              ? shop
              : await Shop.findById(dbUser.shopId)
                  .select("accessStatus accessEndDate shopName")
                  .lean();
          if (shopDoc) {
            token.shopName = shopDoc.shopName;
            token.accessStatus = shopDoc.accessStatus;
            token.accessEndDate = shopDoc.accessEndDate
              ? new Date(shopDoc.accessEndDate).toISOString()
              : null;
            const expired =
              shopDoc.accessEndDate &&
              new Date() > new Date(shopDoc.accessEndDate);
            token.shopAccessOk =
              shopDoc.accessStatus === "ACTIVE" && !expired;
          } else {
            token.shopAccessOk = false;
          }
        } else if (dbUser.role === "SUPER_ADMIN") {
          token.shopAccessOk = true;
        }

        token.accessCheckedAt = Date.now();
      }

      return token;
    },
    async session({ session, token }) {
      session.user = {
        id: token.userId,
        name: token.name,
        phone: token.phone,
        role: token.role,
        status: token.status,
        shopId: token.shopId || null,
        shopName: token.shopName || null,
        accessStatus: token.accessStatus || null,
        accessEndDate: token.accessEndDate || null,
        shopAccessOk: token.shopAccessOk ?? token.role === "SUPER_ADMIN",
      };
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
