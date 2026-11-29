import { Route } from "react-router-dom";
import ParentTalk from "./ParentTalk.jsx";
import ParentHistory from "./ParentHistory.jsx";
import ParentLink from "./ParentLink.jsx";
import RequireLinked from "./RequireLinked.jsx";

// Flat route list (absolute paths, no nested <Routes>): shared by the
// standalone BrowserRouter and the showcase parent MemoryRouter.
export function useParentRoutes() {
  return (
    <>
      <Route path="/parent/link" element={<ParentLink />} />
      <Route path="/parent/history" element={<RequireLinked><ParentHistory /></RequireLinked>} />
      <Route path="/parent" element={<RequireLinked><ParentTalk /></RequireLinked>} />
    </>
  );
}
