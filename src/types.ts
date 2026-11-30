export type SpellingLocale = 'en-GB' | 'en-US' | 'en-AU' | 'en-CA';

export type CheckState = 'checking' | 'passed' | 'action_required' | 'error';

export type MainView = 'studio' | 'vault' | 'notes';

export type WorkflowStep = 'job_details' | 'audit_gate' | 'generated_output';

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  parents?: string[];
  appProperties?: Record<string, string>;
  /** Used in Local Preview mode to hold deterministic content */
  localContent?: string;
}

export interface WorkspaceFolders {
  rootFolderId: string;
  rootFolderName: string;
  rootFolderLink?: string;
  cvFolderId: string;
  cvFolderName: string;
  writingFolderId: string;
  writingFolderName: string;
  notesFolderId: string;
  notesFolderName: string;
  careerNotesDocId: string;
  careerNotesDocName?: string;
  careerNotesDocLink?: string;
}

export interface GoogleUserInfo {
  emailAddress: string;
  displayName?: string;
  photoLink?: string;
}

export interface GeminiModelOption {
  id: string;
  displayName: string;
  description?: string;
}

export interface ConnectionStatus {
  oauthClientIdState: CheckState;
  oauthClientIdDetail: string;
  driveAuthState: CheckState;
  driveAuthDetail: string;
  driveUser: GoogleUserInfo | null;
  grantedScopes: string[];
  hasRequiredScopes: boolean;
  geminiState: CheckState;
  geminiDetail: string;
  activeGeminiModel: string;
  availableGeminiModels: GeminiModelOption[];
  foldersState: CheckState;
  foldersDetail: string;
}

export interface AppSettings {
  googleClientId: string;
  geminiApiKey: string;
  geminiModel: string;
  rootFolderName: string;
  spellingLocale: SpellingLocale;
  includeBritishBanter: boolean;
  folders: WorkspaceFolders | null;
  activeCvFileIds: string[];
  activeWritingFileIds: string[];
  activeNotesFileIds: string[];
}

export interface JobInput {
  jobTitle: string;
  date: string;
  jobSource: string;
  jobUrl?: string;
  jobDescription: string;
}

export type AuditQuestionCategory =
  | 'timeline_gap'
  | 'missing_requirement'
  | 'ambiguous_scope';

export type AuditSeverity = 'essential' | 'desirable' | 'clarification';

export interface AuditQuestion {
  id: string;
  category: AuditQuestionCategory;
  severity: AuditSeverity;
  title: string;
  question: string;
  contextFromSource: string;
}

export type CompatibilityTier = 'strong' | 'good' | 'partial' | 'low';

export interface CompatibilityBreakdown {
  coreSkillsAndTech: number;
  experienceAndSeniority: number;
  qualificationsAndCerts: number;
}

export interface JobCompatibility {
  score: number;
  verdictLabel: string;
  breakdown: CompatibilityBreakdown;
  summary: string;
  topStrengths: string[];
  missingOrWeakAreas: string[];
}

export interface AuditResult {
  candidateName: string;
  verifiedSummary: string;
  detectedGapsCount: number;
  missingRequirementsCount: number;
  ambiguousItemsCount: number;
  questions: AuditQuestion[];
  readyWithoutQuestions: boolean;
  compatibility: JobCompatibility;
  completedByModel?: string;
  fallbackFromModel?: string;
}

export interface QuestionResponse {
  questionId: string;
  answer: string;
  skipped: boolean;
}

export interface CareerNoteEntry {
  questionTitle: string;
  question: string;
  answer: string;
  category: AuditQuestionCategory;
  recordedAt: string;
  jobContext: string;
}

export interface CVExperienceEntry {
  role: string;
  organisation: string;
  location: string;
  dates: string;
  summary: string;
  achievements: string[];
}

export interface CVEducationEntry {
  qualification: string;
  institution: string;
  dates: string;
  details?: string;
}

export interface TailoredCV {
  fullName: string;
  headline: string;
  contactLine: string;
  professionalSummary: string;
  coreCompetencies: string[];
  experience: CVExperienceEntry[];
  education: CVEducationEntry[];
  certifications: string[];
}

export interface TailoredCoverLetter {
  senderLine: string;
  dateLine: string;
  recipientLine: string;
  subjectLine: string;
  salutation: string;
  paragraphs: string[];
  signOff: string;
  signatureName: string;
}

export interface KeywordMatch {
  keyword: string;
  evidenceInCv: string;
}

export interface HonestOmission {
  requirement: string;
  importance: 'essential' | 'desirable';
  reasonOmitted: string;
}

export interface HonestyReport {
  matchedKeywords: KeywordMatch[];
  honestOmissions: HonestOmission[];
  interviewTalkingPoints: string[];
  voiceObservations: string[];
  honestyStatement: string;
}

export interface TailoredOutput {
  cv: TailoredCV;
  coverLetter: TailoredCoverLetter;
  report: HonestyReport;
  compatibility: JobCompatibility;
  completedByModel?: string;
  fallbackFromModel?: string;
}

export interface ExportedDocsResult {
  folderId: string;
  folderName: string;
  folderLink?: string;
  cvDocId: string;
  cvDocName: string;
  cvDocLink: string;
  coverLetterDocId: string;
  coverLetterDocName: string;
  coverLetterDocLink: string;
  detailsDocId?: string;
  detailsDocName?: string;
  detailsDocLink?: string;
  jobUrl?: string;
  isSandbox?: boolean;
}

export interface ApplicationRecord {
  id: string;
  folderName: string;
  jobTitle: string;
  date: string;
  jobSource: string;
  jobUrl?: string;
  createdAt: string;
  cvDocLink?: string;
  coverLetterDocLink?: string;
  detailsDocLink?: string;
  folderLink?: string;
}

export interface ParsedSourceDocument {
  id: string;
  name: string;
  mimeType: string;
  kind: 'text' | 'pdf_base64';
  text?: string;
  base64Data?: string;
}
