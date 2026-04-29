import { useState } from "react";
import { useListPrograms, useListRankings, useGenerateRankings, getListRankingsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Trophy, Calculator, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Rankings() {
  const [selectedProgram, setSelectedProgram] = useState<number | null>(null);
  const { data: programs, isLoading: programsLoading } = useListPrograms();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: rankings, isLoading: rankingsLoading } = useListRankings(
    { programId: selectedProgram! },
    { query: { enabled: !!selectedProgram, queryKey: getListRankingsQueryKey({ programId: selectedProgram! }) } }
  );

  const generateRankings = useGenerateRankings();

  const handleGenerate = () => {
    if (!selectedProgram) return;
    
    generateRankings.mutate(
      { data: { programId: selectedProgram, examId: 1 } }, // Mock examId for now
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListRankingsQueryKey({ programId: selectedProgram }) });
          toast({ title: "Rankings generated successfully" });
        }
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Rankings & Allocation</h2>
          <p className="text-muted-foreground">View final scores and issue offer letters.</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="w-full sm:w-72">
              <Select 
                value={selectedProgram?.toString() || ""} 
                onValueChange={(v) => setSelectedProgram(parseInt(v))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a program" />
                </SelectTrigger>
                <SelectContent>
                  {programs?.map(p => (
                    <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {selectedProgram && (
              <Button onClick={handleGenerate} disabled={generateRankings.isPending} variant="secondary" className="gap-2">
                {generateRankings.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calculator className="h-4 w-4" />}
                Generate / Refresh Rankings
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {!selectedProgram ? (
            <div className="text-center py-12 text-muted-foreground flex flex-col items-center">
              <Trophy className="h-12 w-12 text-muted-foreground/30 mb-4" />
              <p>Select a program to view rankings</p>
            </div>
          ) : rankingsLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Rank</TableHead>
                  <TableHead>Candidate</TableHead>
                  <TableHead className="text-right">MCQ Score</TableHead>
                  <TableHead className="text-right">Interview</TableHead>
                  <TableHead className="text-right">Total Score</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rankings?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">No rankings generated yet.</TableCell>
                  </TableRow>
                ) : (
                  rankings?.map((rank) => (
                    <TableRow key={rank.candidateId} className={rank.rank <= 2 ? "bg-green-50/50" : ""}>
                      <TableCell className="font-bold text-lg">
                        {rank.rank}
                        {rank.rank === 1 && <Trophy className="inline h-4 w-4 text-yellow-500 ml-1" />}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{rank.name}</div>
                        <div className="text-xs text-muted-foreground">{rank.registrationNumber}</div>
                      </TableCell>
                      <TableCell className="text-right">{rank.mcqScore?.toFixed(2) || '-'}</TableCell>
                      <TableCell className="text-right">{rank.interviewScore?.toFixed(2) || '-'}</TableCell>
                      <TableCell className="text-right font-bold text-primary">{rank.totalScore?.toFixed(2) || '-'}</TableCell>
                      <TableCell className="text-center">
                        {rank.seatAllocated ? (
                          <Badge className="bg-green-600">Allocated</Badge>
                        ) : (
                          <Badge variant="outline">Waiting</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant={rank.seatAllocated ? "outline" : "default"} className="gap-1">
                          <FileText className="h-3 w-3" /> Offer
                        </Button>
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
