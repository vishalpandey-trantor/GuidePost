import { Navigate, Route, Routes } from 'react-router-dom';
import { Shell } from '../components/Shell';
import {
  CommandPage,
  ConfigPage,
  CohortPage,
  InterventionsPage,
  LearnerPage,
  OnboardingPage,
  PlansPage,
  ReadinessPage,
  ReportsPage,
} from '../features/manager/pages';
import {
  AssessmentsPage,
  AssistantPage,
  CompetenciesPage,
  HomePage,
  JourneyPage,
  LibraryPage,
  PlanPage,
  ProfilePage,
  ProgressPage,
  ViewerPage,
} from '../features/employee/pages';
import { VoiceCallPage, VoiceStudioPage } from '../features/voice/VoicePages';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Navigate to="/manager" replace />} />
        <Route path="/manager" element={<CommandPage />} />
        <Route path="/manager/onboarding" element={<OnboardingPage />} />
        <Route path="/manager/plans" element={<PlansPage />} />
        <Route path="/manager/plans/:employeeId" element={<PlansPage />} />
        <Route path="/manager/cohort" element={<CohortPage />} />
        <Route path="/manager/learners" element={<LearnerPage />} />
        <Route path="/manager/learners/:employeeId" element={<LearnerPage />} />
        <Route path="/manager/interventions" element={<InterventionsPage />} />
        <Route path="/manager/reports" element={<ReportsPage />} />
        <Route path="/manager/readiness" element={<ReadinessPage />} />
        <Route path="/manager/readiness/:employeeId" element={<ReadinessPage />} />
        <Route path="/manager/configuration" element={<ConfigPage />} />
        <Route path="/employee" element={<Navigate to="/employee/home" replace />} />
        <Route path="/employee/home" element={<HomePage />} />
        <Route path="/employee/journey" element={<JourneyPage />} />
        <Route path="/employee/competencies" element={<CompetenciesPage />} />
        <Route path="/employee/plan" element={<PlanPage />} />
        <Route path="/employee/library" element={<LibraryPage />} />
        <Route path="/employee/library/:templateId" element={<ViewerPage />} />
        <Route path="/employee/assistant" element={<AssistantPage />} />
        <Route path="/employee/voice" element={<VoiceStudioPage />} />
        <Route path="/employee/voice/:agent" element={<VoiceCallPage />} />
        <Route path="/employee/assessments" element={<AssessmentsPage />} />
        <Route path="/employee/progress" element={<ProgressPage />} />
        <Route path="/employee/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/manager" replace />} />
      </Route>
    </Routes>
  );
}
