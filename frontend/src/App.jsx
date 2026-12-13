// Real URLs, one per screen: /dashboard, /calls, /contacts, /bulk, /agents,
// /agents/:id, /prompts, /numbers, /team. Each loads on its own. Signed out,
// every path shows the sign-in screen; "/" sends you to the dashboard.
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import { TagsProvider } from "./tags.jsx";
import "./voicePreviews.js"; // fetches the voice clips once, at start-up
import "./voicePreviews.js"; // fetches the voice clips once, at start-up
import { Spinner } from "./ui.jsx";
import Layout from "./components/Layout.jsx";
import SignIn from "./pages/SignIn.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Calls from "./pages/Calls.jsx";
import Contacts from "./pages/Contacts.jsx";
import Agents from "./pages/Agents.jsx";
import AgentDetail from "./pages/AgentDetail.jsx";
import Prompts from "./pages/Prompts.jsx";
import Numbers from "./pages/Numbers.jsx";
import Bulk from "./pages/Bulk.jsx";
import Tasks from "./pages/Tasks.jsx";
import ToolCalls from "./pages/ToolCalls.jsx";
import CustomTools from "./pages/CustomTools.jsx";
import Tags from "./pages/Tags.jsx";
import ErrorLogs from "./pages/ErrorLogs.jsx";
import Settings from "./pages/Settings.jsx";
import Live from "./pages/Live.jsx";
import ChoosePlan from "./pages/ChoosePlan.jsx";
import PlanPrompt from "./components/PlanPrompt.jsx";
import SupportSignIn from "./pages/SupportSignIn.jsx";

export default function App() {
  const { me } = useAuth();
  const { pathname } = useLocation();
  if (pathname === "/support") return <SupportSignIn />; // opened from the admin site, whoever is signed in here
  if (me === undefined) return <Spinner />;
  if (!me) return <SignIn />;
  // No plan: the Studio still opens, to look around with 0 minutes (owner, 2026-12-10). The server refuses every
  // change until a plan is paid for; the rate card is its own page, /plans, reached from the minutes badge.
  return (
    <TagsProvider>
      <PlanPrompt />
      <Routes>
        <Route path="/plans" element={<ChoosePlan />} />
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/calls" element={<Calls />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/bulk" element={<Bulk />} />
          <Route path="/bulk/:runId" element={<Bulk />} />
          <Route path="/agents" element={<Agents />} />
          <Route path="/agents/:agentId" element={<AgentDetail />} />
          <Route path="/prompts" element={<Prompts />} />
          <Route path="/numbers" element={<Numbers />} />
          <Route path="/team" element={<Navigate to="/settings?tab=people" replace />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/your-tools" element={<CustomTools />} />
          <Route path="/tool-calls" element={<ToolCalls />} />
          <Route path="/usage" element={<Navigate to="/settings?tab=usage" replace />} />
          <Route path="/billing" element={<Navigate to="/settings?tab=billing" replace />} />
          <Route path="/tags" element={<Tags />} />
          <Route path="/errors" element={<ErrorLogs />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/live" element={<Live />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </TagsProvider>
  );
}
