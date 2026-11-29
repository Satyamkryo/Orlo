import { useState } from "react";
import { Route } from "react-router-dom";
import FamilyDashboard from "./FamilyDashboard.jsx";
import FamilyDay from "./FamilyDay.jsx";
import FamilySettings from "./FamilySettings.jsx";
import Welcome from "./onboarding/Welcome.jsx";
import Signup from "./onboarding/Signup.jsx";
import Verify from "./onboarding/Verify.jsx";
import Setup from "./onboarding/Setup.jsx";
import Link from "./onboarding/Link.jsx";
import RequireOnboarded from "./RequireOnboarded.jsx";

// Flat route list (absolute paths, no nested <Routes>): the same list renders
// under a standalone BrowserRouter and under each showcase MemoryRouter.
export function useFamilyRoutes(embedded) {
  const [phone, setPhone] = useState("");
  return (
    <>
      <Route path="/family/welcome" element={<Welcome />} />
      <Route path="/family/signup" element={<Signup phone={phone} setPhone={setPhone} />} />
      <Route path="/family/verify" element={<Verify phone={phone} />} />
      <Route path="/family/setup" element={<Setup phone={phone} />} />
      <Route path="/family/link" element={<RequireOnboarded><Link /></RequireOnboarded>} />
      <Route path="/family" element={<RequireOnboarded><FamilyDashboard embedded={embedded} /></RequireOnboarded>} />
      <Route path="/family/day/:id" element={<RequireOnboarded><FamilyDay /></RequireOnboarded>} />
      <Route path="/family/settings" element={<RequireOnboarded><FamilySettings embedded={embedded} /></RequireOnboarded>} />
    </>
  );
}
