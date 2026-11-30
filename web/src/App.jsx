import { BrowserRouter, Routes, Route } from "react-router-dom";
import Showcase from "./screens/Showcase.jsx";
import { useFamilyRoutes } from "./screens/FamilyRoutes.jsx";
import { useParentRoutes } from "./screens/ParentRoutes.jsx";
import { useStartRoutes } from "./screens/StartRoutes.jsx";

// The showcase page renders outside any BrowserRouter: React Router forbids a
// Router inside another Router, and each phone needs its own top-level
// MemoryRouter. Standalone /family/* and /parent/* share one flat
// BrowserRouter (route lists are flat with absolute paths — never nest
// <Routes> under a splat route, or the parent base is stripped and nothing
// matches).
function StandaloneApp() {
  const family = useFamilyRoutes(false);
  const parent = useParentRoutes();
  const start = useStartRoutes();
  return (
    <BrowserRouter>
      <Routes>
        {start}
        {family}
        {parent}
        <Route
          path="*"
          element={
            <main className="flex min-h-full items-center justify-center bg-bg p-6 text-center">
              <div>
                <h1 className="text-2xl font-bold text-ink">Not found</h1>
                <a href="/" className="mt-4 inline-block font-semibold text-primary">
                  Back to Orlo
                </a>
              </div>
            </main>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  const path = window.location.pathname;
  if (path.startsWith("/family") || path.startsWith("/parent") || path === "/welcome" || path === "/role") {
    return <StandaloneApp />;
  }
  return <Showcase />;
}
