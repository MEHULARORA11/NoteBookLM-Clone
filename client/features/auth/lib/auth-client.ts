import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

export const { signIn, signOut, useSession } = authClient;
 
/**
 * "use client";

import { useSession } from "@/features/auth";

export function UserAvatar() {
  const { data: session, isPending } = useSession();

  if (isPending) return <Skeleton className="h-8 w-8 rounded-full" />;
  if (!session) return null;

  return <Avatar user={session.user} />;
}
 */

// in cient components to get the session we need to use useSession
//   not getSession as getSession has header from next/headers which only 
// works at server side onl or on server actions or route handelers 
