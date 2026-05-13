import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Settings, Save, Key, AlertTriangle } from "lucide-react";
import { useGetPanelSettings, useUpdatePanelSettings, getGetPanelSettingsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const settingsSchema = z.object({
  panelName: z.string().min(1, "Panel name is required"),
  maintenanceMode: z.boolean(),
  allowRegistration: z.boolean(),
  sessionTimeout: z.coerce.number().min(1),
  maxServersPerUser: z.coerce.number().min(0),
  theme: z.string()
});

export default function PanelSettings() {
  const { data: settings, isLoading } = useGetPanelSettings();
  const updateSettings = useUpdatePanelSettings();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      panelName: "",
      maintenanceMode: false,
      allowRegistration: false,
      sessionTimeout: 60,
      maxServersPerUser: 5,
      theme: "dark"
    }
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        panelName: settings.panelName,
        maintenanceMode: settings.maintenanceMode,
        allowRegistration: settings.allowRegistration,
        sessionTimeout: settings.sessionTimeout,
        maxServersPerUser: settings.maxServersPerUser,
        theme: settings.theme || "dark"
      });
    }
  }, [settings, form]);

  const onSubmit = (values: z.infer<typeof settingsSchema>) => {
    updateSettings.mutate({ data: values }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetPanelSettingsQueryKey() });
        toast({ title: "Settings updated", description: "Panel settings have been saved successfully." });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to update settings.", variant: "destructive" });
      }
    });
  };

  if (isLoading) {
    return <div className="p-8"><Skeleton className="h-[400px] w-full max-w-3xl" /></div>;
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Panel Settings</h1>
        <p className="text-muted-foreground mt-1">Manage global configuration for your VoxVM instance.</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card className="shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-primary" /> General
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <FormField
                control={form.control}
                name="panelName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Panel Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormDescription>The name displayed in the title and emails.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="sessionTimeout"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Session Timeout (minutes)</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="maxServersPerUser"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default Max Servers / User</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-4 pt-4 border-t">
                <FormField
                  control={form.control}
                  name="allowRegistration"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Allow Registration</FormLabel>
                        <FormDescription>Allow new users to sign up for accounts.</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="maintenanceMode"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 bg-destructive/5 border-destructive/20">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base text-destructive flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4" /> Maintenance Mode
                        </FormLabel>
                        <FormDescription className="text-destructive/80">Only administrators can access the panel.</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} className="data-[state=checked]:bg-destructive" />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
            <CardFooter className="bg-muted/50 border-t px-6 py-4">
              <Button type="submit" disabled={updateSettings.isPending}>
                <Save className="w-4 h-4 mr-2" /> Save Settings
              </Button>
            </CardFooter>
          </Card>
        </form>
      </Form>

      <Card className="shadow-md border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="w-5 h-5 text-primary" /> API Access
          </CardTitle>
          <CardDescription>Master API key for programmatic access.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Input value={settings?.apiKey || "************************"} readOnly className="font-mono text-muted-foreground bg-muted" />
            <Button variant="outline">Regenerate</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
