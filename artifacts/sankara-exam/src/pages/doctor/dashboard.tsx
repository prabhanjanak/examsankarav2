import { useGetDoctorCandidates, getGetDoctorCandidatesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Users, FileText, CheckCircle2 } from "lucide-react";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";

export default function DoctorDashboard() {
  const { data: candidates, isLoading } = useGetDoctorCandidates();

  if (isLoading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const completed = candidates?.filter(c => c.marksGiven != null) || [];
  const pending = candidates?.filter(c => c.marksGiven == null) || [];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">Interview Schedule</h1>
          <p className="text-muted-foreground mt-1">Your assigned candidates for today.</p>
        </div>
        <div className="text-right">
          <div className="text-sm font-medium text-muted-foreground">Progress</div>
          <div className="text-2xl font-bold text-primary">{completed.length} / {candidates?.length || 0}</div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="border-primary/20 shadow-md">
          <CardHeader className="bg-primary/5 pb-4">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" /> Pending Interviews
            </CardTitle>
            <CardDescription>Candidates waiting to be evaluated</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {pending.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">All interviews completed!</div>
            ) : (
              <div className="divide-y">
                {pending.map(c => (
                  <div key={c.candidateId} className="p-4 flex items-center justify-between hover:bg-muted/50 transition-colors">
                    <div>
                      <div className="font-semibold text-lg">{c.name}</div>
                      <div className="text-sm text-muted-foreground flex gap-2 items-center mt-1">
                        <span className="font-mono">{c.registrationNumber}</span>
                        <span>•</span>
                        <span>{c.programName}</span>
                      </div>
                    </div>
                    <Link href={`/doctor/${c.candidateId}`}>
                      <Button>Evaluate</Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="opacity-80">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" /> Completed
            </CardTitle>
            <CardDescription>Evaluated candidates</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {completed.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">No completed interviews yet.</div>
            ) : (
              <div className="divide-y">
                {completed.map(c => (
                  <div key={c.candidateId} className="p-4 flex items-center justify-between">
                    <div>
                      <div className="font-medium">{c.name}</div>
                      <div className="text-sm text-muted-foreground">{c.registrationNumber}</div>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                        Score: {c.marksGiven}/10
                      </Badge>
                      <div className="mt-2">
                        <Link href={`/doctor/${c.candidateId}`}>
                          <Button variant="ghost" size="sm" className="h-7 text-xs">Edit</Button>
                        </Link>
                      </div>
                    </div>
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
