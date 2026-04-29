import { useState } from "react";
import { useListInterviewPanels, useCreateInterviewPanel, getListInterviewPanelsQueryKey, useListPrograms, useListUsers } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Stethoscope, Users } from "lucide-react";
import { Link } from "wouter";

export default function Interviews() {
  const { data: panels, isLoading } = useListInterviewPanels({});
  
  // Minimal UI for panels, real app would have a creation dialog here
  
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Interview Panels</h2>
          <p className="text-muted-foreground">Manage interview panels and assign candidates.</p>
        </div>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Create Panel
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
                  <TableHead>Panel Name</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Doctors</TableHead>
                  <TableHead>Candidates</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {panels?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No interview panels found.</TableCell>
                  </TableRow>
                ) : (
                  panels?.map((panel) => (
                    <TableRow key={panel.id}>
                      <TableCell className="font-medium">{panel.name}</TableCell>
                      <TableCell>{panel.programName}</TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {panel.doctorNames.map((name, i) => (
                            <div key={i} className="flex items-center gap-1 text-sm">
                              <Stethoscope className="h-3 w-3 text-muted-foreground" />
                              {name}
                            </div>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="gap-1">
                          <Users className="h-3 w-3" /> {panel.candidateCount}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={panel.status === 'free' ? 'secondary' : panel.status === 'busy' ? 'destructive' : 'outline'}>
                          {panel.status.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm">Manage</Button>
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
