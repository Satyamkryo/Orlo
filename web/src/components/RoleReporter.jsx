import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// Which role a showcase phone has taken, read from where it is: the family
// screens mean Family, the parent screens mean Loved one, and the welcome and
// "Whose phone is this?" screens mean not chosen yet (null).
export function roleOfPath(pathname) {
  if (pathname.startsWith("/family")) return "family";
  if (pathname.startsWith("/parent")) return "loved";
  return null;
}

// Renders nothing; tells the showcase when its phone changes screen.
export default function RoleReporter({ onRole }) {
  const { pathname } = useLocation();
  useEffect(() => {
    onRole(roleOfPath(pathname));
  }, [pathname, onRole]);
  return null;
}