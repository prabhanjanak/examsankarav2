import { useState } from "react";
import { useListQuestions, useCreateQuestion, useDeleteQuestion, getListQuestionsQueryKey } from "@workspace/api-client-react";
import { useParams, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft, Plus, Trash2, CheckCircle2 } from "lucide-react";

export default function ManageQuestions() {
  const params = useParams();
  const examId = parseInt(params.id || "0");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: questions, isLoading } = useListQuestions({ examId }, {
    query: {
      enabled: !!examId,
      queryKey: getListQuestionsQueryKey({ examId }),
    }
  });

  const createQuestion = useCreateQuestion();
  const deleteQuestion = useDeleteQuestion();

  const [isAdding, setIsAdding] = useState(false);
  const [newQuestion, setNewQuestion] = useState({
    text: "",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    correctOption: "A" as const,
    marks: 1,
  });

  const handleSaveNew = () => {
    if (!newQuestion.text || !newQuestion.optionA || !newQuestion.optionB || !newQuestion.optionC || !newQuestion.optionD) {
      toast({ title: "Please fill all fields", variant: "destructive" });
      return;
    }

    createQuestion.mutate({
      data: { ...newQuestion, examId }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListQuestionsQueryKey({ examId }) });
        setIsAdding(false);
        setNewQuestion({
          text: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A", marks: 1
        });
        toast({ title: "Question added" });
      }
    });
  };

  const handleDelete = (questionId: number) => {
    deleteQuestion.mutate({ id: questionId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListQuestionsQueryKey({ examId }) });
        toast({ title: "Question deleted" });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation(`/exams/${examId}`)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Manage Questions</h2>
            <p className="text-muted-foreground">Add or edit MCQ questions for this exam.</p>
          </div>
        </div>
        {!isAdding && (
          <Button onClick={() => setIsAdding(true)} className="gap-2">
            <Plus className="h-4 w-4" /> Add Question
          </Button>
        )}
      </div>

      {isAdding && (
        <Card className="border-primary shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">New Question</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Question Text</Label>
              <Textarea 
                value={newQuestion.text} 
                onChange={e => setNewQuestion({...newQuestion, text: e.target.value})} 
                placeholder="Enter the question here..." 
                className="min-h-[100px]"
              />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Option A</Label>
                <Input value={newQuestion.optionA} onChange={e => setNewQuestion({...newQuestion, optionA: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Option B</Label>
                <Input value={newQuestion.optionB} onChange={e => setNewQuestion({...newQuestion, optionB: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Option C</Label>
                <Input value={newQuestion.optionC} onChange={e => setNewQuestion({...newQuestion, optionC: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Option D</Label>
                <Input value={newQuestion.optionD} onChange={e => setNewQuestion({...newQuestion, optionD: e.target.value})} />
              </div>
            </div>

            <div className="flex items-center gap-6 pt-2">
              <div className="space-y-2">
                <Label>Correct Option</Label>
                <Select 
                  value={newQuestion.correctOption} 
                  onValueChange={(v: "A"|"B"|"C"|"D") => setNewQuestion({...newQuestion, correctOption: v})}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A">Option A</SelectItem>
                    <SelectItem value="B">Option B</SelectItem>
                    <SelectItem value="C">Option C</SelectItem>
                    <SelectItem value="D">Option D</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Marks</Label>
                <Input 
                  type="number" 
                  className="w-24" 
                  value={newQuestion.marks} 
                  onChange={e => setNewQuestion({...newQuestion, marks: parseInt(e.target.value) || 1})} 
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setIsAdding(false)}>Cancel</Button>
              <Button onClick={handleSaveNew} disabled={createQuestion.isPending}>
                {createQuestion.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Save Question
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : questions?.length === 0 ? (
        !isAdding && (
          <Card className="bg-muted/50 border-dashed">
            <CardContent className="flex flex-col items-center justify-center p-12 text-center">
              <p className="text-muted-foreground mb-4">No questions added yet.</p>
              <Button onClick={() => setIsAdding(true)}>Add First Question</Button>
            </CardContent>
          </Card>
        )
      ) : (
        <div className="space-y-4">
          {questions?.map((q, index) => (
            <Card key={q.id}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="font-medium flex-1">
                    <span className="text-muted-foreground mr-2">{index + 1}.</span>
                    {q.text}
                  </h3>
                  <div className="flex items-center gap-3 ml-4">
                    <span className="text-sm font-medium bg-muted px-2 py-1 rounded">{q.marks} Mark{q.marks > 1 ? 's' : ''}</span>
                    <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(q.id)} disabled={deleteQuestion.isPending}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div className={`p-2 rounded border ${q.correctOption === 'A' ? 'bg-green-50 border-green-200 font-medium' : ''}`}>
                    <span className="text-muted-foreground mr-2">A.</span>{q.optionA}
                    {q.correctOption === 'A' && <CheckCircle2 className="inline h-4 w-4 text-green-600 ml-2" />}
                  </div>
                  <div className={`p-2 rounded border ${q.correctOption === 'B' ? 'bg-green-50 border-green-200 font-medium' : ''}`}>
                    <span className="text-muted-foreground mr-2">B.</span>{q.optionB}
                    {q.correctOption === 'B' && <CheckCircle2 className="inline h-4 w-4 text-green-600 ml-2" />}
                  </div>
                  <div className={`p-2 rounded border ${q.correctOption === 'C' ? 'bg-green-50 border-green-200 font-medium' : ''}`}>
                    <span className="text-muted-foreground mr-2">C.</span>{q.optionC}
                    {q.correctOption === 'C' && <CheckCircle2 className="inline h-4 w-4 text-green-600 ml-2" />}
                  </div>
                  <div className={`p-2 rounded border ${q.correctOption === 'D' ? 'bg-green-50 border-green-200 font-medium' : ''}`}>
                    <span className="text-muted-foreground mr-2">D.</span>{q.optionD}
                    {q.correctOption === 'D' && <CheckCircle2 className="inline h-4 w-4 text-green-600 ml-2" />}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
