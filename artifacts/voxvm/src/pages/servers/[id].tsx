import React, { useState, useEffect, useRef } from "react";
import { useRoute } from "wouter";
import { 
  Activity, Terminal as TerminalIcon, Power, Square, RotateCcw, 
  HardDrive, Cpu, MemoryStick, Network, Settings
} from "lucide-react";
import { 
  useGetServer, 
  useGetServerStats, 
  useExecuteServerCommand,
  useStartServer,
  useStopServer,
  useRestartServer,
  getGetServerQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes, formatUptime } from "@/lib/format";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";

export default function ServerManager() {
  const [, params] = useRoute("/servers/:id");
  const id = params?.id || "";
  const queryClient = useQueryClient();

  const { data: server, isLoading: serverLoading } = useGetServer(id, { query: { enabled: !!id } });
  const { data: stats } = useGetServerStats(id, { 
    query: { 
      enabled: !!id && server?.status === 'running',
      refetchInterval: 3000
    } 
  });

  const startServer = useStartServer();
  const stopServer = useStopServer();
  const restartServer = useRestartServer();

  const handleAction = (action: any) => {
    action.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetServerQueryKey(id) });
      }
    });
  };

  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    if (stats) {
      setHistory(prev => {
        const next = [...prev, { time: new Date().toLocaleTimeString(), cpu: stats.cpuUsage, ram: (stats.ramUsed / stats.ramTotal) * 100 }];
        if (next.length > 30) return next.slice(next.length - 30);
        return next;
      });
    }
  }, [stats]);

  if (serverLoading) return <div className="p-8"><Skeleton className="h-[200px] w-full" /></div>;
  if (!server) return <div>Server not found</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{server.name}</h1>
            <StatusBadge status={server.status} />
          </div>
          <p className="text-muted-foreground mt-1 font-mono text-sm">{server.ip} &bull; {server.nodeName}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => handleAction(startServer)} disabled={server.status === 'running' || startServer.isPending}>
            <Power className="mr-2 h-4 w-4 text-green-500" /> Start
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleAction(restartServer)} disabled={server.status === 'stopped' || restartServer.isPending}>
            <RotateCcw className="mr-2 h-4 w-4 text-amber-500" /> Restart
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleAction(stopServer)} disabled={server.status === 'stopped' || stopServer.isPending}>
            <Square className="mr-2 h-4 w-4 text-red-500" /> Stop
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Card className="shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                Live Resources
              </CardTitle>
            </CardHeader>
            <CardContent>
              {server.status === 'running' ? (
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={history} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorRam" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="time" hide />
                      <YAxis domain={[0, 100]} hide />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
                        itemStyle={{ color: 'hsl(var(--foreground))' }}
                      />
                      <Area type="monotone" dataKey="cpu" stroke="hsl(var(--primary))" fillOpacity={1} fill="url(#colorCpu)" name="CPU %" />
                      <Area type="monotone" dataKey="ram" stroke="hsl(var(--chart-2))" fillOpacity={1} fill="url(#colorRam)" name="RAM %" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[250px] flex items-center justify-center text-muted-foreground border border-dashed rounded-md bg-muted/20">
                  Server is offline
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TerminalIcon className="h-5 w-5 text-primary" />
                Console
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Terminal id={id} active={server.status === 'running'} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="shadow-md">
            <CardHeader>
              <CardTitle className="text-lg">Server Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Image</span>
                <span className="font-mono">{server.image}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">IP Address</span>
                <span className="font-mono text-primary">{server.ip}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Node</span>
                <span>{server.nodeName}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Uptime</span>
                <span>{server.uptime ? formatUptime(server.uptime) : 'Offline'}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-md">
            <CardHeader>
              <CardTitle className="text-lg">Allocation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <Cpu className="h-8 w-8 text-muted-foreground p-1.5 bg-muted rounded-md" />
                <div>
                  <p className="font-medium">{server.cpu} vCores</p>
                  <p className="text-xs text-muted-foreground">CPU Limit</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <MemoryStick className="h-8 w-8 text-muted-foreground p-1.5 bg-muted rounded-md" />
                <div>
                  <p className="font-medium">{formatBytes(server.ram)}</p>
                  <p className="text-xs text-muted-foreground">Memory</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <HardDrive className="h-8 w-8 text-muted-foreground p-1.5 bg-muted rounded-md" />
                <div>
                  <p className="font-medium">{formatBytes(server.storage)}</p>
                  <p className="text-xs text-muted-foreground">Disk Space</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'running':
      return <Badge className="bg-green-500/10 text-green-500 border-green-500/20">Running</Badge>;
    case 'stopped':
      return <Badge variant="destructive" className="bg-red-500/10 text-red-500 border-red-500/20">Stopped</Badge>;
    case 'starting':
    case 'restarting':
      return <Badge variant="secondary" className="bg-amber-500/10 text-amber-500 border-amber-500/20 capitalize">{status}</Badge>;
    default:
      return <Badge variant="outline" className="capitalize">{status}</Badge>;
  }
}

function Terminal({ id, active }: { id: string; active: boolean }) {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState<string[]>(["VoxVM Console Initialization Complete.", "Connected to tty1."]);
  const execCmd = useExecuteServerCommand();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [output]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !active) return;
    
    const cmd = input;
    setInput("");
    setOutput(prev => [...prev, `root@server:~# ${cmd}`]);
    
    execCmd.mutate({ id, data: { command: cmd } }, {
      onSuccess: (res) => {
        setOutput(prev => [...prev, res.output]);
      },
      onError: () => {
        setOutput(prev => [...prev, "Command failed to execute."]);
      }
    });
  };

  return (
    <div className="rounded-md bg-black border border-border/50 overflow-hidden flex flex-col h-[400px]">
      <div className="flex-1 p-4 font-mono text-sm overflow-y-auto space-y-1 text-gray-300">
        {!active && <div className="text-red-400 mb-2">System offline. Terminal disconnected.</div>}
        {output.map((line, i) => (
          <div key={i} className="whitespace-pre-wrap break-all">{line}</div>
        ))}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={handleSubmit} className="border-t border-white/10 p-2 flex items-center bg-black/50">
        <span className="text-primary font-mono text-sm mr-2 pl-2">root@server:~#</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!active || execCmd.isPending}
          className="flex-1 bg-transparent border-none outline-none font-mono text-sm text-gray-200 placeholder:text-gray-600 focus:ring-0"
          autoComplete="off"
          spellCheck="false"
        />
      </form>
    </div>
  );
}
