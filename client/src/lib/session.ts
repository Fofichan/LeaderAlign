import { apiRequest } from "./queryClient";

export interface SessionData {
  id: string;
  name: string;
  age: number;
  gender: string;
  consentAccepted: boolean;
  isActive: boolean;
  activityStartTime?: string;
  activityEndTime?: string;
  createdAt: string;
}

export class SessionManager {
  private static instance: SessionManager;
  private currentSession: SessionData | null = null;

  static getInstance(): SessionManager {
    if (!SessionManager.instance) {
      SessionManager.instance = new SessionManager();
    }
    return SessionManager.instance;
  }

  async createSession(data: { name: string; age: number; gender: string }): Promise<SessionData> {
    try {
      const response = await apiRequest("POST", "/api/sessions", data);
      const session = await response.json();
      this.currentSession = session;
      this.saveToStorage(session);
      return session;
    } catch (error) {
      console.error("Error creating session:", error);
      throw error;
    }
  }

  async getSession(sessionId: string): Promise<SessionData> {
    try {
      const response = await apiRequest("GET", `/api/sessions/${sessionId}`);
      const session = await response.json();
      this.currentSession = session;
      this.saveToStorage(session);
      return session;
    } catch (error) {
      console.error("Error fetching session:", error);
      throw error;
    }
  }

  async updateConsent(sessionId: string, version: string, accepted: boolean): Promise<SessionData> {
    try {
      const response = await apiRequest("PATCH", `/api/sessions/${sessionId}/consent`, {
        version,
        accepted,
      });
      const session = await response.json();
      this.currentSession = session;
      this.saveToStorage(session);
      return session;
    } catch (error) {
      console.error("Error updating consent:", error);
      throw error;
    }
  }

  async startActivity(sessionId: string): Promise<SessionData> {
    try {
      const response = await apiRequest("PATCH", `/api/sessions/${sessionId}/activity`, {
        action: "start",
      });
      const session = await response.json();
      this.currentSession = session;
      this.saveToStorage(session);
      return session;
    } catch (error) {
      console.error("Error starting activity:", error);
      throw error;
    }
  }

  async endActivity(sessionId: string): Promise<SessionData> {
    try {
      const response = await apiRequest("PATCH", `/api/sessions/${sessionId}/activity`, {
        action: "end",
      });
      const session = await response.json();
      this.currentSession = session;
      this.saveToStorage(session);
      return session;
    } catch (error) {
      console.error("Error ending activity:", error);
      throw error;
    }
  }

  async logEvent(sessionId: string, eventType: string, eventData?: any): Promise<void> {
    try {
      await apiRequest("POST", `/api/sessions/${sessionId}/events`, {
        eventType,
        eventData,
      });
    } catch (error) {
      console.error("Error logging event:", error);
      // Don't throw, as event logging should not block the main flow
    }
  }

  getCurrentSession(): SessionData | null {
    return this.currentSession;
  }

  loadFromStorage(sessionId?: string): SessionData | null {
    try {
      const stored = localStorage.getItem(`session_${sessionId || 'current'}`);
      if (stored) {
        const session = JSON.parse(stored);
        
        // Validate session structure
        if (this.isValidSessionData(session)) {
          this.currentSession = session;
          return session;
        } else {
          console.warn("Invalid session data structure in storage, clearing...");
          localStorage.removeItem(`session_${sessionId || 'current'}`);
          return null;
        }
      }
    } catch (error) {
      console.error("Error loading session from storage:", error);
      // Clear corrupted data
      try {
        localStorage.removeItem(`session_${sessionId || 'current'}`);
      } catch (cleanupError) {
        console.error("Error cleaning up corrupted session:", cleanupError);
      }
    }
    return null;
  }

  private isValidSessionData(data: any): data is SessionData {
    return (
      data &&
      typeof data === 'object' &&
      typeof data.id === 'string' &&
      typeof data.name === 'string' &&
      typeof data.age === 'number' &&
      typeof data.gender === 'string' &&
      typeof data.consentAccepted === 'boolean' &&
      typeof data.isActive === 'boolean' &&
      typeof data.createdAt === 'string'
    );
  }

  private saveToStorage(session: SessionData): void {
    try {
      localStorage.setItem(`session_${session.id}`, JSON.stringify(session));
      localStorage.setItem('session_current', JSON.stringify(session));
    } catch (error) {
      console.error("Error saving session to storage:", error);
    }
  }

  clearSession(): void {
    this.currentSession = null;
    try {
      localStorage.removeItem('session_current');
    } catch (error) {
      console.error("Error clearing session from storage:", error);
    }
  }

  isSessionActive(session: SessionData): boolean {
    return session.isActive && session.consentAccepted;
  }

  getSessionProgress(session: SessionData): "welcome" | "consent" | "rslq" | "activity" | "statistics" {
    if (!session.consentAccepted) return "consent";
    if (!session.activityStartTime) return "rslq";
    if (!session.activityEndTime) return "activity";
    return "statistics";
  }
}

export const sessionManager = SessionManager.getInstance();
