import React, { useState } from "react";
import { HardDrive, Plus, Search, MoreVertical, Trash2, Edit2, CheckCircle2, XCircle } from "lucide-react";
import { useListNodes, useDeleteNode, useCreateNode, getListNodesQueryKey } from "@workspace/api-client-react";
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
import { useToast } from "@/hooks/use-toast";
import { formatBytes } from "@/lib/format";

export default function NodesList() {
  const [search, setSearch] = useState("");
  const { data: nodes, isLoading } = useListNodes();
  const queryClient = useQueryClient();
  const deleteNode = useDeleteNode();
  const { toast } = useToast();

  const filteredNodes = nodes?.filter(n => 
    n.name.toLowerCase().includes(search.toLowerCase()) || 
    n.hostname.toLowerCase().includes(search.toLowerCase()) ||
    n.ip.includes(search)
  ) || [];

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this node?")) {
      deleteNode.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListNodesQueryKey() });
          toast({ title: "Node Deleted", description: "Node successfully removed." });
        }
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Nodes</h1>
        <CreateNodeDialog />
      </div>

      <div className="flex items-center gap-2 max-w-sm">
        <Search className="h-4 w-4 text-muted-foreground" />
        <Input 
          placeholder="Search nodes..." 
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
              <TableHead>Hostname / IP</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Resources</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading nodes...</TableCell>
              </TableRow>
            ) : filteredNodes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No nodes found.</TableCell>
              </TableRow>
            ) : (
              filteredNodes.map((node) => (
                <TableRow key={node.id}>
                  <TableCell>
                    <div className="font-medium flex items-center gap-2">
                      <HardDrive className="h-4 w-4 text-primary" />
                      {node.name}
                      {node.isLocal && <Badge variant="secondary" className="ml-2 text-xs">Local</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    {node.status === 'online' ? (
                      <Badge className="bg-green-500/10 text-green-500 hover:bg-green-500/20 border-green-500/20"><CheckCircle2 className="w-3 h-3 mr-1" /> Online</Badge>
                    ) : (
                      <Badge variant="destructive" className="bg-red-500/10 text-red-500 hover:bg-red-500/20 border-red-500/20"><XCircle className="w-3 h-3 mr-1" /> Offline</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="font-mono text-sm">{node.hostname}</div>
                    <div className="text-xs text-muted-foreground">{node.ip}</div>
                  </TableCell>
                  <TableCell>{node.location || 'Unknown'}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {node.cpuCores}C / {formatBytes(node.totalRam)} / {formatBytes(node.totalStorage)}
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
                        <DropdownMenuItem>
                          <Edit2 className="mr-2 h-4 w-4" /> Edit
                        </DropdownMenuItem>
                        {!node.isLocal && (
                          <DropdownMenuItem onClick={() => handleDelete(node.id)} className="text-destructive">
                            <Trash2 className="mr-2 h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        )}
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

function CreateNodeDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [hostname, setHostname] = useState("");
  const [ip, setIp] = useState("");
  const [location, setLocation] = useState("");
  
  const createNode = useCreateNode();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !hostname || !ip) return;

    createNode.mutate({
      data: { name, hostname, ip, location }
    }, {
      onSuccess: () => {
        setOpen(false);
        queryClient.invalidateQueries({ queryKey: getListNodesQueryKey() });
        toast({ title: "Node Created", description: `${name} has been added successfully.` });
        setName("");
        setHostname("");
        setIp("");
        setLocation("");
      },
      onError: () => {
        toast({ title: "Failed", description: "Could not add node.", variant: "destructive" });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Node
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add Node</DialogTitle>
          <DialogDescription>
            Register a new hypervisor node to the panel.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Display Name</Label>
              <Input id="name" value={name} onChange={e => setName(e.target.value)} placeholder="US-East-1" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="hostname">Hostname (FQDN)</Label>
              <Input id="hostname" value={hostname} onChange={e => setHostname(e.target.value)} placeholder="node01.voxvm.local" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ip">IP Address</Label>
              <Input id="ip" value={ip} onChange={e => setIp(e.target.value)} placeholder="192.168.1.100" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="location">Location</Label>
              <Input id="location" value={location} onChange={e => setLocation(e.target.value)} placeholder="New York, USA" />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={createNode.isPending}>
              {createNode.isPending ? "Adding..." : "Add Node"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
