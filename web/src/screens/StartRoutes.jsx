import { Navigate, Route } from "react-router-dom";
import Welcome from "./onboarding/Welcome.jsx";
import Role from "./onboarding/Role.jsx";

// The two screens every new phone sees first, whoever will use it: welcome,
// then "Whose phone is this?". The choice sends the phone down the family or
// the loved one path. Flat route list, like the other route files.
export function useStartRoutes() {
  return (
    <>
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/role" element={<Role />} />
      <Route path="/family/welcome" element={<Navigate to="/welcome" replace />} />
    </>
  );
}