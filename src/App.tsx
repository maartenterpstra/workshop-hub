import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Home from "./pages/Home";
const Program = lazy(() => import("./pages/Program"));
const Abstracts = lazy(() => import("./pages/Abstracts"));
const Submission = lazy(() => import("./pages/Submission"));
const Registration = lazy(() => import("./pages/Registration"));
const Organizers = lazy(() => import("./pages/Organizers"));
const Venue = lazy(() => import("./pages/Venue"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Reviewers = lazy(() => import("./pages/Reviewers"));
const NotFound = lazy(() => import("./pages/NotFound"));
const SpeakerUpload = lazy(() => import("./pages/Upload"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const Submit = lazy(() => import("./pages/Submit"));
const MyAbstracts = lazy(() => import("./pages/MyAbstracts"));
const Review = lazy(() => import("./pages/Review"));
const Soc = lazy(() => import("./pages/Soc"));
const AdminAssignments = lazy(() => import("./pages/AdminAssignments"));
const SetPassword = lazy(() => import("./pages/SetPassword"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
import { AuthProvider } from "./contexts/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import RouteSeo from "./components/RouteSeo";
import AuthLinkErrorNotice from "./components/AuthLinkErrorNotice";


const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <RouteSeo />
          <AuthLinkErrorNotice />
          <div className="flex flex-col min-h-screen">
            <Header />

            <main className="flex-1">
              <ErrorBoundary>
              <Suspense fallback={<div className="container py-16 text-center text-muted-foreground">Loading…</div>}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/program" element={<Program />} />
                <Route path="/abstracts" element={<Abstracts />} />
                <Route path="/abstracts/:slug" element={<Abstracts />} />
                <Route path="/submission" element={<Submission />} />
                <Route path="/registration" element={<Registration />} />
                <Route path="/organizers" element={<Organizers />} />
                <Route path="/venue" element={<Venue />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/reviewers" element={<Reviewers />} />
                <Route path="/upload" element={<SpeakerUpload />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/unsubscribe" element={<Unsubscribe />} />
                <Route
                  path="/submit"
                  element={
                    <ProtectedRoute>
                      <Submit />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/submit/:abstractId"
                  element={
                    <ProtectedRoute>
                      <Submit />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/my-abstracts"
                  element={
                    <ProtectedRoute>
                      <MyAbstracts />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/review"
                  element={
                    <ProtectedRoute roles={["reviewer", "soc", "admin"]}>
                      <Review />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/soc"
                  element={
                    <ProtectedRoute roles={["soc", "admin"]}>
                      <Soc />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/assignments"
                  element={
                    <ProtectedRoute roles={["admin"]}>
                      <AdminAssignments />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/set-password"
                  element={<SetPassword />}
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
              </Suspense>
              </ErrorBoundary>
            </main>
            <Footer />
          </div>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
