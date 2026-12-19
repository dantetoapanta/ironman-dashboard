import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Home from "./pages/Home";
import Timeline from "./pages/Timeline";
import FitnessTests from "./pages/FitnessTests";
import RaceDay from "./pages/RaceDay";
import Templates from "./pages/Templates";
import Settings from "./pages/Settings";
import PrintFullPlan from "./pages/PrintFullPlan";
import PlanVsActual from "./pages/PlanVsActual";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="today" element={<Dashboard />} />
          <Route path="timeline" element={<Timeline />} />
          <Route path="weekly-recap" element={<PlanVsActual />} />
          <Route path="plan-vs-actual" element={<Navigate to="/weekly-recap" replace />} />
          <Route path="fitness" element={<FitnessTests />} />
          <Route path="race-day" element={<RaceDay />} />
          <Route path="templates" element={<Templates />} />
          <Route path="settings" element={<Settings />} />
          <Route path="print/full-plan" element={<PrintFullPlan />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
