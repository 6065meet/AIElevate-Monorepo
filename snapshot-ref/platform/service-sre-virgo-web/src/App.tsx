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
import { Layout } from "./components/refine-ui/layout/layout";

import { GetTenant } from "./pages/tenants/get";
import { EditTenant } from "./pages/tenants/edit";
import { ListTenant } from "./pages/tenants/list";
import { TenantWizard } from "./pages/tenants/wizard";
import { ListUser } from "./pages/users/list";
import { CreateUser } from "./pages/users/create";
import { Login } from "./pages/login";
import { AuthCallback } from "./pages/auth-callback";
import { HomePage } from "./pages/home";
import { ListEnterprise } from "./pages/enterprises/list";
import { CreateEnterprise } from "./pages/enterprises/create";
import { EditEnterprise } from "./pages/enterprises/edit";
import { ShowEnterprise } from "./pages/enterprises/show";
import { Users, Building2, Loader2, Home, Landmark } from "lucide-react";

const AuthLoading = () => (
  <div
    className="flex min-h-screen items-center justify-center"
    style={{ background: "var(--gradient-night-ops)" }}
  >
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
  </div>
);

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
            options={{
              syncWithLocation: true,
              warnWhenUnsavedChanges: true,
              disableTelemetry: true,
              title: {
                text: "Virgo",
                icon: (
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M3 4H8.2L12 16.5L15.8 4H21L14.2 22H9.8L3 4Z"
                      fill="currentColor"
                    />
                  </svg>
                ),
              },
            }}
            resources={[
              {
                name: "home",
                list: "/",
                meta: {
                  label: "Home",
                  icon: <Home className="h-4 w-4" />,
                },
              },
              {
                name: "customers/enterprises",
                list: "/enterprises",
                create: "/enterprises/create",
                edit: "/enterprises/edit/:id",
                show: "/enterprises/show/:id",
                meta: {
                  label: "Enterprises",
                  icon: <Landmark className="h-4 w-4" />,
                },
              },
              {
                name: "users",
                list: "/users",
                create: "/users/create",
                meta: {
                  label: "Employees",
                  icon: <Users className="h-4 w-4" />,
                },
              },
              {
                name: "tenants",
                list: "/tenants",
                create: "/tenants/wizard",
                edit: "/tenants/edit/:id",
                show: "/tenants/show/:id",
                meta: {
                  icon: <Building2 className="h-4 w-4" />,
                },
              },
              {
                name: "tenant_products",
                meta: {
                  hide: true,
                },
              },
            ]}
          >
            <Routes>
              <Route
                element={
                  <Authenticated
                    key="authenticated-routes"
                    redirectOnFail="/login"
                    loading={<AuthLoading />}
                  >
                    <Layout>
                      <Outlet />
                    </Layout>
                  </Authenticated>
                }
              >
                <Route index element={<HomePage />} />
                <Route path="/enterprises">
                  <Route index element={<ListEnterprise />} />
                  <Route path="show/:id" element={<ShowEnterprise />} />
                  <Route path="edit/:id" element={<EditEnterprise />} />
                  <Route path="create" element={<CreateEnterprise />} />
                </Route>
                <Route path="/tenants">
                  <Route index element={<ListTenant />} />
                  <Route path="wizard" element={<TenantWizard />} />
                  <Route path="edit/:id" element={<EditTenant />} />
                  <Route path="show/:id" element={<GetTenant />} />
                </Route>
                <Route path="/users">
                  <Route index element={<ListUser />} />
                  <Route path="create" element={<CreateUser />} />
                </Route>
              </Route>
              <Route
                element={
                  <Authenticated
                    key="unauth-routes"
                    fallback={<Outlet />}
                    loading={<AuthLoading />}
                  >
                    <Navigate to="/" />
                  </Authenticated>
                }
              >
                <Route path="/login" element={<Login />} />
              </Route>
              {/* Auth callback - not protected, backend has already completed OAuth */}
              <Route path="/auth-callback" element={<AuthCallback />} />
            </Routes>
            <Toaster />
            <RefineKbar />
            <UnsavedChangesNotifier />
            <DocumentTitleHandler
              handler={({ resource, action }) => {
                if (!resource?.name) return "Virgo";

                const capitalize = (s: string) =>
                  s.charAt(0).toUpperCase() + s.slice(1);
                const suffix =
                  action && action !== "list" ? ` / ${capitalize(action)}` : "";
                return `${capitalize(resource.name)}${suffix} | Virgo`;
              }}
            />
          </Refine>
        </ThemeProvider>
      </RefineKbarProvider>
    </BrowserRouter>
  );
}

export default App;
