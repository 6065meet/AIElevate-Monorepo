# service-ux-report-generator

A Node.js service that uses Puppeteer to generate PDFs from web pages.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file by copying the template:
```bash
cp .env.template .env
```

3. Edit the `.env` file to configure the service. See the [Configuration](#configuration) section below for available options.

## Development

To run the service in development mode with hot-reload:
```bash
npm run dev
```

## API Documentation

This service is documented using Swagger/OpenAPI. Once the service is running, you can access the API documentation at:

- UI Documentation: http://localhost:4000/api-docs
- OpenAPI Specification: http://localhost:4000/swagger.json

The root URL (http://localhost:4000/) will automatically redirect to the API documentation.

## Building

To build the TypeScript code:
```bash
npm run build
```

## Running

To start the service:
```bash
npm start
```

## Docker

A Dockerfile is provided to containerize the service. Several npm scripts are available to simplify Docker operations:

```bash
# Build the Docker image
npm run docker:build

# Run the Docker container
npm run docker:run

# Build and run in one command
npm run docker

# View Docker container logs
npm run docker:logs

# Stop the running container
npm run docker:stopContainer

# Tag the Docker image for publishing
npm run docker:tag

# Push the Docker image to the container registry
npm run docker:push
```

The Docker container exposes port 4000 by default, matching the service's default port configuration.

## API Usage

### Generate PDF

**Endpoint:** `POST /generate-pdf`

**Request Body:**
```json
{
  "url": "https://example.com"
}
```

> **Note:** By default, the service is configured to only accept URLs from domains you've explicitly allowed in your configuration. See the Configuration section for details on setting up allowed domains.

**Response:**
- Content-Type: `application/pdf`
- Content-Disposition: `attachment; filename=generated.pdf`
- Body: PDF file as binary data

## Configuration

The service can be configured by editing the `.env` file. Refer to `.env.template` for all available options:

- `PORT`: The port number the service will run on (default: 4000)
- `HEADLESS`: Set to 'false' to show the browser UI during PDF generation for debugging (default: true)
- `PDF_FORMAT`: Page format for the PDF output (default: letter)
  - Options: 'letter', 'legal', 'tabloid', 'ledger', 'a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6'
- `PDF_PRINT_BACKGROUND`: Whether to include background colors and images in the PDF (default: true)
- `PDF_MARGIN_TOP`: Top margin for PDF pages (default: 20px)
- `PDF_MARGIN_RIGHT`: Right margin for PDF pages (default: 20px)
- `PDF_MARGIN_BOTTOM`: Bottom margin for PDF pages (default: 20px)
- `PDF_MARGIN_LEFT`: Left margin for PDF pages (default: 20px)
- `NAVIGATION_WAIT_UNTIL`: The navigation ready state to wait for before generating PDF (default: domcontentloaded)
  - Options: 'domcontentloaded', 'load', 'networkidle0', 'networkidle2'
- `ALLOWED_DOMAINS`: Comma-separated list of allowed domains for PDF generation
  - Default: 'localhost', '127.0.0.1', 'ailevate.com', and ailevate development domains
  - Example: `ALLOWED_DOMAINS=localhost,127.0.0.1,example.com`
- `DEBUG`: Enable debug mode for additional logging (default: false)

### Environment Variables
- `SEND_GRID_API_KEY` (required)
- `SEND_GRID_FROM` (required)

### Timezone
All dynamic email digest scheduler jobs execute in UTC.
