const fs = require('fs');
const FormData = require('form-data');
const axios = require('axios');

class DocLexaClient {
  constructor(baseURL = 'http://localhost:3000') {
    this.baseURL = baseURL;
    this.client = axios.create({
      baseURL,
      timeout: 300000, // 5 minutes for large files
    });
  }

  /**
   * Analyze a document file
   * @param {string} filePath - Path to the document file
   * @returns {Promise<Object>} Analysis result
   */
  async analyzeDocument(filePath) {
    try {
      // Check if file exists
      if (!fs.existsSync(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }

      // Create form data
      const formData = new FormData();
      const fileStream = fs.createReadStream(filePath);
      formData.append('document', fileStream);

      console.log(`Uploading and analyzing: ${filePath}`);

      // Make request
      const response = await this.client.post('/api/analyze', formData, {
        headers: {
          ...formData.getHeaders(),
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          console.log(`Upload progress: ${percentCompleted}%`);
        },
      });

      return response.data;
    } catch (error) {
      if (error.response) {
        console.error('API Error:', error.response.data);
        throw new Error(error.response.data.message || 'API request failed');
      } else if (error.request) {
        console.error('Network Error:', error.message);
        throw new Error('Network error - check if server is running');
      } else {
        console.error('Error:', error.message);
        throw error;
      }
    }
  }

  /**
   * Get workflow statistics
   * @returns {Promise<Object>} Statistics
   */
  async getStats() {
    try {
      const response = await this.client.get('/api/stats');
      return response.data;
    } catch (error) {
      console.error('Failed to get stats:', error.message);
      throw error;
    }
  }

  /**
   * Check server health
   * @returns {Promise<Object>} Health status
   */
  async checkHealth() {
    try {
      const response = await this.client.get('/health');
      return response.data;
    } catch (error) {
      console.error('Health check failed:', error.message);
      throw error;
    }
  }

  /**
   * Download PDF report
   * @param {string} pdfUrl - URL of the PDF report
   * @param {string} outputPath - Path to save the PDF
   */
  async downloadPDF(pdfUrl, outputPath) {
    try {
      console.log(`Downloading PDF from: ${pdfUrl}`);
      
      const response = await axios({
        method: 'GET',
        url: pdfUrl,
        responseType: 'stream',
      });

      const writer = fs.createWriteStream(outputPath);
      response.data.pipe(writer);

      return new Promise((resolve, reject) => {
        writer.on('finish', () => {
          console.log(`PDF saved to: ${outputPath}`);
          resolve();
        });
        writer.on('error', reject);
      });
    } catch (error) {
      console.error('Failed to download PDF:', error.message);
      throw error;
    }
  }
}

// Example usage
async function main() {
  const client = new DocLexaClient();

  try {
    // Check server health
    console.log('Checking server health...');
    const health = await client.checkHealth();
    console.log('Server health:', health);

    // Get statistics
    console.log('Getting statistics...');
    const stats = await client.getStats();
    console.log('Statistics:', stats);

    // Analyze a document (replace with your file path)
    const filePath = './example-document.pdf';
    if (fs.existsSync(filePath)) {
      console.log('Analyzing document...');
      const result = await client.analyzeDocument(filePath);
      
      console.log('Analysis complete!');
      console.log('Document type:', result.data.document_type);
      console.log('PDF URL:', result.data.pdf_url);
      
      // Download the PDF report
      const pdfPath = './report.pdf';
      await client.downloadPDF(result.data.pdf_url, pdfPath);
      
      console.log('Report downloaded successfully!');
    } else {
      console.log('Example document not found. Please provide a valid file path.');
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

// Run example if this file is executed directly
if (require.main === module) {
  main();
}

module.exports = DocLexaClient; 