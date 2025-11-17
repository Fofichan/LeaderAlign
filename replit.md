# LeaderAlign - Actividad de Magister

## Overview

LeaderAlign is an interactive web-based application designed for academic research, evaluating self-leadership traits and user story quality. It guides participants through registration, informed consent, a self-leadership questionnaire (RSLQ), and a hands-on activity where they create user stories for a fictional case study. The application provides AI-powered feedback on user story quality, focusing on ethical data collection and real-time improvement suggestions. Its primary purpose is to collect traceable data for research while offering immediate, actionable feedback to participants.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React with TypeScript (Vite)
- **UI/Styling**: Radix UI components with shadcn/ui and Tailwind CSS
- **State Management**: TanStack React Query
- **Routing**: Wouter
- **Forms**: React Hook Form with Zod validation

### Backend
- **Runtime**: Node.js with Express.js (TypeScript, ES modules)
- **API**: RESTful endpoints (`/api/*`)
- **Session Management**: UUID-based sessions
- **Middleware**: Custom logging and error handling

### Data Storage
- **Database**: PostgreSQL (Neon serverless)
- **ORM**: Drizzle ORM
- **Migrations**: Drizzle Kit
- **Schema**: Normalized tables for sessions, RSLQ, user stories, and audit events

### Authentication and Authorization
- **Approach**: Session-based, temporary sessions per participant (no traditional user accounts)
- **Consent**: Explicit, versioned consent tracking
- **Data Protection**: Configurable retention and anonymization

### AI Integration
- **Provider**: OpenAI GPT-4o for user story analysis and feedback
- **Feedback**: Real-time quality assessment based on INVEST criteria and USQM/USQI models

### Research Data
- **Collection**: Comprehensive event logging and version tracking
- **Export**: CSV and JSON export for researchers
- **Anonymization**: Built-in data anonymization
- **Admin**: Console for session monitoring and data export

### Application Flow
A linear 5-step process: Welcome (registration), Consent, RSLQ, Activity (timed user story creation with AI feedback), and Statistics (performance summary).

### Key Features & Design Decisions
- **User Story Quality (USQI) System**: Implements USQI v1.1 using DEQM and CFQM metrics (CMQM=0 by design) with a simplified scoring formula (0.5*DEQM + 0.5*CFQM).
- **BDD Format**: Structured input for acceptance criteria (Given/When/Then fields) with dynamic management and robust sanitization to prevent prefix duplication.
- **Early Activity Completion**: Allows participants to finish the user story activity early (after 20 minutes, when ≤10 minutes remain) while providing the option to continue.
- **Duplicate Detection**: Comprehensive backend duplicate checking across all story versions to ensure data integrity.
- **Email Field**: Integrated email field into registration for participant identification and contact.
- **Development Tools**: 
  - Password-protected (udp2025!) developer menus for rapid testing
  - Database clearing functionality
  - Direct navigation shortcuts
  - **Activity Timer Fast-Forward**: DEV menu option to advance timer to 1 minute remaining (29 minutes elapsed) to test timer expiration and verify the fix for duplicate API calls
  - **Enhanced Security**: 
    - Password required to open DEV menu (Settings icon in activity page)
    - Password required again for each DEV action (fast-forward timer)
    - Menu cannot be accessed without valid password authentication
    - All actions require fresh password validation
    - Server-side protection: Fast-forward only available when NODE_ENV !== 'production'

## External Dependencies

### Core
- **Neon Database**: Serverless PostgreSQL hosting
- **drizzle-orm**: Type-safe ORM
- **express**: Node.js web framework
- **openai**: OpenAI API client

### Frontend
- **@tanstack/react-query**: Server state management
- **@radix-ui/***: UI component library
- **react-hook-form**: Form management
- **zod**: Schema validation
- **wouter**: Lightweight router
- **tailwindcss**: CSS framework

### Development
- **vite**: Build tool
- **typescript**: Static type checking

### Third-party Services
- **Neon Database**: Cloud PostgreSQL
- **OpenAI API**: Large language model service
- **Replit Infrastructure**: Development and deployment platform