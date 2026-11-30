import type {
  AuditResult,
  CareerNoteEntry,
  DriveFile,
  ExportedDocsResult,
  GeminiModelOption,
  JobCompatibility,
  JobInput,
  SpellingLocale,
  TailoredOutput,
  WorkspaceFolders,
} from '../types';
import { normalizeJobCompatibility } from '../utils/compatibilityScore';

export const SANDBOX_GEMINI_MODELS: GeminiModelOption[] = [
  { id: 'gemini-3.5-flash-lite', displayName: 'Gemini 3.5 Flash Lite (Free Tier Default)' },
  { id: 'gemini-3.1-flash-lite', displayName: 'Gemini 3.1 Flash Lite (Free Tier)' },
  { id: 'gemini-3.6-flash', displayName: 'Gemini 3.6 Flash' },
  { id: 'gemini-3.8-flash', displayName: 'Gemini 3.8 Flash' },
  { id: 'gemini-4-hydrogen', displayName: 'Gemini 4 Hydrogen' },
  { id: 'gemini-4-neon', displayName: 'Gemini 4 Neon' },
  { id: 'gemini-3.1-pro-preview', displayName: 'Gemini 3.1 Pro Preview' },
];

export const SANDBOX_USER = {
  emailAddress: 'preview.candidate@example.co.uk',
  displayName: 'Alex Mercer (Local Preview)',
};

export const SANDBOX_FOLDERS: WorkspaceFolders = {
  rootFolderId: 'sandbox-root',
  rootFolderName: 'FUBAR-Jobs',
  rootFolderLink: 'https://drive.google.com/drive/my-drive',
  cvFolderId: 'sandbox-cv',
  cvFolderName: 'Current CV',
  writingFolderId: 'sandbox-writing',
  writingFolderName: 'Writing Examples',
  notesFolderId: 'sandbox-notes',
  notesFolderName: 'Career Notes',
  careerNotesDocId: 'sandbox-career-notes-doc',
  careerNotesDocName: 'Verified Career Notes',
  careerNotesDocLink: 'https://docs.google.com',
};

export const SANDBOX_CV_FILES: DriveFile[] = [
  {
    id: 'sandbox-cv-1',
    name: 'Alex_Mercer_Master_CV_2026.pdf',
    mimeType: 'application/pdf',
    size: '214800',
    modifiedTime: '2026-10-12T09:15:00.000Z',
    webViewLink: 'https://drive.google.com',
    localContent: `Alex Mercer
Leeds, West Yorkshire · alex.mercer@example.co.uk · 07700 900123

IT Operations & Infrastructure Manager with 9 years' experience running Microsoft 365, Azure hybrid infrastructure, Cyber Essentials Plus, and service desks across multi-site UK organisations.

Experience:
IT Operations Manager — Northgate Logistics Ltd, Leeds (Oct 2024 – Present)
- Manage infrastructure, Microsoft 365, Intune, and service desk support for 420 staff across 6 UK depots.
- Reduced P1 incident mean time to resolution by 38% after introducing structured ITIL incident triage.
- Delivered Cyber Essentials Plus accreditation in March 2025 with zero critical findings.

Senior Systems Administrator — Calder Valley Manufacturing, Huddersfield (Mar 2020 – Jun 2024)
- Administered VMware, Hyper-V, Azure AD (Entra ID), and site-to-site VPNs across 3 plants.
- Led Windows 11 and Microsoft 365 migration for 260 users on schedule and 11% under budget.

Education:
BSc (Hons) Computer Networks — University of Leeds (2013 – 2016)
Certifications: ITIL 4 Foundation, Microsoft Certified: Azure Administrator Associate (AZ-104).`,
  },
];

export const SANDBOX_WRITING_FILES: DriveFile[] = [
  {
    id: 'sandbox-writing-1',
    name: 'Previous_Cover_Letter_Northgate.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size: '42100',
    modifiedTime: '2026-09-20T14:30:00.000Z',
    webViewLink: 'https://drive.google.com',
    localContent: `Dear Sarah,
I am writing to apply for the IT Operations Manager role at Northgate Logistics. Over the past four years at Calder Valley Manufacturing I have run day-to-day infrastructure, security patching, and user migrations across three busy industrial sites, so I know how costly even an hour of warehouse downtime can be.
I prefer plain-spoken reporting and practical fixes over unnecessary jargon. Happy to talk through any part of my background at your convenience.
Kind regards,
Alex Mercer`,
  },
  {
    id: 'sandbox-writing-2',
    name: 'Board_Update_Email_Sample.txt',
    mimeType: 'text/plain',
    size: '3820',
    modifiedTime: '2026-08-04T11:05:00.000Z',
    webViewLink: 'https://drive.google.com',
    localContent: `Hi all, quick update on the Q3 patching programme. All six depots are now compliant on Intune, and ticket backlog dropped from 47 to 14 this week. Main risk remaining is legacy print server replacement in Bradford — I will bring two costed options to Thursday's meeting. Best, Alex`,
  },
];

export const SANDBOX_NOTES_FILES: DriveFile[] = [
  {
    id: 'sandbox-career-notes-doc',
    name: 'Verified Career Notes',
    mimeType: 'application/vnd.google-apps.document',
    modifiedTime: '2026-11-28T10:15:00.000Z',
    webViewLink: 'https://docs.google.com',
  },
];

export const SANDBOX_INITIAL_CAREER_NOTES = `Verified Career Notes
Confirmed facts, timeline explanations, and clarifications verified by the candidate.

--- Baseline Verified Notes ---
Annual IT operational budget managed at Northgate Logistics: £380,000 including Microsoft licensing and telecoms.
Direct line management: Currently line-manage 4 service desk and infrastructure engineers.`;

export const SANDBOX_SAMPLE_JOB: JobInput = {
  jobTitle: 'IT Manager',
  date: 'November 2026',
  jobSource: 'Indeed',
  jobUrl: 'https://www.indeed.co.uk/viewjob?jk=7f9a2b4c8d1e3f5a',
  jobDescription: `We are seeking an experienced IT Manager to lead our UK infrastructure, service delivery, and cyber resilience function across 5 regional offices (circa 450 users).

Key Responsibilities:
- Own day-to-day IT operations, Microsoft 365, Intune endpoint management, and Azure hybrid infrastructure.
- Lead and mentor a small internal IT team while managing third-party telecoms and hardware suppliers within an annual budget.
- Maintain Cyber Essentials Plus and support our upcoming ISO 27001 readiness programme.
- Drive ITIL-aligned incident, problem, and change management to reduce downtime.

Essential Requirements:
- Proven experience managing multi-site UK IT operations and Microsoft 365 / Azure estates.
- Hands-on experience achieving or maintaining Cyber Essentials Plus.
- Experience managing IT budgets and third-party vendors.

Desirable Requirements:
- ITIL 4 Managing Professional certification.
- Direct experience leading an ISO 27001 Stage 2 audit.
- Experience supporting SAP ERP environments.`,
};

export function runSandboxAudit(
  jobInput: JobInput,
  careerNotesText: string,
  modelUsed = 'gemini-3.5-flash-lite'
): AuditResult {
  const notesLower = careerNotesText.toLowerCase();
  const questions: AuditResult['questions'] = [];

  if (!notesLower.includes('june 2024') && !notesLower.includes('october 2024')) {
    questions.push({
      id: 'sb-gap-1',
      category: 'timeline_gap',
      severity: 'clarification',
      title: 'Employment gap: June 2024 – October 2024',
      question:
        'Your CV shows you left Calder Valley Manufacturing in June 2024 and started at Northgate Logistics Ltd in October 2024. Is this accurate, or is there an interim role, project, or reason you would like noted? Automated CV screeners often flag unexplained gaps.',
      contextFromSource: 'Calder Valley Manufacturing (ended Jun 2024) -> Northgate Logistics (started Oct 2024)',
    });
  }

  if (!notesLower.includes('iso 27001')) {
    questions.push({
      id: 'sb-req-1',
      category: 'missing_requirement',
      severity: 'desirable',
      title: 'ISO 27001 audit or readiness experience',
      question:
        'The job description mentions supporting an ISO 27001 readiness programme and lists ISO 27001 Stage 2 audits as desirable. Your CV evidences Cyber Essentials Plus, not ISO 27001. Do you have any verified ISO 27001 exposure, or should we leave it off?',
      contextFromSource: 'Job Description: "support our upcoming ISO 27001 readiness programme"',
    });
  }

  if (!notesLower.includes('sap')) {
    questions.push({
      id: 'sb-req-2',
      category: 'missing_requirement',
      severity: 'desirable',
      title: 'SAP ERP environment support',
      question:
        'The listing includes SAP ERP support as a desirable skill. Have you supported SAP in a previous role, or should we honestly omit it?',
      contextFromSource: 'Job Description: "Experience supporting SAP ERP environments"',
    });
  }

  if (!notesLower.includes('calder valley team')) {
    questions.push({
      id: 'sb-scope-1',
      category: 'ambiguous_scope',
      severity: 'clarification',
      title: 'Team size & reporting line at Calder Valley Manufacturing',
      question:
        'Your CV notes you led the Windows 11 and Microsoft 365 migration for 260 users at Calder Valley Manufacturing. Did you manage any junior staff or external contractors on that project, or was it an individual technical lead role?',
      contextFromSource: 'CV: "Led Windows 11 and Microsoft 365 migration for 260 users"',
    });
  }

  const hasIsoVerified = notesLower.includes('iso 27001');
  const hasSapVerified = notesLower.includes('sap');
  const hasTeamVerified = notesLower.includes('calder valley team');

  const coreSkillsAndTech = 84 + (hasIsoVerified ? 5 : 0) + (hasSapVerified ? 4 : 0);
  const experienceAndSeniority = 82 + (hasTeamVerified ? 4 : 0);
  const qualificationsAndCerts = 68 + (hasIsoVerified ? 6 : 0);
  const baselineScore = Math.round(
    coreSkillsAndTech * 0.45 + experienceAndSeniority * 0.35 + qualificationsAndCerts * 0.2
  );

  const missingOrWeakAreas: string[] = [
    'ITIL 4 Managing Professional (holds ITIL 4 Foundation only)',
  ];
  if (!hasIsoVerified) {
    missingOrWeakAreas.push('ISO 27001 Stage 2 audit leadership not evidenced on CV');
  }
  if (!hasSapVerified) {
    missingOrWeakAreas.push('SAP ERP environment support not evidenced on CV');
  }
  if (!notesLower.includes('june 2024') && !notesLower.includes('october 2024')) {
    missingOrWeakAreas.push('Unexplained 4-month gap (Jun 2024 – Oct 2024) pending clarification');
  }

  const compatibility = normalizeJobCompatibility({
    score: baselineScore,
    breakdown: {
      coreSkillsAndTech,
      experienceAndSeniority,
      qualificationsAndCerts,
    },
    summary:
      'Strong verified alignment on multi-site UK IT operations, Microsoft 365/Intune, hybrid Azure, £380k budget ownership, and Cyber Essentials Plus; held back by unverified ISO 27001 Stage 2, SAP ERP, and ITIL 4 Managing Professional criteria.',
    topStrengths: [
      'Multi-site UK IT operations (420 users across 6 depots)',
      'Microsoft 365, Intune & hybrid Azure (AZ-104 certified)',
      'Cyber Essentials Plus delivered with zero critical findings',
      'Verified £380k operational budget & 4-engineer line management',
      'ITIL 4 incident triage cutting P1 MTTR by 38%',
    ],
    missingOrWeakAreas,
  });

  return {
    candidateName: 'Alex Mercer',
    verifiedSummary:
      'UK-based IT Operations Manager with 9 years of verified multi-site infrastructure, Microsoft 365, Azure, Intune, ITIL 4 Foundation, and Cyber Essentials Plus delivery across 260–420 users, plus verified £380k budget and 4-person team management.',
    detectedGapsCount: questions.filter((q) => q.category === 'timeline_gap').length,
    missingRequirementsCount: questions.filter((q) => q.category === 'missing_requirement').length,
    ambiguousItemsCount: questions.filter((q) => q.category === 'ambiguous_scope').length,
    questions,
    readyWithoutQuestions: questions.length === 0,
    compatibility,
    completedByModel: modelUsed,
  };
}

export function generateSandboxTailoredOutput(params: {
  jobInput: JobInput;
  confirmedAnswers: CareerNoteEntry[];
  skippedQuestions: Array<{ title: string; question: string }>;
  initialCompatibility?: JobCompatibility;
  spellingLocale: SpellingLocale;
  modelUsed?: string;
}): TailoredOutput {
  const isUS = params.spellingLocale === 'en-US';
  const orgWord = isUS ? 'organizations' : 'organisations';
  const progWord = isUS ? 'program' : 'programme';

  const confirmedSummaryAdditions = params.confirmedAnswers
    .filter((a) => a.category !== 'timeline_gap')
    .map((a) => `${a.questionTitle}: ${a.answer}`);

  const gapNote = params.confirmedAnswers.find((a) => a.category === 'timeline_gap');

  const experienceList = [
    {
      role: 'IT Operations Manager',
      organisation: 'Northgate Logistics Ltd',
      location: 'Leeds, UK',
      dates: 'Oct 2024 – Present',
      summary: `Manage multi-site IT operations, Microsoft 365, Intune endpoint security, and hybrid Azure infrastructure for 420 staff across 6 UK depots, overseeing a 4-person internal IT team and £380,000 operational budget.`,
      achievements: [
        'Reduced P1 incident mean time to resolution by 38% after introducing structured ITIL-aligned incident triage and escalation workflows.',
        'Delivered Cyber Essentials Plus accreditation in March 2025 with zero critical findings.',
        'Managed third-party telecoms, licensing, and hardware suppliers within the £380,000 annual IT budget.',
        ...confirmedSummaryAdditions.slice(0, 1),
      ],
    },
    ...(gapNote
      ? [
          {
            role: 'Career Break / Interim Note',
            organisation: 'Verified Transition Period',
            location: 'UK',
            dates: 'Jun 2024 – Oct 2024',
            summary: gapNote.answer,
            achievements: [],
          },
        ]
      : []),
    {
      role: 'Senior Systems Administrator',
      organisation: 'Calder Valley Manufacturing',
      location: 'Huddersfield, UK',
      dates: 'Mar 2020 – Jun 2024',
      summary: `Administered VMware, Hyper-V, Entra ID (Azure AD), and site-to-site VPN connectivity across 3 industrial sites supporting 260 users.`,
      achievements: [
        'Led full Windows 11 and Microsoft 365 migration for 260 users on schedule and 11% under budget.',
        'Standardised security patching and endpoint compliance across plant and office workstations to minimise unplanned downtime.',
      ],
    },
  ];

  const honestOmissions: TailoredOutput['report']['honestOmissions'] = [
    {
      requirement: 'ITIL 4 Managing Professional certification',
      importance: 'desirable',
      reasonOmitted:
        'Candidate holds ITIL 4 Foundation rather than Managing Professional; stated accurately as ITIL 4 Foundation only.',
    },
    ...params.skippedQuestions.map((sq) => ({
      requirement: sq.title,
      importance: 'desirable' as const,
      reasonOmitted:
        'Skipped during the pre-generation honesty gate; intentionally omitted from the CV to keep every claim strictly verifiable.',
    })),
  ];

  return {
    cv: {
      fullName: 'Alex Mercer',
      headline: `${params.jobInput.jobTitle} · Multi-Site Infrastructure, Microsoft 365 & Cyber Resilience`,
      contactLine: 'Leeds, West Yorkshire · alex.mercer@example.co.uk · 07700 900123',
      professionalSummary: `Hands-on IT Operations Manager with 9 years of experience running Microsoft 365, Intune, and hybrid Azure estates across multi-site UK ${orgWord}. Proven record managing a 4-person IT team, £380,000 operational budget, third-party suppliers, ITIL service delivery, and Cyber Essentials Plus compliance.`,
      coreCompetencies: [
        'Multi-Site IT Operations & Service Delivery',
        'Microsoft 365, Entra ID & Intune Endpoint Management',
        'Azure Hybrid Infrastructure & Networking',
        'Cyber Essentials Plus & Security Patching',
        'ITIL 4 Incident & Change Governance',
        'IT Budget (£380k) & Vendor Management',
        'Team Leadership & Mentoring (4 Engineers)',
      ],
      experience: experienceList,
      education: [
        {
          qualification: 'BSc (Hons) Computer Networks',
          institution: 'University of Leeds',
          dates: '2013 – 2016',
        },
      ],
      certifications: [
        'ITIL 4 Foundation',
        'Microsoft Certified: Azure Administrator Associate (AZ-104)',
      ],
    },
    coverLetter: {
      senderLine: 'Alex Mercer · Leeds, West Yorkshire · alex.mercer@example.co.uk',
      dateLine: params.jobInput.date,
      recipientLine: `Hiring Manager — ${params.jobInput.jobTitle} (${params.jobInput.jobSource})`,
      subjectLine: `Application for ${params.jobInput.jobTitle}`,
      salutation: 'Dear Hiring Manager,',
      paragraphs: [
        `I am writing to apply for the ${params.jobInput.jobTitle} position advertised via ${params.jobInput.jobSource}. Over the last nine years I have managed day-to-day infrastructure, endpoint compliance, and service delivery across multi-site UK ${orgWord}, most recently leading a four-person IT team supporting 420 staff across six depots at Northgate Logistics.`,
        `Your focus on Microsoft 365, Intune, hybrid Azure, and practical uptime aligns closely with my current remit. In the past eighteen months I introduced structured ITIL incident triage that cut P1 resolution times by 38%, achieved Cyber Essentials Plus with zero critical findings, and kept our £380,000 operational and supplier budget on track without sacrificing responsiveness for site teams.`,
        `Previously at Calder Valley Manufacturing, I delivered a Windows 11 and Microsoft 365 migration for 260 users on time and 11% under budget. I prefer plain-spoken reporting and steady operational improvements over unnecessary jargon, and I would welcome the chance to support your upcoming security and compliance ${progWord}.`,
        `Thank you for considering my application. I would be glad to discuss how my background fits your regional IT plans at your convenience.`,
      ],
      signOff: 'Kind regards,',
      signatureName: 'Alex Mercer',
    },
    report: {
      matchedKeywords: [
        {
          keyword: 'Microsoft 365 & Intune',
          evidenceInCv: 'Managed M365 and Intune compliance for 420 staff across 6 UK depots.',
        },
        {
          keyword: 'Azure Hybrid Infrastructure',
          evidenceInCv: 'AZ-104 certified; operated Entra ID and hybrid Azure across Northgate & Calder Valley.',
        },
        {
          keyword: 'Cyber Essentials Plus',
          evidenceInCv: 'Delivered Cyber Essentials Plus accreditation in March 2025 with zero critical findings.',
        },
        {
          keyword: 'ITIL Incident Management',
          evidenceInCv: 'ITIL 4 Foundation; cut P1 mean time to resolution by 38%.',
        },
        {
          keyword: 'Budget & Supplier Management',
          evidenceInCv: 'Verified £380,000 annual IT operational budget and telecoms/hardware vendors.',
        },
      ],
      honestOmissions,
      interviewTalkingPoints: [
        'Walk through how you structured P1 incident triage to achieve the 38% reduction in resolution time across 6 sites.',
        'Explain how your Cyber Essentials Plus controls establish practical groundwork for an ISO 27001 readiness programme without overstating prior Stage 2 audit leadership.',
        'Highlight your experience balancing hands-on technical troubleshooting with mentoring 4 engineers and managing £380k in supplier spend.',
      ],
      voiceObservations: [
        'Matched your direct, plain-spoken tone from Previous_Cover_Letter_Northgate.docx and Board_Update_Email_Sample.txt.',
        `Applied ${isUS ? 'US' : 'UK'} English spelling conventions and used your standard "Kind regards," sign-off.`,
        'Zero generic AI clichés detected.',
      ],
      honestyStatement:
        'Every role, date, metric, certification, and technical skill in this CV is strictly traceable to Alex_Mercer_Master_CV_2026.pdf and Verified Career Notes. Unverified desirable items were honestly omitted.',
    },
    compatibility: (() => {
      const base = params.initialCompatibility;
      const baseCore = base?.breakdown.coreSkillsAndTech ?? 84;
      const baseExp = base?.breakdown.experienceAndSeniority ?? 82;
      const baseQual = base?.breakdown.qualificationsAndCerts ?? 68;

      const confirmedReqCount = params.confirmedAnswers.filter(
        (a) => a.category === 'missing_requirement'
      ).length;
      const confirmedScopeCount = params.confirmedAnswers.filter(
        (a) => a.category === 'ambiguous_scope'
      ).length;
      const confirmedGapCount = params.confirmedAnswers.filter(
        (a) => a.category === 'timeline_gap'
      ).length;

      const nextCore = Math.min(96, baseCore + confirmedReqCount * 4);
      const nextExp = Math.min(
        96,
        baseExp + confirmedScopeCount * 4 + confirmedGapCount * 3
      );
      const nextQual = Math.min(92, baseQual + confirmedReqCount * 5);
      const recalculatedScore =
        params.confirmedAnswers.length === 0
          ? base?.score ?? 80
          : Math.min(
              95,
              Math.round(nextCore * 0.45 + nextExp * 0.35 + nextQual * 0.2) +
                (confirmedReqCount > 0 ? 1 : 0)
            );

      const remainingWeakAreas: string[] = [
        'ITIL 4 Managing Professional (holds ITIL 4 Foundation only)',
        ...params.skippedQuestions.map((sq) => `${sq.title} (intentionally omitted)`),
      ];

      const strengths = [
        'Multi-site UK IT operations (420 users across 6 depots)',
        'Microsoft 365, Intune & hybrid Azure (AZ-104 certified)',
        'Cyber Essentials Plus delivered with zero critical findings',
        'Verified £380k operational budget & 4-engineer line management',
        ...(params.confirmedAnswers.length > 0
          ? [`Verified ${params.confirmedAnswers.length} additional clarification(s) in Career Notes`]
          : ['ITIL 4 incident triage cutting P1 MTTR by 38%']),
      ];

      return normalizeJobCompatibility({
        score: recalculatedScore,
        breakdown: {
          coreSkillsAndTech: nextCore,
          experienceAndSeniority: nextExp,
          qualificationsAndCerts: nextQual,
        },
        summary:
          params.confirmedAnswers.length > 0
            ? `Verified match updated after incorporating ${params.confirmedAnswers.length} confirmed clarification(s) alongside your multi-site IT operations, M365/Azure, £380k budget, and Cyber Essentials Plus track record. Skipped items remain honestly omitted.`
            : 'Strong verified alignment on multi-site UK IT operations, Microsoft 365/Intune, hybrid Azure, £380k budget, and Cyber Essentials Plus; desirable gaps remain honestly omitted so no claim is inflated.',
        topStrengths: strengths,
        missingOrWeakAreas: remainingWeakAreas,
      });
    })(),
    completedByModel: params.modelUsed || 'gemini-3.5-flash-lite',
  };
}

export function createSandboxExportResult(
  folderName: string,
  jobTitle: string,
  jobUrl?: string
): ExportedDocsResult {
  const cleanUrl = jobUrl && /^https?:\/\//i.test(jobUrl.trim()) ? jobUrl.trim() : undefined;
  return {
    folderId: `sandbox-app-${Date.now()}`,
    folderName,
    folderLink: 'https://drive.google.com/drive/my-drive',
    cvDocId: `sandbox-cv-doc-${Date.now()}`,
    cvDocName: `${jobTitle.trim()} - CV`,
    cvDocLink: 'https://docs.google.com/document/u/0/',
    coverLetterDocId: `sandbox-cl-doc-${Date.now()}`,
    coverLetterDocName: `${jobTitle.trim()} - Cover Letter`,
    coverLetterDocLink: 'https://docs.google.com/document/u/0/',
    detailsDocId: `sandbox-details-doc-${Date.now()}`,
    detailsDocName: 'Application Details',
    detailsDocLink: 'https://docs.google.com/document/u/0/',
    jobUrl: cleanUrl,
    isSandbox: true,
  };
}
