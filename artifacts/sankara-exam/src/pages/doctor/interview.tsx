import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useGetDoctorCandidates, useUpsertInterviewMark, getGetDoctorCandidatesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Loader2, ExternalLink, User, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function CandidateInterview() {
  const params = useParams();
  const candidateId = parseInt(params.candidateId || "0");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: candidates, isLoading } = useGetDoctorCandidates({
    query: {
      queryKey: getGetDoctorCandidatesQueryKey(),
    }
  });

  const candidate = candidates?.find(c => c.candidateId === candidateId);

  const [marks, setMarks] = useState<number>(candidate?.marksGiven || 0);
  const [remarks, setRemarks] = useState<string>(candidate?.remarks || "");

  const submitMarks = useUpsertInterviewMark();

  const handleSave = () => {
    if (!candidate) return;
    
    submitMarks.mutate(
      { data: { panelId: candidate.panelId, candidateId: candidate.candidateId, marks, remarks } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetDoctorCandidatesQueryKey() });
          toast({ title: "Evaluation saved successfully" });
          setLocation("/doctor");
        }
      }
    );
  };

  if (isLoading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (!candidate) {
    return <div className="text-center py-12">Candidate not found or not assigned to you.</div>;
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <Button variant="outline" size="icon" onClick={() => setLocation("/doctor")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Candidate Evaluation</h2>
          <p className="text-muted-foreground">{candidate.panelName}</p>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <Card>
            <CardHeader className="bg-muted/30 pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-5 w-5 text-primary" /> Profile
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <div className="text-sm font-medium text-muted-foreground">Name</div>
                <div className="font-semibold text-lg">{candidate.name}</div>
              </div>
              <div>
                <div className="text-sm font-medium text-muted-foreground">Reg No.</div>
                <div className="font-mono">{candidate.registrationNumber}</div>
              </div>
              <div>
                <div className="text-sm font-medium text-muted-foreground">Program</div>
                <div>{candidate.programName}</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="bg-muted/30 pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" /> Documents
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <Button variant="outline" className="w-full justify-start" asChild disabled={!candidate.documentsLink}>
                {candidate.documentsLink ? (
                  <a href={candidate.documentsLink} target="_blank" rel="noreferrer">
                    Application File <ExternalLink className="ml-auto h-4 w-4" />
                  </a>
                ) : (
                  <span>No Application Attached</span>
                )}
              </Button>
              <Button variant="outline" className="w-full justify-start" asChild disabled={!candidate.psychometricPdfUrl}>
                {candidate.psychometricPdfUrl ? (
                  <a href={candidate.psychometricPdfUrl} target="_blank" rel="noreferrer">
                    Psychometric Report <ExternalLink className="ml-auto h-4 w-4" />
                  </a>
                ) : (
                  <span>No Psychometric Report</span>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2">
          <Card className="h-full shadow-md border-primary/20">
            <CardHeader className="border-b bg-primary/5">
              <CardTitle className="text-xl text-primary">Evaluation Form</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-lg font-semibold">Overall Score (0-10)</Label>
                  <div className="text-3xl font-bold text-primary w-16 text-center bg-primary/10 rounded-md py-1">
                    {marks}
                  </div>
                </div>
                
                <div className="flex items-center gap-2 pt-2">
                  <div className="flex-1 flex gap-1">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => (
                      <button
                        key={num}
                        onClick={() => setMarks(num)}
                        className={`flex-1 h-12 rounded-md font-semibold transition-all ${
                          marks === num 
                            ? 'bg-primary text-primary-foreground shadow-md transform scale-105' 
                            : 'bg-muted hover:bg-muted-foreground/20 text-foreground'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground font-medium px-1">
                  <span>Poor</span>
                  <span>Average</span>
                  <span>Excellent</span>
                </div>
              </div>

              <div className="space-y-3">
                <Label htmlFor="remarks" className="text-lg font-semibold">Clinical Remarks & Notes</Label>
                <Textarea 
                  id="remarks"
                  placeholder="Enter observations, technical assessment, communication skills..."
                  className="min-h-[200px] resize-y text-base p-4"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>

              <Button 
                size="lg" 
                className="w-full text-lg h-14" 
                onClick={handleSave}
                disabled={submitMarks.isPending}
              >
                {submitMarks.isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : null}
                Save Evaluation
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
