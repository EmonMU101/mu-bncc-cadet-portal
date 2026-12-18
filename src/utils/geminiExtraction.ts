import type { ExtractedDocumentData } from '../types/cadet';

const GEMINI_ENDPOINT_BASE =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

const EXTRACTION_PROMPT =
  'Inspect this Bangladesh National ID (NID) card or Birth Certificate image carefully. ' +
  'Return ONLY a valid JSON object with these exact keys: ' +
  'nameBn, nameEn, fatherNameBn, fatherNameEn, motherNameBn, motherNameEn, presentAddressBn, permanentAddressBn, documentType. ' +
  'Extract AND accurately transliterate BOTH Bengali (বাংলা) and English versions of: ' +
  '1) Cadet/Person Full Name (nameBn and nameEn), ' +
  "2) Father's Name (fatherNameBn and fatherNameEn), " +
  "3) Mother's Name (motherNameBn and motherNameEn), " +
  '4) Present Address if visible in Bengali (presentAddressBn), ' +
  '5) Permanent Address if visible in Bengali (permanentAddressBn), ' +
  '6) documentType ("NID", "Birth Certificate", or "Unknown"). ' +
  'IMPORTANT: Return ALL English fields (nameEn, fatherNameEn, motherNameEn, and any English text fields) strictly in ALL CAPS (UPPERCASE CAPITAL LETTERS, e.g., "RAHAD AHMED EMON"). ' +
  'If the document prints only one language (e.g., only Bengali or only English) for a detected name field, ' +
  'extract it accurately and provide its natural standard transliteration in the other language (in ALL CAPS for English). ' +
  'Return empty string "" for any field that is not visible or legible in the document. Do not invent missing fields.';

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
    finishReason?: string;
  }>;
  error?: {
    message?: string;
  };
}

export function stripMarkdownJsonFence(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i);
  if (fencedMatch && typeof fencedMatch[1] === 'string') {
    return fencedMatch[1].trim();
  }
  return trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export function parseGeminiDocumentJson(rawText: string): ExtractedDocumentData {
  const cleaned = stripMarkdownJsonFence(rawText);
  if (!cleaned) {
    throw new Error('ডকুমেন্ট থেকে তথ্য শনাক্ত করা যায়নি। অনুগ্রহ করে আরও পরিষ্কার ছবি আপলোড করুন।');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new Error('AI থেকে প্রাপ্ত তথ্য পড়া যায়নি। অনুগ্রহ করে আরও পরিষ্কার ছবি দিন অথবা হাতে পূরণ করুন।');
  }

  const pickString = (key: string): string => {
    const val = parsed[key];
    return typeof val === 'string' ? val.trim() : '';
  };

  const pickUpperString = (key: string): string => pickString(key).toUpperCase();

  return {
    nameBn: pickString('nameBn'),
    nameEn: pickUpperString('nameEn'),
    fatherNameBn: pickString('fatherNameBn'),
    fatherNameEn: pickUpperString('fatherNameEn'),
    motherNameBn: pickString('motherNameBn'),
    motherNameEn: pickUpperString('motherNameEn'),
    presentAddressBn: pickString('presentAddressBn'),
    permanentAddressBn: pickString('permanentAddressBn'),
    documentType: pickString('documentType') || 'Unknown',
  };
}

export async function extractDocumentWithGemini(
  imageBase64: string,
  mimeType: string,
  rawApiKey?: string,
  fetchImpl: typeof fetch = fetch
): Promise<ExtractedDocumentData> {
  const apiKey = (rawApiKey || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'AI অটো-ফিল কনফিগার করা নেই (VITE_GEMINI_API_KEY অনুপস্থিত)। অনুগ্রহ করে তথ্যগুলো নিজে পূরণ করুন।'
    );
  }

  const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanBase64) {
    throw new Error('আপলোডকৃত ছবির তথ্য সঠিক নয়। অনুগ্রহ করে আবার ছবি আপলোড করুন।');
  }

  const endpoint = `${GEMINI_ENDPOINT_BASE}?key=${encodeURIComponent(apiKey)}`;

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              inlineData: {
                mimeType: (mimeType || 'image/jpeg').toLowerCase(),
                data: cleanBase64,
              },
            },
            {
              text: EXTRACTION_PROMPT,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    }),
  });

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const isJsonResponse = contentType.includes('application/json');

  if (!response.ok) {
    if (isJsonResponse) {
      const errorData = (await response.json()) as GeminiGenerateContentResponse;
      const apiMsg = errorData?.error?.message?.trim();
      throw new Error(
        apiMsg
          ? `AI সেবা ত্রুটি (${response.status}): ${apiMsg}`
          : `AI তথ্য শনাক্ত করতে ব্যর্থ হয়েছে (কোড: ${response.status})।`
      );
    }
    throw new Error(
      `AI সার্ভার থেকে সঠিক সাড়া পাওয়া যায়নি (কোড: ${response.status})। অনুগ্রহ করে তথ্যগুলো হাতে পূরণ করুন।`
    );
  }

  if (!isJsonResponse) {
    throw new Error(
      'AI সার্ভার থেকে JSON সাড়া পাওয়া যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন বা হাতে পূরণ করুন।'
    );
  }

  const payload = (await response.json()) as GeminiGenerateContentResponse;
  const parts = payload?.candidates?.[0]?.content?.parts || [];
  const rawText = parts
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('\n')
    .trim();

  return parseGeminiDocumentJson(rawText);
}
