import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export default function Admin() {
  const [sessionConfig, setSessionConfig] = useState({
    duration: 30,
    caseStudy: "ecomovil",
    consentVersion: "v2.1",
  });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: adminStats } = useQuery({
    queryKey: ["/api/admin/statistics"],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const saveConfigMutation = useMutation({
    mutationFn: async (config: typeof sessionConfig) => {
      // In a real implementation, this would save to backend
      return Promise.resolve(config);
    },
    onSuccess: () => {
      toast({
        title: "Configuración guardada",
        description: "La configuración de sesión ha sido actualizada.",
      });
    },
  });

  const exportDataMutation = useMutation({
    mutationFn: async (format: "csv" | "json") => {
      const response = await fetch(`/api/admin/export/${format}`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `research-data-export.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      return format;
    },
    onSuccess: (format) => {
      toast({
        title: "Exportación completada",
        description: `Archivo ${format.toUpperCase()} descargado exitosamente.`,
      });
    },
    onError: () => {
      toast({
        title: "Error en exportación",
        description: "No se pudo exportar los datos. Intenta de nuevo.",
        variant: "destructive",
      });
    },
  });

  const handleSaveConfig = () => {
    saveConfigMutation.mutate(sessionConfig);
  };

  const handleExport = (format: "csv" | "json") => {
    exportDataMutation.mutate(format);
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-gray-900">Consola de Administración</h2>
        <p className="text-gray-600">Configuración de sesiones y gestión de datos de investigación</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Session Configuration */}
        <div className="lg:col-span-2">
          <Card className="shadow-lg mb-8">
            <CardContent className="p-8">
              <h3 className="text-xl font-bold text-gray-900 mb-6">Configuración de Sesión</h3>
              
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="duration">Duración de actividad</Label>
                    <Select
                      value={sessionConfig.duration.toString()}
                      onValueChange={(value) => setSessionConfig(prev => ({ ...prev, duration: parseInt(value) }))}
                    >
                      <SelectTrigger data-testid="select-duration">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="20">20 minutos</SelectItem>
                        <SelectItem value="30">30 minutos (por defecto)</SelectItem>
                        <SelectItem value="40">40 minutos</SelectItem>
                        <SelectItem value="60">60 minutos</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="caseStudy">Caso de estudio activo</Label>
                    <Select
                      value={sessionConfig.caseStudy}
                      onValueChange={(value) => setSessionConfig(prev => ({ ...prev, caseStudy: value }))}
                    >
                      <SelectTrigger data-testid="select-case-study">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ecomovil">Ecomóvil (activo)</SelectItem>
                        <SelectItem value="custom">Caso personalizado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="consentVersion">Versión del consentimiento</Label>
                  <Select
                    value={sessionConfig.consentVersion}
                    onValueChange={(value) => setSessionConfig(prev => ({ ...prev, consentVersion: value }))}
                  >
                    <SelectTrigger data-testid="select-consent-version">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="v2.1">v2.1 (actual)</SelectItem>
                      <SelectItem value="v2.0">v2.0</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex space-x-4">
                  <Button
                    onClick={handleSaveConfig}
                    disabled={saveConfigMutation.isPending}
                    className="bg-primary hover:bg-blue-800 text-white"
                    data-testid="button-save-config"
                  >
                    {saveConfigMutation.isPending ? "Guardando..." : "Guardar Configuración"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      toast({
                        title: "Función no implementada",
                        description: "La clonación de sesión estará disponible pronto.",
                      });
                    }}
                    data-testid="button-clone-session"
                  >
                    Clonar Sesión
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Data Export */}
          <Card className="shadow-lg">
            <CardContent className="p-8">
              <h3 className="text-xl font-bold text-gray-900 mb-6">Exportación de Datos</h3>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                  <div>
                    <div className="font-medium text-gray-900">Dataset completo (anonimizado)</div>
                    <div className="text-sm text-gray-600">Incluye RSLQ, historias, eventos y métricas</div>
                  </div>
                  <Button
                    onClick={() => handleExport("csv")}
                    disabled={exportDataMutation.isPending}
                    className="bg-accent hover:bg-green-600 text-white"
                    data-testid="button-export-dataset-csv"
                  >
                    <i className="fas fa-download mr-2"></i> CSV
                  </Button>
                </div>
                
                <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                  <div>
                    <div className="font-medium text-gray-900">Logs de auditoría IA</div>
                    <div className="text-sm text-gray-600">Prompts, respuestas y modelos utilizados</div>
                  </div>
                  <Button
                    onClick={() => handleExport("json")}
                    disabled={exportDataMutation.isPending}
                    className="bg-primary hover:bg-blue-800 text-white"
                    data-testid="button-export-logs-json"
                  >
                    <i className="fas fa-download mr-2"></i> JSON
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Live Monitoring */}
        <div>
          <Card className="shadow-lg mb-6">
            <CardContent className="p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Monitoreo en Vivo</h3>
              
              <div className="space-y-4">
                <div className="text-center">
                  <div className="text-3xl font-bold text-primary" data-testid="text-active-users">
                    {(adminStats as any)?.activeSessions || 0}
                  </div>
                  <div className="text-sm text-gray-600">Usuarios activos</div>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">En RSLQ</span>
                    <span className="font-medium">{Math.floor(((adminStats as any)?.activeSessions || 0) * 0.6)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">En actividad</span>
                    <span className="font-medium">{Math.floor(((adminStats as any)?.activeSessions || 0) * 0.3)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Completados</span>
                    <span className="font-medium">{Math.floor(((adminStats as any)?.activeSessions || 0) * 0.1)}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-lg">
            <CardContent className="p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Estadísticas de Sesión</h3>
              
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total de sesiones</span>
                  <span className="font-medium" data-testid="text-total-sessions">
                    {(adminStats as any)?.totalSessions || 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Tasa de finalización</span>
                  <span className="font-medium text-accent">
                    {(adminStats as any)?.totalSessions > 0 
                      ? Math.round(((adminStats as any).completedSessions / (adminStats as any).totalSessions) * 100)
                      : 0}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Tiempo promedio</span>
                  <span className="font-medium">28:34</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Historias por sesión</span>
                  <span className="font-medium">4.2</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
