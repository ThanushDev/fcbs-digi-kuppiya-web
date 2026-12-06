import {
  Shield,
  Camera,
  UserCheck,
  Lock,
  Trash2,
  FileText,
  Mail,
  GraduationCap,
  Database,
  Cloud,
  AlertCircle,
  CheckCircle,
  XCircle,
  Eye,
  User,
  Settings,
  ChevronDown,
  ChevronUp
} from 'lucide-react'

// Single source of truth for the site's privacy content.
// Imported by both the account PrivacyPolicy page and the public /privacy page.
// Do not rewrite or shorten this text.
export const sections = [
  {
    id: 'collection',
    title: 'Information We Collect',
    icon: Database,
    description: 'We collect only the minimum data necessary to provide our academic services.',
    items: [
      { icon: Mail, label: 'Email Address', desc: 'Used for authentication, account recovery, and important notifications.' },
      { icon: GraduationCap, label: 'Academic Information', desc: 'Batch/Year, Specialization selection, and Course Grades/GPA entries.' },
      { icon: Camera, label: 'Face Verification Photo', desc: 'A single facial image captured during setup for identity verification.' },
      { icon: User, label: 'Profile Data', desc: 'Name and department (BMS/LCS) as provided during registration.' },
    ]
  },
  {
    id: 'face-verification',
    title: 'Face Verification \u2014 Purpose & Limitations',
    icon: UserCheck,
    isCritical: true,
    description: 'Your biometric facial image is handled with the highest level of protection.',
    criticalPoints: [
      {
        icon: CheckCircle,
        color: 'text-emerald-600 bg-emerald-50',
        title: 'Strictly for Identity Verification',
        desc: 'The face photo is used ONLY to confirm you are the legitimate account holder during login and sensitive actions (exam results access, profile changes). This prevents impersonation and unauthorized access.'
      },
      {
        icon: CheckCircle,
        color: 'text-emerald-600 bg-emerald-50',
        title: 'Anti-Impersonation Security',
        desc: 'Ensures that only you can access your academic records, GPA data, and personal dashboard.'
      },
      {
        icon: XCircle,
        color: 'text-red-600 bg-red-50',
        title: 'NOT Used for AI Training',
        desc: 'Your facial image is NEVER used to train, improve, or contribute to any third-party AI/ML models, facial recognition databases, or commercial profiling systems.'
      },
      {
        icon: XCircle,
        color: 'text-red-600 bg-red-50',
        title: 'NOT Used for Surveillance',
        desc: 'We do not monitor, track, or analyze your facial data beyond the single verification check at authentication.'
      },
      {
        icon: XCircle,
        color: 'text-red-600 bg-red-50',
        title: 'NOT Shared with Third Parties',
        desc: 'Your biometric data never leaves our secured Firebase infrastructure and is never sold, licensed, or shared.'
      }
    ]
  },
  {
    id: 'academic-purpose',
    title: 'Purpose of Academic Data Processing',
    icon: FileText,
    description: 'Your academic data serves only your educational journey.',
    items: [
      'Personal GPA/CGPA calculation across semesters.',
      'Specialization eligibility tracking (Year I\u2013II OGPA for specialization selection).',
      'Batch-level anonymized profiling for departmental analytics (no individual identification).',
      'Cloud synchronization so your grades persist across devices.',
      'Generating personalized semester breakdowns and progress reports.'
    ]
  },
  {
    id: 'no-sharing',
    title: 'No Third-Party Sharing or Sale',
    icon: Shield,
    isBinding: true,
    description: 'We make a binding commitment to your privacy.',
    commitments: [
      'We DO NOT sell your personal data to any third party.',
      'We DO NOT lease, rent, or trade your data.',
      'We DO NOT share your data with advertisers, data brokers, or commercial entities.',
      'We DO NOT use your data for targeted advertising.',
      'We DO NOT disclose your data to unauthorized persons or entities.',
      'Academic staff may only view aggregated, anonymized batch statistics \u2014 never individual records without consent.'
    ]
  },
  {
    id: 'security',
    title: 'Data Security & Cloud Storage',
    icon: Lock,
    description: 'Industry-standard protection powered by Google Firebase.',
    measures: [
      { icon: Cloud, title: 'Encrypted Cloud Storage', desc: 'All data (grades, photos, profiles) stored in Firebase Firestore and Firebase Storage with encryption at rest (AES-256) and in transit (TLS 1.2+).' },
      { icon: Settings, title: 'Access Controls', desc: 'Firestore Security Rules enforce that users can only read/write their own data. Admin access is role-gated and audited.' },
      { icon: Eye, title: 'Biometric Isolation', desc: 'Face verification photos stored in a dedicated Firebase Storage bucket with strict path-based access rules (user-scoped only).' },
      { icon: Database, title: 'Automatic Backups', desc: 'Firebase managed backups with point-in-time recovery for disaster resilience.' },
      { icon: AlertCircle, title: 'Incident Response', desc: 'We follow Firebase/Google Cloud security incident protocols. Affected users notified per PDPA requirements.' }
    ]
  },
  {
    id: 'user-rights',
    title: 'Your Rights & Complete Data Erasure',
    icon: Trash2,
    isCritical: true,
    description: 'Under Sri Lanka PDPA, you have full control over your data.',
    rights: [
      { icon: CheckCircle, color: 'text-emerald-600', title: 'Right to Access', desc: 'Request a copy of all data we hold about you at any time.' },
      { icon: CheckCircle, color: 'text-emerald-600', title: 'Right to Rectification', desc: 'Correct inaccurate or incomplete data via your profile settings.' },
      { icon: CheckCircle, color: 'text-emerald-600', title: 'Right to Data Portability', desc: 'Export your grades and profile data in machine-readable format.' },
      { icon: CheckCircle, color: 'text-emerald-600', title: 'Right to Restrict Processing', desc: 'Limit how we process your data where applicable.' },
      {
        icon: Trash2,
        color: 'text-red-600',
        title: 'Right to Erasure (Complete Deletion)',
        desc: 'Deleting your account triggers IMMEDIATE and PERMANENT removal of: (1) Face verification photo from Firebase Storage, (2) All GPA/grade records from Firestore, (3) Profile document from Firestore, (4) Firebase Auth account. Zero data is retained \u2014 no archives, no backups of your personal records, no soft-deletes. This action is irreversible.'
      },
      { icon: CheckCircle, color: 'text-emerald-600', title: 'Right to Withdraw Consent', desc: 'Withdraw consent for optional processing (e.g., analytics) without affecting core service.' }
    ]
  },
  {
    id: 'compliance',
    title: 'Sri Lanka PDPA Compliance Statement',
    icon: FileText,
    isBinding: true,
    description: 'Official acknowledgment of legal adherence.',
    compliance: [
      'This application is designed to comply with the Sri Lanka Personal Data Protection Act, No. 9 of 2022 (PDPA).',
      'We act as the Data Controller for student personal data processed through this platform.',
      'Firebase (Google LLC) acts as our Data Processor under a Data Processing Agreement with Standard Contractual Clauses.',
      'Lawful basis for processing: (a) Contract performance (providing GPA calculator service), (b) Legitimate interest (account security via face verification), (c) Explicit consent (for optional features).',
      'Data Protection Impact Assessment (DPIA) conducted for biometric face verification processing.',
      'Data retention: Active account data retained while account exists. All personal data purged within 30 days of account deletion request (immediate for biometric data).',
      'Cross-border transfer: Firebase servers may reside outside Sri Lanka. Transfers rely on Google\'s adequacy commitments and SCCs per PDPA Section 31.',
      'Data Protection Officer contact: fcbsdigikuppiya@gmail.com (or your institutional DPO).',
      'Last updated: October 2026. Version 1.0.'
    ]
  }
]
