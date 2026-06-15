import { useParams, Link } from "wouter";
import { useState, useEffect, useRef } from "react";
import { 
  useGetContact, 
  useUpdateContact, 
  useListMessages, 
  useSendMessage,
  getGetContactQueryKey,
  getListMessagesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChevronLeft, Send, Bot, User, Loader2, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function ContactDetail() {
  const { jid } = useParams();
  const decodedJid = jid ? decodeURIComponent(jid) : "";
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const [draft, setDraft] = useState("");
  const [personaDraft, setPersonaDraft] = useState("");

  const { data: contact, isLoading: contactLoading } = useGetContact(decodedJid, {
    query: { enabled: !!decodedJid, queryKey: getGetContactQueryKey(decodedJid) }
  });

  const { data: messages, isLoading: messagesLoading } = useListMessages(
    { jid: decodedJid, limit: 50 },
    { query: { enabled: !!decodedJid, queryKey: getListMessagesQueryKey({ jid: decodedJid }) } }
  );

  const updateContact = useUpdateContact({
    mutation: {
      onSuccess: (data) => {
        toast({ title: "Settings updated" });
        queryClient.setQueryData(getGetContactQueryKey(decodedJid), data);
      }
    }
  });

  const sendMessage = useSendMessage({
    mutation: {
      onSuccess: () => {
        setDraft("");
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey({ jid: decodedJid }) });
      },
      onError: () => {
        toast({ title: "Failed to send message", variant: "destructive" });
      }
    }
  });

  // Sync persona draft
  useEffect(() => {
    if (contact && contact.customPersona !== undefined) {
      setPersonaDraft(contact.customPersona || "");
    }
  }, [contact?.customPersona]);

  // Auto scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    if (!draft.trim()) return;
    sendMessage.mutate({ data: { jid: decodedJid, body: draft.trim(), simulateTyping: true } });
  };

  const handleSavePersona = () => {
    updateContact.mutate({ 
      jid: decodedJid, 
      data: { customPersona: personaDraft.trim() || null } 
    });
  };

  const name = contact?.name || contact?.pushName || decodedJid.split('@')[0];

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col md:flex-row gap-6 animate-in fade-in duration-300">
      <div className="flex-1 flex flex-col bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        <div className="h-16 border-b border-border flex items-center px-4 gap-4 bg-secondary/30 shrink-0">
          <Link href="/contacts">
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
              <ChevronLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h2 className="text-lg font-semibold text-foreground tracking-tight">{name}</h2>
            <p className="text-xs text-muted-foreground font-mono">{decodedJid}</p>
          </div>
        </div>

        <ScrollArea className="flex-1 p-4 bg-background/50">
          <div className="space-y-4 max-w-3xl mx-auto pb-4">
            {messagesLoading ? (
              <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
            ) : messages?.length === 0 ? (
              <div className="text-center text-muted-foreground text-sm p-8 bg-secondary/20 rounded-lg border border-border border-dashed">
                No message history found.
              </div>
            ) : (
              [...(messages || [])].reverse().map((msg) => (
                <div key={msg.id} className={`flex ${msg.fromMe ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2 shadow-sm ${
                    msg.fromMe 
                      ? msg.aiGenerated 
                        ? 'bg-primary/90 text-primary-foreground rounded-tr-sm' 
                        : 'bg-secondary text-secondary-foreground rounded-tr-sm' 
                      : 'bg-card border border-border text-foreground rounded-tl-sm'
                  }`}>
                    <p className="text-sm whitespace-pre-wrap break-words">{msg.body}</p>
                    <div className="flex items-center justify-end gap-1 mt-1 opacity-70">
                      {msg.fromMe && msg.aiGenerated && <Bot className="h-3 w-3" />}
                      <span className="text-[10px]">
                        {format(new Date(msg.timestamp), 'HH:mm')}
                      </span>
                      {msg.fromMe && (
                        <CheckCircle2 className={`h-3 w-3 ${msg.status === 'read' ? 'text-blue-400' : ''}`} />
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-border bg-card shrink-0">
          <div className="flex gap-2 max-w-3xl mx-auto">
            <Textarea 
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Type a manual reply..."
              className="resize-none h-[60px] bg-background border-border focus-visible:ring-primary"
            />
            <Button 
              size="icon" 
              className="h-[60px] w-[60px] shrink-0 bg-primary hover:bg-primary/90 text-primary-foreground"
              onClick={handleSend}
              disabled={!draft.trim() || sendMessage.isPending}
            >
              {sendMessage.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </div>

      <div className="w-full md:w-80 flex flex-col gap-6 shrink-0">
        <div className="bg-card border border-border rounded-xl shadow-sm p-5 space-y-6">
          <div>
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Automation Rules</h3>
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-base text-foreground">Auto-Reply</Label>
                  <p className="text-xs text-muted-foreground">AI responds automatically</p>
                </div>
                <Switch 
                  checked={contact?.autoReply || false}
                  onCheckedChange={(checked) => updateContact.mutate({ jid: decodedJid, data: { autoReply: checked } })}
                />
              </div>
              <Separator className="bg-border/50" />
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-base text-foreground">Simulate Typing</Label>
                  <p className="text-xs text-muted-foreground">Show typing indicator</p>
                </div>
                <Switch 
                  checked={contact?.typingSimulation || false}
                  onCheckedChange={(checked) => updateContact.mutate({ jid: decodedJid, data: { typingSimulation: checked } })}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl shadow-sm p-5 flex-1 flex flex-col">
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Contact Persona</h3>
          <p className="text-xs text-muted-foreground mb-4">
            Override the global style profile for this specific contact. Good for bosses, family, etc.
          </p>
          <Textarea 
            value={personaDraft}
            onChange={(e) => setPersonaDraft(e.target.value)}
            placeholder="e.g. Be extremely formal and concise. Never use slang."
            className="flex-1 min-h-[150px] resize-none bg-background border-border text-sm mb-4"
          />
          <Button 
            onClick={handleSavePersona} 
            disabled={updateContact.isPending || personaDraft === (contact?.customPersona || "")}
            variant="secondary"
            className="w-full"
          >
            Save Persona Override
          </Button>
        </div>
      </div>
    </div>
  );
}
