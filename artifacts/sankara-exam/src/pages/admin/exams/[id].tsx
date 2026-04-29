import { useParams, useLocation, Link } from "wouter";
import { useGetExam, getGetExamQueryKey, useUpdateExam, getListExamsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, Users, FileQuestion, MonitorPlay, Calendar, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function ExamDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: exam, isLoading } = useGetExam(id, {
    query: {
      enabled: !!id,
      queryKey: getGetExamQueryKey(id),
    }
  });

  const updateExam = useUpdateExam();

  const handleStatusChange = (newStatus: string) => {
    updateExam.mutate({ id, data: { status: newStatus } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetExamQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListExamsQueryKey() });
        toast({ title: `Exam status updated to ${newStatus}` });
      }
    });
  };

  if (isLoading) {
    return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (!exam) {
    return <div>Exam not found</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/exams")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{exam.title}</h2>
            <p className="text-muted-foreground">{exam.programName}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge className="text-sm px-3 py-1" variant={exam.status === 'ongoing' ? 'default' : 'secondary'}>
            {exam.status.toUpperCase()}
          </Badge>
          {exam.status === 'draft' && (
            <Button onClick={() => handleStatusChange('scheduled')} size="sm">Schedule Exam</Button>
          )}
          {exam.status === 'scheduled' && (
            <Button onClick={() => handleStatusChange('ongoing')} size="sm" className="bg-green-600 hover:bg-green-700">Start Exam</Button>
          )}
          {exam.status === 'ongoing' && (
            <Button onClick={() => handleStatusChange('completed')} size="sm" variant="destructive">End Exam</Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Date:</span> {new Date(exam.date).toLocaleDateString()}
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Time:</span> {exam.startTime} ({exam.durationMinutes} mins)
            </div>
            {exam.classroom && (
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium">Classroom:</span> {exam.classroom}
              </div>
            )}
            {exam.batch && (
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium">Batch:</span> {exam.batch}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Questions ({exam.questionCount})</CardTitle>
            <CardDescription>Manage MCQ questions</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-6 gap-4">
            <FileQuestion className="h-12 w-12 text-muted-foreground/50" />
            <Link href={`/exams/${exam.id}/questions`}>
              <Button className="w-full">Manage Questions</Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Candidates ({exam.candidateCount})</CardTitle>
            <CardDescription>Manage assigned candidates</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-6 gap-4">
            <Users className="h-12 w-12 text-muted-foreground/50" />
            <Button variant="outline" className="w-full">Assign Candidates</Button>
          </CardContent>
        </Card>
      </div>

      {(exam.status === 'ongoing' || exam.status === 'completed') && (
        <Card className="border-primary/50 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MonitorPlay className="h-5 w-5 text-primary" /> Live Monitoring
            </CardTitle>
            <CardDescription>Monitor candidate progress and security alerts</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href={`/exams/${exam.id}/monitor`}>
              <Button className="bg-primary text-primary-foreground">Open Proctoring Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
