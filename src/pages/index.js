export default function Home() {
  return null;
}

export async function getServerSideProps(ctx) {
  const { getServerSession } = await import("next-auth/next");
  const { authOptions } = await import("@/lib/auth");
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (!session?.user) {
    return { redirect: { destination: "/login", permanent: false } };
  }
  const dest =
    session.user.role === "SUPER_ADMIN" ? "/admin/dashboard" : "/dashboard";
  return { redirect: { destination: dest, permanent: false } };
}
