import { Link } from "wouter";
import { 
  useListContacts
} from "@workspace/api-client-react";
import { formatDistanceToNow } from "date-fns";
import { Card } from "@/components/ui/card";
import { MessageSquare, ChevronRight, User } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function MessagesView() {
  // Get contacts, sort by last message time locally
  const { data: contacts, isLoading } = useListContacts();

  const sortedContacts = [...(contacts || [])]
    .filter(c => c.lastMessageAt)
    .sort((a, b) => new Date(b.lastMessageAt!).getTime() - new Date(a.lastMessageAt!).getTime());

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Recent Conversations</h1>
        <p className="text-muted-foreground mt-1">Jump back into active threads.</p>
      </div>

      <div className="space-y-3">
        {isLoading ? (
          Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)
        ) : sortedContacts.length === 0 ? (
          <div className="text-center p-12 bg-card rounded-xl border border-border">
            <MessageSquare className="h-10 w-10 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium text-foreground">No recent messages</h3>
            <p className="text-sm text-muted-foreground">Your recent conversation history is empty.</p>
          </div>
        ) : (
          sortedContacts.map((contact) => (
            <Link key={contact.jid} href={`/contacts/${encodeURIComponent(contact.jid)}`}>
              <Card className="p-4 flex items-center gap-4 hover:bg-secondary/50 transition-colors cursor-pointer border-border group">
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0 border border-primary/20">
                  <User className="h-6 w-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline mb-1">
                    <h3 className="font-semibold text-foreground truncate">
                      {contact.name || contact.pushName || contact.jid.split('@')[0]}
                    </h3>
                    <span className="text-xs text-muted-foreground whitespace-nowrap ml-4">
                      {contact.lastMessageAt && formatDistanceToNow(new Date(contact.lastMessageAt), { addSuffix: true })}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground truncate">
                      Click to view thread history...
                    </span>
                    {contact.unreadCount > 0 && (
                      <span className="inline-flex items-center justify-center bg-primary text-primary-foreground text-[10px] font-bold h-5 px-2 rounded-full">
                        {contact.unreadCount} NEW
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity transform group-hover:translate-x-1" />
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
