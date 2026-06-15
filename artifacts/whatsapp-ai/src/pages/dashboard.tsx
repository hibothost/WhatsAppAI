import { 
  useGetStats, 
  useGetActivityFeed,
  useGetWhatsappStatus
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, MessageSquare, Bot, Activity, CheckCircle2, XCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetStats();
  const { data: activityFeed, isLoading: activityLoading } = useGetActivityFeed({ limit: 10 });
  const { data: status } = useGetWhatsappStatus();

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1">System overview and recent operator activity.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Total Contacts" 
          value={stats?.totalContacts} 
          icon={<Users className="h-4 w-4 text-muted-foreground" />} 
          loading={statsLoading} 
        />
        <StatCard 
          title="Auto-Reply Enabled" 
          value={stats?.autoReplyEnabled} 
          icon={<Bot className="h-4 w-4 text-primary" />} 
          loading={statsLoading} 
        />
        <StatCard 
          title="Messages Today" 
          value={stats?.messagesToday} 
          icon={<MessageSquare className="h-4 w-4 text-muted-foreground" />} 
          loading={statsLoading} 
        />
        <StatCard 
          title="AI Replies (All Time)" 
          value={stats?.aiRepliesTotal} 
          icon={<Activity className="h-4 w-4 text-muted-foreground" />} 
          loading={statsLoading} 
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 border-border shadow-sm">
          <CardHeader className="pb-3 border-b border-border/50">
            <CardTitle className="text-lg font-medium">Activity Feed</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {activityLoading ? (
              <div className="p-6 space-y-4">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : activityFeed?.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">
                No recent activity.
              </div>
            ) : (
              <div className="divide-y divide-border/50">
                {activityFeed?.map((event) => (
                  <div key={event.id} className="p-4 flex items-start gap-4 hover:bg-secondary/50 transition-colors">
                    <div className="mt-1">
                      {event.type === 'ai_reply' ? <Bot className="h-5 w-5 text-primary" /> :
                       event.type === 'manual_reply' ? <MessageSquare className="h-5 w-5 text-muted-foreground" /> :
                       event.type === 'connected' ? <CheckCircle2 className="h-5 w-5 text-primary" /> :
                       event.type === 'disconnected' ? <XCircle className="h-5 w-5 text-destructive" /> :
                       <Activity className="h-5 w-5 text-muted-foreground" />}
                    </div>
                    <div className="flex-1 space-y-1 min-w-0">
                      <p className="text-sm font-medium leading-none text-foreground">
                        {event.type.replace('_', ' ').toUpperCase()} 
                        {event.contactName && <span className="text-muted-foreground ml-1">with {event.contactName}</span>}
                      </p>
                      {event.preview && (
                        <p className="text-sm text-muted-foreground truncate">{event.preview}</p>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDistanceToNow(new Date(event.timestamp), { addSuffix: true })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3 border-border shadow-sm">
          <CardHeader className="pb-3 border-b border-border/50">
            <CardTitle className="text-lg font-medium">System Status</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Connection</span>
                <Badge variant={status?.connected ? "default" : "destructive"}>
                  {status?.state?.replace('_', ' ').toUpperCase() || 'UNKNOWN'}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Phone Number</span>
                <span className="text-sm font-mono text-foreground">{status?.phoneNumber || 'N/A'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Display Name</span>
                <span className="text-sm text-foreground">{status?.displayName || 'N/A'}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, loading }: { title: string, value?: number, icon: React.ReactNode, loading: boolean }) {
  return (
    <Card className="shadow-sm border-border">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-20 mt-1" />
        ) : (
          <div className="text-3xl font-bold text-foreground">{value?.toLocaleString() ?? 0}</div>
        )}
      </CardContent>
    </Card>
  );
}
