import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Shop from "@/models/Shop";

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
        const user = await User.findOne({ phone: credentials.phone.trim() });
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
          id: user._id.toString(),
          name: user.name,
          phone: user.phone,
          role: user.role,
          status: user.status,
          shopId: user.shopId ? user.shopId.toString() : null,
        };
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login" },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.role = user.role;
        token.status = user.status;
        token.shopId = user.shopId;
        token.phone = user.phone;
      }

      if (token.userId) {
        await connectDB();
        const dbUser = await User.findById(token.userId).select(
          "status role shopId name phone"
        );
        if (!dbUser || dbUser.status === "BLOCKED") {
          token.status = "BLOCKED";
          return token;
        }
        token.status = dbUser.status;
        token.role = dbUser.role;
        token.shopId = dbUser.shopId ? dbUser.shopId.toString() : null;
        token.name = dbUser.name;
        token.phone = dbUser.phone;

        if (dbUser.role === "SHOP_OWNER" && dbUser.shopId) {
          const shop = await Shop.findById(dbUser.shopId).select(
            "accessStatus accessEndDate shopName"
          );
          if (shop) {
            token.shopName = shop.shopName;
            token.accessStatus = shop.accessStatus;
            token.accessEndDate = shop.accessEndDate
              ? shop.accessEndDate.toISOString()
              : null;
            const expired =
              shop.accessEndDate && new Date() > new Date(shop.accessEndDate);
            token.shopAccessOk =
              shop.accessStatus === "ACTIVE" && !expired;
          } else {
            token.shopAccessOk = false;
          }
        }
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
