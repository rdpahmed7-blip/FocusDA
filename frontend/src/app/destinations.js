import { site } from "../content/site.js";

/** Where a signed-in person starts, by role and account status. */
export function homePath(me) {
  if (me.profile.status === "suspended") return site.suspended.path;
  return me.profile.role === "admin" ? "/admin/payments" : "/workspace";
}
