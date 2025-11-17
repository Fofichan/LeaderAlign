import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

const welcomeSchema = z.object({
  name: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
  email: z.string().email("Ingresa un correo electrónico válido"),
  age: z.number().min(16, "Debe ser mayor de 16 años").max(99, "Edad no válida"),
  gender: z.string().min(1, "Debe seleccionar una opción"),
});

type WelcomeFormData = z.infer<typeof welcomeSchema>;

export default function Welcome() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const form = useForm<WelcomeFormData>({
    resolver: zodResolver(welcomeSchema),
    defaultValues: {
      name: "",
      email: "",
      age: 25,
      gender: "",
    },
  });

  const createSessionMutation = useMutation({
    mutationFn: async (data: WelcomeFormData) => {
      const response = await apiRequest("POST", "/api/sessions", data);
      return response.json();
    },
    onSuccess: (session) => {
      toast({
        title: "¡Bienvenido/a!",
        description: "Tu sesión ha sido creada exitosamente.",
      });
      setLocation(`/consent/${session.id}`);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo crear la sesión. Por favor intenta de nuevo.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: WelcomeFormData) => {
    createSessionMutation.mutate(data);
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="max-w-2xl mx-auto">
        <Card className="shadow-lg">
          <CardContent className="p-8">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-user-graduate text-white text-2xl"></i>
              </div>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">¡Bienvenido/a!</h2>
              <p className="text-gray-600">
                Completa esta evaluación para medir tu auto-liderazgo y habilidades en la creación de historias de usuario
              </p>
            </div>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre completo</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="Ingresa tu nombre completo"
                          className="px-4 py-3"
                          data-testid="input-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Correo electrónico</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="email"
                          placeholder="ejemplo@correo.com"
                          className="px-4 py-3"
                          data-testid="input-email"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="age"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Edad</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="number"
                            min="16"
                            max="99"
                            placeholder="25"
                            className="px-4 py-3"
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                            data-testid="input-age"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="gender"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Género</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="px-4 py-3" data-testid="select-gender">
                              <SelectValue placeholder="Selecciona una opción" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="masculino">Masculino</SelectItem>
                            <SelectItem value="femenino">Femenino</SelectItem>
                            <SelectItem value="no-binario">No binario</SelectItem>
                            <SelectItem value="prefiero-no-decir">Prefiero no decir</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full bg-primary hover:bg-blue-800 text-white font-medium py-3 px-6 transition-colors"
                  disabled={createSessionMutation.isPending}
                  data-testid="button-continue"
                >
                  {createSessionMutation.isPending ? (
                    "Creando sesión..."
                  ) : (
                    <>
                      Continuar <i className="fas fa-arrow-right ml-2"></i>
                    </>
                  )}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
