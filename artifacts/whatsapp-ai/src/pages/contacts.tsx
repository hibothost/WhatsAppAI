import { useState } from "react";
import { Link } from "wouter";
import { 
  useListContacts, 
  useUpdateContact,
  getListContactsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Search, Bot, MessageSquare, Clock, ChevronRight } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";

// Simple debounce custom hook equivalent
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}
import { useEffect } from "react";

export default function ContactsList() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [autoReplyOnly, setAutoReplyOnly] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: contacts, isLoading } = useListContacts({
    search: debouncedSearch || undefined,
    autoReplyOnly: autoReplyOnly ? true : undefined
  });

  const updateContact = useUpdateContact({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        toast({ title: "Settings updated" });
      },
      onError: () => {
        toast({ title: "Failed to update", variant: "destructive" });
      }
    }
  });

  const handleToggleAutoReply = (jid: string, current: boolean) => {
    updateContact.mutate({ jid, data: { autoReply: !current } });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 h-[calc(100vh-4rem)] flex flex-col">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Contacts</h1>
        <p className="text-muted-foreground mt-1">Manage individual settings and view histories.</p>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search contacts..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-card border-border"
          />
        </div>
        <div className="flex items-center gap-2 bg-card border border-border px-4 py-2 rounded-md">
          <Switch 
            checked={autoReplyOnly} 
            onCheckedChange={setAutoReplyOnly} 
            id="auto-reply-filter"
          />
          <label htmlFor="auto-reply-filter" className="text-sm font-medium cursor-pointer text-foreground">
            Auto-Reply Active
          </label>
        </div>
      </div>

      <div className="border border-border rounded-md bg-card shadow-sm flex-1 overflow-hidden flex flex-col">
        <div className="overflow-auto flex-1">
          <Table>
            <TableHeader className="bg-secondary/50 sticky top-0 z-10 backdrop-blur-md">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="w-[300px]">Contact</TableHead>
                <TableHead>Last Message</TableHead>
                <TableHead className="text-center">Messages</TableHead>
                <TableHead className="text-center">Auto-Reply</TableHead>
                <TableHead className="text-right"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    Loading contacts...
                  </TableCell>
                </TableRow>
              ) : contacts?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    No contacts found.
                  </TableCell>
                </TableRow>
              ) : (
                contacts?.map((contact) => (
                  <TableRow key={contact.jid} className="border-border hover:bg-secondary/30 transition-colors">
                    <TableCell className="font-medium text-foreground">
                      {contact.name || contact.pushName || contact.jid.split('@')[0]}
                      {contact.customPersona && (
                        <span className="ml-2 inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary ring-1 ring-inset ring-primary/20">
                          Custom Persona
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3 w-3" />
                        {contact.lastMessageAt ? formatDistanceToNow(new Date(contact.lastMessageAt), { addSuffix: true }) : 'Never'}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary text-secondary-foreground text-xs font-medium">
                        <MessageSquare className="h-3 w-3" />
                        {contact.messageCount}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch 
                        checked={contact.autoReply}
                        onCheckedChange={() => handleToggleAutoReply(contact.jid, contact.autoReply)}
                        className="data-[state=checked]:bg-primary mx-auto"
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/contacts/${encodeURIComponent(contact.jid)}`}>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
