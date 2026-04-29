import { useState } from "react";
import {
  useListCandidates, useApproveCandidate, useRejectCandidate, useSyncCandidates,
  useCreateCandidate, useListPrograms,
  getListCandidatesQueryKey, getGetCandidateStatsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Search, RefreshCw, Check, X, Eye, Loader2, Plus, Filter } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

export default function Candidates() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const { data: candidates, isLoading } = useListCandidates({});
  const { data: programs } = useListPrograms({});
  const approveMutation = useApproveCandidate();
  const rejectMutation = useRejectCandidate();
  const syncMutation = useSyncCandidates();
  const createMutation = useCreateCandidate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [addOpen, setAddOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [addForm, setAddForm] = useState({ name: "", email: "", phone: "", documentsLink: "", programIds: [] as number[] });
  const [spreadsheetId, setSpreadsheetId] = useState("");

  const filteredCandidates = candidates?.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase())
      || c.registrationNumber.toLowerCase().includes(searchTerm.toLowerCase())
      || c.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleApprove = (id: number) => {
    approveMutation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCandidatesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetCandidateStatsQueryKey() });
        toast({ title: "Candidate approved" });
      },
    });
  };

  const handleReject = (id: number) => {
    rejectMutation.mutate({ id, data: { reason: "Did not meet criteria" } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCandidatesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetCandidateStatsQueryKey() });
        toast({ title: "Candidate rejected" });
      },
    });
  };

  const handleSync = () => {
    if (!spreadsheetId.trim()) return;
    syncMutation.mutate({ data: { spreadsheetId: spreadsheetId.trim() } }, {
      onSuccess: (data: any) => {
        queryClient.invalidateQueries({ queryKey: getListCandidatesQueryKey() });
        toast({ title: "Sync complete", description: `Synced: ${data.synced}, Skipped: ${data.skipped}` });
        setSyncOpen(false);
      },
      onError: () => {
        toast({ title: "Sync requires Google API setup", description: "Configure Google Sheets API credentials to enable sync.", variant: "destructive" });
      },
    });
  };

  const handleCreate = () => {
    if (!addForm.name || !addForm.programIds.length) {
      toast({ title: "Name and at least one program required", variant: "destructive" });
      return;
    }
    createMutation.mutate(
      { data: { name: addForm.name, email: addForm.email || undefined, phone: addForm.phone || undefined, programIds: addForm.programIds, documentsLink: addForm.documentsLink || undefined } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCandidatesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetCandidateStatsQueryKey() });
          toast({ title: "Candidate added" });
          setAddOpen(false);
          setAddForm({ name: "", email: "", phone: "", documentsLink: "", programIds: [] });
        },
        onError: (err: any) => {
          toast({ title: "Failed to add candidate", description: err?.response?.data?.error, variant: "destructive" });
        },
      }
    );
  };

  const statusCounts = {
    all: candidates?.length ?? 0,
    pending: candidates?.filter(c => c.status === "pending").length ?? 0,
    approved: candidates?.filter(c => c.status === "approved").length ?? 0,
    rejected: candidates?.filter(c => c.status === "rejected").length ?? 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Candidates</h2>
          <p className="text-muted-foreground">Review and approve applicant applications.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setSyncOpen(true)} disabled={syncMutation.isPending} className="gap-2">
            {syncMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Sync from Sheets
          </Button>
          <Button className="gap-2" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Manually
          </Button>
        </div>
      </div>

      {/* Status filter pills */}
      <div className="flex gap-2 flex-wrap">
        {(["all", "pending", "approved", "rejected"] as const).map(s => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${statusFilter === s ? "bg-primary text-white border-primary" : "bg-white border-gray-200 hover:bg-gray-50"}`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
            <span className="ml-1.5 text-xs opacity-70">({statusCounts[s]})</span>
          </button>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search by name, reg no, or email..."
              className="pl-9 w-full md:max-w-sm"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center p-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reg No</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Programs</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCandidates?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No candidates found.</TableCell>
                    </TableRow>
                  ) : (
                    filteredCandidates?.map(candidate => (
                      <TableRow key={candidate.id}>
                        <TableCell className="font-medium font-mono text-sm">{candidate.registrationNumber}</TableCell>
                        <TableCell>
                          <div className="font-medium">{candidate.name}</div>
                          <div className="text-xs text-muted-foreground">{candidate.email}</div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {candidate.programNames.map((p, i) => (
                              <Badge key={i} variant="outline" className="text-xs">{p}</Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={candidate.status === "approved" ? "default" : candidate.status === "rejected" ? "destructive" : "secondary"}
                            className={candidate.status === "approved" ? "bg-green-600" : ""}
                          >
                            {candidate.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Link href={`/candidates/${candidate.id}`}>
                              <Button variant="ghost" size="icon" title="View Details">
                                <Eye className="h-4 w-4 text-primary" />
                              </Button>
                            </Link>
                            {candidate.status === "pending" && (
                              <>
                                <Button variant="ghost" size="icon" onClick={() => handleApprove(candidate.id)} title="Approve"
                                  disabled={approveMutation.isPending}>
                                  <Check className="h-4 w-4 text-green-600" />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => handleReject(candidate.id)} title="Reject"
                                  disabled={rejectMutation.isPending}>
                                  <X className="h-4 w-4 text-red-600" />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Candidate Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Add Candidate Manually</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Full Name <span className="text-destructive">*</span></Label>
              <Input value={addForm.name} onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))} placeholder="Candidate full name" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Email</Label>
                <Input type="email" value={addForm.email} onChange={e => setAddForm(f => ({ ...f, email: e.target.value }))} placeholder="candidate@email.com" />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input value={addForm.phone} onChange={e => setAddForm(f => ({ ...f, phone: e.target.value }))} placeholder="+91 98765 43210" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Documents Link (Google Drive)</Label>
              <Input value={addForm.documentsLink} onChange={e => setAddForm(f => ({ ...f, documentsLink: e.target.value }))} placeholder="https://drive.google.com/..." />
            </div>
            <div className="space-y-2">
              <Label>Applied Programs <span className="text-destructive">*</span></Label>
              <div className="grid grid-cols-2 gap-2">
                {programs?.map(p => (
                  <label key={p.id} className="flex items-center gap-2 cursor-pointer p-2 border rounded-md hover:bg-muted/50">
                    <Checkbox
                      checked={addForm.programIds.includes(p.id)}
                      onCheckedChange={checked => setAddForm(f => ({
                        ...f,
                        programIds: checked
                          ? [...f.programIds, p.id]
                          : f.programIds.filter(id => id !== p.id),
                      }))}
                    />
                    <span className="text-sm">{p.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending || !addForm.name || !addForm.programIds.length}>
              {createMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Add Candidate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sync from Sheets Dialog */}
      <Dialog open={syncOpen} onOpenChange={setSyncOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Sync from Google Sheets</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Enter the Google Sheets spreadsheet ID to import candidates from the fellowship application form. Requires Google Sheets API credentials to be configured on the server.
            </p>
            <div className="space-y-1">
              <Label>Spreadsheet ID</Label>
              <Input
                value={spreadsheetId}
                onChange={e => setSpreadsheetId(e.target.value)}
                placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms"
              />
              <p className="text-xs text-muted-foreground">Found in the Google Sheets URL after /spreadsheets/d/</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSyncOpen(false)}>Cancel</Button>
            <Button onClick={handleSync} disabled={syncMutation.isPending || !spreadsheetId.trim()}>
              {syncMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              Start Sync
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
