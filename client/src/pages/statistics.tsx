import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";

interface StatisticsProps {
  params: { sessionId: string };
}

export default function Statistics({ params }: StatisticsProps) {
  const { toast } = useToast();

  const { data: statistics } = useQuery({
    queryKey: ["/api/sessions", params.sessionId, "statistics"],
  });

  const handleExportPDF = async () => {
    try {
      toast({
        title: "Generando PDF",
        description: "Tu reporte se descargará en unos momentos.",
      });
      
      const response = await fetch(`/api/sessions/${params.sessionId}/export/pdf`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `session-${params.sessionId}-report.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "PDF descargado",
        description: "Tu reporte ha sido generado exitosamente.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo generar el PDF.",
        variant: "destructive",
      });
    }
  };

  const handleExportCSV = async () => {
    try {
      const response = await fetch(`/api/sessions/${params.sessionId}/export/csv`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `session-${params.sessionId}-data.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "CSV descargado",
        description: "Tus datos han sido exportados exitosamente.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo descargar el archivo CSV.",
        variant: "destructive",
      });
    }
  };

  const handleFinishSession = () => {
    toast({
      title: "¡Gracias por participar!",
      description: "Tu sesión ha sido completada exitosamente.",
    });
    window.location.href = "/";
  };

  if (!statistics) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-gray-600">Calculando estadísticas...</p>
        </div>
      </main>
    );
  }

  const stories = (statistics as any).stories || [];
  const storyVersions = (statistics as any).storyVersions || [];
  const rslqScore = (statistics as any).rslqScore;

  // Calculate metrics with null safety
  const totalStories = stories.length;
  const allVersions = storyVersions.flatMap((sv: any) => Array.isArray(sv?.versions) ? sv.versions : []);
  const qualityScores = allVersions.map((v: any) => v?.usqiScore).filter((score: any): score is number => typeof score === 'number');
  const avgQuality = qualityScores.length > 0 ? qualityScores.reduce((sum: number, score: number) => sum + score, 0) / qualityScores.length : 0;
  
  // Calculate improvement with null safety
  const improvements = (storyVersions as any[]).map((sv: any) => {
    const versions = sv?.versions;
    if (!Array.isArray(versions) || versions.length < 2) return 0;
    const initial = versions[0]?.usqiScore || 0;
    const final = versions[versions.length - 1]?.usqiScore || 0;
    return final - initial;
  });
  const totalImprovement = improvements.reduce((sum: number, imp: number) => sum + imp, 0);

  // Calculate average time per story with null safety
  const avgTimePerStory = allVersions.length > 0 ? 
    allVersions.reduce((sum: number, v: any) => sum + (v?.timeSpent || 0), 0) / allVersions.length : 0;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-accent rounded-full flex items-center justify-center mx-auto mb-4">
            <i className="fas fa-trophy text-white text-3xl"></i>
          </div>
          <h2 className="text-4xl font-bold text-gray-900 mb-2">¡Actividad Completada!</h2>
          <p className="text-xl text-gray-600">
            Revisa tu desempeño y mejora en la creación de historias de usuario
          </p>
        </div>

        {/* Performance Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="shadow-lg">
            <CardContent className="p-6 text-center">
              <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center mx-auto mb-3">
                <i className="fas fa-list text-white"></i>
              </div>
              <div className="text-3xl font-bold text-gray-900 mb-1" data-testid="text-total-stories">
                {totalStories}
              </div>
              <div className="text-gray-600">Historias creadas</div>
            </CardContent>
          </Card>

          <Card className="shadow-lg">
            <CardContent className="p-6 text-center">
              <div className="w-12 h-12 bg-accent rounded-full flex items-center justify-center mx-auto mb-3">
                <i className="fas fa-chart-line text-white"></i>
              </div>
              <div className="text-3xl font-bold text-accent mb-1" data-testid="text-avg-quality">
                {(avgQuality * 100).toFixed(1)}
              </div>
              <div className="text-gray-600">Calidad promedio</div>
            </CardContent>
          </Card>

          <Card className="shadow-lg">
            <CardContent className="p-6 text-center">
              <div className="w-12 h-12 bg-amber-500 rounded-full flex items-center justify-center mx-auto mb-3">
                <i className="fas fa-arrow-up text-white"></i>
              </div>
              <div className="text-3xl font-bold text-amber-500 mb-1" data-testid="text-total-improvement">
                +{(totalImprovement * 100).toFixed(1)}
              </div>
              <div className="text-gray-600">Mejora total (Δ)</div>
            </CardContent>
          </Card>

          <Card className="shadow-lg">
            <CardContent className="p-6 text-center">
              <div className="w-12 h-12 bg-purple-500 rounded-full flex items-center justify-center mx-auto mb-3">
                <i className="fas fa-clock text-white"></i>
              </div>
              <div className="text-3xl font-bold text-purple-500 mb-1" data-testid="text-avg-time">
                {Math.floor(avgTimePerStory / 60)}:{String(Math.floor(avgTimePerStory % 60)).padStart(2, '0')}
              </div>
              <div className="text-gray-600">Tiempo promedio</div>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Performance Table */}
        <Card className="shadow-lg mb-8">
          <CardContent className="p-8">
            <h3 className="text-2xl font-bold text-gray-900 mb-6">Evolución por Historia</h3>
            
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold text-gray-900">Historia</th>
                    <th className="text-center py-3 px-4 font-semibold text-gray-900">Versión Inicial</th>
                    <th className="text-center py-3 px-4 font-semibold text-gray-900">Versión Final</th>
                    <th className="text-center py-3 px-4 font-semibold text-gray-900">Mejora (Δ)</th>
                    <th className="text-center py-3 px-4 font-semibold text-gray-900">Iteraciones</th>
                    <th className="text-center py-3 px-4 font-semibold text-gray-900">Tiempo</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {storyVersions.map((storyData: any, index: number) => {
                    const versions = storyData.versions;
                    const story = storyData.story;
                    const initialScore = versions[0]?.usqiScore || 0;
                    const finalScore = versions[versions.length - 1]?.usqiScore || 0;
                    const improvement = finalScore - initialScore;
                    const totalTime = versions.reduce((sum: number, v: any) => sum + (v.timeSpent || 0), 0);

                    return (
                      <tr key={story.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-4 px-4">
                          <div className="font-medium text-gray-900">Historia #{story.storyNumber}</div>
                          <div className="text-gray-500 text-xs truncate">
                            {story.como.substring(0, 30)}...
                          </div>
                        </td>
                        <td className="text-center py-4 px-4">
                          <Badge variant="secondary">{(initialScore * 100).toFixed(0)}</Badge>
                        </td>
                        <td className="text-center py-4 px-4">
                          <Badge className="bg-accent text-white">{(finalScore * 100).toFixed(0)}</Badge>
                        </td>
                        <td className="text-center py-4 px-4">
                          <span className="text-accent font-bold">+{(improvement * 100).toFixed(0)}</span>
                          <div className="w-16 bg-gray-200 rounded-full h-1 mx-auto mt-1">
                            <div 
                              className="bg-accent h-1 rounded-full" 
                              style={{ width: `${Math.min(100, Math.abs((improvement * 100) / 20) * 100)}%` }}
                            ></div>
                          </div>
                        </td>
                        <td className="text-center py-4 px-4 text-gray-600">{versions.length}</td>
                        <td className="text-center py-4 px-4 text-gray-600">
                          {Math.floor(totalTime / 60)}:{String(totalTime % 60).padStart(2, '0')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Performance Visualization */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Quality Distribution Chart */}
          <Card className="shadow-lg">
            <CardContent className="p-8">
              <h3 className="text-xl font-bold text-gray-900 mb-6">Distribución de Calidad</h3>
              <div className="space-y-4">
                {[
                  { range: "90-100", count: qualityScores.filter((s: number) => s * 100 >= 90).length, color: "bg-accent" },
                  { range: "80-89", count: qualityScores.filter((s: number) => s * 100 >= 80 && s * 100 < 90).length, color: "bg-primary" },
                  { range: "70-79", count: qualityScores.filter((s: number) => s * 100 >= 70 && s * 100 < 80).length, color: "bg-amber-500" },
                  { range: "60-69", count: qualityScores.filter((s: number) => s * 100 >= 60 && s * 100 < 70).length, color: "bg-gray-400" },
                ].map(({ range, count, color }) => (
                  <div key={range} className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">{range}</span>
                    <div className="flex-1 mx-4 bg-gray-200 rounded-full h-4">
                      <div 
                        className={`${color} h-4 rounded-full`} 
                        style={{ width: `${qualityScores.length > 0 ? (count / qualityScores.length) * 100 : 0}%` }}
                      ></div>
                    </div>
                    <span className="text-sm font-medium text-gray-900" data-testid={`count-range-${range}`}>{count} historia{count !== 1 ? 's' : ''}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* RSLQ Scores Summary */}
          <Card className="shadow-lg">
            <CardContent className="p-8">
              <h3 className="text-xl font-bold text-gray-900 mb-6">Puntuaciones RSLQ</h3>
              {rslqScore ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">Estrategias Conductuales</div>
                      <div className="text-sm text-gray-600">Autoestablecimiento de metas, auto-recompensa, etc.</div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-primary">{rslqScore.behavioralStrategies?.toFixed(1) || '0.0'}</div>
                      <div className="text-sm text-gray-500">/5.0</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">Recompensas Naturales</div>
                      <div className="text-sm text-gray-600">Enfoque en aspectos agradables</div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-accent">{rslqScore.naturalRewards?.toFixed(1) || '0.0'}</div>
                      <div className="text-sm text-gray-500">/5.0</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">Pensamiento Constructivo</div>
                      <div className="text-sm text-gray-600">Visualización, autodiálogo, evaluación</div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-amber-500">{rslqScore.constructiveThinking?.toFixed(1) || '0.0'}</div>
                      <div className="text-sm text-gray-500">/5.0</div>
                    </div>
                  </div>
                  <div className="border-t pt-4">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-gray-900">Puntaje Total RSLQ</div>
                      <div className="text-right">
                        <div className="text-3xl font-bold text-purple-600">{rslqScore.totalScore?.toFixed(1) || '0.0'}</div>
                        <div className="text-sm text-gray-500">/5.0</div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center text-gray-500">
                  <p>Puntuaciones RSLQ no disponibles</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Export Options */}
        <Card className="shadow-lg mb-8">
          <CardContent className="p-8">
            <h3 className="text-xl font-bold text-gray-900 mb-6">Exportar Resultados</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="border border-gray-200 rounded-lg p-6">
                <div className="text-center">
                  <i className="fas fa-file-pdf text-red-500 text-4xl mb-4"></i>
                  <h4 className="font-semibold text-gray-900 mb-2">Reporte PDF</h4>
                  <p className="text-gray-600 text-sm mb-4">
                    Descarga un reporte completo con todas tus estadísticas y recomendaciones
                  </p>
                  <Button
                    onClick={handleExportPDF}
                    className="w-full bg-red-600 hover:bg-red-700 text-white"
                    data-testid="button-export-pdf"
                  >
                    <i className="fas fa-download mr-2"></i> Descargar PDF
                  </Button>
                </div>
              </div>
              
              <div className="border border-gray-200 rounded-lg p-6">
                <div className="text-center">
                  <i className="fas fa-file-csv text-green-600 text-4xl mb-4"></i>
                  <h4 className="font-semibold text-gray-900 mb-2">Datos CSV</h4>
                  <p className="text-gray-600 text-sm mb-4">
                    Exporta tus datos en formato CSV para análisis adicional
                  </p>
                  <Button
                    onClick={handleExportCSV}
                    className="w-full bg-green-600 hover:bg-green-700 text-white"
                    data-testid="button-export-csv"
                  >
                    <i className="fas fa-download mr-2"></i> Descargar CSV
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Final Message */}
        <div className="text-center">
          <h3 className="text-2xl font-bold text-gray-900 mb-4">¡Gracias por participar!</h3>
          <p className="text-gray-600 mb-6">
            Tu participación contribuye a la investigación en auto-liderazgo y mejora de procesos ágiles.
          </p>
          <Button
            onClick={handleFinishSession}
            className="bg-primary hover:bg-blue-800 text-white font-medium py-3 px-8"
            data-testid="button-finish-session"
          >
            Finalizar Sesión
          </Button>
        </div>
      </div>
    </main>
  );
}
