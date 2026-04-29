import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, ProtectedRoute } from "@/lib/auth";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { DoctorLayout } from "@/components/layout/DoctorLayout";

// Pages
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import ChangePassword from "@/pages/change-password";

// Admin Pages
import Dashboard from "@/pages/admin/dashboard";
import Candidates from "@/pages/admin/candidates";
import CandidateDetail from "@/pages/admin/candidates/[id]";
import Exams from "@/pages/admin/exams";
import CreateExam from "@/pages/admin/exams/new";
import ExamDetail from "@/pages/admin/exams/[id]";
import ManageQuestions from "@/pages/admin/exams/questions";
import ExamMonitor from "@/pages/admin/exams/monitor";
import Interviews from "@/pages/admin/interviews";
import Rankings from "@/pages/admin/rankings";
import UsersList from "@/pages/admin/users";

// Doctor Pages
import DoctorDashboard from "@/pages/doctor/dashboard";
import CandidateInterview from "@/pages/doctor/interview";

// Student Pages
import StudentExam from "@/pages/student/exam";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/change-password">
        <ProtectedRoute>
          <ChangePassword />
        </ProtectedRoute>
      </Route>
      
      {/* Admin/Coordinator Routes */}
      <Route path="/dashboard">
        <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
          <AdminLayout><Dashboard /></AdminLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/candidates">
        <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
          <AdminLayout><Candidates /></AdminLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/candidates/:id">
        <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
          <AdminLayout><CandidateDetail /></AdminLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/exams">
        <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
          <AdminLayout><Exams /></AdminLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/exams/new">
        <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
          <AdminLayout><CreateExam /></AdminLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/exams/:id">
        <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
          <AdminLayout><ExamDetail /></AdminLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/exams/:id/questions">
        <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
          <AdminLayout><ManageQuestions /></AdminLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/exams/:id/monitor">
        <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
          <AdminLayout><ExamMonitor /></AdminLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/interviews">
        <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
          <AdminLayout><Interviews /></AdminLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/rankings">
        <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
          <AdminLayout><Rankings /></AdminLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/users">
        <ProtectedRoute allowedRoles={["super_admin"]}>
          <AdminLayout><UsersList /></AdminLayout>
        </ProtectedRoute>
      </Route>

      {/* Doctor Routes */}
      <Route path="/doctor">
        <ProtectedRoute allowedRoles={["doctor"]}>
          <DoctorLayout><DoctorDashboard /></DoctorLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/doctor/:candidateId">
        <ProtectedRoute allowedRoles={["doctor"]}>
          <DoctorLayout><CandidateInterview /></DoctorLayout>
        </ProtectedRoute>
      </Route>

      {/* Student Routes */}
      <Route path="/exam">
        <ProtectedRoute allowedRoles={["student"]}>
          <StudentExam />
        </ProtectedRoute>
      </Route>

      {/* Root redirect */}
      <Route path="/">
        <ProtectedRoute>
          <div />
        </ProtectedRoute>
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
