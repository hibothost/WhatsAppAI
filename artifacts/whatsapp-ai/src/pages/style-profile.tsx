import { useState } from "react";
import { 
  useGetStyleProfile,
  useAnalyzeStyle,
  useImportMessages,
  getGetStyleProfileQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Paintbrush, Upload, RefreshCw, Loader2, Quote, Hash } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Separator } from "@/components/ui/separator";

export default function StyleProfile() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [importText, setImportText] = useState("");

  const { data: profile, isLoading: profileLoading } = useGetStyleProfile();

  const analyzeMutation = useAnalyzeStyle({
    mutation: {
      onSuccess: () => {
        toast({ title: "Analysis complete", description: "Your stylistic traits have been updated." });
        queryClient.invalidateQueries({ queryKey: getGetStyleProfileQueryKey() });
      },
      onError: () => toast({ title: "Analysis failed", variant: "destructive" })
    }
  });

  const importMutation = useImportMessages({
    mutation: {
      onSuccess: (res) => {
        toast({ title: "Import successful", description: `Processed ${res.imported} messages (${res.myMessages} yours).` });
        setImportText("");
        // Trigger re-analysis automatically after import
        analyzeMutation.mutate();
      },
      onError: () => toast({ title: "Import failed", variant: "destructive" })
    }
  });

  const handleImport = () => {
    if (!importText.trim()) return;
    importMutation.mutate({ data: { chatText: importText.trim() } });
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Style Profile</h1>
          <p className="text-muted-foreground mt-1">The blueprint for how the operator mimics you.</p>
        </div>
        <Button 
          variant="secondary" 
          onClick={() => analyzeMutation.mutate()}
          disabled={analyzeMutation.isPending || importMutation.isPending}
          className="shrink-0"
        >
          {analyzeMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Re-Analyze Database
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-border shadow-sm bg-card">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Paintbrush className="h-5 w-5 text-primary" />
              Analyzed Traits
            </CardTitle>
            <CardDescription>Derived from your sent messages.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {!profile?.analyzed ? (
              <div className="text-center p-6 bg-secondary/30 rounded-lg border border-border border-dashed">
                <p className="text-muted-foreground text-sm mb-4">No data analyzed yet.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-secondary/30 p-4 rounded-lg border border-border">
                    <div className="text-sm font-medium text-muted-foreground mb-1">Avg Length</div>
                    <div className="text-2xl font-bold text-foreground">{profile.avgMessageLength}<span className="text-sm font-normal text-muted-foreground ml-1">chars</span></div>
                  </div>
                  <div className="bg-secondary/30 p-4 rounded-lg border border-border">
                    <div className="text-sm font-medium text-muted-foreground mb-1">Emoji Usage</div>
                    <div className="text-2xl font-bold text-foreground">{profile.usesEmoji ? 'High' : 'Low'}</div>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
                    <Hash className="h-4 w-4 text-muted-foreground" /> Tone Identifiers
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {profile.traits?.map((trait, i) => (
                      <Badge key={i} variant="outline" className="bg-primary/5 text-primary border-primary/20 px-3 py-1">
                        {trait}
                      </Badge>
                    ))}
                    {(!profile.traits || profile.traits.length === 0) && (
                      <span className="text-sm text-muted-foreground">No traits identified.</span>
                    )}
                  </div>
                </div>

                <Separator className="bg-border/50" />

                <div>
                  <h4 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
                    <Quote className="h-4 w-4 text-muted-foreground" /> Common Phrases
                  </h4>
                  <ul className="space-y-2">
                    {profile.commonPhrases?.map((phrase, i) => (
                      <li key={i} className="text-sm text-muted-foreground bg-background px-3 py-2 rounded-md border border-border">
                        "{phrase}"
                      </li>
                    ))}
                    {(!profile.commonPhrases || profile.commonPhrases.length === 0) && (
                      <span className="text-sm text-muted-foreground">No common phrases identified.</span>
                    )}
                  </ul>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-border shadow-sm bg-card flex flex-col">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Upload className="h-5 w-5 text-primary" />
              Train Model
            </CardTitle>
            <CardDescription>Paste an exported WhatsApp chat to provide seed data.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col space-y-4">
            <Textarea 
              placeholder="[10/12/23, 14:20:00] You: Yeah that sounds good...&#10;[10/12/23, 14:21:00] Them: See you then!"
              className="flex-1 min-h-[300px] resize-none font-mono text-xs bg-background border-border"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            <Button 
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" 
              onClick={handleImport}
              disabled={importMutation.isPending || !importText.trim()}
            >
              {importMutation.isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing text...</>
              ) : (
                "Ingest Training Data"
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
