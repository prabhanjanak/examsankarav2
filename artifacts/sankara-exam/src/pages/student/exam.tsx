import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/lib/auth";
import {
  useGetSessionStatus,
  useStartExamSession,
  useSubmitExamSession,
  useCreateProctoringAlert,
  useUploadScreenshot,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, Clock, ShieldAlert, CheckCircle2, Loader2 } from "lucide-react";

type Question = {
  id: number;
  text: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  marks: number;
};

type ExamSession = {
  sessionId: number;
  examId: number;
  durationMinutes: number;
  startedAt: string;
  questions: Question[];
};

export default function StudentExam() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: status, isLoading: statusLoading } = useGetSessionStatus();
  const startExam = useStartExamSession();
  const submitExam = useSubmitExamSession();
  const createAlert = useCreateProctoringAlert();
  const uploadScreenshot = useUploadScreenshot();

  const [session, setSession] = useState<ExamSession | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const screenshotRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const QUESTIONS_PER_PAGE = 5;

  const doSubmit = useCallback(async (_sessionId: number, isAuto = false) => {
    const formattedAnswers = Object.entries(answers).map(([qId, opt]) => ({
      questionId: parseInt(qId),
      selectedOption: opt,
    }));
    submitExam.mutate(
      { data: { answers: formattedAnswers } },
      {
        onSuccess: () => {
          if (document.fullscreenElement) document.exitFullscreen();
          if (timerRef.current) clearInterval(timerRef.current);
          if (screenshotRef.current) clearInterval(screenshotRef.current);
          setSubmitted(true);
          if (isAuto) toast({ title: "Time Up!", description: "Your exam has been auto-submitted." });
          else toast({ title: "Exam Submitted Successfully" });
        },
      }
    );
  }, [answers, submitExam, toast]);

  useEffect(() => {
    if (!session || !session.startedAt) return;
    const endMs = new Date(session.startedAt).getTime() + session.durationMinutes * 60 * 1000;
    const update = () => {
      const remaining = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0 && session.sessionId) {
        if (timerRef.current) clearInterval(timerRef.current);
        doSubmit(session.sessionId, true);
      }
    };
    update();
    timerRef.current = setInterval(update, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [session, doSubmit]);

  const captureScreenshot = useCallback(async () => {
    if (!session?.sessionId) return;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const video = document.createElement("video");
      video.srcObject = stream;
      await new Promise<void>((resolve) => { video.onloadedmetadata = () => resolve(); });
      video.play();
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      canvas.getContext("2d")?.drawImage(video, 0, 0);
      stream.getTracks().forEach(t => t.stop());
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const formData = new FormData();
        formData.append("screenshot", blob, "screenshot.jpg");
        await fetch(`/api/proctoring/screenshot/${session.sessionId}`, {
          method: "POST",
          body: formData,
          credentials: "include",
        });
      }, "image/jpeg", 0.7);
    } catch {
      // Screenshot capture is best-effort only
    }
  }, [session]);

  useEffect(() => {
    if (!session) return;
    screenshotRef.current = setInterval(captureScreenshot, 30000);
    return () => { if (screenshotRef.current) clearInterval(screenshotRef.current); };
  }, [session, captureScreenshot]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = !!document.fullscreenElement;
      setIsFullscreen(isFs);
      if (!isFs && session && !submitted) {
        createAlert.mutate({ data: { eventType: "fullscreen_exit" } });
        toast({ title: "Warning!", description: "Fullscreen exit detected and logged.", variant: "destructive" });
      }
    };
    const handleVisibilityChange = () => {
      if (document.hidden && session && !submitted) {
        createAlert.mutate({ data: { eventType: "tab_switch" } });
        toast({ title: "Warning!", description: "Tab switch detected and logged.", variant: "destructive" });
      }
    };
    const handleContextMenu = (e: MouseEvent) => { if (session && !submitted) e.preventDefault(); };
    const handleCopy = (e: ClipboardEvent) => {
      if (session && !submitted) {
        e.preventDefault();
        createAlert.mutate({ data: { eventType: "copy_attempt" } });
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (session && !submitted) {
        if (e.key === "F12" || (e.ctrlKey && (e.key === "u" || e.key === "i" || e.key === "s"))) {
          e.preventDefault();
        }
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("copy", handleCopy);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [session, submitted, createAlert, toast]);

  const handleStartExam = async () => {
    try {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } catch {
      toast({ title: "Fullscreen Required", description: "Please allow fullscreen to start the exam.", variant: "destructive" });
      return;
    }
    startExam.mutate(
      undefined,
      {
        onSuccess: (data: any) => {
          setSession({
            sessionId: data.sessionId,
            examId: data.examId,
            durationMinutes: data.durationMinutes,
            startedAt: data.startedAt,
            questions: data.questions ?? [],
          });
        },
        onError: (err: any) => {
          document.exitFullscreen().catch(() => {});
          toast({ title: "Cannot Start Exam", description: err?.response?.data?.error ?? "Unknown error", variant: "destructive" });
        },
      }
    );
  };

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const answeredCount = Object.keys(answers).length;
  const totalQuestions = session?.questions.length ?? 0;
  const paged = session?.questions.slice(currentPage * QUESTIONS_PER_PAGE, (currentPage + 1) * QUESTIONS_PER_PAGE) ?? [];
  const totalPages = Math.ceil(totalQuestions / QUESTIONS_PER_PAGE);
  const isLastPage = currentPage === totalPages - 1;

  if (statusLoading) {
    return <div className="h-screen flex items-center justify-center"><Loader2 className="animate-spin h-8 w-8 text-primary" /></div>;
  }

  if (submitted || status?.hasSubmitted) {
    return (
      <div className="min-h-screen bg-muted/20 flex flex-col items-center justify-center p-4">
        <Card className="w-full max-w-md text-center shadow-lg">
          <CardContent className="pt-8 pb-8">
            <CheckCircle2 className="h-20 w-20 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">Exam Completed</h2>
            <p className="text-muted-foreground mb-2">Your exam has been successfully submitted.</p>
            <p className="text-sm text-muted-foreground">You may now close this window. Results will be announced by the examination committee.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-muted/20 flex flex-col items-center justify-center p-4">
        <Card className="w-full max-w-2xl shadow-lg">
          <CardContent className="pt-8 pb-6">
            <div className="mb-6">
              <h2 className="text-2xl font-bold mb-1">Fellowship Entrance Examination</h2>
              <p className="text-muted-foreground">Welcome, <span className="font-semibold text-foreground">{user?.name}</span></p>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6 text-sm space-y-2">
              <h3 className="font-semibold flex items-center gap-2 text-amber-900 mb-2">
                <ShieldAlert className="h-4 w-4" />
                Examination Rules & Instructions
              </h3>
              <ul className="list-disc pl-5 space-y-1.5 text-amber-800">
                <li>The exam runs in <strong>fullscreen mode only</strong>. Do not exit fullscreen at any time.</li>
                <li>Switching browser tabs or windows is <strong>prohibited</strong> and will be flagged.</li>
                <li>Right-click, copy, and paste are <strong>disabled</strong> during the examination.</li>
                <li>Your screen is monitored throughout the exam duration.</li>
                <li>The exam will <strong>auto-submit</strong> when the timer expires.</li>
                <li>Once submitted, you cannot re-enter the exam.</li>
              </ul>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6 text-sm text-blue-800">
              <p>By clicking the button below, you acknowledge that you have read and agree to abide by all examination rules. Any violation will be recorded and may result in disqualification.</p>
            </div>

            <Button onClick={handleStartExam} className="w-full h-12 text-base font-semibold" disabled={startExam.isPending}>
              {startExam.isPending ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Preparing Exam...</> : "Accept Rules & Start Exam"}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const timedOut = timeLeft !== null && timeLeft <= 0;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col select-none" onContextMenu={e => e.preventDefault()}>
      <header className="bg-primary text-primary-foreground px-4 py-3 sticky top-0 z-20 shadow-md">
        <div className="max-w-5xl mx-auto flex justify-between items-center gap-4">
          <div>
            <div className="font-semibold text-base leading-tight">Sankara Fellowship Exam</div>
            <div className="text-xs text-primary-foreground/70">{user?.name} · {user?.registrationNumber}</div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm text-primary-foreground/80">{answeredCount}/{totalQuestions} answered</div>
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-mono font-bold text-lg ${timeLeft !== null && timeLeft < 300 ? "bg-red-600 animate-pulse" : "bg-primary-foreground/15"}`}>
              <Clock className="h-5 w-5" />
              {timeLeft !== null ? formatTime(timeLeft) : "--:--"}
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => session && doSubmit(session.sessionId)}
              disabled={submitExam.isPending || timedOut}
              className="font-semibold"
            >
              {submitExam.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
              Submit
            </Button>
          </div>
        </div>
        <div className="max-w-5xl mx-auto mt-2">
          <Progress value={(answeredCount / Math.max(totalQuestions, 1)) * 100} className="h-1.5 bg-primary-foreground/20" />
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full p-4 md:p-6 space-y-5 pb-32">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Questions {currentPage * QUESTIONS_PER_PAGE + 1}–{Math.min((currentPage + 1) * QUESTIONS_PER_PAGE, totalQuestions)} of {totalQuestions}</span>
          <span>Page {currentPage + 1} of {totalPages}</span>
        </div>

        {paged.map((q, idx) => {
          const qNum = currentPage * QUESTIONS_PER_PAGE + idx + 1;
          const isAnswered = !!answers[q.id];
          return (
            <Card key={q.id} className={`border-l-4 transition-colors ${isAnswered ? "border-l-green-500" : "border-l-gray-200"} shadow-sm`}>
              <CardContent className="p-5">
                <div className="flex justify-between items-start mb-4 gap-4">
                  <h3 className="font-medium text-base leading-relaxed">
                    <span className="text-muted-foreground font-bold mr-2">{qNum}.</span>
                    {q.text}
                  </h3>
                  <span className="shrink-0 text-xs text-muted-foreground bg-muted px-2 py-1 rounded whitespace-nowrap">
                    {q.marks} {q.marks === 1 ? "mark" : "marks"}
                  </span>
                </div>
                <RadioGroup
                  value={answers[q.id] ?? ""}
                  onValueChange={(val) => setAnswers(prev => ({ ...prev, [q.id]: val }))}
                  className="space-y-2.5"
                >
                  {(["A", "B", "C", "D"] as const).map((opt) => {
                    const key = `option${opt}` as keyof Question;
                    return (
                      <label
                        key={opt}
                        htmlFor={`q${q.id}-${opt}`}
                        className={`flex items-center gap-3 p-3 border rounded-md cursor-pointer transition-colors select-none ${answers[q.id] === opt ? "border-primary bg-primary/5 font-medium" : "border-gray-200 hover:bg-gray-50"}`}
                      >
                        <RadioGroupItem value={opt} id={`q${q.id}-${opt}`} className="shrink-0" />
                        <span className="text-sm font-semibold text-muted-foreground w-5">{opt}.</span>
                        <span className="text-sm flex-1">{q[key] as string}</span>
                      </label>
                    );
                  })}
                </RadioGroup>
              </CardContent>
            </Card>
          );
        })}
      </main>

      <footer className="fixed bottom-0 inset-x-0 bg-white border-t shadow-lg z-10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex justify-between items-center gap-4">
          <Button
            variant="outline"
            onClick={() => setCurrentPage(p => Math.max(0, p - 1))}
            disabled={currentPage === 0}
          >
            ← Previous
          </Button>
          <div className="flex gap-1 flex-wrap justify-center">
            {Array.from({ length: totalPages }).map((_, i) => {
              const pageAnswered = (session?.questions.slice(i * QUESTIONS_PER_PAGE, (i + 1) * QUESTIONS_PER_PAGE) ?? [])
                .every(q => answers[q.id]);
              return (
                <button
                  key={i}
                  onClick={() => setCurrentPage(i)}
                  className={`w-8 h-8 text-xs rounded font-medium border transition-colors ${i === currentPage ? "bg-primary text-white border-primary" : pageAnswered ? "bg-green-100 border-green-400 text-green-800" : "bg-white border-gray-300 hover:bg-gray-50"}`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          {isLastPage ? (
            <Button
              onClick={() => session && doSubmit(session.sessionId)}
              disabled={submitExam.isPending}
              className="font-semibold"
            >
              {submitExam.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Submit Exam
            </Button>
          ) : (
            <Button onClick={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))}>
              Next →
            </Button>
          )}
        </div>
      </footer>

      <canvas ref={canvasRef} className="hidden" />
      <video ref={videoRef} className="hidden" muted />
    </div>
  );
}
