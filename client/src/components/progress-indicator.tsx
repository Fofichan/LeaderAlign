interface ProgressIndicatorProps {
  currentStep: "welcome" | "consent" | "rslq" | "activity" | "statistics";
}

export default function ProgressIndicator({ currentStep }: ProgressIndicatorProps) {
  const steps = [
    { id: "welcome", label: "Bienvenida", number: 1 },
    { id: "consent", label: "Consentimiento", number: 2 },
    { id: "rslq", label: "RSLQ", number: 3 },
    { id: "activity", label: "Actividad", number: 4 },
    { id: "statistics", label: "Resultados", number: 5 },
  ];

  const currentStepIndex = steps.findIndex(step => step.id === currentStep);

  const getStepStatus = (stepIndex: number) => {
    if (stepIndex < currentStepIndex) return "completed";
    if (stepIndex === currentStepIndex) return "current";
    return "pending";
  };

  return (
    <div className="hidden md:flex items-center space-x-2" data-testid="progress-indicator">
      {steps.map((step, index) => {
        const status = getStepStatus(index);
        const isLast = index === steps.length - 1;

        return (
          <div key={step.id} className="flex items-center">
            <div className="flex items-center space-x-1">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  status === "completed"
                    ? "bg-accent text-white"
                    : status === "current"
                    ? "bg-primary text-white"
                    : "bg-gray-300 text-gray-600"
                }`}
                data-testid={`step-${step.id}`}
              >
                {status === "completed" ? (
                  <i className="fas fa-check text-sm"></i>
                ) : (
                  <span className="text-sm font-medium">{step.number}</span>
                )}
              </div>
              <span
                className={`text-sm transition-colors ${
                  status === "current"
                    ? "text-primary font-medium"
                    : status === "completed"
                    ? "text-accent font-medium"
                    : "text-gray-600"
                }`}
              >
                {step.label}
              </span>
            </div>
            {!isLast && (
              <div className="w-8 h-px bg-gray-300 mx-2"></div>
            )}
          </div>
        );
      })}
    </div>
  );
}
