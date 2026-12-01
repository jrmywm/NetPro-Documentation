import Home from "./Pages/Home";
import Overview from "./Pages/Overview";
import DeviceEntry from "./Pages/DeviceEntry";
import Npb from "./Pages/Npb";
import Ps from "./Pages/Ps";

import { createBrowserRouter, Link, RouterProvider } from "react-router-dom";
import Dashboard from "./Pages/Dashboard";
import SignIn from "./Pages/SignIn";
import Register from "./Pages/Register";
import NpbList from "./Pages/NpbList";
import PsList from "./Pages/PsList";
import CsvImports from "./Pages/CsvImports";
import EnforcementSettings from "./Pages/EnforcementSettings";
import BlockedListTable from "./components/BlockedListTable";

const BlocklistPage = () => (
  <section>
    <div className="netpro-page-lead">
      <div>
        <div className="netpro-kicker">Policy management</div>
        <h1 className="netpro-title">Blocklist</h1>
        <p>Inspect, add, update, or remove domain and IPv4 blocking rules.</p>
      </div>
      <Link className="netpro-action" to="/dashboard/imports">Import CSV →</Link>
    </div>
    <div className="netpro-panel">
      <BlockedListTable />
    </div>
  </section>
);

const router = createBrowserRouter([
  {
    path: "/",
    element: <SignIn />,
  },
  {
    path: "register",
    element: <Register />,
  },
  {
    path: "dashboard",
    element: <Dashboard />,
    children: [
      { path: "blocklist", element: <BlocklistPage /> },
      { path: "imports", element: <CsvImports /> },
      { path: "enforcement", element: <EnforcementSettings /> },
      {
        index: true,
        element: <Overview />,
      },
      { path: "devices", element: <Home /> },
      {
        path: "npb",
        element: <DeviceEntry kind="npb"><Npb /></DeviceEntry>,
      },
      {
        path: "ps",
        element: <DeviceEntry kind="ps"><Ps /></DeviceEntry>,
      },
      {
        path: "npbView",
        element: <NpbList />,
      },
      {
        path: "psView",
        element: <PsList />,
      },
    ],
  },
]);

const App = () => {
  return <RouterProvider router={router} />;
};

export default App;
