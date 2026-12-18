import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_LENGTH = 8 * 1024 * 1024; // ~6MB binary limit

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 25000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/extract-document', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: unknown;
        mimeType?: unknown;
      };

      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        res.status(400).json({ error: 'ছবির ডেটা পাওয়া যায়নি (Missing image data).' });
        return;
      }

      if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
        res.status(400).json({ error: 'অসমর্থিত ছবির ফরম্যাট। JPG বা PNG ব্যবহার করুন।' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '').trim();
      if (cleanBase64.length > MAX_BASE64_LENGTH) {
        res.status(413).json({ error: 'ছবির আকার অনেক বড়। অনুগ্রহ করে ছোট ছবি আপলোড করুন।' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'AI সেবা এই মুহূর্তে কনফিগার করা নেই (GEMINI_API_KEY অনুপস্থিত)। Settings > Secrets থেকে কী সেট করুন।',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          {
            type: 'image',
            mime_type: mimeType.toLowerCase(),
            data: cleanBase64,
          },
          {
            type: 'text',
            text:
              'Inspect this Bangladesh National ID (NID) card or Birth Certificate image carefully. ' +
              'Extract AND accurately transliterate BOTH Bengali (বাংলা) and English versions of: ' +
              '1) Cadet/Person Full Name (nameBn and nameEn), ' +
              '2) Father\'s Name (fatherNameBn and fatherNameEn), ' +
              '3) Mother\'s Name (motherNameBn and motherNameEn), ' +
              '4) Present Address if visible in Bengali (presentAddressBn), ' +
              '5) Permanent Address if visible in Bengali (permanentAddressBn). ' +
              'Return ALL English fields (nameEn, fatherNameEn, motherNameEn) strictly in ALL CAPS (UPPERCASE CAPITAL LETTERS). ' +
              'If the document prints only one language (e.g., only Bengali or only English) for a detected name field, ' +
              'extract it accurately and provide its natural standard transliteration in the other language. ' +
              'Return empty string "" for any field that is not visible or legible in the document. Do not invent missing fields.',
          },
        ],
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              nameBn: {
                type: 'string',
                description: 'Person full name in Bengali script, or empty string if unclear.',
              },
              nameEn: {
                type: 'string',
                description: 'Person full name in English, or empty string if unclear.',
              },
              fatherNameBn: {
                type: 'string',
                description: 'Father name in Bengali script, or empty string if unclear.',
              },
              fatherNameEn: {
                type: 'string',
                description: 'Father name in English, or empty string if unclear.',
              },
              motherNameBn: {
                type: 'string',
                description: 'Mother name in Bengali script, or empty string if unclear.',
              },
              motherNameEn: {
                type: 'string',
                description: 'Mother name in English, or empty string if unclear.',
              },
              presentAddressBn: {
                type: 'string',
                description: 'Present address in Bengali script if visible, or empty string.',
              },
              permanentAddressBn: {
                type: 'string',
                description: 'Permanent address in Bengali script if visible, or empty string.',
              },
              documentType: {
                type: 'string',
                description: 'Detected document type: NID, Birth Certificate, or Unknown.',
              },
            },
            required: [
              'nameBn',
              'nameEn',
              'fatherNameBn',
              'fatherNameEn',
              'motherNameBn',
              'motherNameEn',
              'presentAddressBn',
              'permanentAddressBn',
              'documentType',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'ডকুমেন্ট থেকে তথ্য শনাক্ত করা যায়নি। অনুগ্রহ করে আরও পরিষ্কার ছবি আপলোড করুন।',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        nameBn?: string;
        nameEn?: string;
        fatherNameBn?: string;
        fatherNameEn?: string;
        motherNameBn?: string;
        motherNameEn?: string;
        presentAddressBn?: string;
        permanentAddressBn?: string;
        documentType?: string;
      };

      res.json({
        nameBn: (parsed.nameBn || '').trim(),
        nameEn: (parsed.nameEn || '').trim().toUpperCase(),
        fatherNameBn: (parsed.fatherNameBn || '').trim(),
        fatherNameEn: (parsed.fatherNameEn || '').trim().toUpperCase(),
        motherNameBn: (parsed.motherNameBn || '').trim(),
        motherNameEn: (parsed.motherNameEn || '').trim().toUpperCase(),
        presentAddressBn: (parsed.presentAddressBn || '').trim(),
        permanentAddressBn: (parsed.permanentAddressBn || '').trim(),
        documentType: (parsed.documentType || 'Unknown').trim(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      console.error('Gemini document extraction error:', message);
      res.status(500).json({
        error: 'ডকুমেন্ট বিশ্লেষণে সমস্যা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন বা ম্যানুয়ালি পূরণ করুন।',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MU BNCC Platoon Portal listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
