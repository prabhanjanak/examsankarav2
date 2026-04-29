import { useState } from "react";
import { useListExams, useCreateExam, getListExamsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Calendar, Clock, Users } from "lucide-react";
import { Link, useLocation } from "wouter";

export default function Exams() {
  const [, setLocation] = useLocation();
  const { data: exams, isLoading } = useListExams();

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft': return <Badge variant="secondary">Draft</Badge>;
      case 'scheduled': return <Badge variant="outline" className="border-blue-500 text-blue-700">Scheduled</Badge>;
      case 'ongoing': return <Badge variant="default" className="bg-green-600">Ongoing</Badge>;
      case 'completed': return <Badge variant="secondary" className="bg-gray-200">Completed</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Examinations</h2>
          <p className="text-muted-foreground">Manage MCQ exams and monitor ongoing sessions.</p>
        </div>
        <Button onClick={() => setLocation("/exams/new")} className="w-full sm:w-auto gap-2">
          <Plus className="h-4 w-4" />
          Create Exam
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center p-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Exam Title</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Candidates</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exams?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center">No exams found.</TableCell>
                  </TableRow>
                ) : (
                  exams?.map((exam) => (
                    <TableRow key={exam.id}>
                      <TableCell className="font-medium">{exam.title}</TableCell>
                      <TableCell>{exam.programName}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          {new Date(exam.date).toLocaleDateString()}
                        </div>
                        <div className="flex items-center gap-1 text-sm mt-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          {exam.startTime}
                        </div>
                      </TableCell>
                      <TableCell>{exam.durationMinutes} min</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Users className="h-3 w-3 text-muted-foreground" />
                          {exam.candidateCount}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(exam.status)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Link href={`/exams/${exam.id}`}>
                            <Button variant="outline" size="sm">Manage</Button>
                          </Link>
                          {exam.status === 'ongoing' && (
                            <Link href={`/exams/${exam.id}/monitor`}>
                              <Button variant="default" size="sm" className="bg-red-600 hover:bg-red-700 text-white">Monitor</Button>
                            </Link>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
