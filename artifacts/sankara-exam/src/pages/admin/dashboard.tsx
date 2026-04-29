import { useGetCandidateStats, useListExams, useListInterviewPanels } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, Users, FileText, CheckCircle2, XCircle, Clock, Stethoscope, GraduationCap } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetCandidateStats();
  const { data: exams, isLoading: examsLoading } = useListExams();
  const { data: panels, isLoading: panelsLoading } = useListInterviewPanels();

  if (statsLoading || examsLoading || panelsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const activeExams = exams?.filter(e => e.status === "ongoing" || e.status === "scheduled") || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">Overview of candidates, exams, and panels.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Candidates</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats?.approved || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats?.pending || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rejected</CardTitle>
            <XCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats?.rejected || 0}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary" /> Active Exams
            </CardTitle>
            <CardDescription>Scheduled or ongoing examinations</CardDescription>
          </CardHeader>
          <CardContent>
            {activeExams.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active exams found.</p>
            ) : (
              <div className="space-y-4">
                {activeExams.map(exam => (
                  <div key={exam.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium">{exam.title}</p>
                      <p className="text-sm text-muted-foreground">{exam.programName}</p>
                    </div>
                    <Badge variant={exam.status === 'ongoing' ? 'default' : 'secondary'}>
                      {exam.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Stethoscope className="h-5 w-5 text-primary" /> Interview Panels
            </CardTitle>
            <CardDescription>Status of interview panels</CardDescription>
          </CardHeader>
          <CardContent>
            {panels?.length === 0 ? (
              <p className="text-sm text-muted-foreground">No panels created.</p>
            ) : (
              <div className="space-y-4">
                {panels?.map(panel => (
                  <div key={panel.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium">{panel.name}</p>
                      <p className="text-sm text-muted-foreground">{panel.programName}</p>
                    </div>
                    <Badge 
                      variant={panel.status === 'free' ? 'secondary' : panel.status === 'busy' ? 'destructive' : 'outline'}
                    >
                      {panel.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
