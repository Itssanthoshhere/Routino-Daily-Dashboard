/** Auth.js assembles chunks itself; pass its base name, including the secure prefix. */
export function googleSessionCookie(cookies: readonly { name: string }[]) {
  const cookie = cookies.find(({ name }) =>
    /^(?:__Secure-)?(?:authjs|next-auth)\.session-token(?:\.\d+)?$/.test(name),
  );
  return cookie ? { name: cookie.name.replace(/\.\d+$/, "") } : undefined;
}
