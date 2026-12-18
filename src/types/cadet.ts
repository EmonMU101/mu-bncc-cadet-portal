export type JobHistoryStatus = 'না' | 'হ্যাঁ';

export interface CompressedImageAsset {
  base64: string;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
}

export interface CadetFormData {
  // Section 1: Personal & Cadet Info (Dual-language Bn + En)
  nameBn: string;
  nameEn: string;
  nicknameBn: string;
  nicknameEn: string;
  cadetNo: string;
  rank: string;
  email: string;
  presentAddressBn: string;
  sameAsPresentAddress: boolean;
  permanentAddressBn: string;
  sscReg: string;
  hscReg: string;

  // Section 2: Family Information (Dual-language Bn + En)
  fatherNameBn: string;
  fatherNameEn: string;
  motherNameBn: string;
  motherNameEn: string;
  parentsPhone: string;
  annualIncome: string;
  workplaceAddressBn: string;
  siblings: string;

  // Section 3: Skills, Employment & Medical
  skillsBn: string;
  jobHistoryStatus: JobHistoryStatus;
  jobHistoryDetails: string;
  chronicDiseases: string[];
  otherChronicDisease: string;
  noChronicDisease: boolean;

  // Section 4: Photo & Document Uploads (embedded in 2-page Word .docx)
  cadetPhoto: CompressedImageAsset | null;
  nidPhoto: CompressedImageAsset | null;
}

export type ValidationErrors = Partial<Record<keyof CadetFormData, string>>;

export interface ExtractedDocumentData {
  nameBn?: string;
  nameEn?: string;
  fatherNameBn?: string;
  fatherNameEn?: string;
  motherNameBn?: string;
  motherNameEn?: string;
  presentAddressBn?: string;
  permanentAddressBn?: string;
  documentType?: string;
}

export interface SubmissionPayload {
  submittedAt: string;
  cadetNo: string;
  rank: string;
  nicknameBn: string;
  nicknameEn: string;
  nameBn: string;
  nameEn: string;
  fatherNameBn: string;
  fatherNameEn: string;
  motherNameBn: string;
  motherNameEn: string;
  parentsPhone: string;
  sscReg: string;
  hscReg: string;
  email: string;
  presentAddressBn: string;
  permanentAddressBn: string;
  skillsBn: string;
  annualIncome: string;
  workplaceAddressBn: string;
  siblings: string;
  jobHistory: string;
  medicalHistory: string;
  docxBase64: string;
}
