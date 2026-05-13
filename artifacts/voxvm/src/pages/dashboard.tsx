import React from "react";
import { Link } from "wouter";
import { 
  Server, 
  HardDrive, 
  Activity, 
  Clock, 
  Cpu, 
  MemoryStick, 
  Network 
} from "lucide-react";
import { 
  useGetDashboardStats, 
  useGetDashboardActivity 
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { formatBytes, formatUptime } from "@/lib/format";
import { format } from "date-fns";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: activities, isLoading: activitiesLoading } = useGetDashboardActivity();

  if (statsLoading || activitiesLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-[400px] w-full rounded-xl" />
          <Skeleton className="h-[400px] w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Total Servers" 
          value={stats.totalServers.toString()} 
          subtitle={`${stats.runningServers} running, ${stats.stoppedServers} stopped`}
          icon={<Server className="h-4 w-4 text-primary" />} 
        />
        <StatCard 
          title="Total Nodes" 
          value={stats.totalNodes.toString()} 
          subtitle={`${stats.onlineNodes} online`}
          icon={<HardDrive className="h-4 w-4 text-primary" />} 
        />
        <StatCard 
          title="Global CPU Usage" 
          value={`${stats.cpuUsage.toFixed(1)}%`} 
          subtitle="Across all nodes"
          icon={<Cpu className="h-4 w-4 text-primary" />} 
        />
        <StatCard 
          title="Global Uptime" 
          value={formatUptime(stats.uptime)} 
          subtitle="System uptime"
          icon={<Clock className="h-4 w-4 text-primary" />} 
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="col-span-1 shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              Resource Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-8">
            <ResourceBar 
              label="CPU Allocation" 
              value={stats.cpuUsage} 
              max={100} 
              format={(v) => `${v.toFixed(1)}%`}
            />
            <ResourceBar 
              label="RAM Usage" 
              value={stats.ramUsed} 
              max={stats.ramTotal} 
              format={(v) => `${formatBytes(v)} / ${formatBytes(stats.ramTotal)}`}
            />
            <ResourceBar 
              label="Storage Usage" 
              value={stats.storageUsed} 
              max={stats.storageTotal} 
              format={(v) => `${formatBytes(v)} / ${formatBytes(stats.storageTotal)}`}
            />
          </CardContent>
        </Card>

        <Card className="col-span-1 shadow-md">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest events across your infrastructure</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {activities?.length === 0 ? (
                <p className="text-sm text-muted-foreground">No recent activity.</p>
              ) : (
                activities?.slice(0, 8).map((activity) => (
                  <div key={activity.id} className="flex items-start gap-4 pb-4 border-b border-border/50 last:border-0 last:pb-0">
                    <div className="mt-0.5">
                      <Badge variant="outline" className="font-mono text-xs">
                        {format(new Date(activity.timestamp), "HH:mm")}
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium leading-none">
                        {activity.type.replace(/_/g, " ").toUpperCase()}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {activity.message}
                      </p>
                      {activity.serverName && (
                        <p className="text-xs text-primary font-mono">
                          {activity.serverName}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, subtitle, icon }: { title: string; value: string; subtitle: string; icon: React.ReactNode }) {
  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

function ResourceBar({ label, value, max, format }: { label: string; value: number; max: number; format: (v: number) => string }) {
  const percentage = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-muted-foreground">{format(value)}</span>
      </div>
      <Progress value={percentage} className="h-2" />
    </div>
  );
}
