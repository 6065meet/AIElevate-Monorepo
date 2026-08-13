import request from 'supertest';
import express, { Express } from 'express';
import { PDFGenerator } from '../../services/pdfGenerator';

// Mock the PDFGenerator class
jest.mock('../../services/pdfGenerator');

// Set up a minimal version of the express app for testing
let app: Express;

describe('API Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Create a fresh Express app for each test
    app = express();
    app.use(express.json());
  });
  
  describe('POST /generate-pdf', () => {
    beforeEach(() => {
      // Set up the route that we want to test
      const pdfGenerator = new PDFGenerator();
      app.post('/generate-pdf', async (req, res) => {
        try {
          const { url } = req.body;
    
          if (!url) {
            return res.status(400).json({ error: 'URL is required' });
          }
    
          try {
            // Validate the URL format
            new URL(url);
          } catch {
            return res.status(400).json({ error: 'Invalid URL format' });
          }
    
          if (!req.headers.cookie) {
            return res.status(401).json({ error: 'Must be authenticated' });
          }
    
          const cookie: Record<string, string> = { "cookie": req.headers.cookie };
    
          try {
            const pdfBuffer = await pdfGenerator.generatePDF(cookie, url);
            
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
    
    it('should return 400 if URL is not provided', async () => {
      const response = await request(app)
        .post('/generate-pdf')
        .send({});
      
      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'URL is required' });
    });
    
    it('should return 401 if cookie is not provided', async () => {
      const response = await request(app)
        .post('/generate-pdf')
        .send({ url: 'https://example.com' });
      
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: 'Must be authenticated' });
    });
    
    it('should return 403 if domain is not allowed', async () => {
      // Mock implementation to throw a domain not allowed error
      (PDFGenerator.prototype.generatePDF as jest.Mock).mockRejectedValue(
        new Error('Domain not allowed: https://example.com')
      );
      
      const response = await request(app)
        .post('/generate-pdf')
        .set('Cookie', 'session=123')
        .send({ url: 'https://example.com' });
      
      expect(response.status).toBe(403);
      expect(response.body.error).toContain('Domain not allowed');
    });
    
    it('should return 500 if PDF generation fails', async () => {
      // Mock implementation to throw a general error
      (PDFGenerator.prototype.generatePDF as jest.Mock).mockRejectedValue(
        new Error('Failed to create browser context')
      );
      
      const response = await request(app)
        .post('/generate-pdf')
        .set('Cookie', 'session=123')
        .send({ url: 'https://ailevate.com' });
      
      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Failed to generate PDF');
    });
    
    it('should return PDF if generation succeeds', async () => {
      // Mock successful PDF generation
      const mockPdfBuffer = Buffer.from('Mock PDF content');
      (PDFGenerator.prototype.generatePDF as jest.Mock).mockResolvedValue(mockPdfBuffer);
      
      const response = await request(app)
        .post('/generate-pdf')
        .set('Cookie', 'session=123')
        .send({ url: 'https://ailevate.com' });
      
      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('application/pdf');
      expect(response.headers['content-disposition']).toBe('attachment; filename=generated.pdf');
      expect(response.body).toEqual(expect.any(Object)); // The response body should be the PDF buffer
    });
  });
});
