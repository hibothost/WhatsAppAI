import { useState, useEffect } from "react";
import { 
  useGetWhatsappStatus, 
  useGetWhatsappQr, 
  useDisconnectWhatsapp,
  getGetWhatsappStatusQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, QrCode as QrIcon, CheckCircle2, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Connect() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: status, isLoading: statusLoading } = useGetWhatsappStatus();
  const { data: qrData, isLoading: qrLoading } = useGetWhatsappQr({
    query: {
      enabled: !status?.connected && status?.state !== 'connecting',
      refetchInterval: 5000 // Poll for new QR every 5s if not connected
    }
  });

  const disconnectMutation = useDisconnectWhatsapp({
    mutation: {
      onSuccess: () => {
        toast({ title: "Disconnected", description: "WhatsApp session cleared." });
        queryClient.invalidateQueries({ queryKey: getGetWhatsappStatusQueryKey() });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to disconnect.", variant: "destructive" });
      }
    }
  });

  // Poll status rapidly when connecting
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (status?.state === 'connecting' || status?.state === 'qr_pending') {
      interval = setInterval(() => {
        queryClient.invalidateQueries({ queryKey: getGetWhatsappStatusQueryKey() });
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [status?.state, queryClient]);

  const renderContent = () => {
    if (statusLoading) {
      return (
        <div className="flex flex-col items-center justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="mt-4 text-sm text-muted-foreground">Checking connection state...</p>
        </div>
      );
    }

    if (status?.connected) {
      return (
        <div className="flex flex-col items-center justify-center p-12 text-center space-y-6">
          <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <CheckCircle2 className="h-10 w-10 text-primary" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-foreground">Connected to WhatsApp</h3>
            <p className="text-muted-foreground mt-2 max-w-sm">
              Your operator is online and ready to handle incoming messages as {status.displayName || status.phoneNumber}.
            </p>
          </div>
          <Button 
            variant="destructive" 
            onClick={() => disconnectMutation.mutate()}
            disabled={disconnectMutation.isPending}
            className="mt-4"
          >
            {disconnectMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Disconnect Session
          </Button>
        </div>
      );
    }

    if (status?.state === 'connecting') {
      return (
        <div className="flex flex-col items-center justify-center p-12 text-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <h3 className="text-xl font-bold text-foreground mt-4">Connecting...</h3>
          <p className="text-muted-foreground text-sm">Please wait while the session is established.</p>
        </div>
      );
    }

    // QR State
    return (
      <div className="flex flex-col items-center justify-center p-8 space-y-8">
        <div className="text-center">
          <h3 className="text-xl font-bold text-foreground">Link your account</h3>
          <p className="text-muted-foreground mt-2 text-sm max-w-sm">
            Open WhatsApp on your phone, go to Linked Devices, and scan this code to grant the operator access.
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-sm border border-border">
          {qrLoading ? (
            <div className="h-64 w-64 flex items-center justify-center bg-gray-50 rounded-lg">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : qrData?.qr ? (
            <img src={qrData.qr} alt="WhatsApp QR Code" className="h-64 w-64" />
          ) : (
            <div className="h-64 w-64 flex flex-col items-center justify-center bg-secondary/50 rounded-lg border border-border">
              <AlertCircle className="h-8 w-8 text-muted-foreground mb-2" />
              <span className="text-sm text-muted-foreground px-4 text-center">QR Code not available. Retrying...</span>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-2 text-xs text-muted-foreground bg-secondary/50 px-4 py-2 rounded-md">
          <QrIcon className="h-4 w-4" />
          <span>Code refreshes automatically</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Connection</h1>
        <p className="text-muted-foreground mt-1">Manage the WhatsApp Web session.</p>
      </div>

      <Card className="border-border shadow-sm overflow-hidden">
        <CardContent className="p-0">
          {renderContent()}
        </CardContent>
      </Card>
    </div>
  );
}
