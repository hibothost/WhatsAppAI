import { useState, useEffect } from "react";
import { 
  useGetAiSettings,
  useUpdateAiSettings,
  getGetAiSettingsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Loader2, Save, ShieldAlert, Cpu } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Separator } from "@/components/ui/separator";

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useGetAiSettings();

  const [form, setForm] = useState({
    globalAutoReply: false,
    typingSpeedWpm: 40,
    minTypingDelay: 1000,
    maxTypingDelay: 3000,
    model: "gpt-4o",
    systemPromptExtra: ""
  });

  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (settings) {
      setForm({
        globalAutoReply: settings.globalAutoReply,
        typingSpeedWpm: settings.typingSpeedWpm,
        minTypingDelay: settings.minTypingDelay,
        maxTypingDelay: settings.maxTypingDelay,
        model: settings.model || "gpt-4o",
        systemPromptExtra: settings.systemPromptExtra || ""
      });
      setHasChanges(false);
    }
  }, [settings]);

  const updateMutation = useUpdateAiSettings({
    mutation: {
      onSuccess: () => {
        toast({ title: "Settings saved", description: "Global engine parameters updated." });
        queryClient.invalidateQueries({ queryKey: getGetAiSettingsQueryKey() });
        setHasChanges(false);
      },
      onError: () => toast({ title: "Failed to save", variant: "destructive" })
    }
  });

  const handleSave = () => {
    updateMutation.mutate({ data: form });
  };

  if (isLoading) {
    return <div className="p-12 flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto pb-24">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Engine Settings</h1>
        <p className="text-muted-foreground mt-1">Configure global behavior and model parameters.</p>
      </div>

      <div className="grid gap-8">
        <Card className="border-border shadow-sm bg-card">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              Master Kill Switch
            </CardTitle>
            <CardDescription>Globally enable or disable all AI activity.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between p-4 bg-secondary/30 rounded-lg border border-border">
              <div className="space-y-1">
                <Label className="text-base font-bold text-foreground">Global Auto-Reply</Label>
                <p className="text-sm text-muted-foreground">If disabled, the AI will not reply to anyone, regardless of per-contact settings.</p>
              </div>
              <Switch 
                checked={form.globalAutoReply}
                onCheckedChange={(c) => { setForm({ ...form, globalAutoReply: c }); setHasChanges(true); }}
                className="data-[state=checked]:bg-primary scale-125 mr-2"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-sm bg-card">
          <CardHeader className="pb-4 border-b border-border/50">
            <CardTitle className="text-lg flex items-center gap-2">
              <Cpu className="h-5 w-5 text-primary" />
              Model Parameters
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-8 pt-6">
            <div className="space-y-4">
              <Label className="text-base font-medium text-foreground">Language Model</Label>
              <Select 
                value={form.model} 
                onValueChange={(v) => { setForm({ ...form, model: v }); setHasChanges(true); }}
              >
                <SelectTrigger className="w-[300px] bg-background border-border">
                  <SelectValue placeholder="Select a model" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gpt-4o">GPT-4o (Recommended)</SelectItem>
                  <SelectItem value="gpt-4-turbo">GPT-4 Turbo</SelectItem>
                  <SelectItem value="claude-3-opus">Claude 3 Opus</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Separator className="bg-border/50" />

            <div className="space-y-6">
              <div>
                <Label className="text-base font-medium text-foreground">Typing Simulation Speed (WPM)</Label>
                <p className="text-xs text-muted-foreground mb-4">Determines how long the "typing..." indicator stays visible.</p>
                <div className="flex gap-4 items-center max-w-md">
                  <Slider 
                    value={[form.typingSpeedWpm]} 
                    min={10} max={120} step={1}
                    onValueChange={(v) => { setForm({ ...form, typingSpeedWpm: v[0] }); setHasChanges(true); }}
                    className="flex-1"
                  />
                  <span className="w-12 text-right font-mono text-sm font-medium">{form.typingSpeedWpm}</span>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-foreground">Min Delay Before Typing (ms)</Label>
                    <p className="text-xs text-muted-foreground mb-2">Human reaction time buffer</p>
                  </div>
                  <div className="flex gap-4 items-center">
                    <Slider 
                      value={[form.minTypingDelay]} 
                      min={0} max={10000} step={100}
                      onValueChange={(v) => { setForm({ ...form, minTypingDelay: v[0] }); setHasChanges(true); }}
                      className="flex-1"
                    />
                    <span className="w-16 text-right font-mono text-sm">{form.minTypingDelay}</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-foreground">Max Delay Before Typing (ms)</Label>
                    <p className="text-xs text-muted-foreground mb-2">Maximum waiting time</p>
                  </div>
                  <div className="flex gap-4 items-center">
                    <Slider 
                      value={[form.maxTypingDelay]} 
                      min={form.minTypingDelay} max={20000} step={100}
                      onValueChange={(v) => { setForm({ ...form, maxTypingDelay: v[0] }); setHasChanges(true); }}
                      className="flex-1"
                    />
                    <span className="w-16 text-right font-mono text-sm">{form.maxTypingDelay}</span>
                  </div>
                </div>
              </div>
            </div>

            <Separator className="bg-border/50" />

            <div className="space-y-4">
              <Label className="text-base font-medium text-foreground">System Prompt Directives</Label>
              <p className="text-xs text-muted-foreground mb-2">Global rules applied to every AI response. Overrides style profile.</p>
              <Textarea 
                value={form.systemPromptExtra}
                onChange={(e) => { setForm({ ...form, systemPromptExtra: e.target.value }); setHasChanges(true); }}
                placeholder="e.g. Always decline invitations respectfully."
                className="min-h-[150px] resize-none font-mono text-sm bg-background border-border"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {hasChanges && (
        <div className="fixed bottom-6 right-6 md:right-12 animate-in slide-in-from-bottom-8">
          <Button 
            size="lg" 
            className="shadow-xl bg-primary text-primary-foreground hover:bg-primary/90 gap-2 px-8"
            onClick={handleSave}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
            Commit Changes
          </Button>
        </div>
      )}
    </div>
  );
}
