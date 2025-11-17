import { useState, useEffect, useRef } from "react";

interface TimerProps {
  sessionId: string;
  onTimeUp: () => void;
  startTime?: string;
  duration?: number; // in minutes, default 30
  onCanFinishEarly?: (canFinish: boolean) => void; // Callback when 10 min or less remain
}

export default function Timer({ sessionId, onTimeUp, startTime, duration = 30, onCanFinishEarly }: TimerProps) {
  const [timeRemaining, setTimeRemaining] = useState(duration * 60); // in seconds
  const [showWarning, setShowWarning] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [canFinishEarly, setCanFinishEarly] = useState(false);
  const timeUpCalled = useRef(false);

  useEffect(() => {
    if (!startTime) return;

    const startTimestamp = new Date(startTime).getTime();
    const totalDuration = duration * 60 * 1000; // total duration in milliseconds

    const updateTimer = () => {
      const now = Date.now();
      const elapsed = now - startTimestamp;
      const remaining = Math.max(0, totalDuration - elapsed);
      const remainingSeconds = Math.floor(remaining / 1000);

      setTimeRemaining(remainingSeconds);

      // Check if user can finish early (10 minutes or less remaining)
      const canFinish = remainingSeconds <= 10 * 60 && remainingSeconds > 0;
      if (canFinish !== canFinishEarly) {
        setCanFinishEarly(canFinish);
        if (onCanFinishEarly) {
          onCanFinishEarly(canFinish);
        }
      }

      // Show warnings at 10 and 5 minutes
      if (remainingSeconds === 10 * 60) {
        setShowWarning(true);
        setWarningMessage("Te quedan 10 minutos para completar la actividad.");
      } else if (remainingSeconds === 5 * 60) {
        setShowWarning(true);
        setWarningMessage("Te quedan 5 minutos para completar la actividad.");
      } else if (remainingSeconds > 10 * 60 && showWarning) {
        setShowWarning(false);
      }

      if (remainingSeconds <= 0 && !timeUpCalled.current) {
        timeUpCalled.current = true;
        onTimeUp();
        return;
      }
    };

    // Update immediately
    updateTimer();

    // Set up interval
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [startTime, duration, onTimeUp, onCanFinishEarly, canFinishEarly, showWarning]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getProgressPercentage = () => {
    const totalSeconds = duration * 60;
    // Show remaining time percentage (100% at start, 0% at end)
    return (timeRemaining / totalSeconds) * 100;
  };

  const getProgressColor = () => {
    // Color based on time remaining
    if (timeRemaining <= 5 * 60) return "bg-red-500"; // Last 5 minutes
    if (timeRemaining <= 10 * 60) return "bg-amber-500"; // 5-10 minutes remaining
    return "bg-accent"; // More than 10 minutes
  };

  return (
    <div className="text-center flex flex-col items-center">
      <div 
        className={`text-3xl font-bold mb-1 transition-colors ${
          timeRemaining <= 5 * 60 
            ? "text-red-600" 
            : timeRemaining <= 10 * 60 
            ? "text-amber-600" 
            : "text-primary"
        }`}
        data-testid="timer-display"
      >
        {formatTime(timeRemaining)}
      </div>
      <div className="text-sm text-gray-500 mb-2">tiempo restante</div>
      <div className="w-48 bg-gray-200 rounded-full h-2.5">
        <div 
          className={`h-2.5 rounded-full transition-all ${getProgressColor()}`}
          style={{ width: `${getProgressPercentage()}%` }}
        ></div>
      </div>
      
      {showWarning && (
        <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-left">
          <div className="flex items-center">
            <i className="fas fa-exclamation-triangle text-yellow-600 mr-3"></i>
            <div>
              <div className="font-medium text-yellow-800">¡Atención!</div>
              <div className="text-yellow-700">{warningMessage}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
