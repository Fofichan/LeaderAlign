# Evaluación de Auto-liderazgo

## Overview

This is a research application designed to evaluate self-leadership traits and user story quality through an interactive web-based assessment. The application guides students through a complete research flow: participant registration, informed consent, RSLQ (Revised Self-Leadership Questionnaire) completion, and a hands-on activity creating user stories for a fictional case study called "Ecomóvil" with AI-powered feedback. The system is built to collect ethical, traceable data for academic research while providing immediate feedback to improve user story quality.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Framework**: Radix UI components with shadcn/ui styling system
- **Styling**: Tailwind CSS with custom CSS variables for theming
- **State Management**: TanStack React Query for server state management
- **Routing**: Wouter for client-side routing
- **Forms**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ES modules
- **API Design**: RESTful endpoints following `/api/*` pattern
- **Session Management**: UUID-based sessions with PostgreSQL storage
- **Middleware**: Custom logging and error handling middleware

### Data Storage Solutions
- **Database**: PostgreSQL with Neon serverless connection
- **ORM**: Drizzle ORM with type-safe schema definitions
- **Migrations**: Drizzle Kit for database schema management
- **Schema Design**: Normalized tables for sessions, RSLQ responses, user stories, story versions, and audit events

### Authentication and Authorization
- **Approach**: Session-based authentication without traditional user accounts
- **Session Flow**: Temporary sessions created per research participant
- **Consent Management**: Explicit consent tracking with versioning
- **Data Protection**: Configurable data retention and anonymization

### AI Integration Architecture
- **Provider**: OpenAI GPT-4o for user story analysis and feedback
- **Service Pattern**: Dedicated AI service layer with error handling
- **Feedback System**: Real-time quality assessment and improvement suggestions
- **Quality Metrics**: Multi-dimensional scoring based on INVEST criteria and USQM/USQI models

### Research Data Architecture
- **Data Collection**: Comprehensive event logging and version tracking
- **Export Capabilities**: CSV and JSON export functionality for research analysis
- **Anonymization**: Built-in data anonymization for ethical research compliance
- **Admin Console**: Dedicated interface for researchers to monitor sessions and export data

### Application Flow Design
The application implements a linear 5-step flow:
1. **Welcome**: Participant registration with demographic data
2. **Consent**: Informed consent with detailed research information
3. **RSLQ**: Self-leadership questionnaire with progress tracking
4. **Activity**: Timed user story creation with AI feedback (30 minutes)
5. **Statistics**: Performance summary and data export options

## Recent Updates (August 2025)

### USQI System Enhancements v1.1 (Completed)
- **Updated System Prompt**: Implemented new USQI v1.1 specifications using only DEQM and CFQM metrics, CMQM=0 by experimental design
- **Simplified Scoring**: Updated to USQI = 0.5*DEQM + 0.5*CFQM formula, removing CMQM weight completely
- **Enhanced Validation**: Stricter BDD format checking with new penalization rules and vagueness detection
- **Improved Coaching**: Updated coaching system to focus on intrinsic quality rather than external requirements linking
- **Formula Updates**: DEQM = 0.5*clarity + 0.25*low_complexity + 0.25*high_modularity, CFQM = 0.4*assured_contents + 0.3*testability + 0.3*verifiability
- **Bug Fixes**: Fixed Timer infinite loop, improved story selection feedback display, better error handling

### UI/UX Improvements (August 20, 2025)
- **DEV Testing Features**: Added development dropdown with 13 test user stories for rapid testing (to be removed before production)
- **BDD Format Enhancement**: Restructured acceptance criteria input from single textarea to separate Given/When/Then fields
- **Dynamic Criteria Management**: Implemented "Add Another Criteria" functionality allowing multiple BDD criteria per story
- **Improved Data Transformation**: Enhanced parsing between BDD structured format and legacy text format for backward compatibility
- **Enhanced User Experience**: Clearer field labels, better validation messages, and structured BDD guidance

### System Architecture Updates
- **OpenAI Integration**: Updated judge and coach prompts to align with USQI v1.1 methodology
- **Database Integration**: Enhanced version tracking and score persistence with proper USQI calculation
- **UI Improvements**: Better BDD criteria guidance, enhanced feedback display, clearer error messages
- **Form Architecture**: Migrated from single textarea to useFieldArray with structured BDD schema validation
- **Testing Framework**: Automated validation tests passing with updated scoring criteria

### Quality Assurance
- All validation tests updated and passing with v1.1 specifications
- Proper integration between rule-based scoring and LLM evaluation using new formulas
- Enhanced feedback system with focus on measurable improvements and coaching approach
- BDD form validation working correctly with type-safe schema definitions

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL serverless connection for Neon database
- **drizzle-orm**: Type-safe ORM for database operations
- **drizzle-kit**: Database schema migration and management
- **express**: Web application framework for Node.js
- **openai**: Official OpenAI API client for AI-powered feedback

### Frontend Dependencies
- **@tanstack/react-query**: Server state management and caching
- **@radix-ui/***: Comprehensive UI component library
- **react-hook-form**: Form state management and validation
- **@hookform/resolvers**: Validation resolvers for react-hook-form
- **zod**: TypeScript-first schema validation
- **wouter**: Lightweight React router
- **tailwindcss**: Utility-first CSS framework
- **class-variance-authority**: Utility for managing CSS class variants

### Development Dependencies
- **vite**: Modern build tool and development server
- **typescript**: Static type checking
- **tsx**: TypeScript execution for Node.js
- **esbuild**: Fast JavaScript bundler for production builds

### Third-party Services
- **Neon Database**: Serverless PostgreSQL hosting
- **OpenAI API**: Large language model for user story analysis
- **Replit Infrastructure**: Development and deployment platform with integrated tooling