import { useState } from "react";
import { useListUsers, useCreateUser, useResetUserPassword, getListUsersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, KeyRound, Copy } from "lucide-react";

export default function UsersList() {
  const { data: users, isLoading } = useListUsers();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createUser = useCreateUser();
  const resetPassword = useResetUserPassword();

  const [addOpen, setAddOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState<{ id: number; name: string } | null>(null);
  const [newTempPwd, setNewTempPwd] = useState<string | null>(null);
  const [form, setForm] = useState({
    salutation: "", name: "", email: "", role: "admin" as const,
    tempPassword: `Sankara@${Math.floor(Math.random() * 9000 + 1000)}`,
  });

  const handleCreate = () => {
    if (!form.name || !form.email || !form.role) return;
    createUser.mutate(
      { data: { salutation: form.salutation || undefined, name: form.name, email: form.email, role: form.role, password: form.tempPassword } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
          toast({ title: "Staff member created", description: `Temp password: ${form.tempPassword}` });
          setAddOpen(false);
          setForm({ salutation: "", name: "", email: "", role: "admin", tempPassword: `Sankara@${Math.floor(Math.random() * 9000 + 1000)}` });
        },
        onError: (err: any) => {
          toast({ title: "Failed to create user", description: err?.response?.data?.error ?? "Unknown error", variant: "destructive" });
        },
      }
    );
  };

  const handleResetPassword = (userId: number) => {
    const tmpPwd = `Reset@${Math.floor(Math.random() * 9000 + 1000)}`;
    resetPassword.mutate(
      { id: userId, data: { newPassword: tmpPwd } },
      {
        onSuccess: () => {
          setNewTempPwd(tmpPwd);
        },
        onError: (err: any) => {
          toast({ title: "Reset failed", description: err?.response?.data?.error ?? "Error", variant: "destructive" });
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Staff Management</h2>
          <p className="text-muted-foreground">Manage administrative and doctor accounts.</p>
        </div>
        <Button className="gap-2" onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" /> Add Staff Member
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
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users?.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="text-center h-24 text-muted-foreground">No staff members found.</TableCell></TableRow>
                )}
                {users?.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">
                      {u.salutation ? `${u.salutation} ` : ""}{u.name}
                    </TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">{u.role.replace("_", " ")}</Badge>
                    </TableCell>
                    <TableCell>
                      {u.isActive ? (
                        <Badge variant="secondary" className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>
                      ) : (
                        <Badge variant="destructive">Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1 text-xs"
                        onClick={() => setResetOpen({ id: u.id, name: u.name })}
                      >
                        <KeyRound className="h-3 w-3" /> Reset Password
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add Staff Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add Staff Member</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Salutation</Label>
                <Select value={form.salutation} onValueChange={v => setForm(f => ({ ...f, salutation: v }))}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">—</SelectItem>
                    <SelectItem value="Dr.">Dr.</SelectItem>
                    <SelectItem value="Mr.">Mr.</SelectItem>
                    <SelectItem value="Mrs.">Mrs.</SelectItem>
                    <SelectItem value="Ms.">Ms.</SelectItem>
                    <SelectItem value="Prof.">Prof.</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Full Name <span className="text-destructive">*</span></Label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Full name" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Email Address <span className="text-destructive">*</span></Label>
              <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="user@sankara.com" />
            </div>
            <div className="space-y-1">
              <Label>Role <span className="text-destructive">*</span></Label>
              <Select value={form.role} onValueChange={(v: any) => setForm(f => ({ ...f, role: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin / Coordinator</SelectItem>
                  <SelectItem value="doctor">Doctor</SelectItem>
                  <SelectItem value="super_admin">Super Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Temporary Password</Label>
              <div className="flex gap-2">
                <Input value={form.tempPassword} onChange={e => setForm(f => ({ ...f, tempPassword: e.target.value }))} />
                <Button variant="outline" size="icon" onClick={() => {
                  navigator.clipboard.writeText(form.tempPassword);
                  toast({ title: "Copied to clipboard" });
                }}><Copy className="h-4 w-4" /></Button>
              </div>
              <p className="text-xs text-muted-foreground">User must change on first login.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createUser.isPending || !form.name || !form.email}>
              {createUser.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Create Account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={!!resetOpen} onOpenChange={o => { if (!o) { setResetOpen(null); setNewTempPwd(null); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Reset Password</DialogTitle></DialogHeader>
          {newTempPwd ? (
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">Password reset successfully. Share this temporary password with the staff member:</p>
              <div className="flex items-center gap-2 bg-muted rounded-md px-3 py-2">
                <code className="flex-1 font-mono text-base font-bold">{newTempPwd}</code>
                <Button variant="ghost" size="icon" onClick={() => { navigator.clipboard.writeText(newTempPwd); toast({ title: "Copied" }); }}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">They will be required to change it on next login.</p>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                Reset password for <strong>{resetOpen?.name}</strong>? A temporary password will be generated.
              </p>
            </div>
          )}
          <DialogFooter>
            {newTempPwd ? (
              <Button onClick={() => { setResetOpen(null); setNewTempPwd(null); }}>Done</Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setResetOpen(null)}>Cancel</Button>
                <Button
                  variant="destructive"
                  onClick={() => resetOpen && handleResetPassword(resetOpen.id)}
                  disabled={resetPassword.isPending}
                >
                  {resetPassword.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Reset Password
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
