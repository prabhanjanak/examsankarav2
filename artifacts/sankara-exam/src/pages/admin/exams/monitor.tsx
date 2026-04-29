import { useParams, useLocation } from "wouter";
import { useGetExam, useListProctoringAlerts, useListAllSessions, getGetExamQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, ArrowLeft, ShieldAlert, Monitor, CheckCircle2 } from "lucide-react";

export default function ExamMonitor() {
  const params = useParams();
  const examId = parseInt(params.id || "0");
  const [, setLocation] = useLocation();

  const { data: exam, isLoading: examLoading } = useGetExam(examId, {
    query: { enabled: !!examId, queryKey: getGetExamQueryKey(examId) }
  });

  const { data: alerts, isLoading: alertsLoading } = useListProctoringAlerts({ examId }, {
    query: { enabled: !!examId, refetchInterval: 5000 }
  });

  const { data: sessions, isLoading: sessionsLoading } = useListAllSessions({ examId }, {
    query: { enabled: !!examId, refetchInterval: 10000 }
  });

  if (examLoading || alertsLoading || sessionsLoading) {
    return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const activeCount = sessions?.filter(s => s.status === 'active').length || 0;
  const submittedCount = sessions?.filter(s => s.status === 'submitted' || s.status === 'auto_submitted').length || 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation(`/exams/${examId}`)}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Live Monitoring Dashboard</h2>
          <p className="text-muted-foreground">{exam?.title}</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">{activeCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Submitted</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{submittedCount}</div>
          </CardContent>
        </Card>
        <Card className="border-red-200 bg-red-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-red-800">Total Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{alerts?.length || 0}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-red-500" /> Recent Security Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            {alerts?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No alerts detected.</div>
            ) : (
              <div className="space-y-4">
                {alerts?.slice(0, 10).map((alert) => (
                  <div key={alert.id} className="flex items-start gap-3 border-b pb-3 last:border-0">
                    <ShieldAlert className="h-4 w-4 text-red-500 mt-1" />
                    <div>
                      <p className="font-medium text-sm">{alert.candidateName}</p>
                      <p className="text-xs text-red-600 font-medium">{alert.eventType.replace('_', ' ').toUpperCase()}</p>
                      <p className="text-xs text-muted-foreground">{new Date(alert.timestamp).toLocaleTimeString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="h-5 w-5 text-primary" /> Session Status
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Alerts</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-4">No active sessions</TableCell>
                  </TableRow>
                ) : (
                  sessions?.map((session) => (
                    <TableRow key={session.sessionId}>
                      <TableCell>
                        <div className="font-medium">{session.candidateName}</div>
                        <div className="text-xs text-muted-foreground">{session.registrationNumber}</div>
                      </TableCell>
                      <TableCell>
                        {session.status === 'active' ? (
                          <Badge className="bg-primary/10 text-primary hover:bg-primary/20">Active</Badge>
                        ) : (
                          <Badge variant="outline" className="text-green-600 border-green-600">
                            <CheckCircle2 className="h-3 w-3 mr-1" /> Submitted
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {session.alertCount > 0 ? (
                          <Badge variant="destructive" className="rounded-full w-6 h-6 p-0 inline-flex items-center justify-center">
                            {session.alertCount}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
