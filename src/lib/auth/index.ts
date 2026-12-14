import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { INVITATION_COOKIE, verifyInvitationGrant } from "@/lib/auth/invitation";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database" },
  secret: env.AUTH_SECRET,
  trustHost: true,
  providers: [
    Google({
      clientId: env.AUTH_GOOGLE_ID,
      clientSecret: env.AUTH_GOOGLE_SECRET,
      authorization: { params: { scope: "openid email profile", prompt: "select_account" } },
    }),
  ],
  // The landing page doubles as the sign-in screen, so Auth.js points here when it
  // needs an auth URL. `src/proxy.ts` redirects `/` to the locale-prefixed variant.
  pages: { signIn: "/" },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return false;
      if (profile?.email_verified !== true) return false;
      if (env.ALLOW_PUBLIC_REGISTRATION) return true;

      const email = typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "";
      if (!email) return false;

      // Existing users are never gated, whatever the registration policy is.
      if (account.providerAccountId) {
        const linked = await prisma.account.findUnique({
          where: {
            provider_providerAccountId: {
              provider: account.provider,
              providerAccountId: account.providerAccountId,
            },
          },
          select: { userId: true },
        });
        if (linked) return true;
      }
      const existing = await prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
      });
      if (existing) return true;

      const grant = (await cookies()).get(INVITATION_COOKIE)?.value;
      if (verifyInvitationGrant(email, grant, env.AUTH_SECRET)) return true;

      // Runs before the adapter's createUser, so no user row is inserted until the
      // invitation code has been accepted on /invitation.
      return `/invitation?email=${encodeURIComponent(email)}`;
    },
    async session({ session, user }) {
      if (session.user) session.user.id = user.id;
      return session;
    },
  },
});
