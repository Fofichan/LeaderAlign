import { useLocation } from "wouter";
import ProgressIndicator from "./progress-indicator";

export default function Navigation() {
  const [location] = useLocation();

  const getPageTitle = () => {
    if (location === "/") return "AgileLead";
    if (location.includes("/consent")) return "AgileLead";
    if (location.includes("/rslq")) return "AgileLead";
    if (location.includes("/activity")) return "AgileLead";
    if (location.includes("/statistics")) return "AgileLead";
    if (location.includes("/admin")) return "Consola de Administración";
    return "AgileLead";
  };

  const getCurrentStep = () => {
    if (location === "/") return "welcome";
    if (location.includes("/consent")) return "consent";
    if (location.includes("/rslq")) return "rslq";
    if (location.includes("/activity")) return "activity";
    if (location.includes("/statistics")) return "statistics";
    return "welcome";
  };

  const isAdminPage = location.includes("/admin");

  return (
    <nav className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center">
            <i className="fas fa-graduation-cap text-primary text-2xl mr-3"></i>
            <div className="flex flex-col">
              <h1 className="text-xl font-bold text-gray-900 leading-tight" data-testid="text-page-title">
                {getPageTitle()}
              </h1>
              {!isAdminPage && (
                <span className="text-xs text-gray-500">Actividad de Magister</span>
              )}
            </div>
          </div>
          <div className="flex items-center space-x-4">
            {!isAdminPage && (
              <ProgressIndicator currentStep={getCurrentStep()} />
            )}
            <button 
              className="text-gray-600 hover:text-gray-900 transition-colors"
              data-testid="button-settings"
            >
              <i className="fas fa-cog"></i>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
