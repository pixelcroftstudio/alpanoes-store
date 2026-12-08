import "server-only";

/** Clerk (Sign in with Google) is on once its keys are set in the environment. */
export const clerkEnabled = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
);

export async function currentUserId(): Promise<string | null> {
  if (!clerkEnabled) return null;
  const { auth } = await import("@clerk/nextjs/server");
  const { userId } = await auth();
  return userId;
}
