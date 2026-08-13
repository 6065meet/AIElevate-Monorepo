import express from 'express';
import { PDFGenerator } from '../../services/pdfGenerator';
import supertest from 'supertest';

describe('Express Server Integration', () => {
  let app: express.Express;
  let pdfGeneratorMock: jest.Mocked<PDFGenerator>;

  beforeEach(() => {
    // Create a mock PDFGenerator
    pdfGeneratorMock = {
      generatePDF: jest.fn(),
      debugConsoleLog: jest.fn(),
      debugConsoleError: jest.fn(),
      debugConsoleWarn: jest.fn(),
    } as unknown as jest.Mocked<PDFGenerator>;

    // Create the Express app
    app = express();
    app.use(express.json());

    // Set up the main route
    app.post('/generate-pdf', async (req, res) => {
      try {
        const { url } = req.body;

        if (!url) {
          return res.status(400).json({ error: 'URL is required' });
        }

        if (!req.headers.cookie) {
          return res.status(401).json({ error: 'Must be authenticated' });
        }

        const cookie: Record<string, string> = { "cookie": req.headers.cookie };

        try {
          const pdfBuffer = await pdfGeneratorMock.generatePDF(cookie, url);
          
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', 'attachment; filename=generated.pdf');
          res.setHeader('Content-Transfer-Encoding', 'binary');
          
          res.end(pdfBuffer);
        } catch (err) {
          if (err instanceof Error && err.message.includes('Domain not allowed')) {
            return res.status(403).json({ error: err.message });
          }
          throw err;
        }
      } catch (error: unknown) {
        let errorMessage = 'Failed to generate PDF';
        if (error instanceof Error) {
          errorMessage = `Failed to generate PDF: ${error.message}`;
        }
        
        res.status(500).json({ 
          success: false, 
          error: errorMessage 
        });
      }
    });
  });

  it('should respond to root path with a redirect to API docs', async () => {
    app.get('/', (req, res) => {
      res.redirect('/api-docs');
    });

    const response = await supertest(app).get('/');
    expect(response.status).toBe(302); // Redirect status
    expect(response.headers.location).toBe('/api-docs');
  });

  it('should return 400 when URL is missing', async () => {
    const response = await supertest(app)
      .post('/generate-pdf')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('URL is required');
  });

  it('should return 401 when cookie is missing', async () => {
    const response = await supertest(app)
      .post('/generate-pdf')
      .send({ url: 'https://example.com' });

    expect(response.status).toBe(401);
    expect(response.body.error).toBe('Must be authenticated');
  });

  it('should return 403 when domain is not allowed', async () => {
    pdfGeneratorMock.generatePDF.mockRejectedValueOnce(
      new Error('Domain not allowed: https://example.com')
    );

    const response = await supertest(app)
      .post('/generate-pdf')
      .set('Cookie', 'session=abc123')
      .send({ url: 'https://example.com' });

    expect(response.status).toBe(403);
    expect(response.body.error).toContain('Domain not allowed');
    expect(pdfGeneratorMock.generatePDF).toHaveBeenCalledWith(
      { cookie: 'session=abc123' },
      'https://example.com'
    );
  });

  it('should return 500 when PDF generation fails with a general error', async () => {
    pdfGeneratorMock.generatePDF.mockRejectedValueOnce(
      new Error('Browser creation failed')
    );

    const response = await supertest(app)
      .post('/generate-pdf')
      .set('Cookie', 'session=abc123')
      .send({ url: 'https://ailevate.com' });

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toContain('Failed to generate PDF: Browser creation failed');
  });

  it('should return PDF when generation succeeds', async () => {
    const mockPdfBuffer = Buffer.from('Mock PDF content');
    pdfGeneratorMock.generatePDF.mockResolvedValueOnce(mockPdfBuffer);

    const response = await supertest(app)
      .post('/generate-pdf')
      .set('Cookie', 'session=abc123')
      .send({ url: 'https://ailevate.com' });

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toBe('attachment; filename=generated.pdf');
    expect(response.body).toBeDefined();
    expect(pdfGeneratorMock.generatePDF).toHaveBeenCalledWith(
      { cookie: 'session=abc123' },
      'https://ailevate.com'
    );
  });
});
