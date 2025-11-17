import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Plus, X, ChevronDown } from "lucide-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

const criterioSchema = z.object({
  given: z.string().min(1, "Campo requerido"),
  when: z.string().min(1, "Campo requerido"),
  then: z.string().min(1, "Campo requerido"),
});

const storySchema = z.object({
  como: z.string().min(1, "Campo requerido"),
  quiero: z.string().min(1, "Campo requerido"),
  para: z.string().min(1, "Campo requerido"),
  criterios: z.array(criterioSchema).min(1, "Debe incluir al menos un criterio"),
});

type StoryFormData = z.infer<typeof storySchema>;

// Sanitización de prefijos BDD para evitar duplicaciones
const stripPrefix = (s = "") => s.replace(/^\s*(dado\s+que|cuando|entonces|que)\s+/i, "").trim();

// Helper functions for data transformation
const parseCriteriosFromText = (text: string) => {
  // Parse existing text back to BDD structure - handle format without prefixes
  const lines = text.split('\n').filter(line => line.trim());
  const criterios = [];
  
  // Group every 3 lines as one criterion (given/when/then)
  for (let i = 0; i < lines.length; i += 3) {
    if (i + 2 < lines.length) {
      // We have a complete set of 3 lines
      criterios.push({
        given: stripPrefix(lines[i].trim()),
        when: stripPrefix(lines[i + 1].trim()),
        then: stripPrefix(lines[i + 2].trim())
      });
    }
  }
  
  // Handle single incomplete criterion at the end
  const remainder = lines.length % 3;
  if (remainder > 0) {
    const lastIndex = Math.floor(lines.length / 3) * 3;
    const incompleteCriterio = {
      given: remainder >= 1 ? stripPrefix(lines[lastIndex].trim()) : "",
      when: remainder >= 2 ? stripPrefix(lines[lastIndex + 1].trim()) : "",
      then: remainder >= 3 ? stripPrefix(lines[lastIndex + 2].trim()) : ""
    };
    if (incompleteCriterio.given || incompleteCriterio.when || incompleteCriterio.then) {
      criterios.push(incompleteCriterio);
    }
  }
  
  return criterios.length > 0 ? criterios : [{ given: "", when: "", then: "" }];
};

const formatCriteriosToText = (criterios: { given: string; when: string; then: string; }[]) => {
  return criterios
    .filter(c => c.given.trim() || c.when.trim() || c.then.trim())
    .map(c => `${c.given}\n${c.when}\n${c.then}`)
    .join('\n\n');
};

interface StoryFormProps {
  sessionId: string;
  storyId?: string | null;
  onStoryCreated: (story: any) => void;
  onStoryUpdated: (storyId: string, storyData: any) => void;
  onNewStory: () => void;
  isActivityStarted?: boolean;
  onEndActivity?: () => void;
}

export default function StoryForm({ 
  sessionId, 
  storyId, 
  onStoryCreated, 
  onStoryUpdated, 
  onNewStory,
  isActivityStarted = false,
  onEndActivity
}: StoryFormProps) {

  const [lastSavedVersion, setLastSavedVersion] = useState<any>(null);
  const [startTime, setStartTime] = useState<number>(Date.now());
  const { toast } = useToast();

  const form = useForm<StoryFormData>({
    resolver: zodResolver(storySchema),
    defaultValues: {
      como: "",
      quiero: "",
      para: "",
      criterios: [{ given: "", when: "", then: "" }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "criterios",
  });

  // Load existing story if editing
  const { data: existingStory } = useQuery({
    queryKey: ["/api/stories", storyId, "versions"],
    enabled: !!storyId,
  });

  useEffect(() => {
    console.log("Loading existing story:", existingStory);
    
    if (existingStory && Array.isArray(existingStory) && existingStory.length > 0) {
      const latestVersion = existingStory[existingStory.length - 1];
      console.log("Latest version:", latestVersion);
      
      // Parse existing criteriosAceptacion back to BDD format with null safety
      let criterios = [{ given: "", when: "", then: "" }];
      if (latestVersion?.criteriosAceptacion && typeof latestVersion.criteriosAceptacion === 'string') {
        console.log("Original criteriosAceptacion:", latestVersion.criteriosAceptacion);
        const parsedCriterios = parseCriteriosFromText(latestVersion.criteriosAceptacion);
        console.log("Parsed criterios:", parsedCriterios);
        if (parsedCriterios.length > 0) {
          criterios = parsedCriterios;
        }
      }
      
      const formData = {
        como: latestVersion?.como || "",
        quiero: latestVersion?.quiero || "",
        para: latestVersion?.para || "",
        criterios,
      };
      console.log("Setting form data:", formData);
      
      form.reset(formData);
      setLastSavedVersion(latestVersion);
    } else {
      const defaultData = {
        como: "",
        quiero: "",
        para: "",
        criterios: [{ given: "", when: "", then: "" }],
      };
      console.log("Setting default form data:", defaultData);
      form.reset(defaultData);
      setLastSavedVersion(null);
    }
    setStartTime(Date.now());
  }, [storyId, existingStory, form]);

  const createStoryMutation = useMutation({
    mutationFn: async (data: StoryFormData) => {
      const timeSpent = Math.floor((Date.now() - startTime) / 1000);
      
      // Sanitize criteria before sending to avoid double prefixes
      const sanitizedCriterios = data.criterios.map(c => ({
        given: stripPrefix(c.given),
        when: stripPrefix(c.when),
        then: stripPrefix(c.then),
        example_data: undefined
      }));
      
      // Send criterios as array of objects directly for USQI evaluation
      const payload = {
        como: data.como,
        quiero: data.quiero,
        para: data.para,
        criteriosAceptacion: sanitizedCriterios, // Send sanitized array
        timeSpent,
      };
      const response = await apiRequest("POST", `/api/sessions/${sessionId}/stories`, payload);
      return response.json();
    },
    onSuccess: (data, variables) => {
      // Check if this is a duplicate story
      if (data.isDuplicate) {
        toast({
          title: "Historia duplicada detectada",
          description: "Esta historia es muy similar a otra que ya creaste. Intenta con una historia diferente.",
          variant: "destructive",
        });
        
        // Show the duplicate USQI feedback modal if available
        if (data.usqiReport) {
          const storyText = `Como ${variables.como} quiero ${variables.quiero} para ${variables.para}`;
          onStoryCreated({ 
            story: { id: 'duplicate' }, 
            data: variables,
            isDuplicate: true,
            usqiReport: data.usqiReport,
            storyText 
          });
        }
        return; // Don't reset the form so user can modify
      }
      
      setLastSavedVersion(data.version);
      onStoryCreated({ ...data, data: variables });
      toast({
        title: "Historia creada",
        description: "Tu historia ha sido guardada y está siendo evaluada por IA.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo crear la historia. Por favor intenta de nuevo.",
        variant: "destructive",
      });
    },
  });

  const updateStoryMutation = useMutation({
    mutationFn: async (data: StoryFormData) => {
      const timeSpent = Math.floor((Date.now() - startTime) / 1000);
      
      // Sanitize criteria before sending to avoid double prefixes
      const sanitizedCriterios = data.criterios.map(c => ({
        given: stripPrefix(c.given),
        when: stripPrefix(c.when),
        then: stripPrefix(c.then),
        example_data: undefined
      }));
      
      // Send criterios as array of objects directly for USQI evaluation
      const payload = {
        como: data.como,
        quiero: data.quiero,
        para: data.para,
        criteriosAceptacion: sanitizedCriterios, // Send sanitized array
        timeSpent,
      };
      const response = await apiRequest("POST", `/api/stories/${storyId}/versions`, payload);
      return response.json();
    },
    onSuccess: (data, variables) => {
      // Check if this is a duplicate version
      if (data.isDuplicate) {
        toast({
          title: "Versión duplicada detectada",
          description: "Esta versión es muy similar a otra historia que ya creaste. Intenta con cambios más significativos.",
          variant: "destructive",
        });
        return; // Don't call onStoryUpdated so user can modify
      }
      
      setLastSavedVersion(data.version);
      onStoryUpdated(storyId!, variables);
      toast({
        title: "Historia actualizada",
        description: "Los cambios han sido guardados y evaluados por IA.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo actualizar la historia. Por favor intenta de nuevo.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: StoryFormData) => {
    if (storyId) {
      updateStoryMutation.mutate(data);
    } else {
      createStoryMutation.mutate(data);
    }
  };

  const getCurrentStoryNumber = () => {
    if (lastSavedVersion?.storyId) {
      // Extract story number from existing data
      return "edición";
    }
    return "nueva";
  };

  const watchedValues = form.watch();
  const isFormDirty = form.formState.isDirty;
  const isPending = createStoryMutation.isPending || updateStoryMutation.isPending;

  return (
    <div className="space-y-6">
      <Card className="shadow-lg">
        <CardContent className="p-8">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-gray-900">
              Ingresa una historia de usuario
            </h3>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 text-sm text-gray-500">
                <i className="fas fa-save"></i>
                <span>Guardado automático: Activado</span>
              </div>
            </div>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="como"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Como... <span className="text-gray-500">(¿Quién es el usuario?)</span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder=""
                        className="resize-none"
                        rows={2}
                        disabled={!isActivityStarted}
                        data-testid="textarea-como"
                      />
                    </FormControl>
                    <div className="text-right text-sm text-gray-500">
                      <span data-testid="text-como-count">{field.value.length}</span> caracteres
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="quiero"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Quiero... <span className="text-gray-500">(¿Qué funcionalidad necesita?)</span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder=""
                        className="resize-none"
                        rows={2}
                        disabled={!isActivityStarted}
                        data-testid="textarea-quiero"
                      />
                    </FormControl>
                    <div className="text-right text-sm text-gray-500">
                      <span data-testid="text-quiero-count">{field.value.length}</span> caracteres
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="para"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Para... <span className="text-gray-500">(¿Cuál es el beneficio/valor?)</span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder=""
                        className="resize-none"
                        rows={2}
                        disabled={!isActivityStarted}
                        data-testid="textarea-para"
                      />
                    </FormControl>
                    <div className="text-right text-sm text-gray-500">
                      <span data-testid="text-para-count">{field.value.length}</span> caracteres
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* BDD Criteria Section */}
              <div className="space-y-4">
                <Label className="text-base font-semibold">
                  Criterios de Aceptación <span className="text-gray-500">(Formato BDD separado)</span>
                </Label>
                
                {fields.map((field, index) => (
                  <Card key={field.id} className="p-4 border border-gray-200">
                    <div className="flex items-center justify-between mb-3">
                      <Label className="text-sm font-medium">Criterio {index + 1}</Label>
                      {fields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => remove(index)}
                          className="text-red-600 hover:text-red-800"
                          disabled={!isActivityStarted}
                          data-testid={`button-remove-criterio-${index}`}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                    
                    <div className="space-y-3">
                      <FormField
                        control={form.control}
                        name={`criterios.${index}.given`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-sm">
                              Dado que... <span className="text-gray-500">(condición inicial)</span>
                            </FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                placeholder=""
                                disabled={!isActivityStarted}
                                data-testid={`input-given-${index}`}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name={`criterios.${index}.when`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-sm">
                              Cuando... <span className="text-gray-500">(acción del usuario)</span>
                            </FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                placeholder=""
                                disabled={!isActivityStarted}
                                data-testid={`input-when-${index}`}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name={`criterios.${index}.then`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-sm">
                              Entonces... <span className="text-gray-500">(resultado esperado)</span>
                            </FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                placeholder=""
                                disabled={!isActivityStarted}
                                data-testid={`input-then-${index}`}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </Card>
                ))}
                
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => append({ given: "", when: "", then: "" })}
                  disabled={!isActivityStarted}
                  className="w-full border-dashed border-gray-300 text-gray-600 hover:text-gray-800"
                  data-testid="button-add-criterio"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Agregar otro criterio
                </Button>
                
                <div className="text-sm text-blue-600 p-3 bg-blue-50 rounded-lg border-l-4 border-blue-400">
                  <strong>💡 Formato BDD estructurado:</strong>
                  <div className="mt-2 text-xs">
                    Cada criterio debe seguir el formato <strong>Dado que... Cuando... Entonces...</strong> 
                    para asegurar claridad y testabilidad.
                  </div>
                  <div className="mt-3 text-xs bg-white p-2 rounded border border-blue-200">
                    <strong>Ejemplo:</strong>
                    <div className="mt-1 text-gray-700 italic">
                      <strong>Dado que</strong> activé los datos móviles de mi teléfono, <strong>cuando</strong> abro la aplicación, <strong>entonces</strong> aparecerán todas las rutas disponibles en un radio de 100 metros en menos de 3 segundos
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex">
                <Button
                  type="submit"
                  disabled={!isActivityStarted || !isFormDirty || isPending}
                  className="flex-1 bg-primary hover:bg-blue-800 text-white flex items-center justify-center"
                  data-testid="button-save-story"
                >
                  {isPending ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      {storyId ? "Actualizando..." : "Guardando..."}
                    </>
                  ) : (
                    <>
                      <i className="fas fa-save mr-2"></i> 
                      {storyId ? "Actualizar Historia" : "Guardar Historia"}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
