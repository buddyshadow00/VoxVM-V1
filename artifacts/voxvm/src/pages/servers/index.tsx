import React, { useState } from "react";
import { Link } from "wouter";
import { Plus, Search, Server, Power, Square, RotateCcw, Trash2, MoreVertical } from "lucide-react";
import { 
  useListServers, 
  useStartServer, 
  useStopServer, 
  useRestartServer,
  useDeleteServer,
  useCreateServer,
  useListNodes,
  getListServersQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatBytes } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export default function ServersList() {
  const [search, setSearch] = useState("");
  const { data: servers, isLoading } = useListServers();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const startServer = useStartServer();
  const stopServer = useStopServer();
  const restartServer = useRestartServer();
  const deleteServer = useDeleteServer();

  const handleAction = (action: any, id: string) => {
    action.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListServersQueryKey() });
      }
    });
  };

  const filteredServers = servers?.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.ip.includes(search)
  ) || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Servers</h1>
        <CreateServerDialog />
      </div>

      <div className="flex items-center gap-2 max-w-sm">
        <Search className="h-4 w-4 text-muted-foreground" />
        <Input 
          placeholder="Search by name or IP..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-card"
        />
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>IP Address</TableHead>
              <TableHead>Node</TableHead>
              <TableHead>Resources</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  Loading servers...
                </TableCell>
              </TableRow>
            ) : filteredServers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  No servers found.
                </TableCell>
              </TableRow>
            ) : (
              filteredServers.map((server) => (
                <TableRow key={server.id}>
                  <TableCell>
                    <Link href={`/servers/${server.id}`} className="font-medium hover:underline text-primary flex items-center gap-2">
                      <Server className="h-4 w-4" />
                      {server.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={server.status} />
                  </TableCell>
                  <TableCell className="font-mono text-sm">{server.ip}</TableCell>
                  <TableCell>{server.nodeName}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {server.cpu}C / {formatBytes(server.ram)} / {formatBytes(server.storage)}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handleAction(startServer, server.id)} disabled={server.status === 'running'}>
                          <Power className="mr-2 h-4 w-4 text-green-500" /> Start
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleAction(restartServer, server.id)} disabled={server.status === 'stopped'}>
                          <RotateCcw className="mr-2 h-4 w-4 text-amber-500" /> Restart
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleAction(stopServer, server.id)} disabled={server.status === 'stopped'}>
                          <Square className="mr-2 h-4 w-4 text-red-500" /> Stop
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handleAction(deleteServer, server.id)} className="text-destructive">
                          <Trash2 className="mr-2 h-4 w-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'running':
      return <Badge className="bg-green-500/10 text-green-500 border-green-500/20 hover:bg-green-500/20">Running</Badge>;
    case 'stopped':
      return <Badge variant="destructive" className="bg-red-500/10 text-red-500 border-red-500/20 hover:bg-red-500/20">Stopped</Badge>;
    case 'starting':
    case 'restarting':
      return <Badge variant="secondary" className="bg-amber-500/10 text-amber-500 border-amber-500/20 hover:bg-amber-500/20 capitalize">{status}</Badge>;
    default:
      return <Badge variant="outline" className="capitalize">{status}</Badge>;
  }
}

function CreateServerDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [nodeId, setNodeId] = useState("");
  const [image, setImage] = useState("");
  const [cpu, setCpu] = useState("1");
  const [ram, setRam] = useState("1073741824");
  const [storage, setStorage] = useState("10737418240");
  
  const createServer = useCreateServer();
  const { data: nodes } = useListNodes();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !nodeId || !image || !cpu || !ram || !storage) return;

    createServer.mutate({
      data: {
        name,
        nodeId,
        image,
        cpu: parseInt(cpu),
        ram: parseInt(ram),
        storage: parseInt(storage)
      }
    }, {
      onSuccess: () => {
        setOpen(false);
        queryClient.invalidateQueries({ queryKey: getListServersQueryKey() });
        toast({ title: "Server Created", description: `${name} has been provisioned successfully.` });
        setName("");
        setNodeId("");
        setImage("");
      },
      onError: (err) => {
        toast({ title: "Creation Failed", description: "Could not create server.", variant: "destructive" });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Server
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create Server</DialogTitle>
          <DialogDescription>
            Provision a new virtual machine on a node.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Hostname</Label>
              <Input id="name" value={name} onChange={e => setName(e.target.value)} placeholder="web-01" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="node">Node</Label>
              <Select value={nodeId} onValueChange={setNodeId} required>
                <SelectTrigger>
                  <SelectValue placeholder="Select a node" />
                </SelectTrigger>
                <SelectContent>
                  {nodes?.map(node => (
                    <SelectItem key={node.id} value={node.id}>{node.name} ({node.location || 'Local'})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="image">Image</Label>
              <Select value={image} onValueChange={setImage} required>
                <SelectTrigger>
                  <SelectValue placeholder="Select OS image" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ubuntu-22.04">Ubuntu 22.04 LTS</SelectItem>
                  <SelectItem value="debian-11">Debian 11</SelectItem>
                  <SelectItem value="rockylinux-9">Rocky Linux 9</SelectItem>
                  <SelectItem value="alpinelinux-3">Alpine Linux 3</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="cpu">vCores</Label>
                <Input id="cpu" type="number" min="1" value={cpu} onChange={e => setCpu(e.target.value)} required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ram">RAM</Label>
                <Select value={ram} onValueChange={setRam}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="536870912">512 MB</SelectItem>
                    <SelectItem value="1073741824">1 GB</SelectItem>
                    <SelectItem value="2147483648">2 GB</SelectItem>
                    <SelectItem value="4294967296">4 GB</SelectItem>
                    <SelectItem value="8589934592">8 GB</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="storage">Storage</Label>
                <Select value={storage} onValueChange={setStorage}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10737418240">10 GB</SelectItem>
                    <SelectItem value="21474836480">20 GB</SelectItem>
                    <SelectItem value="42949672960">40 GB</SelectItem>
                    <SelectItem value="85899345920">80 GB</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={createServer.isPending}>
              {createServer.isPending ? "Creating..." : "Create Server"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
