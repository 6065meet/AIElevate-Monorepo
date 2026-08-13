import { Refine, Authenticated } from "@refinedev/core";
import { RefineKbar, RefineKbarProvider } from "@refinedev/kbar";

import routerProvider, {
  DocumentTitleHandler,
  UnsavedChangesNotifier,
} from "@refinedev/react-router";
import { BrowserRouter, Route, Routes, Outlet, Navigate } from "react-router";
import "./App.css";

import { virgoAPIDataProvider } from "./providers/data";
import { authProvider } from "./providers/authentication";

import { Toaster } from "./components/refine-ui/notification/toaster";
import { useNotificationProvider } from "./components/refine-ui/notification/use-notification-provider";
import { ThemeProvider } from "./components/refine-ui/theme/theme-provider";
import { Header } from "./components/custom/header";

import { GetTenant } from "./pages/tenants/get";
import { EditTenant } from "./pages/tenants/edit";
import { CreateTenant } from "./pages/tenants/create";
import { ListTenant } from "./pages/tenants/list";
import { ListUser } from "./pages/users/list";
import { CreateUser } from "./pages/users/create";
import { EditUser } from "./pages/users/edit";
import { Login } from "./pages/login";
import { AuthCallback } from "./components/custom/authCallback";


function App() {
  return (
    <BrowserRouter>
      <RefineKbarProvider>
        <ThemeProvider>
          <Refine
            dataProvider={virgoAPIDataProvider}
            notificationProvider={useNotificationProvider()}
            routerProvider={routerProvider}
            authProvider={authProvider}
            resources={[
              {
                name: "users",
                list: "/users",
                create: "/users/create",
                edit: "/users/edit/:id",
              },
              {
                name: "tenants",
                list: "/tenants",
                create: "/tenants/create",
                edit: "/tenants/edit/:id",
                show: "/tenants/show/:id",
              },
            ]}
            options={{
              syncWithLocation: true,
              warnWhenUnsavedChanges: true
            }}
          >
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route
                element={
                  <Authenticated key="authenticated-routes" fallback={<Login />}>
                    <>
                      <Header />
                      <Outlet />
                    </>
                  </Authenticated>
                }
              >
                <Route path="tenants/show/:id" element={<GetTenant />} />
                <Route path="tenants/edit/:id" element={<EditTenant />} />
                <Route path="tenants" element={<ListTenant />} />
                <Route path="tenants/create" element={<CreateTenant />} />
                <Route path="users" element={<ListUser />} />
                <Route path="users/edit/:id" element={<EditUser />} />
                <Route path="users/create" element={<CreateUser />} />
                <Route index element={<Navigate to="/tenants" replace />} />
              </Route>
            </Routes>
            <Toaster />
            <RefineKbar />
            <UnsavedChangesNotifier />
            <DocumentTitleHandler />
          </Refine>
        </ThemeProvider>
      </RefineKbarProvider>
    </BrowserRouter>
  );
}

export default App;
