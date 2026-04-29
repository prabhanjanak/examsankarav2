import { useParams, useLocation } from "wouter";
import { useGetCandidate, getGetCandidateQueryKey, useApproveCandidate, useRejectCandidate, getListCandidatesQueryKey, getGetCandidateStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, Check, X, ExternalLink, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function CandidateDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: candidate, isLoading } = useGetCandidate(id, {
    query: {
      enabled: !!id,
      queryKey: getGetCandidateQueryKey(id),
    }
  });

  const approveMutation = useApproveCandidate();
  const rejectMutation = useRejectCandidate();

  const handleApprove = () => {
    approveMutation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCandidateQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListCandidatesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetCandidateStatsQueryKey() });
        toast({ title: "Candidate approved" });
      }
    });
  };

  const handleReject = () => {
    rejectMutation.mutate({ id, data: { reason: "Did not meet criteria" } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCandidateQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListCandidatesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetCandidateStatsQueryKey() });
        toast({ title: "Candidate rejected" });
      }
    });
  };

  if (isLoading) {
    return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (!candidate) {
    return <div>Candidate not found</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/candidates")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Candidate Details</h2>
          <p className="text-muted-foreground">{candidate.registrationNumber}</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Personal Information</CardTitle>
              <Badge variant={
                candidate.status === 'approved' ? 'default' : 
                candidate.status === 'rejected' ? 'destructive' : 'secondary'
              } className={candidate.status === 'approved' ? 'bg-green-600' : ''}>
                {candidate.status}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Full Name</div>
                  <div className="text-lg">{candidate.name}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Registration Number</div>
                  <div className="text-lg font-mono">{candidate.registrationNumber}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Email</div>
                  <div>{candidate.email || 'N/A'}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Phone</div>
                  <div>{candidate.phone || 'N/A'}</div>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-muted-foreground mb-2">Applied Programs</div>
                <div className="flex gap-2 flex-wrap">
                  {candidate.programNames.map((p, i) => (
                    <Badge key={i} variant="outline">{p}</Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Documents</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 border rounded-md">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-muted-foreground" />
                  <span className="font-medium">Application Documents</span>
                </div>
                {candidate.documentsLink ? (
                  <Button variant="outline" size="sm" asChild>
                    <a href={candidate.documentsLink} target="_blank" rel="noreferrer" className="flex items-center gap-2">
                      View <ExternalLink className="h-3 w-3" />
                    </a>
                  </Button>
                ) : (
                  <span className="text-sm text-muted-foreground">Not provided</span>
                )}
              </div>

              <div className="flex items-center justify-between p-3 border rounded-md">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-muted-foreground" />
                  <span className="font-medium">Psychometric Test</span>
                </div>
                {candidate.psychometricPdfUrl ? (
                  <Button variant="outline" size="sm" asChild>
                    <a href={candidate.psychometricPdfUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2">
                      View PDF <ExternalLink className="h-3 w-3" />
                    </a>
                  </Button>
                ) : (
                  <span className="text-sm text-muted-foreground">Pending</span>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle>Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {candidate.status === 'pending' ? (
                <>
                  <Button 
                    className="w-full bg-green-600 hover:bg-green-700" 
                    onClick={handleApprove}
                    disabled={approveMutation.isPending || rejectMutation.isPending}
                  >
                    {approveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                    Approve Candidate
                  </Button>
                  <Button 
                    variant="destructive" 
                    className="w-full" 
                    onClick={handleReject}
                    disabled={approveMutation.isPending || rejectMutation.isPending}
                  >
                    {rejectMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <X className="mr-2 h-4 w-4" />}
                    Reject Candidate
                  </Button>
                </>
              ) : (
                <div className="text-center p-4 bg-muted/50 rounded-md">
                  <p className="text-sm text-muted-foreground mb-2">Status is finalized</p>
                  <Badge variant={candidate.status === 'approved' ? 'default' : 'destructive'} className={candidate.status === 'approved' ? 'bg-green-600' : ''}>
                    {candidate.status.toUpperCase()}
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
